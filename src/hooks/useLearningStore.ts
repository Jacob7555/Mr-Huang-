import {useCallback, useEffect, useRef, useState} from 'react';
import type {DailyLog, QuizTrack, SavedProgress, SyncState} from '../types/learning';
import {getTodayKey} from '../utils/learningLogic';
import {
  createEmptyProgress,
  mergeProgress,
  normalizeSyncCode,
  sanitizeProgress,
  validateSyncCode,
} from '../utils/syncLogic';

const STORAGE_KEY = 'xy_pep4a_progress_v1';
const SYNC_META_KEY = 'xy_pep4a_sync_meta_v1';

interface StoredSyncMeta {
  code: string;
  lastSyncedAt: number | null;
  pending: boolean;
}

function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyProgress();
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return createEmptyProgress();
  }
}

function loadSyncMeta(): StoredSyncMeta {
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    if (!raw) return {code: '', lastSyncedAt: null, pending: false};
    const parsed = JSON.parse(raw) as Partial<StoredSyncMeta>;
    return {
      code: typeof parsed.code === 'string' && validateSyncCode(parsed.code) ? normalizeSyncCode(parsed.code) : '',
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
      pending: Boolean(parsed.pending),
    };
  } catch {
    return {code: '', lastSyncedAt: null, pending: false};
  }
}

function persistProgress(p: SavedProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore quota errors
  }
}

function persistSyncMeta(m: StoredSyncMeta): void {
  try {
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(m));
  } catch {
    // ignore
  }
}

