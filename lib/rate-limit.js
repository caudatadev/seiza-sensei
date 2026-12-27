'use strict';
/**
 * Limite simples por IP/janela para os endpoints públicos que custam
 * crédito (analyze -> scout Sprite + Gemini; speak -> Deepgram).
 * Generoso para uso normal/juízes, apertado o bastante para um script
 * não queimar o crédito da demo. Janela deslizante em memória.
 */
function createRateLimiter({ windowMs = 10 * 60 * 1000, limits = {}, now = Date.now } = {}) {
  const buckets = new Map(); // `${bucket}:${ip}` -> [timestamps]
  function check(bucket, ip) {
    const limit = limits[bucket];
    if (!limit) return { ok: true };
    const key = `${bucket}:${ip || 'unknown'}`;
    const t = now();
    const hits = (buckets.get(key) || []).filter((ts) => t - ts < windowMs);
    if (hits.length >= limit) {
      buckets.set(key, hits);
      return { ok: false, retryAfterSec: Math.max(1, Math.ceil((windowMs - (t - hits[0])) / 1000)) };
    }
    hits.push(t);
    buckets.set(key, hits);
    if (buckets.size > 5000) { // não crescer sem fim sob flood de IPs
      for (const [k, v] of buckets) if (!v.length || t - v[v.length - 1] >= windowMs) buckets.delete(k);
    }
    return { ok: true };
  }
  return { check };
}

function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || (req.socket && req.socket.remoteAddress) || 'unknown';
}

module.exports = { createRateLimiter, clientIp };
