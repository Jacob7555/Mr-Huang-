import {Download, Languages, Share2, Star, Volume2} from 'lucide-react';
import type {SyncState} from '../types/learning';
import type {TtsPlaybackStatus, VoiceAccent} from '../utils/tts';
import {formatRelativeSyncTime} from '../utils/learningLogic';

interface StudyToolbarProps {
  stars: number;
  todayStars: number;
  streakDays: number;
  rate: number;
  onRateChange: (rate: number) => void;
  accent: VoiceAccent;
  onAccentChange: (accent: VoiceAccent) => void;
  showCn: boolean;
  onToggleCn: () => void;
  onOpenInstall: () => void;
  onOpenShare: () => void;
  isOnline: boolean;
  syncState: SyncState;
  ttsStatus: TtsPlaybackStatus;
}

const RATES = [
  {value: 0.78, label: '慢速'},
  {value: 0.9, label: '标准'},
  {value: 1.05, label: '稍快'},
];

export function StudyToolbar({
  stars,
  todayStars,
  streakDays,
  rate,
  onRateChange,
  accent,
  onAccentChange,
  showCn,
  onToggleCn,
  onOpenInstall,
  onOpenShare,
  isOnline,
  syncState,
  ttsStatus,
}: StudyToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 pb-4 mb-5 border-b border-[#F2DFD3]">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#7A5C52]">
        <span className="font-extrabold text-[#3B2823]">四年级上册 · PEP新版</span>
        <span className="text-[#E5C9BA]" aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1 font-mono font-bold text-[#B45309] tabular-nums">
          <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
          今日 {todayStars}/12 · 累计 {stars}
        </span>
        {streakDays > 0 && (
          <>
            <span className="text-[#E5C9BA]" aria-hidden="true">·</span>
            <span className="font-bold text-[#0F8B6D] tabular-nums">
              已坚持 {streakDays} 天
            </span>
          </>
        )}
        {ttsStatus.playing && (
          <>
            <span className="text-[#E5C9BA]" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#C93E5B]">
              <Volume2 className="w-3.5 h-3.5" />
              {ttsStatus.phase === 'rising'
                ? '第1遍 升调 ↗'
                : ttsStatus.phase === 'falling'
                  ? '第2遍 降调 ↘'
                  : '正在朗读'}
            </span>
          </>
        )}
        {!ttsStatus.playing && syncState.code && (
          <>
            <span className="text-[#E5C9BA] hidden lg:inline" aria-hidden="true">·</span>
            <span className="text-xs text-[#8C6D63] hidden lg:inline">
              {!isOnline
                ? '离线本地保存'
                : syncState.pending
                  ? '待同步'
                  : formatRelativeSyncTime(syncState.lastSyncedAt)}
            </span>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="发音口音"
          className="inline-flex items-center rounded-2xl border border-[#F2DFD3] bg-white p-0.5"
        >
          {(
            [
              {id: 'us', label: '美音'},
              {id: 'uk', label: '英音'},
            ] as const
          ).map((a) => {
            const active = accent === a.id;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => onAccentChange(a.id)}
                aria-pressed={active}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'bg-[#C93E5B] text-white' : 'text-[#7A5C52] hover:text-[#3B2823]'
                }`}
              >
                {a.label}
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="朗读语速"
          className="inline-flex items-center rounded-2xl border border-[#F2DFD3] bg-white p-0.5"
        >
          {RATES.map((r) => {
            const active = Math.abs(rate - r.value) < 0.02;
            return (
              <button
                key={r.value}
                type="button"
                onClick={() => onRateChange(r.value)}
                aria-pressed={active}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'bg-[#C93E5B] text-white' : 'text-[#7A5C52] hover:text-[#3B2823]'
                }`}
              >
                {r.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleCn}
          aria-pressed={showCn}
          className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-2xl border text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
            showCn
              ? 'bg-white border-[#F2DFD3] text-[#3B2823] hover:border-[#C93E5B]'
              : 'bg-[#ECFBF5] border-[#0F8B6D]/35 text-[#0F8B6D]'
          }`}
        >
          <Languages className="w-3.5 h-3.5" />
          <span>{showCn ? '双语' : '纯英'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenShare}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-2xl border border-[#F4D38B] bg-[#FFF8E2] text-xs font-extrabold text-[#9A5B00] hover:bg-[#FEEEC0] transition-colors whitespace-nowrap cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>打卡图</span>
        </button>

        <button
          type="button"
          onClick={onOpenInstall}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-2xl border border-[#F2DFD3] bg-white text-xs font-extrabold text-[#3B2823] hover:border-[#C93E5B] hover:text-[#C93E5B] transition-colors whitespace-nowrap cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#C93E5B]" />
          <span>客户端/源码</span>
        </button>
      </div>
    </div>
  );
}
