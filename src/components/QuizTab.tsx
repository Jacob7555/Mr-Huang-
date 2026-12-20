import {useMemo, useState} from 'react';
import {CheckCircle2, RefreshCw, Volume2, XCircle} from 'lucide-react';
import {DB, getIconSrc} from '../data/curriculum';
import type {QuizQuestion, QuizTrack} from '../types/learning';
import {filterQuizQuestions, isQuestionRight} from '../utils/learningLogic';
import {speakTwice} from '../utils/tts';
import {EnglishText} from './EnglishText';

interface QuizTabProps {
  wrongIds: string[];
  onSpeak: (text: string, opts?: {doubleIfWord?: boolean}) => void;
  onSubmitResult: (
    track: QuizTrack,
    correct: number,
    total: number,
    wrongIds: string[],
    rightIds: string[],
  ) => void;
}

const ALL_QUESTIONS: QuizQuestion[] = [
  ...DB.listeningBank,
  ...DB.writtenBank,
  ...DB.readingBank,
];

const TRACKS: Array<{id: QuizTrack; label: string; count?: number}> = [
  {id: 'listening', label: '听力专项', count: DB.listeningBank.length},
  {id: 'written', label: '笔试专项', count: DB.writtenBank.length},
  {id: 'reading', label: '阅读专项', count: DB.readingBank.length},
  {id: 'wrong', label: '错题本'},
];

