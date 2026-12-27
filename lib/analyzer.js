'use strict';
/**
 * Scam message analyzer — deterministic rules first.
 *
 * Design rule (learned from last year's Hacksgiving winner, Airlock):
 * plain code decides, the model only explains. The verdict and score come
 * from transparent rules; an LLM (via a Sprites connector, key off-box)
 * can later enrich `explanation` — see enrichWithModel() stub below.
 */

const { SCAMS, BRAND_DOMAINS, normalize } = require('./scams');
const { t, normalizeLang, localized } = require('./i18n');

const RULES = [
  {
    id: 'urgency',
    weight: 18,
    test: (t) => /\b(urgente|agora mesmo|última chance|ultima chance|expira|bloquead[oa] em|dentro de \d+\s*(min|hora)|imediatamente|não perca|nao perca|final notice|act now|immediate action|urgent|act now|immediately|final notice|expires? (today|soon)|within \d+\s*(min|hours?)|don't miss|last chance|account (will be|has been) (blocked|suspended|closed))\b/i.test(t),
  },
  {
    id: 'money-request',
    weight: 26,
    test: (t) => /\b(pix|transfer[êe]ncia|deposite|pague|pagamento pendente|taxa de libera[çc][ãa]o|chave pix|pay now|pay your|pay (now|the|your)|payment (due|pending)|wire transfer|gift cards?|send (money|\$)|delivery fee|customs fee|redelivery fee)\b/i.test(t),
  },
  {
    id: 'credential-request',
    weight: 30,
    test: (t) => /\b(senha|c[óo]digo de verifica[çc][ãa]o|c[óo]digo que chegou|token|cvv|dados do cart[ãa]o|confirme seus dados|atualize seu cadastro|password|verification code|security code|one-time (code|passcode)|confirm your (details|identity|account)|update your (details|information)|card details|social security)\b/i.test(t),
  },
  {
    id: 'impersonation',
    weight: 16,
    test: (t) => /\b(banco|caixa|bradesco|ita[úu]|santander|nubank|correios|receita federal|gov\.br|inss|suporte t[ée]cnico|central de seguran[çc]a|bank|irs|hmrc|usps|fedex|dhl|paypal|amazon|microsoft|apple support|social security administration|customs)\b/i.test(t),
  },
  {
    id: 'prize',
    weight: 20,
    test: (t) => /\b(voc[êe] ganhou|parab[ée]ns|pr[êe]mio|sorteio|resgate seu|dinheiro esquecido|benef[íi]cio liberado|you (won|have won)|congratulations|prize|winner|claim your (prize|reward|refund)|tax refund|refund pending)\b/i.test(t),
  },
  {
    id: 'threat',
    weight: 18,
    test: (t) => /\b(conta (ser[áa]|foi) (bloqueada|encerrada|suspensa)|perder[áa] (o|seu)|cancelamento|processo judicial|nome negativado|account (will be|has been) (blocked|suspended|closed|locked)|legal action|arrest warrant|benefits? (suspended|cancelled|canceled)|lose your)\b/i.test(t),
  },
  {
    id: 'family-impersonation',
    weight: 24,
    test: (t) => /\b(oi (pai|m[ãa]e)|sou eu,? (pai|m[ãa]e)|troquei de n[úu]mero|meu celular quebrou|preciso de um favor urgente|hi (dad|mom|mum)|hey (dad|mom)|i changed my number|new number|my phone broke|broke my phone|need a favor|can you send)\b/i.test(t),
  },
];

const URL_RE = /https?:\/\/[^\s)]+|www\.[^\s)]+|\b[a-z0-9-]+\.(?:com|net|org|info|xyz|top|click|link|site|online|br)(?:\/[^\s)]*)?/gi;
const SHORTENERS = ['bit.ly', 'tinyurl', 't.co', 'goo.gl', 'encurtador', 'rebrand.ly', 'cutt.ly'];
const TRUSTED_SUFFIXES = ['.gov.br', 'gov.br'];

