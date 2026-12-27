'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Store, beltForXp } = require('../lib/store');
const { SimulatedScout } = require('../lib/scout');
const { lessonForDate } = require('../lib/lessons');

function tempStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sensei-'));
  return { store: new Store(path.join(dir, 'state.json')), file: path.join(dir, 'state.json') };
}

test('progress persists to disk and reloads', () => {
  const { store, file } = tempStore();
  store.completeLesson('pix-seguro', '2026-12-27');
  const reloaded = new Store(file);
  assert.equal(reloaded.state.xp, 10);
  assert.equal(reloaded.state.completedLessons['2026-12-27'], 'pix-seguro');
});

test('completing same lesson twice does not double XP', () => {
  const { store } = tempStore();
  store.completeLesson('pix-seguro', '2026-12-27');
  const again = store.completeLesson('pix-seguro', '2026-12-27');
  assert.equal(again.alreadyDone, true);
  assert.equal(store.state.xp, 10);
});

test('belts progress with XP', () => {
  assert.equal(beltForXp(0).current, 'Branca');
  assert.equal(beltForXp(35).current, 'Amarela');
  assert.equal(beltForXp(700).current, 'Preta');
  assert.equal(beltForXp(700).next, null);
});

test('simulated scout reports spawn/inspect/destroy', async () => {
  const scout = new SimulatedScout();
  const report = await scout.inspect('https://banco-falso.xyz');
  assert.equal(report.destroyed, true);
  assert.deepEqual(report.steps.map((s) => s.id), ['spawn', 'visit', 'report', 'destroy']);
});

test('there is always a lesson of the day', () => {
  const lesson = lessonForDate(new Date('2026-12-27'));
  assert.ok(lesson.title.length > 0);
});
