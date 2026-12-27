'use strict';
/**
 * Memória de golpes da Sensei: aprende com o que já viu.
 *
 * Cada análise classificada golpe/suspeito é gravada em
 * data/scam-memory.json (texto normalizado resumido, host, tipo casado,
 * score, data). Análises futuras comparam similaridade de tokens com a
 * memória: mensagem parecida com golpe já registrado ganha sinal e
 * boost — é assim que ela reconhece o próximo.
 */
const fs = require('node:fs');
const path = require('node:path');
const { normalize } = require('./scams');

const STOPWORDS = new Set(('a o e de do da dos das em no na nos nas um uma uns umas para pra por pelo pela com sem que se seu sua seus suas meu minha ao aos as os foi ser esta estao isso esse essa este ja mais muito quando onde como tambem voce the and for your you are this that with from will have').split(' '));

function tokens(text) {
  return new Set(
    normalize(text)
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/[^a-z0-9 ]/g, ' ')
      .split(' ')
      .filter((w) => w.length >= 3 && !STOPWORDS.has(w)),
  );
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter += 1;
  return inter / (a.size + b.size - inter);
}

class ScamMemory {
  constructor(file) {
    this.file = file || process.env.SCAM_MEMORY_FILE
      || path.join(__dirname, '..', 'data', 'scam-memory.json');
    this.entries = [];
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (Array.isArray(raw)) this.entries = raw;
    } catch { /* primeira vez: memória vazia */ }
  }

  get count() { return this.entries.length; }

  /** Melhor correspondência na memória: {entry, similarity} ou null. */
  findSimilar(text, host) {
    const mine = tokens(text);
    let best = null;
    for (const entry of this.entries) {
      let sim = jaccard(mine, new Set(entry.tokens || []));
      if (host && entry.host && host === entry.host) sim = Math.max(sim, 0.6);
      if (!best || sim > best.similarity) best = { entry, similarity: sim };
    }
    return best && best.similarity >= 0.3 ? best : null;
  }

  record({ text, host, scamId, score, verdict }) {
    if (verdict === 'seguro') return null;
    const entry = {
      at: new Date().toISOString(),
      host: host || null,
      scamId: scamId || null,
      score,
      verdict,
      preview: normalize(text).slice(0, 160),
      tokens: [...tokens(text)].slice(0, 120),
    };
    // Não duplicar a mesma mensagem colada de novo.
    const dup = this.entries.some((e) => e.preview === entry.preview && e.host === entry.host);
    if (!dup) {
      this.entries.push(entry);
      if (this.entries.length > 500) this.entries = this.entries.slice(-500);
      this.save();
    }
    return entry;
  }

  save() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.entries, null, 1));
      fs.renameSync(tmp, this.file);
    } catch { /* memória é bônus: nunca derrubar a análise */ }
  }
}

module.exports = { ScamMemory, tokens, jaccard };