export function QuizTab({wrongIds, onSpeak, onSubmitResult}: QuizTabProps) {
  const [track, setTrack] = useState<QuizTrack>('written');
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [count, setCount] = useState<number>(10);
  const [seed, setSeed] = useState<number>(2025);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [submitted, setSubmitted] = useState<boolean>(false);

  const rawBank = useMemo<QuizQuestion[]>(() => {
    if (track === 'listening') return DB.listeningBank;
    if (track === 'written') return DB.writtenBank;
    if (track === 'reading') return DB.readingBank;
    const set = new Set(wrongIds);
    return ALL_QUESTIONS.filter((q) => set.has(q.id));
  }, [track, wrongIds]);

  const availableTypes = useMemo(() => {
    return Array.from(new Set(rawBank.map((q) => q.type)));
  }, [rawBank]);

  const questions = useMemo(() => {
    return filterQuizQuestions(rawBank, unitFilter, typeFilter, count, seed);
  }, [rawBank, unitFilter, typeFilter, count, seed]);

  const resetPaper = (nextSeed?: number) => {
    setAnswers({});
    setSubmitted(false);
    if (nextSeed !== undefined) setSeed(nextSeed);
  };

  const handleTrackChange = (next: QuizTrack) => {
    setTrack(next);
    setTypeFilter('all');
    resetPaper(seed + 11);
  };

  const answeredCount = questions.filter((q) => {
    const a = answers[q.id];
    return a !== undefined && a !== '';
  }).length;

  const scoreSummary = useMemo(() => {
    if (!submitted) return null;
    let right = 0;
    for (const q of questions) {
      if (isQuestionRight(q, answers[q.id])) right++;
    }
    return {right, total: questions.length};
  }, [submitted, questions, answers]);

  const handleSubmit = () => {
    if (questions.length === 0 || submitted) return;
    const wrong: string[] = [];
    const right: string[] = [];
    for (const q of questions) {
      if (isQuestionRight(q, answers[q.id])) right.push(q.id);
      else wrong.push(q.id);
    }
    setSubmitted(true);
    onSubmitResult(track, right.length, questions.length, wrong, right);
  };

  return (
    <section aria-label="专项题库" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-black text-[#3B2823]">专项题库小测</h1>
          <p className="text-sm text-[#7A5C52] mt-0.5">
            已扩充至全册 <strong className="font-mono text-[#C93E5B]">{ALL_QUESTIONS.length}</strong> 题（纯离线可用）· 错题本当前{' '}
            <span className="font-mono font-bold text-[#3B2823]">{wrongIds.length}</span> 题
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {TRACKS.map((t) => {
            const active = track === t.id;
            const badgeNum = t.id === 'wrong' ? wrongIds.length : t.count;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTrackChange(t.id)}
                className={`h-9 px-3.5 rounded-2xl text-sm font-extrabold border whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#C93E5B] text-white border-[#C93E5B] shadow-xs'
                    : 'bg-white text-[#5B4037] border-[#F2DFD3] hover:border-[#C93E5B]/55'
                }`}
              >
                {t.label}
                {badgeNum !== undefined && badgeNum > 0 ? ` (${badgeNum})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-3xl border border-[#F2DFD3] p-3.5 flex flex-wrap items-center gap-2.5 shadow-xs">
        <select
          value={unitFilter}
          onChange={(e) => {
            setUnitFilter(e.target.value);
            resetPaper();
          }}
          aria-label="筛选单元"
          className="h-10 px-3 rounded-2xl border border-[#F2DFD3] bg-[#FFFDFB] text-sm font-bold text-[#5B4037] focus:outline-none focus:border-[#C93E5B]"
        >
          <option value="all">全部单元</option>
          {DB.units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.code} · {u.cn}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            resetPaper();
          }}
          aria-label="筛选题型"
          className="h-10 px-3 rounded-2xl border border-[#F2DFD3] bg-[#FFFDFB] text-sm font-bold text-[#5B4037] focus:outline-none focus:border-[#C93E5B]"
        >
          <option value="all">全部题型（{availableTypes.length} 类）</option>
          {availableTypes.map((ty) => (
            <option key={ty} value={ty}>
              {ty}
            </option>
          ))}
        </select>

        <select
          value={count}
          onChange={(e) => {
            setCount(Number(e.target.value));
            resetPaper();
          }}
          aria-label="题量"
          className="h-10 px-3 rounded-2xl border border-[#F2DFD3] bg-[#FFFDFB] text-sm font-bold text-[#5B4037] focus:outline-none focus:border-[#C93E5B]"
        >
          <option value={5}>5 题</option>
          <option value={10}>10 题（每日任务推荐）</option>
          <option value={20}>20 题</option>
          <option value={0}>全部题目</option>
        </select>

        <button
          type="button"
          onClick={() => resetPaper(seed + 97)}
          className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-2xl border border-[#F2DFD3] bg-white text-sm font-extrabold text-[#5B4037] hover:border-[#C93E5B] hover:text-[#C93E5B] ml-auto cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>换一批</span>
        </button>
      </div>

      {/* Score summary */}
      {scoreSummary && (
        <div
          role="status"
          className="bg-[#ECFBF5] border border-[#0F8B6D]/30 rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
        >
          <div>
            <p className="text-base font-black text-[#0F8B6D] tabular-nums">
              本次得分：{scoreSummary.right} / {scoreSummary.total}（
              {scoreSummary.total > 0
                ? Math.round((scoreSummary.right / scoreSummary.total) * 100)
                : 0}
              %）
            </p>
            <p className="text-xs text-[#3B2823] mt-0.5">
              已获得 +{scoreSummary.right} 颗学习星，答错的题目已自动加入错题本。
            </p>
          </div>
          <button
            type="button"
            onClick={() => resetPaper(seed + 53)}
            className="h-10 px-4 rounded-2xl bg-[#0F8B6D] text-white text-sm font-extrabold hover:bg-[#0B7158] cursor-pointer"
          >
            再练一组
          </button>
        </div>
      )}

      {/* Question list */}
      {questions.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#F2DFD3] py-14 text-center text-sm text-[#7A5C52]">
          {track === 'wrong'
            ? '太棒了！错题本目前是空的，去做几道专项题巩固一下吧。'
            : '当前筛选条件下暂无题目。'}
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q, idx) => {
            const userAns = answers[q.id];
            const right = submitted ? isQuestionRight(q, userAns) : false;
            return (
              <article
                key={q.id}
                className="bg-white rounded-3xl border border-[#F2DFD3] p-4 sm:p-5 space-y-3 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8C6D63]">
                  <span>
                    <strong className="font-mono text-[#C93E5B]">#{idx + 1}</strong> ·{' '}
                    {q.u.toUpperCase()} · {q.type}
                  </span>
                  {submitted && (
                    <span
                      className={`inline-flex items-center gap-1 font-extrabold ${
                        right ? 'text-[#0F8B6D]' : 'text-[#BE123C]'
                      }`}
                    >
                      {right ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> 正确
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5" /> 待订正
                        </>
                      )}
                    </span>
                  )}
                </div>

                {q.audio && (
                  <button
                    type="button"
                    onClick={() => void speakTwice(q.audio!)}
                    className="inline-flex items-center gap-1.5 h-10 px-4 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold hover:bg-[#B1304C] cursor-pointer shadow-xs"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>播放录音（连读两遍）</span>
                  </button>
                )}

                {q.title && (
                  <h2 className="text-base font-black text-[#3B2823]">{q.title}</h2>
                )}
                {q.passage && (
                  <div className="rounded-2xl bg-[#FFF8F5] border border-[#F2DFD3] p-4 text-sm leading-relaxed text-[#5B4037] whitespace-pre-line">
                    {q.passage}
                  </div>
                )}

                <p className="text-[15px] font-extrabold text-[#3B2823] leading-relaxed">{q.q}</p>

                {q.img && getIconSrc(q.img) && (
                  <img
                    src={getIconSrc(q.img)!}
                    alt="题目配图"
                    className="w-28 h-28 rounded-2xl object-cover border border-[#F2DFD3]"
                  />
                )}

                {q.imgs && q.opts && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {q.imgs.map((imgKey, oi) => {
                      const src = getIconSrc(imgKey);
                      const picked = userAns === oi;
                      const isCorrectOpt = q.ans === oi;
                      let cls = 'border-[#F2DFD3] hover:border-[#C93E5B]';
                      if (submitted) {
                        if (isCorrectOpt) cls = 'border-[#0F8B6D] bg-[#ECFBF5]';
                        else if (picked) cls = 'border-[#E11D48] bg-[#FFF0F3]';
                      } else if (picked) {
                        cls = 'border-[#C93E5B] bg-[#FFF0F3]';
                      }
                      return (
                        <button
                          key={oi}
                          type="button"
                          disabled={submitted}
                          onClick={() => setAnswers((prev) => ({...prev, [q.id]: oi}))}
                          className={`p-3 rounded-2xl border flex flex-col items-center gap-2 transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                        >
                          {src && (
                            <img
                              src={src}
                              alt={`选项 ${q.opts?.[oi]}`}
                              className="w-20 h-20 rounded-xl object-cover"
                            />
                          )}
                          <span className="text-sm font-bold text-[#3B2823]">{q.opts?.[oi]}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {!q.imgs && q.opts && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.opts.map((opt, oi) => {
                      const picked = userAns === oi;
                      const isCorrectOpt = q.ans === oi;
                      let cls =
                        'border-[#F2DFD3] bg-[#FFFDFB] text-[#3B2823] hover:border-[#C93E5B] hover:bg-[#FFF8F6]';
                      if (submitted) {
                        if (isCorrectOpt) cls = 'border-[#0F8B6D] bg-[#ECFBF5] text-[#095C47]';
                        else if (picked) cls = 'border-[#E11D48] bg-[#FFF0F3] text-[#9F1239]';
                      } else if (picked) {
                        cls = 'border-[#C93E5B] bg-[#FFF0F3] text-[#C93E5B]';
                      }
                      return (
                        <button
                          key={oi}
                          type="button"
                          disabled={submitted}
                          onClick={() => setAnswers((prev) => ({...prev, [q.id]: oi}))}
                          className={`px-3.5 py-2.5 rounded-2xl border text-sm font-bold text-left transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                {q.input && (
                  <div className="max-w-sm">
                    <input
                      type="text"
                      disabled={submitted}
                      value={typeof userAns === 'string' ? userAns : ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({...prev, [q.id]: e.target.value}))
                      }
                      placeholder="请输入答案..."
                      autoComplete="off"
                      spellCheck={false}
                      className="w-full h-10 px-3 rounded-2xl border border-[#E8C8B8] text-sm font-semibold focus:outline-none focus:border-[#C93E5B] disabled:bg-[#FAF4F0]"
                    />
                    {submitted && !right && q.ansText && (
                      <p className="text-xs font-extrabold text-[#0F8B6D] mt-1">
                        参考答案：{q.ansText}
                      </p>
                    )}
                  </div>
                )}

                {submitted && (
                  <div className="text-xs sm:text-sm text-[#5B4037] bg-[#FFF8F5] rounded-2xl border border-[#F2DFD3] p-3.5">
                    <span className="font-extrabold text-[#3B2823]">解析：</span>
                    <EnglishText text={q.exp} onSpeak={(p) => onSpeak(p)} />
                  </div>
                )}
              </article>
            );
          })}

          {!submitted && (
            <div className="pt-2 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-[#7A5C52] tabular-nums">
                已作答 {answeredCount} / {questions.length} 题
              </span>
              <button
                type="button"
                onClick={handleSubmit}
                className="h-11 px-6 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold hover:bg-[#B1304C] cursor-pointer shadow-xs"
              >
                提交批改
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
