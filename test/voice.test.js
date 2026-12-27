'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { synthesizeSpeech, prewarmSpeech, cacheFileFor, splitText, MAX_TEXT_CHARS, CHUNK_MAX_CHARS } = require('../lib/voice');

function tempCache() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'sensei-voice-'));
}

test('synthesizeSpeech calls the Deepgram gateway for MP3 and caches it', async () => {
  const cacheDir = tempCache();
  let seenUrl; let seenBody; let seenAccept;
  const fetchImpl = async (url, opts) => {
    seenUrl = url;
    seenBody = JSON.parse(opts.body);
    seenAccept = opts.headers.Accept;
    return { ok: true, arrayBuffer: async () => new Uint8Array([73, 68, 51]).buffer }; // "ID3"
  };
  const audio = await synthesizeSpeech('Pai, isso é golpe.', { fetchImpl, cacheDir });
  assert.match(seenUrl, /sprite\.internal\/v1\/gateway\/deepgram\/.+\/v2\/speak\?model=flux-bianca-pt&encoding=mp3/);
  assert.equal(seenAccept, 'audio/mpeg');
  assert.equal(seenBody.text, 'Pai, isso é golpe.');
  assert.equal(audio.length, 3);
  assert.ok(fs.existsSync(cacheFileFor('Pai, isso é golpe.', cacheDir)), 'MP3 salvo no cache');
});

test('cache hit returns instantly without calling the gateway', async () => {
  const cacheDir = tempCache();
  let calls = 0;
  const fetchImpl = async () => {
    calls++;
    return { ok: true, arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer };
  };
  await synthesizeSpeech('Aula de hoje: teste.', { fetchImpl, cacheDir });
  const again = await synthesizeSpeech('Aula de hoje: teste.', { fetchImpl, cacheDir });
  assert.equal(calls, 1, 'segunda vez veio do disco');
  assert.equal(again.length, 4);
});

test('prewarmSpeech caches ahead of time and never throws', async () => {
  const cacheDir = tempCache();
  const fetchImpl = async () => ({ ok: true, arrayBuffer: async () => new Uint8Array([9]).buffer });
  assert.equal(await prewarmSpeech('Aula de hoje: pré-aquecida.', { fetchImpl, cacheDir }), true);
  assert.ok(fs.existsSync(cacheFileFor('Aula de hoje: pré-aquecida.', cacheDir)));
  const broken = async () => { throw new Error('sem gateway'); };
  assert.equal(await prewarmSpeech('outro texto', { fetchImpl: broken, cacheDir }), false);
});

test('synthesizeSpeech truncates very long text into chunks and rejects empty text', async () => {
  const cacheDir = tempCache();
  const seenTexts = [];
  const fetchImpl = async (_url, opts) => {
    seenTexts.push(JSON.parse(opts.body).text);
    return { ok: true, arrayBuffer: async () => new Uint8Array([1]).buffer };
  };
  const longText = Array.from({ length: 40 }, (_, i) => `Frase número ${i} com palavras suficientes para encher.`).join(' ');
  await synthesizeSpeech(longText, { fetchImpl, cacheDir });
  assert.ok(seenTexts.length > 1, 'texto longo vira vários pedaços');
  assert.ok(seenTexts.every((t) => t.length <= CHUNK_MAX_CHARS), 'nenhum pedaço passa do limite');
  const spokenChars = seenTexts.join(' ').length;
  assert.ok(spokenChars <= MAX_TEXT_CHARS, `total falado ${spokenChars} dentro do teto`);
  await assert.rejects(() => synthesizeSpeech('   ', { fetchImpl, cacheDir }), /Envie o texto/);
});

