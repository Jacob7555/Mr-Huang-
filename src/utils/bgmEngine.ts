import type {StageId} from '../data/monopolyData';
import {subscribeTtsStatus} from './tts';

interface StageBgmPattern {
  tempoMs: number;
  wave: OscillatorType;
  bassWave: OscillatorType;
  melody: number[];
  bass: number[];
  percussion?: 'none' | 'woodblock' | 'train';
}

/**
 * 17 gentle, offline WebAudio procedural themes matched to every Chancheng / Shunde / GZ station.
 * Hard-capped volume (default 12%, max 35%) + automatic smooth ducking whenever TTS or mic is active.
 */
const STAGE_PATTERNS: Record<StageId, StageBgmPattern> = {
  zhangcha: {
    tempoMs: 340,
    wave: 'triangle',
    bassWave: 'sine',
    melody: [60, 62, 64, 67, 69, 67, 64, 0, 62, 64, 67, 72, 69, 67, 64, 0],
    bass: [48, 0, 55, 0, 53, 0, 55, 0, 50, 0, 55, 0, 48, 0, 55, 0],
    percussion: 'none',
  },
  zumiao: {
    tempoMs: 375,
    wave: 'triangle',
    bassWave: 'sine',
    melody: [67, 69, 72, 74, 72, 69, 67, 64, 62, 64, 67, 69, 67, 64, 62, 0],
    bass: [55, 0, 52, 0, 57, 0, 55, 0, 50, 0, 55, 0, 52, 0, 55, 0],
    percussion: 'none',
  },
  diejiao: {
    tempoMs: 280,
    wave: 'triangle',
    bassWave: 'triangle',
    melody: [67, 69, 71, 74, 74, 71, 69, 67, 71, 74, 76, 74, 71, 69, 67, 0],
    bass: [55, 0, 62, 0, 55, 0, 62, 0, 59, 0, 62, 0, 55, 0, 55, 0],
    percussion: 'woodblock',
  },
  shiwan: {
    tempoMs: 390,
    wave: 'sine',
    bassWave: 'sine',
    melody: [64, 67, 69, 72, 74, 72, 69, 0, 67, 69, 72, 69, 67, 64, 62, 0],
    bass: [52, 0, 57, 0, 55, 0, 52, 0, 48, 0, 55, 0, 52, 0, 50, 0],
    percussion: 'none',
  },
  nanzhuang: {
    tempoMs: 395,
    wave: 'sine',
    bassWave: 'sine',
    melody: [65, 69, 72, 76, 74, 72, 69, 0, 67, 69, 72, 74, 72, 69, 65, 0],
    bass: [53, 0, 57, 0, 60, 0, 57, 0, 55, 0, 60, 0, 57, 0, 53, 0],
    percussion: 'none',
  },
  foshan_metro: {
    tempoMs: 265,
    wave: 'triangle',
    bassWave: 'sine',
    melody: [60, 64, 67, 64, 69, 67, 64, 62, 60, 64, 67, 72, 71, 67, 64, 0],
    bass: [48, 55, 48, 55, 53, 57, 55, 50, 48, 55, 48, 55, 55, 50, 48, 0],
    percussion: 'train',
  },
  lecong: {
    tempoMs: 340,
    wave: 'sine',
    bassWave: 'triangle',
    melody: [65, 69, 72, 74, 72, 69, 67, 0, 69, 72, 74, 77, 74, 72, 69, 0],
    bass: [53, 0, 57, 0, 60, 0, 55, 0, 53, 0, 58, 0, 60, 0, 53, 0],
    percussion: 'none',
  },
  chencun: {
    tempoMs: 360,
    wave: 'triangle',
    bassWave: 'sine',
    melody: [60, 64, 67, 72, 69, 67, 64, 0, 62, 64, 67, 69, 67, 64, 62, 0],
    bass: [48, 0, 55, 0, 53, 0, 55, 0, 50, 0, 55, 0, 48, 0, 55, 0],
    percussion: 'none',
  },
  gz_south: {
    tempoMs: 290,
    wave: 'triangle',
    bassWave: 'sine',
    melody: [62, 66, 69, 74, 76, 74, 71, 69, 74, 78, 76, 74, 71, 69, 74, 0],
    bass: [50, 0, 57, 0, 55, 0, 57, 0, 50, 0, 57, 0, 55, 57, 50, 0],
    percussion: 'train',
  },
  beijiao: {
    tempoMs: 320,
    wave: 'triangle',
    bassWave: 'sine',
    melody: [62, 66, 69, 74, 73, 69, 66, 69, 67, 71, 74, 71, 69, 66, 64, 0],
    bass: [50, 0, 57, 0, 50, 0, 57, 0, 55, 0, 59, 0, 57, 0, 50, 0],
    percussion: 'none',
  },
  lunjiao: {
    tempoMs: 385,
    wave: 'sine',
    bassWave: 'sine',
    melody: [67, 71, 74, 76, 74, 71, 69, 0, 67, 69, 71, 74, 71, 69, 67, 0],
    bass: [55, 0, 59, 0, 62, 0, 59, 0, 55, 0, 57, 0, 59, 0, 55, 0],
    percussion: 'none',
  },
  longjiang: {
    tempoMs: 315,
    wave: 'triangle',
    bassWave: 'sine',
    melody: [60, 64, 67, 69, 72, 69, 67, 64, 65, 69, 72, 74, 72, 69, 67, 0],
    bass: [48, 0, 55, 0, 53, 0, 55, 0, 53, 0, 57, 0, 55, 0, 48, 0],
    percussion: 'woodblock',
  },
  leliu: {
    tempoMs: 375,
    wave: 'triangle',
    bassWave: 'sine',
    melody: [62, 64, 67, 69, 72, 69, 67, 0, 64, 67, 69, 72, 74, 72, 69, 0],
    bass: [50, 0, 55, 0, 57, 0, 55, 0, 52, 0, 55, 0, 57, 0, 50, 0],
    percussion: 'none',
  },
  daliang: {
    tempoMs: 400,
    wave: 'triangle',
    bassWave: 'sine',
    melody: [64, 67, 69, 72, 69, 67, 64, 62, 60, 64, 67, 69, 67, 64, 60, 0],
    bass: [48, 0, 52, 0, 57, 0, 55, 0, 48, 0, 55, 0, 52, 0, 48, 0],
    percussion: 'none',
  },
  ronggui: {
    tempoMs: 390,
    wave: 'sine',
    bassWave: 'sine',
    melody: [67, 72, 71, 67, 69, 72, 74, 0, 76, 74, 72, 69, 67, 64, 67, 0],
    bass: [48, 0, 55, 0, 53, 0, 55, 0, 57, 0, 53, 0, 55, 0, 48, 0],
    percussion: 'none',
  },
  xingtan: {
    tempoMs: 405,
    wave: 'sine',
    bassWave: 'sine',
    melody: [64, 67, 71, 74, 71, 69, 67, 0, 64, 67, 69, 71, 69, 67, 64, 0],
    bass: [52, 0, 59, 0, 55, 0, 57, 0, 52, 0, 55, 0, 59, 0, 52, 0],
    percussion: 'none',
  },
  junan: {
    tempoMs: 285,
    wave: 'triangle',
    bassWave: 'triangle',
    melody: [62, 66, 69, 74, 74, 76, 78, 74, 76, 74, 71, 69, 71, 74, 78, 0],
    bass: [50, 0, 57, 0, 50, 0, 57, 0, 55, 0, 57, 0, 50, 57, 50, 0],
    percussion: 'woodblock',
  },
};

