'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { analyzeMessage } = require('../lib/analyzer');
const { lessonForDate, lessonWeek } = require('../lib/lessons');
const { messageAt } = require('../lib/inbox');
const { synthesizeSpeech, speakUrl, cacheFileFor, VOICE_MODELS } = require('../lib/voice');
const { normalizeLang } = require('../lib/i18n');
const { SCAMS } = require('../lib/scams');

test('normalizeLang maps browser hints to en/pt', () => {
  assert.equal(normalizeLang('en-US'), 'en');
  assert.equal(normalizeLang('EN'), 'en');
  assert.equal(normalizeLang('pt-BR'), 'pt');
  assert.equal(normalizeLang(''), 'pt');
  assert.equal(normalizeLang('fr'), 'pt');
});

test('EN analysis: IRS tax refund scam classified and explained in English', () => {
  const r = analyzeMessage(
    'IRS: your tax refund is pending. Claim your refund now at irs-refund-claim.xyz',
    { lang: 'en' },
  );
  assert.equal(r.verdict, 'golpe');
  assert.ok(r.matchedScam, 'matched a known scam');
  assert.match(r.matchedScam.name, /scam/i);
  assert.match(r.explanation, /Dad, this is a scam/);
  assert.ok(!/golpe da|Não clique/.test(r.explanation), 'no Portuguese left in explanation');
  assert.ok(r.actions.some((a) => /Do not click/.test(a)));
  assert.ok(r.signals.every((s) => !/Urgência|Pedido|Finge/.test(s.label)));
});

test('EN analysis: delivery fee scam classified in English', () => {
  const r = analyzeMessage(
    'USPS: your package is being held. Pay the delivery fee now at usps-redelivery-fee.top to release it.',
    { lang: 'en' },
  );
  assert.equal(r.verdict, 'golpe');
  assert.match(r.explanation, /scam/i);
});

test('EN analysis: ordinary message stays safe in English', () => {
  const r = analyzeMessage('Dad, lunch at our place on Sunday, bring dessert?', { lang: 'en' });
  assert.equal(r.verdict, 'seguro');
  assert.match(r.explanation, /no signs of a scam/);
});

test('all 32 scams have complete English name/explanation/action', () => {
  assert.equal(SCAMS.length, 32);
  for (const scam of SCAMS) {
    assert.ok(scam.en && scam.en.name && scam.en.explanation && scam.en.action, scam.id);
  }
});

test('lesson and week come in English when asked', () => {
  const en = lessonForDate(new Date('2026-12-27'), 'en');
  const pt = lessonForDate(new Date('2026-12-27'), 'pt');
  assert.equal(en.id, pt.id);
  assert.notEqual(en.title, pt.title);
  assert.ok(en.body.length > 10);
  const week = lessonWeek({}, new Date(Date.UTC(2026, 11, 27, 12)), 'en');
  assert.deepEqual(week.days.map((d) => d.label), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
});

test('inbox messages come in English when asked', () => {
  for (let i = 0; i < 5; i++) {
    const msg = messageAt(i, 'en');
    assert.ok(msg.text && msg.from && msg.channel);
    assert.ok(!/troquei|encomenda|fatura|conta foi bloqueada/.test(msg.text), msg.text);
  }
});

test('voice picks the model by language and caches per language', async () => {
  assert.equal(VOICE_MODELS.pt, 'flux-bianca-pt');
  assert.equal(VOICE_MODELS.en, 'flux-sienna-en');
  assert.match(speakUrl('en'), /model=flux-sienna-en/);
  assert.match(speakUrl('pt'), /model=flux-bianca-pt/);
  assert.match(speakUrl(), /model=flux-bianca-pt/);
  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seiza-voice-i18n-'));
  assert.notEqual(cacheFileFor('Hello', cacheDir, 'en'), cacheFileFor('Hello', cacheDir, 'pt'));

  const seen = [];
  const fetchImpl = async (url) => {
    seen.push(url);
    return { ok: true, arrayBuffer: async () => Buffer.from('mp3') };
  };
  await synthesizeSpeech('Dad, this is a scam.', { fetchImpl, cacheDir, lang: 'en' });
  await synthesizeSpeech('Pai, isso é golpe.', { fetchImpl, cacheDir, lang: 'pt' });
  assert.match(seen[0], /flux-sienna-en/);
  assert.match(seen[1], /flux-bianca-pt/);
  await assert.rejects(
    () => synthesizeSpeech('   ', { fetchImpl, cacheDir, lang: 'en' }),
    /Send the text/,
  );
});
