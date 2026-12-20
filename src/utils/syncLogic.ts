import type {DailyLog, SavedProgress, TrackScore} from '../types/learning';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SYNC_CODE_RE = /^[A-Z0-9-]{4,24}$/;
const SAFE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function createEmptyProgress(): SavedProgress {
  return {
    version: 1,
    studentClass: '',
    studentName: '',
    stars: 0,
    practicedWords: [],
    practicedLines: [],
    wrongIds: [],
    resolvedWrongIds: [],
    trackScores: {},
    dailyLogs: {},
    updatedAt: 0,
  };
}

export function normalizeSyncCode(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

export function validateSyncCode(raw: string): boolean {
  const code = normalizeSyncCode(raw);
  return SYNC_CODE_RE.test(code) && !FORBIDDEN_KEYS.has(code.toLowerCase());
}

export function generateSyncCode(randomFn: () => number = Math.random): string {
  const part = (len: number) => {
    let out = '';
    for (let i = 0; i < len; i++) {
      const idx = Math.floor(randomFn() * SAFE_ALPHABET.length) % SAFE_ALPHABET.length;
      out += SAFE_ALPHABET[idx];
    }
    return out;
  };
  return `XY-${part(4)}-${part(4)}`;
}

function clampNonNegInt(val: unknown, max = 100000): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.floor(val) : 0;
  return Math.max(0, Math.min(max, n));
}

function sanitizeString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeStringArray(val: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of val) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().slice(0, maxLen);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function sanitizeProgress(input: unknown): SavedProgress {
  const base = createEmptyProgress();
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return base;
  }
  const obj = input as Record<string, unknown>;
  base.studentClass = sanitizeString(obj.studentClass, 32);
  base.studentName = sanitizeString(obj.studentName, 32);
  base.stars = clampNonNegInt(obj.stars, 1000000);
  base.practicedWords = sanitizeStringArray(obj.practicedWords, 500, 100);
  base.practicedLines = sanitizeStringArray(obj.practicedLines, 2000, 240);
  base.wrongIds = sanitizeStringArray(obj.wrongIds, 1000, 40);
  base.resolvedWrongIds = sanitizeStringArray(obj.resolvedWrongIds, 1000, 40);
  base.updatedAt = clampNonNegInt(obj.updatedAt, Number.MAX_SAFE_INTEGER);

  if (obj.trackScores && typeof obj.trackScores === 'object' && !Array.isArray(obj.trackScores)) {
    const allowedTracks = ['listening', 'written', 'reading', 'wrong'];
    const rawTracks = obj.trackScores as Record<string, unknown>;
    for (const k of allowedTracks) {
      const entry = rawTracks[k];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const e = entry as Record<string, unknown>;
      base.trackScores[k] = {
        best: clampNonNegInt(e.best, 500),
        total: clampNonNegInt(e.total, 500),
        attempts: clampNonNegInt(e.attempts, 10000),
        lastAt: clampNonNegInt(e.lastAt, Number.MAX_SAFE_INTEGER),
      };
    }
  }

  if (obj.dailyLogs && typeof obj.dailyLogs === 'object' && !Array.isArray(obj.dailyLogs)) {
    const rawLogs = obj.dailyLogs as Record<string, unknown>;
    const dateKeys = Object.keys(rawLogs)
      .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && !FORBIDDEN_KEYS.has(k))
      .slice(-400);
    for (const dk of dateKeys) {
      const entry = rawLogs[dk];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const e = entry as Record<string, unknown>;
      base.dailyLogs[dk] = {
        read: clampNonNegInt(e.read, 10000),
        speak: clampNonNegInt(e.speak, 10000),
        words: clampNonNegInt(e.words, 10000),
        quiz: clampNonNegInt(e.quiz, 10000),
      };
    }
  }

  return base;
}

/**
 * Deterministic, conflict-free merge of two SavedProgress snapshots.
 * Safe for bidirectional offline/online syncing across multiple devices.
 */
export function mergeProgress(localRaw: SavedProgress, remoteRaw: SavedProgress): SavedProgress {
  const local = sanitizeProgress(localRaw);
  const remote = sanitizeProgress(remoteRaw);
  const newer = local.updatedAt >= remote.updatedAt ? local : remote;
  const older = local.updatedAt >= remote.updatedAt ? remote : local;

  const practicedWords = Array.from(
    new Set([...local.practicedWords, ...remote.practicedWords]),
  ).sort();
  const practicedLines = Array.from(
    new Set([...local.practicedLines, ...remote.practicedLines]),
  ).sort();

  const resolvedSet = new Set([...local.resolvedWrongIds, ...remote.resolvedWrongIds]);
  // If the strictly newer snapshot still has a question in wrongIds, keep it active
  // (student got it wrong again after resolving earlier).
  const newerWrongSet = new Set(newer.wrongIds);
  const olderWrongSet = new Set(older.wrongIds);
  const mergedWrongSet = new Set<string>();
  for (const id of newerWrongSet) {
    mergedWrongSet.add(id);
    resolvedSet.delete(id);
  }
  for (const id of olderWrongSet) {
    if (!resolvedSet.has(id)) {
      mergedWrongSet.add(id);
    }
  }

  const trackScores: Record<string, TrackScore> = {};
  const allTracks = new Set([
    ...Object.keys(local.trackScores),
    ...Object.keys(remote.trackScores),
  ]);
  for (const t of allTracks) {
    const a = local.trackScores[t];
    const b = remote.trackScores[t];
    if (a && b) {
      const aRatio = a.total > 0 ? a.best / a.total : 0;
      const bRatio = b.total > 0 ? b.best / b.total : 0;
      const bestEntry =
        aRatio > bRatio || (aRatio === bRatio && a.best >= b.best) ? a : b;
      trackScores[t] = {
        best: bestEntry.best,
        total: bestEntry.total,
        attempts: Math.max(a.attempts, b.attempts),
        lastAt: Math.max(a.lastAt, b.lastAt),
      };
    } else if (a || b) {
      trackScores[t] = {...(a || b)};
    }
  }

  const dailyLogs: Record<string, DailyLog> = {};
  const allDates = new Set([...Object.keys(local.dailyLogs), ...Object.keys(remote.dailyLogs)]);
  for (const d of allDates) {
    const a = local.dailyLogs[d];
    const b = remote.dailyLogs[d];
    dailyLogs[d] = {
      read: Math.max(a?.read || 0, b?.read || 0),
      speak: Math.max(a?.speak || 0, b?.speak || 0),
      words: Math.max(a?.words || 0, b?.words || 0),
      quiz: Math.max(a?.quiz || 0, b?.quiz || 0),
    };
  }

  return {
    version: 1,
    studentClass: newer.studentClass || older.studentClass,
    studentName: newer.studentName || older.studentName,
    stars: Math.max(local.stars, remote.stars),
    practicedWords,
    practicedLines,
    wrongIds: Array.from(mergedWrongSet).sort(),
    resolvedWrongIds: Array.from(resolvedSet).sort(),
    trackScores,
    dailyLogs,
    updatedAt: Math.max(local.updatedAt, remote.updatedAt),
  };
}