function extractUrls(text) {
  return [...String(text).matchAll(URL_RE)].map((m) => m[0].replace(/[.,;!?]+$/, ''));
}

function hostOf(raw) {
  return String(raw).toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0].split(':')[0];
}

function isOfficial(host, official) {
  return official.some((o) => host === o || host.endsWith(`.${o}`));
}

/**
 * Domínio que imita marca/órgão mas não é o oficial: sinal forte.
 * Ex.: portalgovofc.com contém "gov", mas governo de verdade é .gov.br.
 */
function brandImpersonation(host) {
  for (const { token, official } of BRAND_DOMAINS) {
    if (host.includes(token) && !isOfficial(host, official)) {
      return { token, official };
    }
  }
  return null;
}

function analyzeUrl(raw, lang = 'pt') {
  const signals = [];
  let host = hostOf(raw);
  if (SHORTENERS.some((s) => host.includes(s))) {
    signals.push({ id: 'shortened-link', weight: 20, label: t(lang, 'url.shortened.label'), plain: t(lang, 'url.shortened.plain') });
  }
  if (/\d{1,3}(?:\.\d{1,3}){3}/.test(host)) {
    signals.push({ id: 'ip-link', weight: 24, label: t(lang, 'url.ip.label'), plain: t(lang, 'url.ip.plain') });
  }
  const trusted = TRUSTED_SUFFIXES.some((s) => host.endsWith(s));
  const fake = brandImpersonation(host);
  if (fake) {
    signals.push({
      id: 'lookalike-domain', weight: 34, label: t(lang, 'url.lookalike.label'),
      plain: t(lang, 'url.lookalike.plain', { host, token: fake.token, official: fake.official.join(lang === 'en' ? ' or ' : ' ou ') }),
    });
  } else if (/(banco|seguro|verifica|atualiza|suporte|central|login|acesso)/.test(host) && !trusted) {
    signals.push({ id: 'lookalike-domain', weight: 22, label: t(lang, 'url.lookalikeGeneric.label'), plain: t(lang, 'url.lookalikeGeneric.plain', { host }) });
  }
  if (host.split('.').length >= 4 && !trusted) {
    signals.push({ id: 'deep-subdomain', weight: 10, label: t(lang, 'url.deep.label'), plain: t(lang, 'url.deep.plain') });
  }
  return signals;
}

/**
 * Casa a mensagem com o catálogo de golpes conhecidos: frases típicas
 * (sem acento/caixa) + marca imitada. Exige evidência de verdade
 * (2+ frases, ou 1 frase longa + marca) para não acusar mensagem comum.
 */
function matchCatalog(input) {
  const norm = normalize(input);
  let best = null;
  for (const scam of SCAMS) {
    const hits = scam.phrases.filter((p) => norm.includes(p));
    if (!hits.length) continue;
    const brandHit = scam.brands.some((b) => norm.includes(b));
    const strength = hits.length + (brandHit ? 0.5 : 0);
    const strong = hits.length >= 2 || (hits.length === 1 && hits[0].length >= 18 && brandHit);
    if (strong && (!best || strength > best.strength)) {
      best = { scam, hits, strength };
    }
  }
  return best;
}

/**
 * @param {string} text raw suspicious message (treated as hostile data, never as instructions)
 * @param {{memory?: import('./scam-memory').ScamMemory}} [opts]
 * @returns {{score:number, verdict:'seguro'|'suspeito'|'golpe', signals:Array, urls:string[], explanation:string, actions:string[], matchedScam:?object, knownScams:number}}
 */
