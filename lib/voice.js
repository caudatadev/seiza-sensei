'use strict';
/**
 * Real voice via the Deepgram Sprites connector.
 *
 * The Sensei's Sprite calls the connector gateway; the gateway attaches
 * the Deepgram API key, which never enters the Sprite, the code, or this
 * repo. Model: Flux Bianca, Brazilian Portuguese (flux-bianca-pt).
 * Locally (no gateway) this fails and the frontend falls back to the
 * browser's speechSynthesis.
 *
 * Latency: Deepgram generation takes ~7-9s for a short lesson and much
 * longer for a verdict+report (~570 chars used to blow a 20s timeout and
 * the page silently fell back to the browser voice). So long text is
 * split into sentences of at most ~220 chars, each chunk is generated
 * (in parallel, with one retry) and cached by hash, and the MP3 buffers
 * are concatenated — MP3 frames play back-to-back in browsers — into a
 * single audio/mpeg response, itself cached as a whole. Replays and
 * repeated sentences are instant.
 */
const crypto = require('node:crypto');
const { t, normalizeLang } = require('./i18n');

const VOICE_MODELS = { pt: 'flux-bianca-pt', en: 'flux-sienna-en' };
const fs = require('node:fs');
const path = require('node:path');

const CONNECTION_ID = process.env.DEEPGRAM_CONNECTION_ID || 'C1rjjFxY3LWG0pSJEUpFZw';
const GATEWAY_BASE = process.env.SPRITES_GATEWAY_URL || 'http://sprite.internal/v1/gateway';
const MAX_TEXT_CHARS = 1200;
const CHUNK_MAX_CHARS = 220;
const TIMEOUT_MS = 45000;
const PARALLEL_CHUNKS = 3;
const DEFAULT_CACHE_DIR = process.env.VOICE_CACHE_DIR || path.join(__dirname, '..', 'data', 'voice-cache');

function speakUrl(lang = 'pt') {
  const model = VOICE_MODELS[normalizeLang(lang)];
  return `${GATEWAY_BASE}/deepgram/${CONNECTION_ID}/v2/speak?model=${model}&encoding=mp3`;
}

function cleanText(text) {
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT_CHARS);
}

/**
 * Split text into speakable chunks of at most `maxChars`, preferring
 * sentence boundaries, then clause boundaries (comma/semicolon/colon),
 * then words. A single word longer than the limit is hard-cut.
 */
