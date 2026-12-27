'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { t, normalizeLang } = require('./i18n');

/** Tiny JSON-file persistence. On a Sprite this file lives on the persistent disk. */

const BELTS = [
  { name: 'Branca', minXp: 0 },
  { name: 'Amarela', minXp: 30 },
  { name: 'Laranja', minXp: 80 },
  { name: 'Verde', minXp: 150 },
  { name: 'Azul', minXp: 250 },
  { name: 'Marrom', minXp: 400 },
  { name: 'Preta', minXp: 600 },
];

function beltForXp(xp, lang = 'pt') {
  let current = BELTS[0];
  let next = null;
  for (let i = 0; i < BELTS.length; i++) {
    if (xp >= BELTS[i].minXp) { current = BELTS[i]; next = BELTS[i + 1] || null; }
  }
  return { current: t(lang, `belt.${current.name}`), next: next ? t(lang, `belt.${next.name}`) : null, xp, xpToNext: next ? next.minXp - xp : 0 };
}

function defaultState() {
  return { xp: 0, completedLessons: {}, scamLog: [], createdAt: new Date().toISOString() };
}

class Store {
  constructor(filePath) {
    this.filePath = filePath || path.join(__dirname, '..', 'data', 'state.json');
    this.state = this.load();
  }
  load() {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      return { ...defaultState(), ...JSON.parse(raw) };
    } catch {
      return defaultState();
    }
  }
  save() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2));
    fs.renameSync(tmp, this.filePath); // atomic-ish replace
  }
  completeLesson(lessonId, dateKey) {
    if (this.state.completedLessons[dateKey] === lessonId) {
      return { alreadyDone: true, xpGained: 0 };
    }
    this.state.completedLessons[dateKey] = lessonId;
    this.state.xp += 10;
    this.save();
    return { alreadyDone: false, xpGained: 10 };
  }
  logScam(entry) {
    this.state.scamLog.unshift({ at: new Date().toISOString(), ...entry });
    this.state.scamLog = this.state.scamLog.slice(0, 50);
    if (entry.verdict === 'golpe') this.state.xp += 5; // spotting a scam earns dojo XP
    this.save();
  }
  snapshot(lang = 'pt') {
    return { xp: this.state.xp, belt: beltForXp(this.state.xp, normalizeLang(lang)), completedLessons: this.state.completedLessons, scamLog: this.state.scamLog.slice(0, 10) };
  }
}

module.exports = { Store, beltForXp, BELTS, defaultState };
