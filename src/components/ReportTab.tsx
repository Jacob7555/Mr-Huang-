import {useMemo, useState} from 'react';
import {ArrowRight, Check, Clock, Download, RotateCcw, Share2, Star} from 'lucide-react';
import type {MainTab, SavedProgress} from '../types/learning';
import {
  calcCheckinStreak,
  calcDailyMission,
  calcDayStars,
  calcItemStars,
  formatChineseDateLabel,
  formatStudyDuration,
  getCurrentWeekDates,
  getTodayKey,
} from '../utils/learningLogic';
import {DB} from '../data/curriculum';
import {ProgressBar} from './ProgressBar';
import bearMascotImg from '../assets/images/kawaii_mascot_bear_1797742536805.jpg';

interface ReportTabProps {
  progress: SavedProgress;
  studySeconds: number;
  onUpdateStudent: (studentClass: string, studentName: string) => void;
  onReset: () => void;
  onOpenSharePoster: () => void;
  onOpenInstall: () => void;
  onSelectTab: (tab: MainTab) => void;
}

const TRACK_LABELS: Record<string, string> = {
  listening: '听力专项',
  written: '笔试专项',
  reading: '阅读专项',
  wrong: '错题攻坚',
};

export function ReportTab({
  progress,
  studySeconds,
  onUpdateStudent,
  onReset,
  onOpenSharePoster,
  onOpenInstall,
  onSelectTab,
}: ReportTabProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const todayKey = getTodayKey();
  const tLog = progress.dailyLogs[todayKey] || {read: 0, speak: 0, words: 0, quiz: 0};
  const todayStars = calcDayStars(tLog);
  const mission = useMemo(() => calcDailyMission(tLog), [tLog]);
  const streak = useMemo(
    () => calcCheckinStreak(progress.dailyLogs, todayKey),
    [progress.dailyLogs, todayKey],
  );
  const weekDates = getCurrentWeekDates();
  const weekTotalStars = weekDates.reduce(
    (sum, d) => sum + calcDayStars(progress.dailyLogs[d.key]),
    0,
  );

  const dailyItems = [
    {
      title: '课本点读听音',
      cur: tLog.read,
      goal: 10,
      unit: '次',
      rule: '1次★ · 5次★★ · 10次★★★',
      stars: calcItemStars(tLog.read, 1, 5, 10),
    },
    {
      title: '口语跟读评测',
      cur: tLog.speak,
      goal: 3,
      unit: '句',
      rule: '1句★ · 2句★★ · 3句★★★',
      stars: calcItemStars(tLog.speak, 1, 2, 3),
    },
    {
      title: '单词九大训练',
      cur: tLog.words,
      goal: 5,
      unit: '次',
      rule: '1次★ · 3次★★ · 5次★★★',
      stars: calcItemStars(tLog.words, 1, 3, 5),
    },
    {
      title: '专项题库刷题',
      cur: tLog.quiz,
      goal: 10,
      unit: '题',
      rule: '1题★ · 5题★★ · 10题★★★',
      stars: calcItemStars(tLog.quiz, 1, 5, 10),
    },
  ];

  const renderStars = (count: number, max = 3) => (
    <span className="inline-flex items-center gap-0.5" aria-label={`${count}/${max} 星`}>
      {Array.from({length: max}).map((_, i) => (
        <Star
          key={i}
          className={`w-4 h-4 ${
            i < count ? 'fill-[#F59E0B] text-[#D97706]' : 'text-[#EADAD0] fill-[#FAF1EB]'
          }`}
        />
      ))}
    </span>
  );

  return (
    <section aria-label="学习记录" className="space-y-5">
      {/* Kawaii Bear Daily Check-in Hero Card */}
      <div className="bg-gradient-to-br from-[#FFFDFB] via-[#FFF6F3] to-[#ECFBF5]/70 rounded-3xl border border-[#F2DFD3] p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 shadow-[0_6px_22px_rgba(201,62,91,0.06)]">
        <div className="flex items-center gap-4">
          <img
            src={bearMascotImg}
            alt="小熊英语伙伴"
            referrerPolicy="no-referrer"
            className="w-20 h-20 rounded-3xl object-cover border-2 border-white shadow-sm shrink-0"
          />
          <div>
            <p className="text-xs font-extrabold text-[#C93E5B]">{formatChineseDateLabel(todayKey)}</p>
            <h1 className="font-display text-2xl font-black text-[#3B2823] mt-0.5">
              {streak.streakDays > 0
                ? `已连续坚持打卡 ${streak.streakDays} 天`
                : '今天开启英语打卡吧'}
            </h1>
            <p className="text-sm text-[#7A5C52] mt-1">
              累计打卡 <span className="font-mono font-extrabold text-[#3B2823] tabular-nums">{streak.totalCheckinDays}</span> 天 ·
              今日获星 <span className="font-mono font-extrabold text-[#D97706] tabular-nums">{todayStars}/12</span> ·
              累计 <span className="font-mono font-extrabold text-[#D97706] tabular-nums">{progress.stars}</span> 颗星
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <button
            type="button"
            onClick={onOpenSharePoster}
            className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 h-11 px-5 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold hover:bg-[#B1304C] active:scale-[0.98] transition whitespace-nowrap cursor-pointer shadow-xs"
          >
            <Share2 className="w-4 h-4" />
            <span>生成微信群打卡海报</span>
          </button>
          <button
            type="button"
            onClick={onOpenInstall}
            className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-2xl border border-[#F2DFD3] bg-white text-xs font-extrabold text-[#3B2823] hover:border-[#C93E5B] hover:text-[#C93E5B] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#C93E5B]" />
            <span>客户端与源码</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center justify-center gap-1.5 h-11 px-3.5 rounded-2xl border border-[#F2DFD3] bg-white text-xs font-bold text-[#7A5C52] hover:border-rose-300 hover:text-rose-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>清空</span>
          </button>
        </div>
      </div>

      {/* 15-20 Minute Daily Mission Summary Card */}
      <div className="bg-white rounded-3xl border border-[#F2DFD3] p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-black text-[#3B2823]">
              今日 15–20 分钟学习任务（{mission.completedCount}/{mission.totalSteps} 关）
            </h2>
            <p className="text-xs text-[#7A5C52] mt-0.5 flex items-center gap-2 tabular-nums">
              <span className="inline-flex items-center gap-1 font-bold text-[#C93E5B]">
                <Clock className="w-3.5 h-3.5" />
                今日已专注 {formatStudyDuration(studySeconds)} / 约 {mission.targetMinutes} 分钟
              </span>
              <span>·</span>
              <span>总进度 {mission.overallPct}%</span>
            </p>
          </div>
          {mission.nextStep && (
            <button
              type="button"
              onClick={() => onSelectTab(mission.nextStep!.tab)}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-2xl bg-[#FFF0F3] text-[#C93E5B] text-xs font-extrabold hover:bg-[#FDE2E8] cursor-pointer"
            >
              <span>继续第{mission.nextStep.stepNumber}关</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {mission.steps.map((step) => (
            <button
              key={step.id}
              type="button"
              onClick={() => onSelectTab(step.tab)}
              className={`text-left rounded-2xl border p-3.5 transition-colors cursor-pointer ${
                step.done
                  ? 'bg-[#ECFBF5] border-[#B6E8D5]'
                  : 'bg-[#FFFDFB] border-[#F2DFD3] hover:border-[#C93E5B]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`w-6 h-6 rounded-xl text-xs font-black flex items-center justify-center ${
                    step.done ? 'bg-[#0F8B6D] text-white' : 'bg-[#FFF0F3] text-[#C93E5B]'
                  }`}
                >
                  {step.done ? <Check className="w-3.5 h-3.5" /> : step.stepNumber}
                </span>
                <span className="text-[11px] font-bold text-[#8C6D63]">约 {step.minutes} 分钟</span>
              </div>
              <p className="text-sm font-extrabold text-[#3B2823] mt-2">{step.title}</p>
              <div className="mt-2 flex items-center gap-2">
                <ProgressBar
                  value={step.current}
                  max={step.target}
                  tone={step.done ? 'emerald' : 'coral'}
                  className="h-1.5 flex-1"
                  label={step.title}
                />
                <span className="text-xs font-mono font-bold text-[#7A5C52] tabular-nums">
                  {Math.min(step.current, step.target)}/{step.target}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Student identity inputs */}
      <div className="bg-white rounded-3xl border border-[#F2DFD3] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <label className="block">
          <span className="text-xs font-extrabold text-[#7A5C52]">班级（将自动印在打卡海报与评价表上）</span>
          <input
            type="text"
            value={progress.studentClass}
            onChange={(e) => onUpdateStudent(e.target.value, progress.studentName)}
            placeholder="例如：四(1)班"
            maxLength={32}
            className="mt-1.5 w-full h-10 px-3.5 rounded-2xl border border-[#F2DFD3] bg-[#FFFDFB] text-sm font-bold focus:outline-none focus:border-[#C93E5B]"
          />
        </label>
        <label className="block">
          <span className="text-xs font-extrabold text-[#7A5C52]">学生姓名</span>
          <input
            type="text"
            value={progress.studentName}
            onChange={(e) => onUpdateStudent(progress.studentClass, e.target.value)}
            placeholder="请输入姓名"
            maxLength={32}
            className="mt-1.5 w-full h-10 px-3.5 rounded-2xl border border-[#F2DFD3] bg-[#FFFDFB] text-sm font-bold focus:outline-none focus:border-[#C93E5B]"
          />
        </label>
      </div>

      {/* Summary metrics strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-3xl border border-[#F2DFD3] p-4">
          <p className="text-xs font-extrabold text-[#8C6D63]">累计学习星</p>
          <p className="font-mono text-2xl font-black text-[#D97706] mt-1 tabular-nums">
            {progress.stars}
          </p>
        </div>
        <div className="bg-white rounded-3xl border border-[#F2DFD3] p-4">
          <p className="text-xs font-extrabold text-[#8C6D63]">已练单词</p>
          <p className="font-mono text-2xl font-black text-[#3B2823] mt-1 tabular-nums">
            {progress.practicedWords.length}
            <span className="text-sm font-bold text-[#A3857A]">/{DB.vocab.length}</span>
          </p>
        </div>
        <div className="bg-white rounded-3xl border border-[#F2DFD3] p-4">
          <p className="text-xs font-extrabold text-[#8C6D63]">已练口语句</p>
          <p className="font-mono text-2xl font-black text-[#3B2823] mt-1 tabular-nums">
            {progress.practicedLines.length}
          </p>
        </div>
        <div className="bg-white rounded-3xl border border-[#F2DFD3] p-4">
          <p className="text-xs font-extrabold text-[#8C6D63]">待复习错题</p>
          <p className="font-mono text-2xl font-black text-[#3B2823] mt-1 tabular-nums">
            {progress.wrongIds.length}
          </p>
        </div>
      </div>

      {/* Daily 12-star rubric card */}
      <div className="bg-white rounded-3xl border border-[#F2DFD3] overflow-hidden shadow-xs">
        <div className="p-5 bg-[#C93E5B] text-white flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-black">
              仙涌小学 · 英语每日评价表（12星制）
            </h2>
            <p className="text-xs text-white/90 mt-0.5">
              {progress.studentClass || '未填班级'} · {progress.studentName || '未填姓名'} ·{' '}
              {todayKey}
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-2xl font-black tabular-nums">
              {todayStars} <span className="text-sm font-normal text-white/85">/ 12 ★</span>
            </p>
          </div>
        </div>

        <div className="divide-y divide-[#F6E6DC]">
          {dailyItems.map((item) => (
            <div key={item.title} className="p-4 sm:px-5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-extrabold text-[#3B2823]">{item.title}</span>
                  <span className="text-xs text-[#8C6D63] ml-2">{item.rule}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-sm font-extrabold text-[#C93E5B] tabular-nums">
                    {item.cur}/{item.goal} {item.unit}
                  </span>
                  {renderStars(item.stars, 3)}
                </div>
              </div>
              <ProgressBar
                value={item.cur}
                max={item.goal}
                tone={item.stars === 3 ? 'emerald' : 'coral'}
                label={item.title}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Weekly 7-day rubric card */}
      <div className="bg-white rounded-3xl border border-[#F2DFD3] overflow-hidden shadow-xs">
        <div className="p-5 border-b border-[#F6E6DC] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-black text-[#3B2823]">
              本周学习评价汇总（周一至周日）
            </h2>
            <p className="text-xs text-[#8C6D63] mt-0.5">
              {progress.studentClass || '未填班级'} · {progress.studentName || '未填姓名'}
            </p>
          </div>
          <p className="font-mono text-lg font-black text-[#D97706] tabular-nums">
            本周 {weekTotalStars} / 84 ★
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-center">
            <thead className="bg-[#FFF7F3] border-b border-[#F6E6DC] text-xs font-extrabold text-[#7A5C52]">
              <tr>
                <th className="py-2.5 px-4 text-left">日期</th>
                <th className="py-2.5 px-2">点读</th>
                <th className="py-2.5 px-2">口语</th>
                <th className="py-2.5 px-2">单词</th>
                <th className="py-2.5 px-2">刷题</th>
                <th className="py-2.5 px-4 text-right">获星</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F6E6DC] tabular-nums">
              {weekDates.map((d) => {
                const log = progress.dailyLogs[d.key] || {read: 0, speak: 0, words: 0, quiz: 0};
                const st = calcDayStars(log);
                return (
                  <tr key={d.key} className={d.isToday ? 'bg-[#FFF0F3]/75 font-bold' : ''}>
                    <td className="py-2.5 px-4 text-left text-[#3B2823] whitespace-nowrap">
                      {d.name} <span className="text-xs text-[#8C6D63] font-mono">{d.shortDate}</span>
                      {d.isToday ? ' · 今天' : ''}
                    </td>
                    <td className="py-2.5 px-2 text-[#5B4037]">{log.read}</td>
                    <td className="py-2.5 px-2 text-[#5B4037]">{log.speak}</td>
                    <td className="py-2.5 px-2 text-[#5B4037]">{log.words}</td>
                    <td className="py-2.5 px-2 text-[#5B4037]">{log.quiz}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-extrabold text-[#D97706]">
                      {st}/12 ★
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Track high scores */}
      <div className="bg-white rounded-3xl border border-[#F2DFD3] p-5">
        <h2 className="font-display text-base font-black text-[#3B2823] mb-3">各专项最高成绩</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(['listening', 'written', 'reading', 'wrong'] as const).map((k) => {
            const rec = progress.trackScores[k];
            return (
              <div key={k} className="rounded-2xl border border-[#F2DFD3] p-3.5 bg-[#FFFDFB]">
                <p className="text-xs font-extrabold text-[#8C6D63]">{TRACK_LABELS[k]}</p>
                {rec ? (
                  <>
                    <p className="font-mono text-lg font-black text-[#0F8B6D] mt-1 tabular-nums">
                      {rec.best}/{rec.total}
                    </p>
                    <p className="text-[11px] text-[#8C6D63]">已练 {rec.attempts} 次</p>
                  </>
                ) : (
                  <p className="text-xs text-[#B39A90] mt-2">暂无记录</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Reset confirmation modal */}
      {confirmReset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
          className="fixed inset-0 z-50 bg-[#3B2823]/45 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-[#F2DFD3] max-w-sm w-full p-5 space-y-4 shadow-xl">
            <h3 id="reset-dialog-title" className="font-display text-lg font-black text-[#3B2823]">
              确认清空本地学习记录？
            </h3>
            <p className="text-sm text-[#7A5C52] leading-relaxed">
              此操作将重置当前设备的星星、打卡记录、已练单词与错题本。如果已绑定云同步，建议先导出 JSON 备份。
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-10 px-4 rounded-2xl border border-[#F2DFD3] text-sm font-bold text-[#5B4037] hover:bg-[#FFF7F3] cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setConfirmReset(false);
                }}
                className="h-10 px-4 rounded-2xl bg-rose-600 text-white text-sm font-extrabold hover:bg-rose-700 cursor-pointer"
              >
                确认清空
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
