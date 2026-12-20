import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildIntonationPair,
  calcCheckinStreak,
  calcDailyMission,
  calcDayStars,
  filterQuizQuestions,
  formatStudyDuration,
  formatWeChatCheckinText,
  getCurrentWeekDates,
  getDailyQuote,
  getPhonicsTip,
  highlightPhonicsParts,
  isQuestionRight,
  isWordOrPhrase,
  normalizeForTts,
  splitIntoSentences,
  tokenizeEnglishForLinks,
} from './learningLogic.ts';
import {computeAcousticScore, getAutoStopSilenceMs} from './acousticScoring.ts';
import {
  EXTRA_LISTENING_BANK,
  EXTRA_READING_BANK,
  EXTRA_WRITTEN_BANK,
} from '../data/extraQuizBank.ts';
import type {QuizQuestion} from '../types/learning.ts';

test('calcDayStars matches the exact 12-star rubric tiers', () => {
  assert.equal(calcDayStars(null), 0);
  assert.equal(calcDayStars({read: 0, speak: 0, words: 0, quiz: 0}), 0);
  assert.equal(calcDayStars({read: 1, speak: 1, words: 1, quiz: 1}), 4);
  assert.equal(calcDayStars({read: 5, speak: 2, words: 3, quiz: 5}), 8);
  assert.equal(calcDayStars({read: 10, speak: 3, words: 5, quiz: 10}), 12);
  assert.equal(calcDayStars({read: 99, speak: 99, words: 99, quiz: 99}), 12);
});

test('getCurrentWeekDates returns Monday through Sunday with 7 entries', () => {
  // 2025-10-12 is a Sunday
  const sun = new Date(2025, 9, 12);
  const week = getCurrentWeekDates(sun);
  assert.equal(week.length, 7);
  assert.equal(week[0].name, '周一');
  assert.equal(week[0].key, '2025-10-06');
  assert.equal(week[6].name, '周日');
  assert.equal(week[6].key, '2025-10-12');
  assert.equal(week[6].isToday, true);
  assert.equal(week[0].isToday, false);
});

test('TTS normalization, word/phrase detection, and sentence splitting', () => {
  assert.equal(normalizeForTts("Is this your father? ↗"), 'Is this your father?');
  assert.equal(isWordOrPhrase('doctor'), true);
  assert.equal(isWordOrPhrase('sweep the floor'), true);
  assert.equal(isWordOrPhrase('look after my sister'), true);
  assert.equal(isWordOrPhrase('He is a doctor.'), false);
  assert.equal(isWordOrPhrase('one two three four five'), false);
  assert.deepEqual(splitIntoSentences('Hello! How are you? I am fine.'), [
    'Hello!',
    'How are you?',
    'I am fine.',
  ]);
});

test('isQuestionRight handles MCQ and text input normalization', () => {
  const mcq: QuizQuestion = {
    id: 'w1',
    u: 'u1',
    type: '单项选择',
    q: 'test',
    opts: ['A', 'B'],
    ans: 1,
    exp: 'exp',
  };
  assert.equal(isQuestionRight(mcq, 1), true);
  assert.equal(isQuestionRight(mcq, 0), false);
  assert.equal(isQuestionRight(mcq, undefined), false);

  const fill: QuizQuestion = {
    id: 'l1',
    u: 'u1',
    type: '听录音填单词',
    q: 'He is a ___.',
    input: true,
    ansText: "doctor's",
    exp: 'exp',
  };
  assert.equal(isQuestionRight(fill, "  DOCTOR’S. "), true);
  assert.equal(isQuestionRight(fill, 'nurse'), false);
});

test('filterQuizQuestions deterministically filters and limits', () => {
  const bank: QuizQuestion[] = [
    {id: '1', u: 'u1', type: 'A', q: 'q1', exp: ''},
    {id: '2', u: 'u1', type: 'A', q: 'q2', exp: ''},
    {id: '3', u: 'u2', type: 'A', q: 'q3', exp: ''},
    {id: '4', u: 'u1', type: 'B', q: 'q4', exp: ''},
  ];
  const r1 = filterQuizQuestions(bank, 'u1', 'A', 10, 42);
  const r2 = filterQuizQuestions(bank, 'u1', 'A', 10, 42);
  assert.equal(r1.length, 2);
  assert.deepEqual(
    r1.map((q) => q.id),
    r2.map((q) => q.id),
  );
  assert.equal(filterQuizQuestions(bank, 'all', 'all', 2, 7).length, 2);
});

test('tokenizeEnglishForLinks and highlightPhonicsParts preserve exact text', () => {
  const segs = tokenizeEnglishForLinks('词尾是 doctor（医生），注意 ch。');
  assert.equal(segs.map((s) => s.text).join(''), '词尾是 doctor（医生），注意 ch。');
  assert.equal(segs.some((s) => s.isEnglish && s.text === 'doctor'), true);

  const parts = highlightPhonicsParts('teacher', 'ch');
  assert.deepEqual(parts, [
    {text: 'tea', highlight: false},
    {text: 'ch', highlight: true},
    {text: 'er', highlight: false},
  ]);
  assert.match(getPhonicsTip('teacher'), /ch/);
});