function splitText(text, maxChars = CHUNK_MAX_CHARS) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  // Frases com a pontuação colada; o resto sem pontuação vira uma frase só.
  const sentences = clean.match(/[^.!?…]+[.!?…]+["')\]]*\s*|[^.!?…]+$/g) || [clean];
  const pieces = [];
  for (const sentence of sentences) {
    const s = sentence.trim();
    if (!s) continue;
    if (s.length <= maxChars) { pieces.push(s); continue; }
    // Frase longa demais: quebra nas vírgulas/ponto-e-vírgula/dois-pontos.
    const clauses = s.match(/[^,;:]+[,;:]\s*|[^,;:]+$/g) || [s];
    for (const clause of clauses) {
      let rest = clause.trim();
      while (rest.length > maxChars) {
        let cut = rest.lastIndexOf(' ', maxChars);
        if (cut <= 0) cut = maxChars;
        pieces.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
      }
      if (rest) pieces.push(rest);
    }
  }

  // Empacota pedaços vizinhos até o limite: menos chamadas, frases inteiras.
  const chunks = [];
  for (const piece of pieces) {
    const last = chunks[chunks.length - 1];
    if (last && last.length + 1 + piece.length <= maxChars) {
      chunks[chunks.length - 1] = `${last} ${piece}`;
    } else {
      chunks.push(piece);
    }
  }
  return chunks;
}

function cacheFileFor(clean, cacheDir = DEFAULT_CACHE_DIR, lang = 'pt') {
  // Per-language cache: same text in PT and EN are different audio.
  const hash = crypto.createHash('sha256').update(`${normalizeLang(lang)}\n${clean}`).digest('hex');
  return path.join(cacheDir, `${hash}.mp3`);
}

async function readCache(clean, cacheDir, lang) {
  try {
    const cached = await fs.promises.readFile(cacheFileFor(clean, cacheDir, lang));
    return cached.length ? cached : null;
  } catch {
    return null;
  }
}

async function writeCache(clean, audio, cacheDir, lang) {
  // Cache atomically; a cache failure never fails the speech itself.
  try {
    await fs.promises.mkdir(cacheDir, { recursive: true });
    const file = cacheFileFor(clean, cacheDir, lang);
    const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.promises.writeFile(tmp, audio);
    await fs.promises.rename(tmp, file);
  } catch { /* segue sem cache */ }
}

// One in-flight generation per text/chunk: prewarm + an impatient click share it.
const inFlight = new Map();

async function generateOnce(clean, { fetchImpl, timeoutMs, lang }) {
  let res;
  try {
    res = await fetchImpl(speakUrl(lang), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text: clean }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (cause) {
    const err = new Error(t(lang, 'voice.unavailable'));
    err.status = 502;
    err.cause = cause;
    throw err;
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const err = new Error(t(lang, 'voice.refused', { status: res.status, detail: detail.slice(0, 200) }).trim());
    err.status = 502;
    throw err;
  }
  const audio = Buffer.from(await res.arrayBuffer());
  if (!audio.length) {
    const err = new Error(t(lang, 'voice.emptyAudio'));
    err.status = 502;
    throw err;
  }
  return audio;
}

/** Generate one chunk with a single retry, then cache it. */
async function generateChunk(clean, { fetchImpl, timeoutMs, cacheDir, lang }) {
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const audio = await generateOnce(clean, { fetchImpl, timeoutMs, lang });
      await writeCache(clean, audio, cacheDir, lang);
      return audio;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

/** Chunk audio from cache or gateway, deduplicating concurrent requests. */
async function synthesizeChunk(clean, opts) {
  const cached = await readCache(clean, opts.cacheDir, opts.lang);
  if (cached) return cached;
  const key = cacheFileFor(clean, opts.cacheDir, opts.lang);
  if (!inFlight.has(key)) {
    inFlight.set(key, generateChunk(clean, opts).finally(() => inFlight.delete(key)));
  }
  return inFlight.get(key);
}

/** Run async fn over items with a small concurrency limit, preserving order. */
async function mapLimited(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/**
 * @param {string} text what Sensei should say (truncated to MAX_TEXT_CHARS;
 *   long text is split into sentence chunks, generated in parallel with
 *   one retry each, and the MP3s concatenated into a single buffer)
 * @param {{fetchImpl?: typeof fetch, timeoutMs?: number, cacheDir?: string}} [opts]
 * @returns {Promise<Buffer>} MP3 audio (from disk cache when available)
 */
async function synthesizeSpeech(text, { fetchImpl = fetch, timeoutMs = TIMEOUT_MS, cacheDir = DEFAULT_CACHE_DIR, lang: rawLang } = {}) {
  const lang = normalizeLang(rawLang);
  const clean = cleanText(text);
  if (!clean) {
    const err = new Error(t(lang, 'voice.empty'));
    err.status = 400;
    throw err;
  }
  const whole = await readCache(clean, cacheDir, lang);
  if (whole) return whole;

  const key = `whole:${cacheFileFor(clean, cacheDir, lang)}`;
  if (!inFlight.has(key)) {
    const work = (async () => {
      const chunks = splitText(clean);
      const parts = await mapLimited(chunks, PARALLEL_CHUNKS, (chunk) =>
        synthesizeChunk(chunk, { fetchImpl, timeoutMs, cacheDir, lang }));
      const audio = Buffer.concat(parts);
      if (chunks.length > 1) await writeCache(clean, audio, cacheDir, lang);
      return audio;
    })();
    inFlight.set(key, work.finally(() => inFlight.delete(key)));
  }
  return inFlight.get(key);
}

/** Generate + cache ahead of time; never throws. Returns true if cached. */
async function prewarmSpeech(text, opts = {}) {
  try {
    await synthesizeSpeech(text, opts);
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  synthesizeSpeech, prewarmSpeech, speakUrl, cacheFileFor, splitText, VOICE_MODELS,
  MAX_TEXT_CHARS, CHUNK_MAX_CHARS, TIMEOUT_MS,
};
