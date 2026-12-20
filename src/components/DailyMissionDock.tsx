import {useState} from 'react';
import {
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Sparkles,
  X,
} from 'lucide-react';
import type {MainTab} from '../types/learning';
import {
  formatStudyDuration,
  type DailyMissionSummary,
} from '../utils/learningLogic';
import {ProgressBar} from './ProgressBar';
import bearMascotImg from '../assets/images/kawaii_mascot_bear_1797742536805.jpg';

interface DailyMissionDockProps {
  mission: DailyMissionSummary;
  studySeconds: number;
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  onOpenShare: () => void;
}

const RING_RADIUS = 16;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function DailyMissionDock({
  mission,
  studySeconds,
  activeTab,
  onSelectTab,
  onOpenShare,
}: DailyMissionDockProps) {
  const [desktopExpanded, setDesktopExpanded] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const dashOffset =
    RING_CIRCUMFERENCE * (1 - Math.min(100, Math.max(0, mission.overallPct)) / 100);
  const ringStroke = mission.allDone ? '#0F8B6D' : '#C93E5B';
  const durationText = formatStudyDuration(studySeconds);

  const handleJump = (tab: MainTab) => {
    onSelectTab(tab);
    setMobileSheetOpen(false);
  };

  return (
    <>
      {/* Desktop Fixed Bottom-Right Kawaii Progress Dock */}
      <aside
        aria-label="今日15至20分钟学习任务进度"
        className="hidden md:block fixed bottom-4 right-3 z-30"
      >
        {desktopExpanded ? (
          <div className="w-[320px] rounded-3xl bg-[#FFFDFB]/95 backdrop-blur-md border-2 border-[#F2DFD3] shadow-[0_14px_36px_rgba(201,62,91,0.16)] overflow-hidden">
            {/* Header */}
            <div className="px-4 py-3.5 bg-gradient-to-r from-[#FFF0F3] via-[#FFF8F2] to-[#ECFBF5] border-b border-[#F2DFD3] flex items-center gap-3">
              <img
                src={bearMascotImg}
                alt="小熊学习伙伴"
                className="w-11 h-11 rounded-2xl object-cover border-2 border-white shadow-xs shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-black text-[#3B2823] truncate">
                    今日 18 分钟小任务
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-xs font-semibold text-[#7A5C52] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#C93E5B]" />
                    已学 {durationText}
                  </span>
                  <span>·</span>
                  <span className="font-extrabold text-[#C93E5B]">
                    {mission.completedCount}/{mission.totalSteps} 关
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDesktopExpanded(false)}
                aria-label="收起任务进度卡"
                className="w-8 h-8 rounded-xl bg-white/85 hover:bg-white border border-[#F2DFD3] flex items-center justify-center text-[#7A5C52] hover:text-[#3B2823] transition-colors shrink-0 cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>

            {/* 4-stage checklist */}
            <div className="p-3.5 space-y-2">
              {mission.steps.map((step) => {
                const isHere = activeTab === step.tab;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => handleJump(step.tab)}
                    className={`w-full text-left px-3 py-2.5 rounded-2xl border transition-all flex items-center gap-2.5 cursor-pointer ${
                      step.done
                        ? 'bg-[#EEFBF5] border-[#B6E8D5] hover:border-[#0F8B6D]'
                        : isHere
                          ? 'bg-[#FFF0F3] border-[#C93E5B] shadow-xs'
                          : 'bg-white border-[#F2DFD3] hover:border-[#E5B8A8] hover:bg-[#FFF9F5]'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                        step.done
                          ? 'bg-[#0F8B6D] text-white'
                          : isHere
                            ? 'bg-[#C93E5B] text-white'
                            : 'bg-[#FDECEF] text-[#C93E5B]'
                      }`}
                    >
                      {step.done ? <Check className="w-4 h-4" /> : step.stepNumber}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#3B2823] truncate">
                          {step.title}
                        </span>
                        <span className="text-[11px] font-bold tabular-nums text-[#7A5C52] shrink-0">
                          {Math.min(step.current, step.target)}/{step.target}
                          {step.unitLabel}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <ProgressBar
                          value={step.current}
                          max={step.target}
                          tone={step.done ? 'emerald' : 'coral'}
                          className="h-1.5 flex-1"
                          label={step.title}
                        />
                        <span className="text-[10px] font-bold text-[#9E7F74] shrink-0">
                          {isHere && !step.done ? '当前页' : `约${step.minutes}分`}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Bottom CTA */}
            <div className="px-3.5 pb-3.5">
              {mission.allDone ? (
                <button
                  type="button"
                  onClick={() => {
                    setDesktopExpanded(false);
                    onOpenShare();
                  }}
                  className="w-full py-2.5 px-3 rounded-2xl bg-[#0F8B6D] hover:bg-[#0B7158] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                >
                  <Award className="w-4 h-4" />
                  今日4关全通关！生成微信打卡图
                </button>
              ) : mission.nextStep ? (
                <button
                  type="button"
                  onClick={() => handleJump(mission.nextStep!.tab)}
                  className="w-full py-2.5 px-3 rounded-2xl bg-[#C93E5B] hover:bg-[#B1304C] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                >
                  去第{mission.nextStep.stepNumber}关：{mission.nextStep.title}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="w-[196px] rounded-3xl bg-[#FFFDFB]/95 backdrop-blur-md border-2 border-[#F2DFD3] shadow-[0_10px_28px_rgba(201,62,91,0.14)] p-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDesktopExpanded(true)}
                aria-label="展开今日学习任务详情"
                className="relative w-10 h-10 shrink-0 flex items-center justify-center cursor-pointer"
              >
                <svg className="w-10 h-10 -rotate-90" viewBox="0 0 40 40">
                  <circle
                    cx="20"
                    cy="20"
                    r={RING_RADIUS}
                    fill="#FFF7F4"
                    stroke="#F4E2D8"
                    strokeWidth="3.5"
                  />
                  <circle
                    cx="20"
                    cy="20"
                    r={RING_RADIUS}
                    fill="none"
                    stroke={ringStroke}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <span className="absolute text-[9px] font-black tabular-nums text-[#3B2823]">
                  {mission.overallPct}%
                </span>
              </button>

              <button
                type="button"
                onClick={() => setDesktopExpanded(true)}
                className="min-w-0 flex-1 text-left cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-black text-[#3B2823] truncate">
                    任务 {mission.completedCount}/{mission.totalSteps}
                  </span>
                  <span className="text-[10px] font-bold tabular-nums text-[#8A6A5F] shrink-0">
                    {durationText}
                  </span>
                </div>

                {/* 4 mini stage progress bars (zero inline styles) */}
                <div className="mt-1 grid grid-cols-4 gap-1">
                  {mission.steps.map((step) => {
                    const isHere = activeTab === step.tab;
                    return (
                      <div
                        key={step.id}
                        title={`${step.title}: ${step.current}/${step.target}`}
                        className={`rounded-full ${
                          isHere ? 'ring-2 ring-[#C93E5B]/45' : ''
                        }`}
                      >
                        <ProgressBar
                          value={Math.max(step.pct, isHere ? 20 : 0)}
                          max={100}
                          tone={step.done ? 'emerald' : 'coral'}
                          className="h-1.5"
                          label={step.title}
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="mt-1 flex items-center justify-between text-[10px] font-bold text-[#7A5C52]">
                  <span className="truncate">
                    {mission.allDone
                      ? '今日全通关！'
                      : mission.nextStep
                        ? `${mission.nextStep.shortLabel} ${mission.nextStep.current}/${mission.nextStep.target}`
                        : ''}
                  </span>
                  <ChevronUp className="w-3 h-3 text-[#C93E5B] shrink-0" />
                </div>
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Floating Corner Progress Chip (preserves <=15% sticky height cap) */}
      <button
        type="button"
        onClick={() => setMobileSheetOpen(true)}
        aria-label={`今日任务进度 ${mission.completedCount}/${mission.totalSteps} 关`}
        className="md:hidden fixed right-3 bottom-[68px] z-30 flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full bg-[#FFFDFB]/95 backdrop-blur-md border-2 border-[#F2DFD3] shadow-[0_8px_22px_rgba(201,62,91,0.18)] active:scale-95 transition-transform cursor-pointer"
      >
        <div className="relative w-9 h-9 flex items-center justify-center shrink-0">
          <svg className="w-9 h-9 -rotate-90" viewBox="0 0 40 40">
            <circle
              cx="20"
              cy="20"
              r={RING_RADIUS}
              fill="#FFF7F4"
              stroke="#F4E2D8"
              strokeWidth="4"
            />
            <circle
              cx="20"
              cy="20"
              r={RING_RADIUS}
              fill="none"
              stroke={ringStroke}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <span className="absolute text-[9px] font-black tabular-nums text-[#3B2823]">
            {mission.overallPct}%
          </span>
        </div>
        <div className="text-left leading-tight">
          <div className="text-[11px] font-black text-[#3B2823] whitespace-nowrap">
            任务 {mission.completedCount}/{mission.totalSteps}
          </div>
          <div className="text-[10px] font-bold text-[#8A6A5F] tabular-nums whitespace-nowrap">
            {durationText}
          </div>
        </div>
      </button>

      {/* Mobile Bottom Sheet for 15-20 Min Daily Mission */}
      {mobileSheetOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-[#3B2823]/45 backdrop-blur-xs flex items-end justify-center"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl bg-[#FFFDFB] border-t-2 border-[#F2DFD3] p-5 pb-7 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={bearMascotImg}
                  alt="小熊学习伙伴"
                  className="w-12 h-12 rounded-2xl object-cover border-2 border-[#F2DFD3]"
                />
                <div>
                  <h3 className="text-base font-black text-[#3B2823] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#C93E5B]" />
                    今日 15–20 分钟任务
                  </h3>
                  <p className="text-xs font-semibold text-[#7A5C52] tabular-nums mt-0.5">
                    已学习 {durationText} · 已完成 {mission.completedCount}/
                    {mission.totalSteps} 关（{mission.overallPct}%）
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="关闭每日任务抽屉"
                className="w-8 h-8 rounded-full bg-[#FFF2EE] flex items-center justify-center text-[#7A5C52] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {mission.steps.map((step) => {
                const isHere = activeTab === step.tab;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => handleJump(step.tab)}
                    className={`w-full text-left px-3.5 py-3 rounded-2xl border flex items-center gap-3 cursor-pointer ${
                      step.done
                        ? 'bg-[#EEFBF5] border-[#B6E8D5]'
                        : isHere
                          ? 'bg-[#FFF0F3] border-[#C93E5B]'
                          : 'bg-white border-[#F2DFD3]'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                        step.done
                          ? 'bg-[#0F8B6D] text-white'
                          : isHere
                            ? 'bg-[#C93E5B] text-white'
                            : 'bg-[#FDECEF] text-[#C93E5B]'
                      }`}
                    >
                      {step.done ? <Check className="w-4 h-4" /> : step.stepNumber}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between text-sm font-extrabold text-[#3B2823]">
                        <span>{step.title}</span>
                        <span className="text-xs font-bold tabular-nums text-[#7A5C52]">
                          {Math.min(step.current, step.target)}/{step.target}
                          {step.unitLabel}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <ProgressBar
                          value={step.current}
                          max={step.target}
                          tone={step.done ? 'emerald' : 'coral'}
                          className="h-2 flex-1"
                          label={step.title}
                        />
                        <span className="text-[11px] font-bold text-[#9E7F74] shrink-0">
                          {isHere && !step.done ? '当前位置' : `约${step.minutes}分钟`}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {mission.allDone ? (
              <button
                type="button"
                onClick={() => {
                  setMobileSheetOpen(false);
                  onOpenShare();
                }}
                className="w-full py-3 rounded-2xl bg-[#0F8B6D] text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Award className="w-4 h-4" />
                任务全完成！生成微信打卡图
              </button>
            ) : mission.nextStep ? (
              <button
                type="button"
                onClick={() => handleJump(mission.nextStep!.tab)}
                className="w-full py-3 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                继续第{mission.nextStep.stepNumber}关：{mission.nextStep.title}
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}
