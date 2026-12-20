import {useEffect, useState} from 'react';
import {getTodayKey} from '../utils/learningLogic';

const STORAGE_KEY = 'xy_pep4a_study_time_v1';

interface StoredStudyTime {
  dateKey: string;
  seconds: number;
}

function readTodaySeconds(): number {
  const todayKey = getTodayKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as StoredStudyTime;
    if (parsed && parsed.dateKey === todayKey && typeof parsed.seconds === 'number') {
      return Math.max(0, Math.floor(parsed.seconds));
    }
  } catch {
    // Ignore storage read issues in private mode
  }
  return 0;
}

function writeTodaySeconds(dateKey: string, seconds: number): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({dateKey, seconds}));
  } catch {
    // Ignore storage quota issues
  }
}

/**
 * Tracks active visible learning seconds for the current calendar day.
 * Pauses automatically when the tab/app is backgrounded.
 */
export function useDailyStudyTimer(): number {
  const [seconds, setSeconds] = useState<number>(() => readTodaySeconds());

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const todayKey = getTodayKey();
      setSeconds((prev) => {
        const next = prev + 1;
        if (next % 5 === 0) {
          writeTodaySeconds(todayKey, next);
        }
        return next;
      });
    }, 1000);

    const handleVisibilityOrUnload = () => {
      const todayKey = getTodayKey();
      setSeconds((curr) => {
        writeTodaySeconds(todayKey, curr);
        return curr;
      });
    };

    document.addEventListener('visibilitychange', handleVisibilityOrUnload);
    window.addEventListener('beforeunload', handleVisibilityOrUnload);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibilityOrUnload);
      window.removeEventListener('beforeunload', handleVisibilityOrUnload);
    };
  }, []);

  return seconds;
}
