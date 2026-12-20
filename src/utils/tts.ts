import {
  buildIntonationPair,
  isWordOrPhrase,
  normalizeForTts,
  splitIntoSentences,
} from './learningLogic';

export type VoiceAccent = 'us' | 'uk';

export interface TtsPlaybackStatus {
  playing: boolean;
  text: string;
  phase: 'rising' | 'falling' | 'sentence' | 'idle';
}

type TtsListener = (status: TtsPlaybackStatus) => void;

let currentAudio: HTMLAudioElement | null = null;
let currentSessionId = 0;
let activeTimer: ReturnType<typeof setTimeout> | null = null;
let globalRate = 0.9;
let globalAccent: VoiceAccent = 'us';

const audioCache = new Map<string, HTMLAudioElement>();
const listeners = new Set<TtsListener>();

function emitStatus(status: TtsPlaybackStatus): void {
  for (const fn of listeners) {
    try {
      fn(status);
    } catch {
      // ignore listener errors
    }
  }
}

export function subscribeTtsStatus(fn: TtsListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function setTtsRate(rate: number): void {
  globalRate = Math.max(0.65, Math.min(1.25, rate));
}

export function getTtsRate(): number {
  return globalRate;
}

export function setTtsAccent(accent: VoiceAccent): void {
  globalAccent = accent;
}

export function getTtsAccent(): VoiceAccent {
  return globalAccent;
}

export function stopAllSpeech(): void {
  currentSessionId++;
  if (activeTimer) {
    clearTimeout(activeTimer);
    activeTimer = null;
  }
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // ignore
    }
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  emitStatus({playing: false, text: '', phase: 'idle'});
}

function sleep(ms: number, sessionId: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (sessionId !== currentSessionId) {
      resolve(false);
      return;
    }
    activeTimer = setTimeout(() => {
      activeTimer = null;
      resolve(sessionId === currentSessionId);
    }, ms);
  });
}

function pickEnglishVoice(accent: VoiceAccent): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const preferred =
    accent === 'uk'
      ? [
          /Microsoft Sonia/i,
          /Microsoft Libby/i,
          /Daniel/i,
          /Serena/i,
          /Google UK English Female/i,
          /en-GB/i,
          /en-US/i,
          /^en/i,
        ]
      : [
          /Microsoft Aria/i,
          /Microsoft Jenny/i,
          /Samantha/i,
          /Tingting/i,
          /Google US English/i,
          /en-US/i,
          /en-GB/i,
          /^en/i,
        ];
  for (const re of preferred) {
    const v = voices.find((item) => re.test(item.name) || re.test(item.lang));
    if (v) return v;
  }
  return voices.find((v) => /^en/i.test(v.lang)) || voices[0];
}

function speakWithSynthesis(
  text: string,
  sessionId: number,
  options?: {rate?: number; pitch?: number},
): Promise<boolean> {
  return new Promise((resolve) => {
    if (
      sessionId !== currentSessionId ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      resolve(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = globalAccent === 'uk' ? 'en-GB' : 'en-US';
      utter.rate = options?.rate ?? globalRate;
      utter.pitch = options?.pitch ?? 1.0;
      const voice = pickEnglishVoice(globalAccent);
      if (voice) utter.voice = voice;

      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        resolve(ok && sessionId === currentSessionId);
      };

      utter.onend = () => finish(true);
      utter.onerror = () => finish(false);
      setTimeout(() => finish(true), Math.max(4000, text.length * 165));
      window.speechSynthesis.speak(utter);
    } catch {
      resolve(false);
    }
  });
}

/**
 * Domestic Chinese TTS endpoints (accessible inside Mainland China without VPN).
 * - For rising/falling word pairs & natural sentences, Baidu TTS respects `?` (rising) and `.` (falling)
 *   genuinely like a Chinese textbook audio recording.
 * - Youdao Dict Voice serves crisp studio US (type=2) / UK (type=1) pronunciations.
 */