export function useLearningStore(isOnline: boolean) {
  const [progress, setProgress] = useState<SavedProgress>(loadProgress);
  const [syncState, setSyncState] = useState<SyncState>(() => ({
    ...loadSyncMeta(),
    syncing: false,
    error: null,
  }));

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const syncCodeRef = useRef(syncState.code);
  syncCodeRef.current = syncState.code;

  const updateProgress = useCallback((updater: (prev: SavedProgress) => SavedProgress) => {
    setProgress((prev) => {
      const next = sanitizeProgress(updater(prev));
      next.updatedAt = Date.now();
      persistProgress(next);
      return next;
    });
    if (syncCodeRef.current) {
      setSyncState((prev) => {
        const next = {...prev, pending: true};
        persistSyncMeta({code: next.code, lastSyncedAt: next.lastSyncedAt, pending: true});
        return next;
      });
    }
  }, []);

  const bumpDaily = useCallback(
    (field: keyof DailyLog, delta = 1) => {
      const today = getTodayKey();
      updateProgress((prev) => {
        const cur = prev.dailyLogs[today] || {read: 0, speak: 0, words: 0, quiz: 0};
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [today]: {...cur, [field]: cur[field] + delta},
          },
        };
      });
    },
    [updateProgress],
  );

  const recordRead = useCallback(() => {
    bumpDaily('read', 1);
  }, [bumpDaily]);

  const recordSpeak = useCallback(
    (lineEn: string, earnedStars: number) => {
      const today = getTodayKey();
      const cleaned = lineEn.trim().slice(0, 220);
      updateProgress((prev) => {
        const cur = prev.dailyLogs[today] || {read: 0, speak: 0, words: 0, quiz: 0};
        const practicedLines =
          cleaned && !prev.practicedLines.includes(cleaned)
            ? [...prev.practicedLines, cleaned]
            : prev.practicedLines;
        return {
          ...prev,
          stars: prev.stars + Math.max(0, earnedStars),
          practicedLines,
          dailyLogs: {
            ...prev.dailyLogs,
            [today]: {...cur, speak: cur.speak + 1},
          },
        };
      });
    },
    [updateProgress],
  );

  const recordWord = useCallback(
    (wordEn: string, earnedStars = 1) => {
      const today = getTodayKey();
      const cleaned = wordEn.trim();
      updateProgress((prev) => {
        const cur = prev.dailyLogs[today] || {read: 0, speak: 0, words: 0, quiz: 0};
        const isNew = cleaned && !prev.practicedWords.includes(cleaned);
        return {
          ...prev,
          stars: prev.stars + (isNew ? Math.max(1, earnedStars) : 0),
          practicedWords: isNew ? [...prev.practicedWords, cleaned] : prev.practicedWords,
          dailyLogs: {
            ...prev.dailyLogs,
            [today]: {...cur, words: cur.words + 1},
          },
        };
      });
    },
    [updateProgress],
  );

  const recordQuizResult = useCallback(
    (
      track: QuizTrack,
      correctCount: number,
      totalCount: number,
      wrongQuestionIds: string[],
      rightQuestionIds: string[],
    ) => {
      const today = getTodayKey();
      updateProgress((prev) => {
        const cur = prev.dailyLogs[today] || {read: 0, speak: 0, words: 0, quiz: 0};
        const wrongSet = new Set(prev.wrongIds);
        const resolvedSet = new Set(prev.resolvedWrongIds);
        for (const id of rightQuestionIds) {
          if (wrongSet.has(id)) {
            wrongSet.delete(id);
            resolvedSet.add(id);
          }
        }
        for (const id of wrongQuestionIds) {
          wrongSet.add(id);
          resolvedSet.delete(id);
        }

        const existingTrack = prev.trackScores[track];
        const newRatio = totalCount > 0 ? correctCount / totalCount : 0;
        const oldRatio =
          existingTrack && existingTrack.total > 0 ? existingTrack.best / existingTrack.total : -1;
        const isBetter =
          !existingTrack ||
          newRatio > oldRatio ||
          (newRatio === oldRatio && correctCount >= existingTrack.best);

        const nextTrack = {
          best: isBetter ? correctCount : existingTrack.best,
          total: isBetter ? totalCount : existingTrack.total,
          attempts: (existingTrack?.attempts || 0) + 1,
          lastAt: Date.now(),
        };

        return {
          ...prev,
          stars: prev.stars + correctCount,
          wrongIds: Array.from(wrongSet),
          resolvedWrongIds: Array.from(resolvedSet),
          trackScores: {
            ...prev.trackScores,
            [track]: nextTrack,
          },
          dailyLogs: {
            ...prev.dailyLogs,
            [today]: {...cur, quiz: cur.quiz + totalCount},
          },
        };
      });
    },
    [updateProgress],
  );

  const setStudentInfo = useCallback(
    (studentClass: string, studentName: string) => {
      updateProgress((prev) => ({
        ...prev,
        studentClass: studentClass.slice(0, 32),
        studentName: studentName.slice(0, 32),
      }));
    },
    [updateProgress],
  );

  const resetProgress = useCallback(() => {
    const empty = createEmptyProgress();
    empty.updatedAt = Date.now();
    persistProgress(empty);
    setProgress(empty);
    if (syncCodeRef.current) {
      setSyncState((prev) => {
        const next = {...prev, pending: true};
        persistSyncMeta({code: next.code, lastSyncedAt: next.lastSyncedAt, pending: true});
        return next;
      });
    }
  }, []);

  const importProgressJson = useCallback((rawJson: string): {ok: boolean; error?: string} => {
    try {
      const parsed = JSON.parse(rawJson);
      const clean = sanitizeProgress(parsed);
      setProgress((prev) => {
        const merged = mergeProgress(prev, clean);
        merged.updatedAt = Date.now();
        persistProgress(merged);
        return merged;
      });
      return {ok: true};
    } catch {
      return {ok: false, error: 'JSON 文件格式不正确，无法导入。'};
    }
  }, []);

  const syncNow = useCallback(
    async (explicitCode?: string): Promise<{ok: boolean; message: string}> => {
      const code = normalizeSyncCode(explicitCode ?? syncCodeRef.current);
      if (!validateSyncCode(code)) {
        return {ok: false, message: '请输入 4–24 位有效同步码（字母、数字或连字符）。'};
      }
      if (!isOnline) {
        setSyncState((prev) => ({
          ...prev,
          code,
          pending: true,
          error: '当前处于离线状态，联网后将自动同步。',
        }));
        persistSyncMeta({code, lastSyncedAt: syncState.lastSyncedAt, pending: true});
        return {ok: false, message: '当前处于离线状态，已暂存本地，联网后自动同步。'};
      }

      setSyncState((prev) => ({...prev, code, syncing: true, error: null}));
      try {
        const res = await fetch(`/api/sync/${encodeURIComponent(code)}`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({progress: progressRef.current}),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          progress?: SavedProgress;
          serverUpdatedAt?: number;
          error?: string;
        };
        if (!res.ok || !data.progress) {
          const msg = data.error || '同步失败，请稍后重试。';
          setSyncState((prev) => ({...prev, syncing: false, error: msg}));
          return {ok: false, message: msg};
        }
        const merged = sanitizeProgress(data.progress);
        persistProgress(merged);
        setProgress(merged);
        const now = data.serverUpdatedAt || Date.now();
        persistSyncMeta({code, lastSyncedAt: now, pending: false});
        setSyncState({code, lastSyncedAt: now, pending: false, syncing: false, error: null});
        return {ok: true, message: '云端同步完成，多端进度已合并。'};
      } catch {
        const msg = '无法连接同步服务器，请检查网络后重试。';
        setSyncState((prev) => ({...prev, syncing: false, error: msg}));
        return {ok: false, message: msg};
      }
    },
    [isOnline, syncState.lastSyncedAt],
  );

  const unbindSyncCode = useCallback(() => {
    persistSyncMeta({code: '', lastSyncedAt: null, pending: false});
    setSyncState({code: '', lastSyncedAt: null, pending: false, syncing: false, error: null});
  }, []);

  // Auto-flush pending changes when returning online
  useEffect(() => {
    if (isOnline && syncState.code && syncState.pending && !syncState.syncing) {
      const t = setTimeout(() => {
        void syncNow(syncState.code);
      }, 1500);
      return () => clearTimeout(t);
    }
  }, [isOnline, syncState.code, syncState.pending, syncState.syncing, syncNow]);

  return {
    progress,
    syncState,
    recordRead,
    recordSpeak,
    recordWord,
    recordQuizResult,
    setStudentInfo,
    resetProgress,
    importProgressJson,
    syncNow,
    unbindSyncCode,
  };
}
