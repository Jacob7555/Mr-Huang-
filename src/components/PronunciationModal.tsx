import {useCallback, useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  Loader2,
  Mic,
  Play,
  Sparkles,
  Square,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  AcousticMetrics,
  PronunciationEvaluation,
  VadSensitivity,
} from '../types/learning';
import {computeAcousticScore, getAutoStopSilenceMs} from '../utils/acousticScoring';
import {normalizeForTts} from '../utils/learningLogic';
import {speakEnglish, stopAllSpeech} from '../utils/tts';
import {ProgressBar} from './ProgressBar';

interface PronunciationModalProps {
  target: {en: string; cn: string} | null;
  isOnline: boolean;
  onClose: () => void;
  onScored: (en: string, stars: number) => void;
}

type EvalMode = 'ai' | 'local';

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || '');
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(new Error('Failed to read audio blob'));
    reader.readAsDataURL(blob);
  });
}

export function PronunciationModal({
  target,
  isOnline,
  onClose,
  onScored,
}: PronunciationModalProps) {
  const [mode, setMode] = useState<EvalMode>(isOnline ? 'ai' : 'local');
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [sensitivity, setSensitivity] = useState<VadSensitivity>('normal');
  const [recording, setRecording] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PronunciationEvaluation | null>(null);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [lastBlob, setLastBlob] = useState<{blob: Blob; mime: string} | null>(null);
  const [lastMetrics, setLastMetrics] = useState<AcousticMetrics | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const metricsRef = useRef<AcousticMetrics>({
    durationMs: 0,
    voicedMs: 0,
    peakRms: 0,
    avgVoicedRms: 0,
    noiseFloor: 0.01,
    segmentCount: 0,
    expectedWords: 1,
  });
  const playbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const modeRef = useRef<EvalMode>(mode);
  modeRef.current = mode;
  const isOnlineRef = useRef<boolean>(isOnline);
  isOnlineRef.current = isOnline;
  const scoredForCurrentTargetRef = useRef<boolean>(false);

  const cleanupRecordingResources = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  const clearPlayback = useCallback(() => {
    if (playbackAudioRef.current) {
      playbackAudioRef.current.pause();
      playbackAudioRef.current = null;
    }
    if (playbackUrl) {
      URL.revokeObjectURL(playbackUrl);
      setPlaybackUrl(null);
    }
  }, [playbackUrl]);

  useEffect(() => {
    if (!target) return;
    setResult(null);
    setErrorMsg(null);
    setLastBlob(null);
    setLastMetrics(null);
    setElapsedSec(0);
    setMode(isOnline ? 'ai' : 'local');
    scoredForCurrentTargetRef.current = false;

    let cancelled = false;
    if (isOnline) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      fetch('/api/health', {signal: controller.signal})
        .then((r) => (r.ok ? r.json() : null))
        .then((data: {aiConfigured?: boolean} | null) => {
          if (cancelled || !data) return;
          const ok = Boolean(data.aiConfigured);
          setAiConfigured(ok);
          if (!ok) setMode('local');
        })
        .catch(() => {
          if (!cancelled) {
            setAiConfigured(false);
            setMode('local');
          }
        })
        .finally(() => clearTimeout(timeout));
    } else {
      setAiConfigured(false);
    }

    return () => {
      cancelled = true;
      cleanupRecordingResources();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopAllSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  useEffect(() => {
    return () => {
      clearPlayback();
      cleanupRecordingResources();
    };
  }, [clearPlayback, cleanupRecordingResources]);

  const awardIfPassed = useCallback(
    (ev: PronunciationEvaluation, en: string) => {
      if (scoredForCurrentTargetRef.current) return;
      if (ev.overallScore >= 60) {
        scoredForCurrentTargetRef.current = true;
        const stars = ev.overallScore >= 90 ? 3 : ev.overallScore >= 75 ? 2 : 1;
        onScored(en, stars);
      }
    },
    [onScored],
  );

  const runEvaluation = useCallback(
    async (
      chosenMode: EvalMode,
      blob: Blob,
      mime: string,
      metrics: AcousticMetrics,
      en: string,
      cn: string,
    ) => {
      setErrorMsg(null);
      setResult(null);

      if (chosenMode === 'local' || !isOnlineRef.current) {
        const localRes = computeAcousticScore(en, metrics);
        setResult(localRes);
        awardIfPassed(localRes, en);
        return;
      }

      if (metrics.voicedMs < 150) {
        const silentRes = computeAcousticScore(en, metrics);
        setResult(silentRes);
        return;
      }

      setEvaluating(true);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12_000);
      try {
        const audioBase64 = await blobToBase64(blob);
        const res = await fetch('/api/pronunciation/evaluate', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          signal: controller.signal,
          body: JSON.stringify({
            targetText: normalizeForTts(en),
            targetCn: cn,
            audioBase64,
            mimeType: mime || blob.type || 'audio/webm',
          }),
        });
        const data = (await res.json()) as PronunciationEvaluation & {
          error?: string;
          code?: string;
        };
        if (!res.ok) {
          setErrorMsg(
            data.error || 'AI 发音评测暂时不可用，你可以点击下方按钮使用「离线声学评测」。',
          );
          setEvaluating(false);
          return;
        }
        setResult(data);
        awardIfPassed(data, en);
      } catch {
        setErrorMsg('AI 发音评测连接超时或当前网络受限，可直接点击下方使用「离线声学评测」。');
      } finally {
        clearTimeout(timeout);
        setEvaluating(false);
      }
    },
    [awardIfPassed],
  );

  const stopRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    setRecording(false);
    cleanupRecordingResources();
  }, [cleanupRecordingResources]);

  const startRecording = async () => {
    if (!target) return;
    stopAllSpeech();
    clearPlayback();
    setErrorMsg(null);
    setResult(null);
    setElapsedSec(0);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('当前浏览器不支持麦克风录音，请使用 Chrome、Edge 或 Safari 最新版本。');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const mime = pickSupportedMimeType();
      const recorder = mime ? new MediaRecorder(stream, {mimeType: mime}) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];

      const expectedWords = Math.max(
        1,
        normalizeForTts(target.en).split(/\s+/).filter(Boolean).length,
      );
      const startedAt = performance.now();
      let lastFrameAt = startedAt;
      let noiseFloor = 0.012;
      let noiseSamples = 0;
      let voicedMs = 0;
      let voicedRmsSum = 0;
      let voicedFrames = 0;
      let peakRms = 0;
      let segmentCount = 0;
      let wasVoiced = false;
      let speechStarted = false;
      let silenceSince: number | null = null;
      const silenceLimitMs = getAutoStopSilenceMs(sensitivity);

      metricsRef.current = {
        durationMs: 0,
        voicedMs: 0,
        peakRms: 0,
        avgVoicedRms: 0,
        noiseFloor,
        segmentCount: 0,
        expectedWords,
      };

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);

      const drawAndAnalyze = () => {
        if (!recorderRef.current || recorderRef.current.state !== 'recording') return;
        const now = performance.now();
        const dt = Math.min(100, now - lastFrameAt);
        lastFrameAt = now;
        const elapsed = now - startedAt;
        setElapsedSec(elapsed / 1000);

        analyser.getFloatTimeDomainData(buf);
        let sumSq = 0;
        for (let i = 0; i < buf.length; i++) sumSq += buf[i] * buf[i];
        const rms = Math.sqrt(sumSq / buf.length);

        if (elapsed < 350 && rms < 0.08) {
          noiseSamples++;
          noiseFloor = (noiseFloor * (noiseSamples - 1) + rms) / noiseSamples;
        }
        if (rms > peakRms) peakRms = rms;

        const threshold = Math.max(0.018, noiseFloor * 2.1);
        const isVoiced = rms >= threshold;
        if (isVoiced) {
          voicedMs += dt;
          voicedRmsSum += rms;
          voicedFrames++;
          speechStarted = true;
          silenceSince = null;
          if (!wasVoiced) segmentCount++;
        } else if (speechStarted) {
          if (silenceSince === null) silenceSince = now;
          if (now - silenceSince >= silenceLimitMs && voicedMs >= 260) {
            stopRecording();
            return;
          }
        }
        wasVoiced = isVoiced;

        if (elapsed >= 20_000) {
          stopRecording();
          return;
        }

        metricsRef.current = {
          durationMs: elapsed,
          voicedMs,
          peakRms,
          avgVoicedRms: voicedFrames > 0 ? voicedRmsSum / voicedFrames : 0,
          noiseFloor,
          segmentCount,
          expectedWords,
        };

        const canvas = canvasRef.current;
        if (canvas) {
          const g = canvas.getContext('2d');
          if (g) {
            const w = canvas.width;
            const h = canvas.height;
            g.clearRect(0, 0, w, h);
            g.fillStyle = '#FFF8F5';
            g.fillRect(0, 0, w, h);
            g.lineWidth = 2.4;
            g.strokeStyle = isVoiced ? '#C93E5B' : '#D2B5A9';
            g.beginPath();
            const step = w / buf.length;
            for (let i = 0; i < buf.length; i++) {
              const x = i * step;
              const y = h / 2 + buf[i] * (h * 0.44);
              if (i === 0) g.moveTo(x, y);
              else g.lineTo(x, y);
            }
            g.stroke();
          }
        }

        rafRef.current = requestAnimationFrame(drawAndAnalyze);
      };

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mime || 'audio/webm';
        const blob = new Blob(chunksRef.current, {type: finalMime});
        const finalMetrics = {...metricsRef.current};
        setLastBlob({blob, mime: finalMime});
        setLastMetrics(finalMetrics);
        const url = URL.createObjectURL(blob);
        setPlaybackUrl(url);
        cleanupRecordingResources();
        setRecording(false);
        void runEvaluation(
          modeRef.current,
          blob,
          finalMime,
          finalMetrics,
          target.en,
          target.cn,
        );
      };

      recorder.start(100);
      setRecording(true);
      rafRef.current = requestAnimationFrame(drawAndAnalyze);
    } catch {
      setErrorMsg('无法开启麦克风，请在浏览器或系统设置中允许本应用使用麦克风权限。');
      cleanupRecordingResources();
    }
  };

  const handlePlayback = () => {
    if (!playbackUrl) return;
    stopAllSpeech();
    if (playbackAudioRef.current) {
      playbackAudioRef.current.pause();
    }
    const audio = new Audio(playbackUrl);
    playbackAudioRef.current = audio;
    void audio.play().catch(() => {});
  };

  const handleSwitchAndReeval = (nextMode: EvalMode) => {
    setMode(nextMode);
    if (lastBlob && lastMetrics && target) {
      void runEvaluation(nextMode, lastBlob.blob, lastBlob.mime, lastMetrics, target.en, target.cn);
    }
  };

  if (!target) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pron-modal-title"
      className="fixed inset-0 z-50 bg-[#3B2823]/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-3xl border border-[#F2DFD3] max-w-lg w-full my-auto overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-[#F6E6DC] flex items-center justify-between gap-2 bg-[#FFF9F6]">
          <div>
            <h2 id="pron-modal-title" className="font-display text-lg font-black text-[#3B2823]">
              口语跟读评测
            </h2>
            <p className="text-xs text-[#7A5C52] mt-0.5">
              先听标准示范，再点击麦克风朗读，读完停顿将自动结束
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopRecording();
              stopAllSpeech();
              onClose();
            }}
            aria-label="关闭评测窗口"
            className="w-10 h-10 rounded-2xl flex items-center justify-center text-[#7A5C52] hover:bg-[#FFF0F3] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Target sentence */}
          <div className="rounded-2xl bg-[#FFF8F5] border border-[#F2DFD3] p-4 text-center space-y-1.5">
            <p className="text-lg sm:text-xl font-black text-[#3B2823] leading-snug">
              {target.en}
            </p>
            {target.cn && <p className="text-sm text-[#7A5C52]">{target.cn}</p>}
            <button
              type="button"
              onClick={() => void speakEnglish(target.en)}
              className="mt-2 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-2xl border border-[#F2DFD3] bg-white text-xs font-extrabold text-[#C93E5B] hover:border-[#C93E5B] cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>听标准示范</span>
            </button>
          </div>

          {/* Mode & VAD sensitivity controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="inline-flex items-center rounded-2xl border border-[#F2DFD3] bg-[#FFF8F5] p-0.5">
              <button
                type="button"
                disabled={!isOnline}
                onClick={() => handleSwitchAndReeval('ai')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-extrabold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  mode === 'ai' && isOnline ? 'bg-white text-[#C93E5B] shadow-xs' : 'text-[#7A5C52]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI 逐词评测</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchAndReeval('local')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-extrabold cursor-pointer ${
                  mode === 'local' || !isOnline
                    ? 'bg-white text-[#C93E5B] shadow-xs'
                    : 'text-[#7A5C52]'
                }`}
              >
                <WifiOff className="w-3.5 h-3.5" />
                <span>离线声学</span>
              </button>
            </div>

            <div className="flex items-center gap-1 text-[#7A5C52]">
              <span>停顿检测：</span>
              {(
                [
                  {id: 'patient', label: '耐心'},
                  {id: 'normal', label: '标准'},
                  {id: 'fast', label: '灵敏'},
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSensitivity(s.id)}
                  className={`px-2 py-1 rounded-xl font-extrabold cursor-pointer ${
                    sensitivity === s.id
                      ? 'bg-[#FFF0F3] text-[#C93E5B]'
                      : 'text-[#8C6D63] hover:text-[#3B2823]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {isOnline && aiConfigured === false && (
            <p className="text-xs text-[#7A5C52] bg-[#FFF8F5] border border-[#F2DFD3] rounded-2xl px-3 py-2">
              当前环境未启用云端 AI 评测接口，已自动切换为「离线声学」模式（墙内断网均可流畅录音、回放与打分）。
            </p>
          )}

          {/* Waveform */}
          <div className="relative rounded-2xl border border-[#F2DFD3] overflow-hidden bg-[#FFF8F5]">
            <canvas
              ref={canvasRef}
              width={440}
              height={68}
              className="w-full h-[68px] block"
              aria-label="实时录音波形"
            />
            {!recording && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4">
                <div className="w-full h-px bg-[#F2DFD3] absolute top-1/2 -translate-y-1/2" />
                <span className="relative bg-[#FFF8F5] px-2.5 text-xs font-semibold text-[#8C6D63]">
                  {lastBlob ? '录音已完成，可点击回放或重新录音' : '点击下方按钮开始跟读，将实时显示声波'}
                </span>
              </div>
            )}
          </div>

          {/* Record & Playback controls */}
          <div className="flex items-center justify-center gap-3">
            {!recording ? (
              <button
                type="button"
                disabled={evaluating}
                onClick={() => void startRecording()}
                className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#C93E5B] text-white text-sm font-extrabold hover:bg-[#B1304C] active:scale-[0.98] transition disabled:opacity-50 cursor-pointer shadow-xs"
              >
                <Mic className="w-4 h-4" />
                <span>{lastBlob ? '重新录音' : '点击开始跟读'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-rose-600 text-white text-sm font-extrabold hover:bg-rose-700 cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" />
                <span className="font-mono tabular-nums">
                  停止录音 ({elapsedSec.toFixed(1)}s)
                </span>
              </button>
            )}

            {playbackUrl && !recording && (
              <button
                type="button"
                onClick={handlePlayback}
                className="inline-flex items-center gap-1.5 h-11 px-4 rounded-full border border-[#F2DFD3] bg-white text-sm font-extrabold text-[#5B4037] hover:border-[#C93E5B] cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>回放录音</span>
              </button>
            )}
          </div>

          {evaluating && (
            <div className="py-6 flex flex-col items-center justify-center gap-2 text-sm text-[#7A5C52]">
              <Loader2 className="w-5 h-5 animate-spin text-[#C93E5B]" />
              <span>正在分析发音准确度与逐词细节...</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl border border-[#F4D38B] bg-[#FFF8E2] p-3.5 text-sm text-[#8A5600] space-y-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
                <span>{errorMsg}</span>
              </div>
              {lastBlob && lastMetrics && mode === 'ai' && (
                <button
                  type="button"
                  onClick={() => handleSwitchAndReeval('local')}
                  className="text-xs font-extrabold text-[#C93E5B] underline cursor-pointer"
                >
                  使用本次录音进行离线声学评测
                </button>
              )}
            </div>
          )}

          {result && !evaluating && (
            <div className="rounded-2xl border border-[#F2DFD3] p-4 space-y-4 bg-[#FFFDFB]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold text-[#8C6D63]">
                    {result.source === 'ai' ? 'AI 逐词发音诊断' : '离线声学评测'}
                  </p>
                  <p className="font-mono text-3xl font-black text-[#0F8B6D] tabular-nums">
                    {result.overallScore}
                    <span className="text-sm font-semibold text-[#9E7F74]"> / 100</span>
                  </p>
                </div>
                <p className="text-sm font-extrabold text-[#3B2823] text-right max-w-[60%]">
                  {result.summary}
                </p>
              </div>

              {result.overallScore > 0 && (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  {(
                    [
                      ['准确度', result.accuracyScore],
                      ['流利度', result.fluencyScore],
                      ['完整度', result.completenessScore],
                      ['语调节奏', result.intonationScore],
                    ] as const
                  ).map(([label, val]) => (
                    <div key={label} className="space-y-1">
                      <div className="flex justify-between font-extrabold text-[#5B4037]">
                        <span>{label}</span>
                        <span className="font-mono tabular-nums">{val}</span>
                      </div>
                      <ProgressBar
                        value={val}
                        max={100}
                        tone={val >= 85 ? 'emerald' : val >= 70 ? 'amber' : 'coral'}
                        className="h-1.5"
                        label={label}
                      />
                    </div>
                  ))}
                </div>
              )}

              {result.transcript && (
                <p className="text-xs text-[#5B4037] bg-white border border-[#F2DFD3] rounded-2xl px-3 py-2">
                  <span className="font-extrabold text-[#3B2823]">识别内容：</span>
                  {result.transcript}
                </p>
              )}

              {result.words.length > 0 && result.overallScore > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-extrabold text-[#5B4037]">逐词详情（点击单词可单听）</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.words.map((w, i) => {
                      const cls =
                        w.status === 'good'
                          ? 'bg-[#ECFBF5] border-[#B6E8D5] text-[#095C47]'
                          : w.status === 'fair'
                            ? 'bg-[#FFF8E2] border-[#F4D38B] text-[#8A5600]'
                            : 'bg-[#FFF0F3] border-[#F6BBC8] text-[#9F1239]';
                      const marker = w.status === 'good' ? '✓' : w.status === 'fair' ? '△' : '!';
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => void speakEnglish(w.word, {doubleIfWord: false})}
                          title={w.tip}
                          className={`px-2.5 py-1 rounded-xl border text-xs font-extrabold cursor-pointer ${cls}`}
                        >
                          {marker} {w.word}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <p className="text-xs text-[#5B4037] pt-2 border-t border-[#F6E6DC] leading-relaxed">
                <strong className="text-[#3B2823]">拼读小贴士：</strong>
                {result.phonicsTip}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