test('computeAcousticScore detects silence and scores normal speech', () => {
  assert.equal(getAutoStopSilenceMs('patient') > getAutoStopSilenceMs('normal'), true);
  assert.equal(getAutoStopSilenceMs('normal') > getAutoStopSilenceMs('fast'), true);

  const silent = computeAcousticScore('He is a doctor.', {
    durationMs: 1200,
    voicedMs: 40,
    peakRms: 0.005,
    avgVoicedRms: 0.004,
    noiseFloor: 0.005,
    segmentCount: 0,
    expectedWords: 4,
  });
  assert.equal(silent.overallScore, 0);
  assert.equal(silent.source, 'local');

  const clear = computeAcousticScore('He is a doctor.', {
    durationMs: 2100,
    voicedMs: 1550,
    peakRms: 0.22,
    avgVoicedRms: 0.09,
    noiseFloor: 0.01,
    segmentCount: 2,
    expectedWords: 4,
  });
  assert.equal(clear.source, 'local');
  assert.ok(clear.overallScore >= 85 && clear.overallScore <= 99);
  assert.equal(clear.words.length, 4);
});

test('buildIntonationPair forms rising (?) and falling (.) pair', () => {
  assert.deepEqual(buildIntonationPair('doctor'), {rising: 'doctor?', falling: 'doctor.'});
  assert.deepEqual(buildIntonationPair('sweep the floor ↘'), {
    rising: 'sweep the floor?',
    falling: 'sweep the floor.',
  });
});

test('calcCheckinStreak counts consecutive and total active days', () => {
  const logs = {
    '2026-12-16': {read: 2, speak: 0, words: 0, quiz: 0},
    '2026-12-18': {read: 0, speak: 1, words: 0, quiz: 0},
    '2026-12-19': {read: 0, speak: 0, words: 3, quiz: 0},
    '2026-12-20': {read: 5, speak: 2, words: 4, quiz: 6},
  };
  const s1 = calcCheckinStreak(logs, '2026-12-20');
  assert.deepEqual(s1, {streakDays: 3, totalCheckinDays: 4, checkedInToday: true});

  const s2 = calcCheckinStreak(
    {
      '2026-12-18': {read: 1, speak: 0, words: 0, quiz: 0},
      '2026-12-19': {read: 2, speak: 0, words: 0, quiz: 0},
    },
    '2026-12-20',
  );
  assert.deepEqual(s2, {streakDays: 2, totalCheckinDays: 2, checkedInToday: false});
});

test('getDailyQuote and formatWeChatCheckinText include key check-in details', () => {
  const q = getDailyQuote('2026-12-20');
  assert.ok(q.en.length > 5 && q.cn.length > 3);
  const text = formatWeChatCheckinText({
    dateKey: '2026-12-20',
    studentClass: '四(1)班',
    studentName: '林小宇',
    log: {read: 10, speak: 3, words: 5, quiz: 10},
    streak: {streakDays: 7, totalCheckinDays: 12, checkedInToday: true},
    totalStars: 88,
  });
  assert.match(text, /2026年12月20日/);
  assert.match(text, /四\(1\)班 林小宇/);
  assert.match(text, /连续坚持打卡 7 天/);
  assert.match(text, /12\/12 ★/);
});

test('calcDailyMission tracks 4-stage 18-minute daily mission accurately', () => {
  const empty = calcDailyMission(null);
  assert.equal(empty.totalSteps, 4);
  assert.equal(empty.completedCount, 0);
  assert.equal(empty.overallPct, 0);
  assert.equal(empty.targetMinutes, 18);
  assert.equal(empty.allDone, false);
  assert.equal(empty.nextStep?.id, 'read');

  const partial = calcDailyMission({read: 8, speak: 2, words: 3, quiz: 0});
  assert.equal(partial.completedCount, 1);
  assert.equal(partial.steps[0].done, true);
  assert.equal(partial.steps[1].done, false);
  assert.equal(partial.nextStep?.id, 'speak');
  assert.ok(partial.overallPct > 40 && partial.overallPct < 70);

  const done = calcDailyMission({read: 12, speak: 5, words: 8, quiz: 15});
  assert.equal(done.completedCount, 4);
  assert.equal(done.overallPct, 100);
  assert.equal(done.allDone, true);
  assert.equal(done.nextStep, null);

  assert.equal(formatStudyDuration(0), '00:00');
  assert.equal(formatStudyDuration(65), '01:05');
  assert.equal(formatStudyDuration(1080), '18:00');
});

test('expanded quiz bank has 622 valid unique questions across u1-u6', () => {
  const dbPath = path.resolve(process.cwd(), 'src/data/db.json');
  const rawDb = JSON.parse(fs.readFileSync(dbPath, 'utf8')) as {
    listeningBank: QuizQuestion[];
    writtenBank: QuizQuestion[];
    readingBank: QuizQuestion[];
  };
  const all: QuizQuestion[] = [
    ...rawDb.listeningBank,
    ...EXTRA_LISTENING_BANK,
    ...rawDb.writtenBank,
    ...EXTRA_WRITTEN_BANK,
    ...rawDb.readingBank,
    ...EXTRA_READING_BANK,
  ];
  assert.equal(all.length, 622);

  const seenIds = new Set<string>();
  const validUnits = new Set(['u1', 'u2', 'u3', 'u4', 'u5', 'u6']);
  for (const q of all) {
    assert.ok(q.id && !seenIds.has(q.id), `Duplicate or empty question id: ${q.id}`);
    seenIds.add(q.id);
    assert.ok(validUnits.has(q.u), `Invalid unit ${q.u} on ${q.id}`);
    assert.ok(q.q && q.q.trim().length > 0, `Empty question prompt on ${q.id}`);
    assert.ok(q.exp && q.exp.trim().length > 0, `Empty explanation on ${q.id}`);
    if (q.input) {
      assert.ok(q.ansText && q.ansText.trim().length > 0, `Missing ansText on ${q.id}`);
    } else {
      assert.ok(Array.isArray(q.opts) && q.opts.length >= 2, `Missing opts on ${q.id}`);
      assert.ok(
        typeof q.ans === 'number' && q.ans >= 0 && q.ans < q.opts.length,
        `Invalid ans index on ${q.id}`,
      );
    }
  }
});


