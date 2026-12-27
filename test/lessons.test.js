'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { lessonForDate, nextLesson, lessonWeek } = require('../lib/lessons');

test('nextLesson is tomorrow\'s lesson, different from today\'s', () => {
  const today = new Date(2026, 11, 27); // 27/12/2026 local
  assert.equal(nextLesson(today).id, lessonForDate(new Date(2026, 11, 28)).id);
  assert.notEqual(nextLesson(today).id, lessonForDate(today).id);
  // virada de ano também gira
  assert.equal(nextLesson(new Date(2026, 11, 31)).id, lessonForDate(new Date(2027, 0, 1)).id);
});

test('lessonWeek marks last 7 days and counts the streak', () => {
  const completed = {
    '2026-12-25': 'a', '2026-12-26': 'b', '2026-12-27': 'c',
  };
  const week = lessonWeek(completed, new Date(Date.UTC(2026, 11, 27, 12)));
  assert.equal(week.days.length, 7);
  assert.deepEqual(week.days.map((d) => d.done), [false, false, false, false, true, true, true]);
  assert.equal(week.days[6].today, true);
  assert.equal(week.days[6].label, 'dom'); // 27/12/2026 é domingo
  assert.equal(week.streak, 3);
});

test('streak survives until today\'s lesson is done, breaks on a gap', () => {
  const date = new Date(Date.UTC(2026, 11, 27, 12));
  // hoje ainda não fez: sequência de ontem continua de pé
  assert.equal(lessonWeek({ '2026-12-25': 'a', '2026-12-26': 'b' }, date).streak, 2);
  // buraco ontem: sequência zerada mesmo com dias antigos feitos
  assert.equal(lessonWeek({ '2026-12-24': 'a', '2026-12-25': 'b' }, date).streak, 0);
  assert.equal(lessonWeek({}, date).streak, 0);
});