function getDomesticTtsUrls(text: string, preferBaidu: boolean): string[] {
  const encoded = encodeURIComponent(text);
  const spd = globalRate < 0.82 ? 2 : globalRate > 0.98 ? 4 : 3;
  const baiduLan = globalAccent === 'uk' ? 'uk' : 'en';
  const youdaoType = globalAccent === 'uk' ? 1 : 2;
  const baidu = `https://fanyi.baidu.com/gettts?lan=${baiduLan}&text=${encoded}&spd=${spd}&source=web`;
  const youdao = `https://dict.youdao.com/dictvoice?audio=${encoded}&type=${youdaoType}`;
  return preferBaidu ? [baidu, youdao] : [youdao, baidu];
}

function playAudioUrl(url: string, sessionId: number, playbackRate: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (sessionId !== currentSessionId || typeof Audio === 'undefined') {
      resolve(false);
      return;
    }
    const audio = audioCache.get(url) || new Audio(url);
    audio.playbackRate = Math.max(0.75, Math.min(1.2, playbackRate));
    try {
      audio.currentTime = 0;
    } catch {
      // ignore before metadata
    }
    currentAudio = audio;

    let started = false;
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(watchdog);
      audio.onplaying = null;
      audio.onended = null;
      audio.onerror = null;
      if (currentAudio === audio) currentAudio = null;
      if (ok && audioCache.size < 120) {
        audioCache.set(url, audio);
      }
      resolve(ok && sessionId === currentSessionId);
    };

    const watchdog = setTimeout(() => {
      if (!started) {
        try {
          audio.pause();
        } catch {
          // ignore
        }
        finish(false);
      }
    }, 1700);

    audio.onplaying = () => {
      started = true;
    };
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);

    audio.play().catch(() => finish(false));
  });
}

async function speakSingleChunk(
  text: string,
  sessionId: number,
  options?: {rate?: number; pitch?: number; preferBaidu?: boolean},
): Promise<boolean> {
  const trimmed = text.trim();
  if (!trimmed || sessionId !== currentSessionId) return false;
  const rate = options?.rate ?? globalRate;
  const isOnline = typeof navigator === 'undefined' ? false : navigator.onLine;

  if (isOnline && trimmed.length <= 180) {
    // Keep playbackRate close to 1.0 when Baidu already handles spd, only gently adjust Youdao
    const urls = getDomesticTtsUrls(trimmed, Boolean(options?.preferBaidu));
    for (const url of urls) {
      if (sessionId !== currentSessionId) return false;
      const isBaidu = url.includes('fanyi.baidu.com');
      const ok = await playAudioUrl(url, sessionId, isBaidu ? 1.0 : rate);
      if (ok) return true;
      if (sessionId !== currentSessionId) return false;
    }
  }
  return speakWithSynthesis(trimmed, sessionId, options);
}

/**
 * Natural Chinese elementary English classroom pronunciation:
 * - Words & short phrases (<=4 words, no terminal punctuation):
 *   1st read with natural RISING tone (升调 ↗ via `?` inflection),
 *   380ms classroom pause,
 *   2nd read with natural FALLING tone (降调 ↘ via `.` inflection).
 * - Sentences: preserves natural punctuation (`?` / `!` / `.`) and splits cleanly with pauses.
 */
