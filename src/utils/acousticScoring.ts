import type {
  AcousticMetrics,
  PronunciationEvaluation,
  VadSensitivity,
  WordPronunciationFeedback,
} from '../types/learning';
import {getPhonicsTip, normalizeForTts} from './learningLogic';

export function getAutoStopSilenceMs(sensitivity: VadSensitivity): number {
  switch (sensitivity) {
    case 'patient':
      return 1900;
    case 'fast':
      return 850;
    case 'normal':
    default:
      return 1300;
  }
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

/**
 * Pure offline acoustic feedback scorer used when no internet connection is available
 * or when the user chooses instant local evaluation.
 */
export function computeAcousticScore(
  targetText: string,
  metrics: AcousticMetrics,
): PronunciationEvaluation {
  const cleaned = normalizeForTts(targetText);
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const wordCount = Math.max(1, metrics.expectedWords || tokens.length);

  if (metrics.voicedMs < 180 || metrics.peakRms < Math.max(0.015, metrics.noiseFloor * 1.4)) {
    return {
      source: 'local',
      overallScore: 0,
      accuracyScore: 0,
      fluencyScore: 0,
      completenessScore: 0,
      intonationScore: 0,
      transcript: '',
      summary: '未检测到清晰人声，请靠近麦克风大声朗读后再试一次。',
      phonicsTip: getPhonicsTip(cleaned),
      words: tokens.map((w) => ({
        word: w,
        status: 'needs_work',
        tip: '请再大声清晰地读一遍',
      })),
    };
  }

  // Expected speaking duration ~ 360ms per word + 200ms base
  const expectedMs = wordCount * 360 + 200;
  const durationRatio = metrics.voicedMs / expectedMs;
  const completenessRaw =
    durationRatio < 0.45
      ? 55 + durationRatio * 55
      : durationRatio <= 1.65
        ? 88 + (1 - Math.abs(durationRatio - 0.95)) * 12
        : Math.max(68, 95 - (durationRatio - 1.65) * 18);

  // Signal-to-noise clarity proxy
  const snr = metrics.avgVoicedRms / Math.max(0.004, metrics.noiseFloor);
  const accuracyRaw =
    snr >= 6 ? 94 : snr >= 3.8 ? 86 + ((snr - 3.8) / 2.2) * 8 : 68 + (snr / 3.8) * 18;

  // Fluency based on voiced ratio & pause count
  const voicedRatio = metrics.voicedMs / Math.max(1, metrics.durationMs);
  const idealSegments = Math.max(1, Math.ceil(wordCount / 3));
  const pausePenalty = Math.max(0, metrics.segmentCount - idealSegments - 1) * 5;
  const fluencyRaw = 78 + Math.min(20, voicedRatio * 26) - pausePenalty;

  // Dynamic loudness variation proxy for intonation
  const dynamicRatio = metrics.peakRms / Math.max(0.005, metrics.avgVoicedRms);
  const intonationRaw =
    dynamicRatio >= 1.5 && dynamicRatio <= 3.6
      ? 90 + Math.min(8, (dynamicRatio - 1.5) * 4)
      : 78;

  const accuracyScore = clamp(accuracyRaw, 50, 99);
  const fluencyScore = clamp(fluencyRaw, 50, 99);
  const completenessScore = clamp(completenessRaw, 45, 99);
  const intonationScore = clamp(intonationRaw, 55, 98);
  const overallScore = clamp(
    accuracyScore * 0.35 +
      fluencyScore * 0.25 +
      completenessScore * 0.25 +
      intonationScore * 0.15,
    45,
    99,
  );

  let summary = '离线声学检测：声音洪亮、节奏自然，继续保持！';
  if (overallScore < 72) {
    summary = '离线声学检测：朗读偏短或声音略小，建议听完示范后慢速跟读一遍。';
  } else if (overallScore < 85) {
    summary = '离线声学检测：整体不错！注意连贯朗读与句尾升降调会更棒。';
  }

  const words: WordPronunciationFeedback[] = tokens.map((w) => {
    const cleanLen = w.replace(/[^a-zA-Z]/g, '').length;
    if (overallScore >= 86) {
      return {word: w, status: 'good', tip: '音量与时长节奏良好'};
    }
    if (overallScore >= 72) {
      return {
        word: w,
        status: cleanLen >= 6 ? 'fair' : 'good',
        tip: cleanLen >= 6 ? '长词注意重音与尾音' : '整体清晰',
      };
    }
    return {
      word: w,
      status: cleanLen >= 5 ? 'needs_work' : 'fair',
      tip: '建议放慢语速跟读',
    };
  });

  return {
    source: 'local',
    overallScore,
    accuracyScore,
    fluencyScore,
    completenessScore,
    intonationScore,
    transcript: '（离线声学模式 · 联网可启用逐词识别）',
    summary,
    phonicsTip: getPhonicsTip(cleaned),
    words,
  };
}
