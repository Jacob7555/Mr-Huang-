import type {DailyLog, QuizQuestion} from '../types/learning';

export function getTodayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calcDayStars(log?: DailyLog | null): number {
  if (!log) return 0;
  const rPts = (log.read || 0) >= 10 ? 3 : (log.read || 0) >= 5 ? 2 : (log.read || 0) >= 1 ? 1 : 0;
  const sPts = (log.speak || 0) >= 3 ? 3 : (log.speak || 0) >= 2 ? 2 : (log.speak || 0) >= 1 ? 1 : 0;
  const wPts = (log.words || 0) >= 5 ? 3 : (log.words || 0) >= 3 ? 2 : (log.words || 0) >= 1 ? 1 : 0;
  const qPts = (log.quiz || 0) >= 10 ? 3 : (log.quiz || 0) >= 5 ? 2 : (log.quiz || 0) >= 1 ? 1 : 0;
  return rPts + sPts + wPts + qPts;
}

export function calcItemStars(value: number, tier1: number, tier2: number, tier3: number): number {
  if (value >= tier3) return 3;
  if (value >= tier2) return 2;
  if (value >= tier1) return 1;
  return 0;
}

export interface WeekDateInfo {
  key: string;
  name: string;
  shortDate: string;
  isToday: boolean;
}

export function getCurrentWeekDates(now: Date = new Date()): WeekDateInfo[] {
  const todayKey = getTodayKey(now);
  const day = now.getDay(); // 0=Sun, 1=Mon..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);
  const names = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const arr: WeekDateInfo[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
    const key = getTodayKey(d);
    const shortDate = `${d.getMonth() + 1}/${d.getDate()}`;
    arr.push({key, name: names[i], shortDate, isToday: key === todayKey});
  }
  return arr;
}

export function normalizeForTts(text: string): string {
  return String(text || '')
    .replace(/[↗↘]/g, '')
    .replace(/_{2,}/g, ' blank ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isWordOrPhrase(text: string): boolean {
  const cleaned = normalizeForTts(text);
  if (!cleaned) return false;
  if (/[.!?。！？]/.test(cleaned)) return false;
  const words = cleaned.split(/\s+/).filter(Boolean);
  return words.length > 0 && words.length <= 4;
}

export function splitIntoSentences(text: string): string[] {
  const cleaned = normalizeForTts(text);
  if (!cleaned) return [];
  const matches = cleaned.match(/[^.!?]+[.!?]*/g);
  if (!matches) return [cleaned];
  return matches.map((s) => s.trim()).filter(Boolean);
}

export function normalizeAnswerText(val: string): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/['’`]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/[.!?]+$/g, '');
}

export function isQuestionRight(
  q: QuizQuestion,
  userAnswer: string | number | undefined,
): boolean {
  if (userAnswer === undefined || userAnswer === null || userAnswer === '') return false;
  if (q.input) {
    const expected = normalizeAnswerText(q.ansText || '');
    const actual = normalizeAnswerText(String(userAnswer));
    if (!expected) return false;
    return actual === expected;
  }
  return Number(userAnswer) === Number(q.ans);
}

export function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = (seed >>> 0) || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function filterQuizQuestions(
  bank: QuizQuestion[],
  unitFilter: string,
  typeFilter: string,
  count: number,
  seed: number,
): QuizQuestion[] {
  const filtered = bank.filter((q) => {
    if (unitFilter !== 'all' && q.u !== unitFilter) return false;
    if (typeFilter !== 'all' && q.type !== typeFilter) return false;
    return true;
  });
  const shuffled = seededShuffle(filtered, seed);
  if (count <= 0 || count >= shuffled.length) return shuffled;
  return shuffled.slice(0, count);
}

export interface TextSegment {
  text: string;
  isEnglish: boolean;
}

/**
 * Splits mixed Chinese/English explanation text into safe clickable segments
 * without using innerHTML.
 */
export function tokenizeEnglishForLinks(text: string): TextSegment[] {
  const re = /([A-Za-z][A-Za-z'’\-]*(?:\s+[A-Za-z][A-Za-z'’\-]*)*)/g;
  const parts: TextSegment[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push({text: text.slice(lastIdx, match.index), isEnglish: false});
    }
    const phrase = match[1];
    // Skip single stray letters unless "I" or "a"
    const isClickable = phrase.length > 1 || phrase === 'I' || phrase === 'a';
    parts.push({text: phrase, isEnglish: isClickable});
    lastIdx = match.index + phrase.length;
  }
  if (lastIdx < text.length) {
    parts.push({text: text.slice(lastIdx), isEnglish: false});
  }
  return parts;
}

export interface HighlightPart {
  text: string;
  highlight: boolean;
}