export async function speakEnglish(
  text: string,
  options?: {doubleIfWord?: boolean; rate?: number; tone?: string; onEnd?: () => void},
): Promise<void> {
  stopAllSpeech();
  const sessionId = currentSessionId;
  const cleaned = normalizeForTts(text);
  if (!cleaned) {
    options?.onEnd?.();
    return;
  }

  const rate = options?.rate ?? globalRate;
  const shouldDouble = options?.doubleIfWord !== false && isWordOrPhrase(cleaned);

  if (shouldDouble) {
    const {rising, falling} = buildIntonationPair(cleaned);
    emitStatus({playing: true, text: cleaned, phase: 'rising'});
    // Prefer Baidu first for rising `?` inflection (natural upward tone contour), fallback to Youdao/local
    const ok1 = await speakSingleChunk(rising, sessionId, {
      rate: Math.max(0.75, rate * 0.96),
      pitch: 1.09,
      preferBaidu: true,
    });
    if (!ok1 || sessionId !== currentSessionId) {
      if (sessionId === currentSessionId) emitStatus({playing: false, text: '', phase: 'idle'});
      return;
    }
    const waited = await sleep(380, sessionId);
    if (!waited) return;

    emitStatus({playing: true, text: cleaned, phase: 'falling'});
    // Second read: crisp studio falling tone (Youdao studio / Baidu falling / local falling)
    await speakSingleChunk(falling, sessionId, {
      rate,
      pitch: 0.95,
      preferBaidu: false,
    });
  } else {
    emitStatus({playing: true, text: cleaned, phase: 'sentence'});
    const parts = splitIntoSentences(cleaned);
    for (let i = 0; i < parts.length; i++) {
      if (sessionId !== currentSessionId) return;
      let chunk = parts[i];
      // If textbook specifies rising tone and line has no punctuation, append '?'
      if (options?.tone === '↗' && i === parts.length - 1 && !/[.!?]$/.test(chunk)) {
        chunk = `${chunk}?`;
      }
      await speakSingleChunk(chunk, sessionId, {rate, preferBaidu: true});
      if (i < parts.length - 1) {
        const waited = await sleep(260, sessionId);
        if (!waited) return;
      }
    }
  }

  if (sessionId === currentSessionId) {
    emitStatus({playing: false, text: '', phase: 'idle'});
    options?.onEnd?.();
  }
}

export async function speakTwice(text: string, rate?: number): Promise<void> {
  stopAllSpeech();
  const sessionId = currentSessionId;
  const cleaned = normalizeForTts(text);
  if (!cleaned) return;
  const r = rate ?? globalRate;
  const isPhrase = isWordOrPhrase(cleaned);

  if (isPhrase) {
    const {rising, falling} = buildIntonationPair(cleaned);
    emitStatus({playing: true, text: cleaned, phase: 'rising'});
    const ok1 = await speakSingleChunk(rising, sessionId, {rate: r, pitch: 1.08, preferBaidu: true});
    if (!ok1 || sessionId !== currentSessionId) return;
    if (!(await sleep(550, sessionId))) return;
    emitStatus({playing: true, text: cleaned, phase: 'falling'});
    await speakSingleChunk(falling, sessionId, {rate: r, pitch: 0.95, preferBaidu: false});
  } else {
    emitStatus({playing: true, text: cleaned, phase: 'sentence'});
    const ok1 = await speakSingleChunk(cleaned, sessionId, {rate: r, preferBaidu: true});
    if (!ok1 || sessionId !== currentSessionId) return;
    if (!(await sleep(650, sessionId))) return;
    await speakSingleChunk(cleaned, sessionId, {rate: r, preferBaidu: true});
  }

  if (sessionId === currentSessionId) {
    emitStatus({playing: false, text: '', phase: 'idle'});
  }
}

export function speakSequence(
  items: string[],
  onIndexChange: (index: number) => void,
  onDone: () => void,
): () => void {
  stopAllSpeech();
  const sessionId = currentSessionId;
  let cancelled = false;

  (async () => {
    for (let i = 0; i < items.length; i++) {
      if (cancelled || sessionId !== currentSessionId) return;
      onIndexChange(i);
      const cleaned = normalizeForTts(items[i]);
      if (cleaned) {
        emitStatus({playing: true, text: cleaned, phase: 'sentence'});
        const parts = splitIntoSentences(cleaned);
        for (const p of parts) {
          if (cancelled || sessionId !== currentSessionId) return;
          await speakSingleChunk(p, sessionId, {rate: globalRate, preferBaidu: true});
          if (!(await sleep(180, sessionId))) return;
        }
      }
      if (i < items.length - 1) {
        if (!(await sleep(420, sessionId))) return;
      }
    }
    if (!cancelled && sessionId === currentSessionId) {
      emitStatus({playing: false, text: '', phase: 'idle'});
      onDone();
    }
  })();

  return () => {
    cancelled = true;
    stopAllSpeech();
  };
}