test('splitText breaks on sentences and packs chunks up to the limit', () => {
  const text = 'É golpe, risco 92 de 100. Isso parece o golpe da falsa dívida ativa, que finge ser a Receita Federal cobrando uma dívida no seu CPF, com ameaça de bloqueio das suas contas e desconto grande para você clicar sem pensar. O batedor visitou o link: ele leva para portalgovofc ponto com. A página pede senha. Não clique, não responda, não faça Pix.';
  const chunks = splitText(text);
  assert.ok(chunks.length >= 2);
  assert.ok(chunks.every((c) => c.length <= CHUNK_MAX_CHARS));
  assert.equal(chunks.join(' '), text, 'nenhuma palavra se perde na divisão');
  assert.deepEqual(splitText('curto.'), ['curto.']);
  assert.deepEqual(splitText('   '), []);
  // Frase única gigante sem pontuação: quebra por palavras/cláusulas.
  const long = splitText(`${'palavra '.repeat(80).trim()}.`);
  assert.ok(long.every((c) => c.length <= CHUNK_MAX_CHARS));
});

test('long text: chunks generated, MP3s concatenated, whole result cached', async () => {
  const cacheDir = tempCache();
  const calls = [];
  const fetchImpl = async (_url, opts) => {
    const { text } = JSON.parse(opts.body);
    calls.push(text);
    // Cada pedaço devolve um MP3 "de mentira" identificável pelo tamanho.
    return { ok: true, arrayBuffer: async () => Buffer.from(`<${text.length}>`) };
  };
  const text = `${'Primeira frase bem comprida para encher o pedaço inicial da fala. '.repeat(4)}Segunda parte do veredito com o relatório do link e a ação final para o pai.`;
  const audio = await synthesizeSpeech(text, { fetchImpl, cacheDir });
  assert.ok(calls.length >= 2, 'gerou em pedaços');
  assert.ok(calls.every((t) => t.length <= CHUNK_MAX_CHARS));
  const expected = Buffer.concat(splitText(text).map((c) => Buffer.from(`<${c.length}>`)));
  assert.deepEqual(audio, expected, 'buffers concatenados na ordem das frases');
  assert.ok(fs.existsSync(cacheFileFor(text, cacheDir)), 'resultado inteiro cacheado');
  const callsBefore = calls.length;
  const again = await synthesizeSpeech(text, { fetchImpl, cacheDir });
  assert.equal(calls.length, callsBefore, 'segunda vez veio do cache do inteiro');
  assert.deepEqual(again, audio);
});

test('a failing chunk is retried once before giving up', async () => {
  const cacheDir = tempCache();
  let attempts = 0;
  const flaky = async () => {
    attempts++;
    if (attempts === 1) throw new Error('timeout da geração');
    return { ok: true, arrayBuffer: async () => new Uint8Array([7, 7]).buffer };
  };
  const audio = await synthesizeSpeech('Pai, é golpe.', { fetchImpl: flaky, cacheDir });
  assert.equal(attempts, 2, 'tentou de novo uma vez');
  assert.equal(audio.length, 2);

  let alwaysDown = 0;
  const down = async () => { alwaysDown++; throw new Error('sem gateway'); };
  await assert.rejects(
    () => synthesizeSpeech('outro texto qualquer', { fetchImpl: down, cacheDir }),
    (err) => err.status === 502,
  );
  assert.equal(alwaysDown, 2, 'duas tentativas e só então 502');
});

test('synthesizeSpeech fails gracefully when the gateway is unreachable', async () => {
  const fetchImpl = async () => { throw new Error('getaddrinfo ENOTFOUND sprite.internal'); };
  await assert.rejects(
    () => synthesizeSpeech('oi', { fetchImpl, cacheDir: tempCache() }),
    (err) => err.status === 502 && /indisponível/.test(err.message),
  );
});

test('synthesizeSpeech surfaces gateway HTTP errors as 502', async () => {
  const fetchImpl = async () => ({ ok: false, status: 403, text: async () => 'forbidden' });
  await assert.rejects(
    () => synthesizeSpeech('oi', { fetchImpl, cacheDir: tempCache() }),
    (err) => err.status === 502 && /403/.test(err.message),
  );
});
