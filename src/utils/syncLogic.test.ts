import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyProgress,
  generateSyncCode,
  mergeProgress,
  normalizeSyncCode,
  sanitizeProgress,
  validateSyncCode,
} from './syncLogic.ts';

test('sync code validation and generation', () => {
  assert.equal(normalizeSyncCode(' xy-ab12-cd34 '), 'XY-AB12-CD34');
  assert.equal(validateSyncCode('XY-AB12-CD34'), true);
  assert.equal(validateSyncCode('abc'), false);
  assert.equal(validateSyncCode('../etc/passwd'), false);
  assert.equal(validateSyncCode('__proto__'), false);

  const code = generateSyncCode();
  assert.match(code, /^XY-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(validateSyncCode(code), true);
});

test('sanitizeProgress strips invalid values and prototype keys', () => {
  const dirty = JSON.parse(
    '{"stars": -5, "studentName": "  小明  ", "dailyLogs": {"__proto__": {"read": 99}, "bad-date": {"read": 5}, "2025-10-12": {"read": 7, "speak": "oops", "words": 3, "quiz": 2}}}',
  );
  const clean = sanitizeProgress(dirty);
  assert.equal(clean.stars, 0);
  assert.equal(clean.studentName, '小明');
  assert.deepEqual(Object.keys(clean.dailyLogs), ['2025-10-12']);
  assert.deepEqual(clean.dailyLogs['2025-10-12'], {read: 7, speak: 0, words: 3, quiz: 2});
});

test('mergeProgress merges stars, words, wrongIds resolution, trackScores, and dailyLogs deterministically', () => {
  const local = {
    ...createEmptyProgress(),
    studentClass: '四(1)班',
    studentName: '小明',
    stars: 20,
    practicedWords: ['doctor', 'nurse'],
    wrongIds: ['q1', 'q2'],
    resolvedWrongIds: [],
    trackScores: {
      listening: {best: 7, total: 10, attempts: 2, lastAt: 1000},
    },
    dailyLogs: {
      '2025-10-12': {read: 4, speak: 3, words: 2, quiz: 5},
    },
    updatedAt: 1000,
  };

  const remote = {
    ...createEmptyProgress(),
    studentClass: '四(1)班',
    studentName: '',
    stars: 25,
    practicedWords: ['nurse', 'farmer'],
    wrongIds: ['q2', 'q3'],
    resolvedWrongIds: ['q1'],
    trackScores: {
      listening: {best: 9, total: 10, attempts: 1, lastAt: 2000},
      written: {best: 8, total: 10, attempts: 1, lastAt: 2000},
    },
    dailyLogs: {
      '2025-10-12': {read: 8, speak: 1, words: 5, quiz: 2},
    },
    updatedAt: 2000,
  };

  const m1 = mergeProgress(local, remote);
  const m2 = mergeProgress(remote, local);
  assert.deepEqual(m1, m2);
  assert.equal(m1.stars, 25);
  assert.equal(m1.studentName, '小明');
  assert.deepEqual(m1.practicedWords, ['doctor', 'farmer', 'nurse']);
  assert.deepEqual(m1.wrongIds, ['q2', 'q3']);
  assert.deepEqual(m1.resolvedWrongIds, ['q1']);
  assert.deepEqual(m1.trackScores.listening, {best: 9, total: 10, attempts: 2, lastAt: 2000});
  assert.equal(m1.trackScores.written.best, 8);
  assert.deepEqual(m1.dailyLogs['2025-10-12'], {read: 8, speak: 3, words: 5, quiz: 5});
});