export function highlightPhonicsParts(word: string, hl: string): HighlightPart[] {
  if (!hl) return [{text: word, highlight: false}];
  const lower = word.toLowerCase();
  const target = hl.toLowerCase();
  const parts: HighlightPart[] = [];
  let idx = 0;
  while (idx < word.length) {
    const found = lower.indexOf(target, idx);
    if (found === -1) {
      parts.push({text: word.slice(idx), highlight: false});
      break;
    }
    if (found > idx) {
      parts.push({text: word.slice(idx, found), highlight: false});
    }
    parts.push({text: word.slice(found, found + hl.length), highlight: true});
    idx = found + hl.length;
  }
  return parts;
}

const PHONICS_RULES: Array<{pattern: RegExp; tip: string}> = [
  {pattern: /ch/i, tip: '注意 ch 组合常发 /tʃ/（如 teacher, chair, lunch）。'},
  {pattern: /sh/i, tip: '注意 sh 组合常发 /ʃ/（如 English, she, shop）。'},
  {pattern: /ck/i, tip: '注意 ck 组合合发清辅音 /k/（如 duck, black, sock）。'},
  {pattern: /ph/i, tip: '注意 ph 组合常发 /f/（如 phone, photo, elephant）。'},
  {pattern: /th/i, tip: '注意 th 咬舌发音：清音 /θ/（thin, three）或浊音 /ð/（this, that, the）。'},
  {pattern: /wh/i, tip: '注意 wh 在 o 前常发 /h/（who），其余多发 /w/（what, where, white）。'},
  {pattern: /ee|ea/i, tip: '注意 ee/ea 常发长元音 /iː/，口型扁平拉长。'},
  {pattern: /oo/i, tip: '注意 oo 常发 /uː/（cool, food）或 /ʊ/（book, cook, good）。'},
  {pattern: /ar/i, tip: '注意 ar 常发长音 /ɑː/（如 park, farmer, car）。'},
  {pattern: /or/i, tip: '注意 or 在重读音节常发 /ɔː/，词尾多轻读为 /ə/（如 doctor）。'},
  {pattern: /er$/i, tip: '注意词尾 er 常轻读为 /ə/（如 worker, teacher, farmer）。'},
  {pattern: /ing$/i, tip: '注意词尾 ing 发后鼻音 /ɪŋ/，不要漏掉鼻音。'},
];

export function getPhonicsTip(text: string): string {
  for (const rule of PHONICS_RULES) {
    if (rule.pattern.test(text)) return rule.tip;
  }
  return '注意元音饱满、辅音尾音清晰，重读关键词更有节奏感。';
}

export function formatRelativeSyncTime(ts: number | null): string {
  if (!ts) return '尚未同步';
  const diff = Math.max(0, Date.now() - ts);
  if (diff < 60_000) return '刚刚同步';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前同步`;
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `今天 ${hh}:${mm} 同步`;
}

/**
 * Builds authentic Chinese English classroom rising (↗) + falling (↘) pair strings
 * so both domestic neural TTS and local speechSynthesis render a natural upward then downward inflection.
 */
export function buildIntonationPair(text: string): {rising: string; falling: string} {
  const cleaned = normalizeForTts(text).replace(/[.!?]+$/g, '').trim();
  if (!cleaned) return {rising: '', falling: ''};
  return {
    rising: `${cleaned}?`,
    falling: `${cleaned}.`,
  };
}

export function isDayActive(log?: DailyLog | null): boolean {
  if (!log) return false;
  return (log.read || 0) + (log.speak || 0) + (log.words || 0) + (log.quiz || 0) > 0;
}

export interface CheckinStreakInfo {
  streakDays: number;
  totalCheckinDays: number;
  checkedInToday: boolean;
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function calcCheckinStreak(
  dailyLogs: Record<string, DailyLog>,
  todayKey: string = getTodayKey(),
): CheckinStreakInfo {
  const activeKeys = Object.entries(dailyLogs)
    .filter(([, log]) => isDayActive(log))
    .map(([k]) => k);
  const activeSet = new Set(activeKeys);
  const checkedInToday = activeSet.has(todayKey);

  let streakDays = 0;
  const cursor = parseDateKey(todayKey);
  if (!checkedInToday) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeSet.has(getTodayKey(cursor))) {
    streakDays++;
    cursor.setDate(cursor.getDate() - 1);
    if (streakDays > 3650) break;
  }

  return {
    streakDays,
    totalCheckinDays: activeSet.size,
    checkedInToday,
  };
}

export interface DailyQuote {
  en: string;
  cn: string;
}

export const DAILY_QUOTES: DailyQuote[] = [
  {en: 'Practice makes perfect!', cn: '熟能生巧，每天进步一点点！'},
  {en: 'Small steps every day lead to big dreams.', cn: '每天一小步，成就大梦想。'},
  {en: 'Read aloud, speak with confidence!', cn: '大声朗读，自信开口说英语！'},
  {en: 'A good beginning is half done.', cn: '良好的开端是成功的一半。'},
  {en: 'Keep going, you are doing great!', cn: '坚持打卡，你真的很棒！'},
  {en: 'Every word you learn opens a new window.', cn: '每学会一个单词，就推开一扇新窗。'},
];

export function getDailyQuote(dateKey: string, offset = 0): DailyQuote {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const idx = ((hash + offset) % DAILY_QUOTES.length + DAILY_QUOTES.length) % DAILY_QUOTES.length;
  return DAILY_QUOTES[idx];
}

export function formatChineseDateLabel(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 · ${weekdays[d.getDay()]}`;
}

