'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { analyzeMessage, hostOf } = require('./lib/analyzer');
const { SCAMS } = require('./lib/scams');
const { ScamMemory } = require('./lib/scam-memory');
const { lessonForDate, nextLesson, lessonWeek } = require('./lib/lessons');
const { Store } = require('./lib/store');
const { createScout } = require('./lib/scout');
const { synthesizeSpeech, prewarmSpeech } = require('./lib/voice');
const { secondOpinion, applySecondOpinion, shouldConsult } = require('./lib/brain');
const { messageAt, FEED } = require('./lib/inbox');
const { createRateLimiter, clientIp } = require('./lib/rate-limit');
const { t, normalizeLang } = require('./lib/i18n');

const PORT = process.env.PORT || 8080;
const PUBLIC = path.join(__dirname, 'public');
const store = new Store(process.env.STATE_FILE);
const scout = createScout();
const scamMemory = new ScamMemory();
let inboxIndex = 0;
// Proteção básica de abuso: analyze/speak queimam crédito (scout Sprite,
// Gemini, Deepgram). Limites generosos por IP em 10 min.
const limiter = createRateLimiter({ limits: { analyze: 60, speak: 60, inbox: 120, lesson: 30 } });
function rateLimited(req, res, bucket, lang) {
  const verdict = limiter.check(bucket, clientIp(req));
  if (verdict.ok) return false;
  res.setHeader('Retry-After', String(verdict.retryAfterSec));
  sendJson(res, 429, { error: t(lang, 'server.rateLimit') });
  return true;
}

/** lang from query (?lang=en) or JSON body ({lang:'en'}); default pt. */
function langOf(url, body) {
  return normalizeLang((body && body.lang) || url.searchParams.get('lang'));
}

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

function readBody(req, lang) {
  return new Promise((resolve, reject) => {
    let data = '';
    let tooBig = false;
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 20000 && !tooBig) {
        tooBig = true;
        const err = new Error(t(lang, 'server.tooBig'));
        err.status = 413;
        reject(err);
        req.destroy();
      }
    });
    req.on('end', () => {
      if (tooBig) return;
      try { resolve(data ? JSON.parse(data) : {}); }
      catch { const err = new Error(t(lang, 'server.badJson')); err.status = 400; reject(err); }
    });
    req.on('error', reject);
  });
}

function todayKey() { return new Date().toISOString().slice(0, 10); }

async function handleApi(req, res, url) {
  if (req.method === 'GET' && url.pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, service: 'seiza-sensei', scoutMode: scout.mode });
  }
  if (req.method === 'GET' && url.pathname === '/api/state') {
    const lang = langOf(url);
    const lesson = lessonForDate(new Date(), lang);
    return sendJson(res, 200, {
      lang,
      lesson,
      nextLesson: nextLesson(new Date(), lang),
      lessonWeek: lessonWeek(store.state.completedLessons, new Date(), lang),
      lessonDoneToday: store.state.completedLessons[todayKey()] === lesson.id,
      progress: store.snapshot(lang),
      inboxSize: FEED.length,
      scamKnowledge: { catalog: SCAMS.length, seenHere: scamMemory.count },
    });
  }
  if (req.method === 'POST' && url.pathname === '/api/lesson/complete') {
    const body = await readBody(req, langOf(url)).catch(() => ({}));
    const lang = langOf(url, body);
    if (rateLimited(req, res, 'lesson', lang)) return;
    const lesson = lessonForDate(new Date(), lang);
    const result = store.completeLesson(lesson.id, todayKey());
    return sendJson(res, 200, { ...result, nextLesson: nextLesson(new Date(), lang), lessonWeek: lessonWeek(store.state.completedLessons, new Date(), lang), progress: store.snapshot(lang) });
  }
  if (req.method === 'POST' && url.pathname === '/api/inbox/next') {
    const body = await readBody(req, langOf(url)).catch(() => ({}));
    const lang = langOf(url, body);
    if (rateLimited(req, res, 'inbox', lang)) return;
    const message = messageAt(inboxIndex++, lang);
    return sendJson(res, 200, { message });
  }
  if (req.method === 'POST' && url.pathname === '/api/speak') {
    const body = await readBody(req, langOf(url));
    const lang = langOf(url, body);
    if (rateLimited(req, res, 'speak', lang)) return;
    try {
      const audio = await synthesizeSpeech(body.text, { lang });
      res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': audio.length, 'Cache-Control': 'no-store' });
      return res.end(audio);
    } catch (err) {
      return sendJson(res, err.status || 502, { error: err.message, fallback: 'speechSynthesis' });
    }
  }
  if (req.method === 'POST' && url.pathname === '/api/analyze') {
    const body = await readBody(req, langOf(url));
    const lang = langOf(url, body);
    if (rateLimited(req, res, 'analyze', lang)) return;
    const text = String(body.text || '').trim();
    if (!text) return sendJson(res, 400, { error: t(lang, 'server.needText') });
    let analysis = analyzeMessage(text, { memory: scamMemory, lang });
    const consultBrain = shouldConsult(analysis);
    const scoutReport = analysis.verdict === 'seguro' && !consultBrain
      ? null : await scout.inspect(analysis.urls[0] || null, lang);
    if (consultBrain) {
      // Segunda opinião (Gemini via conector): só eleva, nunca rebaixa.
      // Sem conector/falha = null e a análise das regras segue intacta.
      const opinion = await secondOpinion({
        text, analysis, scoutFindings: scoutReport && scoutReport.findings, lang,
      });
      analysis = applySecondOpinion(analysis, opinion, lang);
    }
    store.logScam({ verdict: analysis.verdict, score: analysis.score, channel: String(body.channel || 'manual').slice(0, 40), preview: text.slice(0, 80) });
    scamMemory.record({ text, host: analysis.urls.length ? hostOf(analysis.urls[0]) : null, scamId: analysis.matchedScam && analysis.matchedScam.id, score: analysis.score, verdict: analysis.verdict });
    return sendJson(res, 200, { analysis, scout: scoutReport, progress: store.snapshot(lang), scamKnowledge: { catalog: SCAMS.length, seenHere: scamMemory.count } });
  }
  return sendJson(res, 404, { error: t(langOf(url), 'server.notFound') });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const filePath = path.join(PUBLIC, path.normalize(file));
    if (!(filePath === PUBLIC || filePath.startsWith(PUBLIC + path.sep)) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end(t(langOf(url), 'server.fileNotFound'));
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    sendJson(res, err.status || 500, { error: err.status ? err.message : t(langOf(url), 'server.internal') });
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Seiza Sensei de plantão em http://localhost:${PORT}`);
    // Pré-aquece a voz da aula do dia em background: geração Deepgram
    // leva ~7-9s, então o primeiro clique já encontra o MP3 no cache.
    // Pré-aquece nos dois idiomas: pai (pt) e juízes (en). Cache por
    // idioma; custo de duas gerações curtas por subida do servidor.
    for (const lang of ['pt', 'en']) {
      const lesson = lessonForDate(new Date(), lang);
      prewarmSpeech(t(lang, 'lesson.spoken', { title: lesson.title, body: lesson.body }), { lang })
        .then((ok) => console.log(ok ? `Voz da aula pré-aquecida (${lang}).` : `Pré-aquecimento da voz falhou (${lang}).`));
    }
  });
}

module.exports = { server };