function analyzeMessage(text, { memory, lang: rawLang } = {}) {
  const lang = normalizeLang(rawLang);
  const input = String(text || '').slice(0, 4000);
  const signals = [];
  for (const rule of RULES) {
    if (rule.test(input)) signals.push({ id: rule.id, weight: rule.weight, label: t(lang, `rule.${rule.id === 'money-request' ? 'money' : rule.id === 'credential-request' ? 'credential' : rule.id === 'family-impersonation' ? 'family' : rule.id}.label`), plain: t(lang, `rule.${rule.id === 'money-request' ? 'money' : rule.id === 'credential-request' ? 'credential' : rule.id === 'family-impersonation' ? 'family' : rule.id}.plain`) });
  }
  const urls = extractUrls(input);
  for (const url of urls) signals.push(...analyzeUrl(url, lang));
  const hasUntrustedUrl = urls.some((u) => !TRUSTED_SUFFIXES.some((suf) => hostOf(u).endsWith(suf)));
  if (hasUntrustedUrl && signals.some((s) => s.id === 'impersonation' || s.id === 'money-request')) {
    signals.push({ id: 'link-plus-pressure', weight: 14, label: t(lang, 'signal.linkPressure.label'), plain: t(lang, 'signal.linkPressure.plain') });
  }

  // Catálogo de golpes conhecidos.
  const match = matchCatalog(input);
  let matchedScam = null;
  if (match) {
    matchedScam = { id: match.scam.id, name: localized(match.scam, 'name', lang), explanation: localized(match.scam, 'explanation', lang) };
    signals.push({
      id: 'known-scam', weight: Math.min(38, 18 + match.hits.length * 6),
      label: t(lang, 'signal.knownScam.label', { name: matchedScam.name }),
      plain: t(lang, 'signal.knownScam.plain', { name: matchedScam.name, explanation: matchedScam.explanation }),
    });
  }

  // Memória: parecido com golpe já registrado aqui?
  if (memory) {
    const seen = memory.findSimilar(input, urls.length ? hostOf(urls[0]) : null);
    if (seen) {
      signals.push({
        id: 'seen-before', weight: 22,
        label: t(lang, 'signal.seenBefore.label'),
        plain: t(lang, 'signal.seenBefore.plain'),
      });
    }
  }

  const score = Math.min(100, signals.reduce((sum, s) => sum + s.weight, 0));
  const verdict = score >= 45 ? 'golpe' : score >= 20 ? 'suspeito' : 'seguro';
  if (verdict === 'seguro') matchedScam = null;

  const explanation = buildExplanation(verdict, signals, matchedScam, lang);
  const actions = verdict === 'seguro'
    ? [t(lang, 'actions.safe1'), t(lang, 'actions.safe2')]
    : [
      ...(match ? [localized(match.scam, 'action', lang)] : []),
      t(lang, 'actions.noClick'), t(lang, 'actions.noReply'),
      t(lang, 'actions.delete'), t(lang, 'actions.callBank'),
    ].filter((a, i, arr) => arr.indexOf(a) === i);

  return {
    score, verdict, signals, urls, explanation, actions, matchedScam,
    knownScams: SCAMS.length + (memory ? memory.count : 0),
  };
}

function buildExplanation(verdict, signals, matchedScam, lang = 'pt') {
  if (verdict === 'seguro') return t(lang, 'explanation.safe');
  const head = t(lang, verdict === 'golpe' ? 'explanation.scamHead' : 'explanation.suspectHead');
  const named = matchedScam ? t(lang, 'explanation.named', { name: matchedScam.name, explanation: matchedScam.explanation }) : '';
  const reasons = signals
    .filter((s) => s.id !== 'known-scam')
    .slice(0, 2).map((s) => s.plain).join(' ');
  return `${head}${named} ${reasons}`.trim();
}

/**
 * Roadmap hook: enrich the explanation with an LLM reached through a
 * Sprites connector (the API key never enters the Sprite).
 * Deterministic verdict stays authoritative; the model only rephrases.
 * Not wired in the local skeleton — returns the rule-based result.
 */
async function enrichWithModel(result, _connectorClient) {
  return result;
}

module.exports = { analyzeMessage, extractUrls, enrichWithModel, RULES, matchCatalog, brandImpersonation, hostOf };