export function formatWeChatCheckinText(params: {
  dateKey: string;
  studentClass: string;
  studentName: string;
  log: DailyLog;
  streak: CheckinStreakInfo;
  totalStars: number;
}): string {
  const {dateKey, studentClass, studentName, log, streak, totalStars} = params;
  const dayStars = calcDayStars(log);
  const who = [studentClass, studentName].filter(Boolean).join(' ') || '仙涌小学同学';
  const streakLine =
    streak.streakDays > 0
      ? `已连续坚持打卡 ${streak.streakDays} 天（累计 ${streak.totalCheckinDays} 天）`
      : '今日开启英语打卡之旅';
  return [
    `【仙涌小学 · 四年级上册英语打卡】`,
    `日期：${formatChineseDateLabel(dateKey)}`,
    `学生：${who}`,
    `坚持：${streakLine}`,
    `今日完成：课本点读 ${log.read} 次｜口语跟读 ${log.speak} 句｜单词训练 ${log.words} 次｜专项题库 ${log.quiz} 题`,
    `今日获星：${dayStars}/12 ★（累计 ${totalStars} ★）`,
  ].join('\n');
}

export const DAILY_MISSION_TARGET_MINUTES = 18;

export interface DailyMissionStep {
  id: 'read' | 'speak' | 'words' | 'quiz';
  tab: 'read' | 'speak' | 'train' | 'quiz';
  stepNumber: number;
  title: string;
  shortLabel: string;
  unitLabel: string;
  minutes: number;
  current: number;
  target: number;
  done: boolean;
  pct: number;
}

export interface DailyMissionSummary {
  steps: DailyMissionStep[];
  completedCount: number;
  totalSteps: number;
  overallPct: number;
  estimatedMinutesDone: number;
  targetMinutes: number;
  allDone: boolean;
  nextStep: DailyMissionStep | null;
}

const DAILY_MISSION_BLUEPRINT: Array<{
  id: DailyMissionStep['id'];
  tab: DailyMissionStep['tab'];
  stepNumber: number;
  title: string;
  shortLabel: string;
  unitLabel: string;
  minutes: number;
  target: number;
}> = [
  {
    id: 'read',
    tab: 'read',
    stepNumber: 1,
    title: '课本听读热身',
    shortLabel: '听读',
    unitLabel: '次',
    minutes: 4,
    target: 8,
  },
  {
    id: 'speak',
    tab: 'speak',
    stepNumber: 2,
    title: '口语大声跟读',
    shortLabel: '跟读',
    unitLabel: '句',
    minutes: 4,
    target: 3,
  },
  {
    id: 'words',
    tab: 'train',
    stepNumber: 3,
    title: '趣味单词闯关',
    shortLabel: '单词',
    unitLabel: '次',
    minutes: 5,
    target: 6,
  },
  {
    id: 'quiz',
    tab: 'quiz',
    stepNumber: 4,
    title: '专项题库小测',
    shortLabel: '小测',
    unitLabel: '题',
    minutes: 5,
    target: 10,
  },
];

export function calcDailyMission(log?: DailyLog | null): DailyMissionSummary {
  const safe = log || {read: 0, speak: 0, words: 0, quiz: 0};
  const steps: DailyMissionStep[] = DAILY_MISSION_BLUEPRINT.map((spec) => {
    const raw = Math.max(0, Number(safe[spec.id] || 0));
    const clamped = Math.min(raw, spec.target);
    const pct = Math.round((clamped / spec.target) * 100);
    return {
      ...spec,
      current: raw,
      done: raw >= spec.target,
      pct,
    };
  });

  const completedCount = steps.filter((s) => s.done).length;
  const totalMinutes = steps.reduce((acc, s) => acc + s.minutes, 0);
  const weightedMinutesDone = steps.reduce(
    (acc, s) => acc + (Math.min(s.current, s.target) / s.target) * s.minutes,
    0,
  );
  const overallPct = Math.round((weightedMinutesDone / totalMinutes) * 100);
  const nextStep = steps.find((s) => !s.done) || null;

  return {
    steps,
    completedCount,
    totalSteps: steps.length,
    overallPct,
    estimatedMinutesDone: Math.round(weightedMinutesDone),
    targetMinutes: totalMinutes,
    allDone: completedCount === steps.length,
    nextStep,
  };
}

export function formatStudyDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}