const MAX_USER_VOLUME = 0.35;
const DUCK_MULTIPLIER = 0.16;

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class ProceduralBgmEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private duckRestoreTimer: ReturnType<typeof setTimeout> | null = null;

  private activeStage: StageId = 'zhangcha';
  private step = 0;
  private playing = false;
  private userVolume = 0.12;
  private ttsDucked = false;
  private externalDucked = false;
  private subscribedToTts = false;

  private ensureTtsSubscription(): void {
    if (this.subscribedToTts) return;
    this.subscribedToTts = true;
    subscribeTtsStatus((status) => {
      if (status.playing) {
        if (this.duckRestoreTimer) {
          clearTimeout(this.duckRestoreTimer);
          this.duckRestoreTimer = null;
        }
        this.ttsDucked = true;
        this.applyGain(0.08);
      } else {
        if (this.duckRestoreTimer) clearTimeout(this.duckRestoreTimer);
        this.duckRestoreTimer = setTimeout(() => {
          this.ttsDucked = false;
          this.applyGain(0.35);
        }, 260);
      }
    });
  }

  private ensureAudioGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return null;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.filterNode = this.ctx.createBiquadFilter();
        this.filterNode.type = 'lowpass';
        this.filterNode.frequency.value = 1850;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.getEffectiveGain();

        this.filterNode.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // Wait for next user gesture
        });
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private getEffectiveGain(): number {
    const safeVol = Math.max(0, Math.min(MAX_USER_VOLUME, this.userVolume));
    const ducked = this.ttsDucked || this.externalDucked;
    return ducked ? safeVol * DUCK_MULTIPLIER : safeVol;
  }

  private applyGain(rampSeconds = 0.12): void {
    if (!this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      const target = this.getEffectiveGain();
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(target, now + rampSeconds);
    } catch {
      // ignore
    }
  }

  public setExternalDuck(ducked: boolean): void {
    this.externalDucked = ducked;
    this.applyGain(0.1);
  }

  public setVolume(vol: number): void {
    this.userVolume = Math.max(0, Math.min(MAX_USER_VOLUME, Number.isFinite(vol) ? vol : 0.12));
    this.applyGain(0.08);
  }

  public start(stageId: StageId, volume?: number): void {
    this.ensureTtsSubscription();
    if (typeof volume === 'number') {
      this.userVolume = Math.max(0, Math.min(MAX_USER_VOLUME, volume));
    }
    const stageChanged = this.activeStage !== stageId;
    this.activeStage = stageId;

    if (this.playing && !stageChanged) {
      this.ensureAudioGraph();
      this.applyGain(0.1);
      return;
    }

    this.stopTimer();
    const ctx = this.ensureAudioGraph();
    if (!ctx) return;

    this.playing = true;
    this.step = 0;
    this.applyGain(0.18);

    const pattern = STAGE_PATTERNS[stageId] || STAGE_PATTERNS.zhangcha;
    this.playStep(pattern);
    this.timer = setInterval(() => {
      if (!this.playing) return;
      this.playStep(pattern);
    }, pattern.tempoMs);
  }

  public stop(): void {
    this.playing = false;
    this.stopTimer();
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {
        // ignore
      });
    }
  }

  private stopTimer(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private playStep(pattern: StageBgmPattern): void {
    if (!this.ctx || !this.filterNode || this.ctx.state !== 'running') return;
    try {
      const idx = this.step % pattern.melody.length;
      const melNote = pattern.melody[idx];
      const bassNote = pattern.bass[idx];
      const now = this.ctx.currentTime;
      const dur = (pattern.tempoMs / 1000) * 0.88;

      if (melNote > 0) {
        this.triggerNote(midiToFreq(melNote), pattern.wave, 0.22, dur, now);
      }
      if (bassNote > 0) {
        this.triggerNote(midiToFreq(bassNote), pattern.bassWave, 0.14, dur * 1.15, now);
      }
      if (pattern.percussion === 'woodblock' && idx % 2 === 0) {
        this.triggerPercussion(idx % 4 === 0 ? 520 : 760, 0.085, now);
      } else if (pattern.percussion === 'train' && idx % 2 === 0) {
        this.triggerPercussion(idx % 4 === 0 ? 290 : 410, 0.055, now);
      }
      this.step = (this.step + 1) % pattern.melody.length;
    } catch {
      // safe no-op
    }
  }

  private triggerNote(
    freq: number,
    wave: OscillatorType,
    peakGain: number,
    durationSec: number,
    startTime: number,
  ): void {
    if (!this.ctx || !this.filterNode) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(0.08, durationSec));

    osc.connect(env);
    env.connect(this.filterNode);
    osc.onended = () => {
      try {
        osc.disconnect();
        env.disconnect();
      } catch {
        // already disconnected
      }
    };
    osc.start(startTime);
    osc.stop(startTime + Math.max(0.1, durationSec) + 0.02);
  }

  private triggerPercussion(freq: number, peakGain: number, startTime: number): void {
    if (!this.ctx || !this.filterNode) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, startTime + 0.055);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.065);

    osc.connect(env);
    env.connect(this.filterNode);
    osc.onended = () => {
      try {
        osc.disconnect();
        env.disconnect();
      } catch {
        // already disconnected
      }
    };
    osc.start(startTime);
    osc.stop(startTime + 0.075);
  }

  public playSfx(kind: 'dice' | 'step' | 'correct' | 'wrong' | 'clear' | 'buy' | 'achievement'): void {
    const ctx = this.ensureAudioGraph();
    if (!ctx || !this.filterNode || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      if (kind === 'dice') {
        [520, 660, 780].forEach((f, i) => {
          this.triggerPercussion(f, 0.14, now + i * 0.055);
        });
      } else if (kind === 'step') {
        this.triggerNote(587.33, 'sine', 0.16, 0.08, now);
      } else if (kind === 'correct') {
        this.triggerNote(523.25, 'triangle', 0.24, 0.12, now);
        this.triggerNote(659.25, 'triangle', 0.26, 0.14, now + 0.09);
        this.triggerNote(783.99, 'triangle', 0.28, 0.22, now + 0.18);
      } else if (kind === 'wrong') {
        this.triggerNote(330, 'sine', 0.2, 0.15, now);
        this.triggerNote(262, 'sine', 0.2, 0.22, now + 0.13);
      } else if (kind === 'buy') {
        this.triggerNote(659.25, 'sine', 0.22, 0.1, now);
        this.triggerNote(880, 'sine', 0.24, 0.16, now + 0.08);
      } else if (kind === 'achievement') {
        [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
          this.triggerNote(f, 'triangle', 0.26, 0.22, now + i * 0.09);
        });
      } else if (kind === 'clear') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.triggerNote(f, 'triangle', 0.28, 0.24, now + i * 0.1);
        });
      }
    } catch {
      // safe no-op
    }
  }
}

export const bgmEngine = new ProceduralBgmEngine();

export function setBgmExternalDuck(ducked: boolean): void {
  bgmEngine.setExternalDuck(ducked);
}
