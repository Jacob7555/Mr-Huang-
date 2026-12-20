import {useMemo, useState} from 'react';
import {CheckCircle2, Mic, Volume2} from 'lucide-react';
import {DB} from '../data/curriculum';
import speakingCatImg from '../assets/images/kawaii_speaking_cat_1797742539423.jpg';

interface SpeakTabProps {
  showCn: boolean;
  practicedLines: string[];
  onSpeak: (text: string, opts?: {doubleIfWord?: boolean; tone?: string}) => void;
  onEvaluate: (en: string, cn: string) => void;
}

export function SpeakTab({showCn, practicedLines, onSpeak, onEvaluate}: SpeakTabProps) {
  const [unitId, setUnitId] = useState<string>('u1');

  const lines = useMemo(() => {
    const unit = DB.units.find((u) => u.id === unitId);
    if (!unit) return [];
    const out: Array<{section: string; en: string; cn: string; tone?: string}> = [];
    for (const [key, label] of [
      ['a_talk', 'Part A 对话'],
      ['b_talk', 'Part B 对话'],
      ['read', 'Part B 读写'],
      ['story', 'Part C 故事'],
    ] as const) {
      for (const l of unit.sections[key].lines) {
        out.push({section: label, en: l.en, cn: l.cn, tone: l.tone});
      }
    }
    return out;
  }, [unitId]);

  const practicedSet = useMemo(() => new Set(practicedLines), [practicedLines]);
  const doneCount = lines.filter((l) => practicedSet.has(l.en.trim().slice(0, 220))).length;

  return (
    <section aria-label="口语评测" className="space-y-4">
      {/* Kawaii singing cat speaking corner header */}
      <div className="bg-white rounded-3xl border border-[#F2DFD3] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-[0_6px_22px_rgba(201,62,91,0.06)]">
        <div className="lg:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4 bg-gradient-to-br from-[#FFFDFB] via-[#FFF8F5] to-[#ECFBF5]/60">
          <div>
            <p className="text-xs font-extrabold text-[#C93E5B]">可爱口语小舞台 · 升降调示范</p>
            <h1 className="font-display text-2xl font-black text-[#3B2823] mt-1">
              大声开口跟读
            </h1>
            <p className="text-sm text-[#7A5C52] mt-1.5 leading-relaxed">
              联网时支持 AI 逐词发音诊断，离线或弱网时自动使用本地声学实时评测。本单元已完成{' '}
              <span className="font-mono font-extrabold text-[#0F8B6D] tabular-nums">
                {doneCount}/{lines.length}
              </span>{' '}
              句。
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {DB.units.map((u) => {
              const active = unitId === u.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setUnitId(u.id)}
                  className={`h-9 px-3.5 rounded-2xl text-sm font-extrabold border whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#C93E5B] text-white border-[#C93E5B]'
                      : 'bg-white text-[#5B4037] border-[#F2DFD3] hover:border-[#C93E5B]'
                  }`}
                >
                  {u.code}
                </button>
              );
            })}
          </div>
        </div>

        <div className="hidden lg:block lg:col-span-4 bg-[#FFF3EE]">
          <img
            src={speakingCatImg}
            alt="可爱小猫麦克风跟读插画"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-[#F2DFD3] divide-y divide-[#F6E6DC] overflow-hidden shadow-xs">
        {lines.map((line, i) => {
          const done = practicedSet.has(line.en.trim().slice(0, 220));
          return (
            <div
              key={`${unitId}-${i}`}
              className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FFF9F5]"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs text-[#8C6D63] mb-1">
                  <span className="font-extrabold text-[#C93E5B]">{line.section}</span>
                  {line.tone && (
                    <>
                      <span>·</span>
                      <span className="font-mono font-bold text-[#D97706]">{line.tone}</span>
                    </>
                  )}
                  {done && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 text-[#0F8B6D] font-extrabold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        已练
                      </span>
                    </>
                  )}
                </div>
                <p className="text-[16px] font-bold text-[#3B2823] leading-relaxed">
                  {line.en}
                </p>
                {showCn && <p className="text-sm text-[#7A5C52] mt-0.5">{line.cn}</p>}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onSpeak(line.en, {doubleIfWord: false, tone: line.tone})}
                  className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-2xl border border-[#F2DFD3] bg-white text-sm font-bold text-[#5B4037] hover:border-[#C93E5B] hover:text-[#C93E5B] cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>听示范</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEvaluate(line.en, line.cn)}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold hover:bg-[#B1304C] cursor-pointer shadow-xs"
                >
                  <Mic className="w-4 h-4" />
                  <span>开始评测</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
