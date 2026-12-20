import {useMemo, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Mic,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import {DB, getIconSrc} from '../data/curriculum';
import type {TrainMode, VocabItem} from '../types/learning';
import {normalizeAnswerText, seededShuffle} from '../utils/learningLogic';
import {speakTwice} from '../utils/tts';
import {EnglishText} from './EnglishText';

interface TrainTabProps {
  practicedWords: string[];
  onSpeak: (text: string, opts?: {doubleIfWord?: boolean}) => void;
  onEvaluate: (en: string, cn: string) => void;
  onWordDone: (wordEn: string, stars?: number) => void;
}

const MODES: Array<{id: TrainMode; label: string}> = [
  {id: 'recog', label: '识词卡片'},
  {id: 'phonics', label: '音节拆读'},
  {id: 'en2cn', label: '英选汉'},
  {id: 'cn2en', label: '汉选英'},
  {id: 'scramble', label: '字母拼词'},
  {id: 'write', label: '默写(中/图)'},
  {id: 'listen', label: '听写(纯音)'},
  {id: 'cloze', label: '语境填空'},
  {id: 'forms', label: '词形变形'},
];

export function TrainTab({practicedWords, onSpeak, onEvaluate, onWordDone}: TrainTabProps) {
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [mode, setMode] = useState<TrainMode>('recog');
  const [index, setIndex] = useState<number>(0);
  const [seed, setSeed] = useState<number>(101);
  const [writePromptType, setWritePromptType] = useState<'cn' | 'img'>('cn');

  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [typed, setTyped] = useState<string>('');
  const [checked, setChecked] = useState<'idle' | 'right' | 'wrong'>('idle');
  const [pickedTiles, setPickedTiles] = useState<number[]>([]);
  const [showAnswer, setShowAnswer] = useState<boolean>(false);

  const vocabPool = useMemo<VocabItem[]>(() => {
    const base =
      unitFilter === 'all' ? DB.vocab : DB.vocab.filter((v) => v.u === unitFilter);
    if (mode === 'write' && writePromptType === 'img') {
      const withImg = base.filter((v) => Boolean(getIconSrc(v.icon)));
      return withImg.length ? withImg : base;
    }
    if (mode === 'scramble') {
      const singleOrShort = base.filter((v) => v.en.length <= 18);
      return singleOrShort.length ? singleOrShort : base;
    }
    return base;
  }, [unitFilter, mode, writePromptType]);

  const totalItems = mode === 'forms' ? DB.formDrills.length : vocabPool.length;
  const safeIndex = totalItems > 0 ? ((index % totalItems) + totalItems) % totalItems : 0;
  const currentWord = vocabPool[safeIndex];
  const currentDrill = DB.formDrills[safeIndex];

  const resetInteraction = () => {
    setSelectedOpt(null);
    setTyped('');
    setChecked('idle');
    setPickedTiles([]);
    setShowAnswer(false);
  };

  const changeMode = (next: TrainMode) => {
    setMode(next);
    setIndex(0);
    setSeed((s) => s + 13);
    resetInteraction();
  };

  const changeUnit = (next: string) => {
    setUnitFilter(next);
    setIndex(0);
    resetInteraction();
  };

  const step = (delta: number) => {
    setIndex((i) => i + delta);
    setSeed((s) => s + 7);
    resetInteraction();
  };

  const mcqOptions = useMemo(() => {
    if (!currentWord || (mode !== 'en2cn' && mode !== 'cn2en')) return [];
    const others = DB.vocab.filter((v) => v.en !== currentWord.en);
    const distractors = seededShuffle(others, seed + safeIndex * 31).slice(0, 3);
    return seededShuffle([currentWord, ...distractors], seed + safeIndex * 17);
  }, [currentWord, mode, seed, safeIndex]);

  const scrambleTiles = useMemo(() => {
    if (!currentWord || mode !== 'scramble') return [];
    const target = currentWord.en.replace(/\s+/g, '');
    const indexed = target.split('').map((ch, i) => ({ch, i}));
    return seededShuffle(indexed, seed + safeIndex * 23);
  }, [currentWord, mode, seed, safeIndex]);

  const practicedSet = useMemo(() => new Set(practicedWords), [practicedWords]);

  const handleMcqPick = (isCorrect: boolean, key: string, wordEn: string) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(key);
    if (isCorrect) {
      setChecked('right');
      onWordDone(wordEn, 1);
    } else {
      setChecked('wrong');
    }
  };

  const handleCheckTyped = (expected: string, wordEn: string) => {
    if (!typed.trim()) return;
    const ok = normalizeAnswerText(typed) === normalizeAnswerText(expected);
    setChecked(ok ? 'right' : 'wrong');
    if (ok) {
      onWordDone(wordEn, 1);
    }
  };

  const handleCheckScramble = () => {
    if (!currentWord) return;
    const built = pickedTiles.map((idx) => scrambleTiles[idx]?.ch || '').join('');
    const target = currentWord.en.replace(/\s+/g, '');
    const ok = built.toLowerCase() === target.toLowerCase();
    setChecked(ok ? 'right' : 'wrong');
    if (ok) {
      onWordDone(currentWord.en, 1);
    }
  };

  const iconSrc = currentWord ? getIconSrc(currentWord.icon) : null;

  return (
    <section aria-label="单词训练" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-black text-[#3B2823]">趣味单词闯关</h1>
          <p className="text-sm text-[#7A5C52] mt-0.5">
            已掌握{' '}
            <span className="font-mono font-extrabold text-[#0F8B6D] tabular-nums">
              {practicedWords.length}/{DB.vocab.length}
            </span>{' '}
            词 · 单词点读默认先升调 ↗ 再降调 ↘
          </p>
        </div>

        {mode !== 'forms' && (
          <select
            value={unitFilter}
            onChange={(e) => changeUnit(e.target.value)}
            aria-label="选择训练单元"
            className="h-10 px-3.5 rounded-2xl border border-[#F2DFD3] bg-white text-sm font-bold text-[#5B4037] focus:outline-none focus:border-[#C93E5B]"
          >
            <option value="all">全册词汇（{DB.vocab.length}）</option>
            {DB.units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.code} · {u.cn}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* 9-mode selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {MODES.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => changeMode(m.id)}
              className={`h-9 px-3.5 rounded-2xl text-sm font-extrabold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#C93E5B] text-white border-[#C93E5B] shadow-xs'
                  : 'bg-white text-[#5B4037] border-[#F2DFD3] hover:border-[#C93E5B]/55'
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Active training stage */}
      <div className="bg-white rounded-3xl border border-[#F2DFD3] overflow-hidden shadow-[0_6px_22px_rgba(201,62,91,0.06)]">
        <div className="px-5 py-3 bg-[#FFF7F3] border-b border-[#F6E6DC] flex items-center justify-between text-xs text-[#7A5C52]">
          <span className="font-extrabold text-[#3B2823]">
            {MODES.find((m) => m.id === mode)?.label}
            {mode !== 'forms' && currentWord ? ` · ${currentWord.u.toUpperCase()}` : ''}
            {mode !== 'forms' && currentWord && practicedSet.has(currentWord.en) ? ' · 已练' : ''}
          </span>
          <span className="font-mono font-extrabold tabular-nums text-[#C93E5B]">
            {safeIndex + 1} / {totalItems}
          </span>
        </div>

        <div className="p-6 sm:p-8 min-h-[300px] flex flex-col items-center justify-center text-center">
          {/* 1. Recognition card */}
          {mode === 'recog' && currentWord && (
            <div className="w-full max-w-md space-y-4">
              {iconSrc && (
                <img
                  src={iconSrc}
                  alt={currentWord.cn}
                  className="w-28 h-28 mx-auto rounded-3xl object-cover border-2 border-[#F2DFD3] shadow-xs"
                />
              )}
              <div>
                <h2 className="font-display text-3xl font-black text-[#3B2823] tracking-tight">
                  {currentWord.en}
                </h2>
                <p className="text-lg text-[#7A5C52] font-semibold mt-1">{currentWord.cn}</p>
              </div>
              <div className="text-sm text-[#5B4037] space-y-1.5 bg-[#FFF8F5] rounded-2xl p-4 text-left border border-[#F2DFD3]">
                <p>
                  <span className="font-extrabold text-[#3B2823]">拼读技巧：</span>
                  {currentWord.spell}
                </p>
                <p>
                  <span className="font-extrabold text-[#3B2823]">词形变化：</span>
                  {currentWord.forms}
                </p>
                <p>
                  <span className="font-extrabold text-[#3B2823]">例句：</span>
                  {currentWord.cloze.replace(/_{2,}/, currentWord.en)}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onSpeak(currentWord.en, {doubleIfWord: true});
                    onWordDone(currentWord.en, 1);
                  }}
                  className="inline-flex items-center gap-1.5 h-10 px-5 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold hover:bg-[#B1304C] cursor-pointer shadow-xs"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>升降调领读 (↗↘)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEvaluate(currentWord.en, currentWord.cn)}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-2xl border border-[#F2DFD3] bg-white text-sm font-extrabold text-[#5B4037] hover:border-[#0F8B6D] hover:text-[#0F8B6D] cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                  <span>跟读评测</span>
                </button>
              </div>
            </div>
          )}

          {/* 2. Phonics syllable breakdown */}
          {mode === 'phonics' && currentWord && (
            <div className="w-full max-w-md space-y-5">
              <p className="text-sm text-[#7A5C52]">按音节拼读，点击音节块或按钮跟读整个单词</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {currentWord.syl.map((part, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      onSpeak(currentWord.en, {doubleIfWord: true});
                      onWordDone(currentWord.en, 1);
                    }}
                    className="px-4 py-3 rounded-2xl border-2 border-[#C93E5B]/35 bg-[#FFF0F3] text-2xl font-black text-[#C93E5B] hover:border-[#C93E5B] cursor-pointer"
                  >
                    {part}
                  </button>
                ))}
              </div>
              <p className="text-base font-extrabold text-[#3B2823]">{currentWord.cn}</p>
              <p className="text-sm text-[#7A5C52]">{currentWord.spell}</p>
              <button
                type="button"
                onClick={() => {
                  onSpeak(currentWord.en, {doubleIfWord: true});
                  onWordDone(currentWord.en, 1);
                }}
                className="inline-flex items-center gap-1.5 h-10 px-5 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold hover:bg-[#B1304C] cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>升降调连读整词</span>
              </button>
            </div>
          )}

          {/* 3 & 4. EN->CN / CN->EN */}
          {(mode === 'en2cn' || mode === 'cn2en') && currentWord && (
            <div className="w-full max-w-lg space-y-5">
              <div>
                <p className="text-xs font-extrabold text-[#8C6D63] mb-1">
                  {mode === 'en2cn' ? '选出正确的中文意思' : '选出正确的英文表达'}
                </p>
                <h2 className="font-display text-2xl font-black text-[#3B2823]">
                  {mode === 'en2cn' ? currentWord.en : currentWord.cn}
                </h2>
                {mode === 'en2cn' && (
                  <button
                    type="button"
                    onClick={() => onSpeak(currentWord.en, {doubleIfWord: true})}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-extrabold text-[#C93E5B] hover:underline cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>升降调朗读</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {mcqOptions.map((opt) => {
                  const isCorrect = opt.en === currentWord.en;
                  const isPicked = selectedOpt === opt.en;
                  let cls =
                    'border-[#F2DFD3] bg-[#FFFDFB] text-[#3B2823] hover:border-[#C93E5B] hover:bg-[#FFF8F6]';
                  if (selectedOpt !== null) {
                    if (isCorrect) cls = 'border-[#0F8B6D] bg-[#ECFBF5] text-[#095C47]';
                    else if (isPicked) cls = 'border-[#E11D48] bg-[#FFF0F3] text-[#9F1239]';
                    else cls = 'border-[#F5E6DC] bg-[#FAF4F0] text-[#B39A90]';
                  }
                  return (
                    <button
                      key={opt.en}
                      type="button"
                      disabled={selectedOpt !== null}
                      onClick={() => handleMcqPick(isCorrect, opt.en, currentWord.en)}
                      className={`p-3.5 rounded-2xl border text-sm font-extrabold transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      {mode === 'en2cn' ? opt.cn : opt.en}
                    </button>
                  );
                })}
              </div>
              {checked !== 'idle' && (
                <FeedbackLine
                  ok={checked === 'right'}
                  answer={`${currentWord.en} — ${currentWord.cn}`}
                />
              )}
            </div>
          )}

          {/* 5. Scramble */}
          {mode === 'scramble' && currentWord && (
            <div className="w-full max-w-lg space-y-5">
              <div>
                <p className="text-xs font-extrabold text-[#8C6D63] mb-1">点击打乱的字母拼出单词</p>
                <h2 className="font-display text-xl font-black text-[#3B2823]">
                  {currentWord.cn}
                </h2>
                <button
                  type="button"
                  onClick={() => onSpeak(currentWord.en, {doubleIfWord: true})}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-extrabold text-[#C93E5B] hover:underline cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>听读音提示</span>
                </button>
              </div>
              <div className="min-h-[54px] px-3 py-2 rounded-2xl border-2 border-dashed border-[#E8C8B8] bg-[#FFF8F5] flex flex-wrap items-center justify-center gap-1.5">
                {pickedTiles.length === 0 ? (
                  <span className="text-xs text-[#9E7F74]">按顺序点击下方字母</span>
                ) : (
                  pickedTiles.map((tileIdx, pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => {
                        setPickedTiles((prev) => prev.filter((_, i) => i !== pos));
                        setChecked('idle');
                      }}
                      className="w-10 h-10 rounded-2xl bg-[#C93E5B] text-white font-mono font-bold text-base cursor-pointer"
                    >
                      {scrambleTiles[tileIdx]?.ch}
                    </button>
                  ))
                )}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {scrambleTiles.map((tile, idx) => {
                  const used = pickedTiles.includes(idx);
                  return (
                    <button
                      key={tile.i}
                      type="button"
                      disabled={used}
                      onClick={() => {
                        setPickedTiles((prev) => [...prev, idx]);
                        setChecked('idle');
                      }}
                      className={`w-10 h-10 rounded-2xl border font-mono font-bold text-base transition-colors cursor-pointer ${
                        used
                          ? 'border-[#F5E6DC] bg-[#FAF4F0] text-[#D8C1B6] cursor-default'
                          : 'border-[#E8C8B8] bg-white text-[#3B2823] hover:border-[#C93E5B]'
                      }`}
                    >
                      {tile.ch}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPickedTiles([]);
                    setChecked('idle');
                  }}
                  className="inline-flex items-center gap-1 h-10 px-4 rounded-2xl border border-[#F2DFD3] text-sm font-bold text-[#5B4037] hover:bg-[#FFF7F3] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>清空</span>
                </button>
                <button
                  type="button"
                  onClick={handleCheckScramble}
                  className="h-10 px-5 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold hover:bg-[#B1304C] cursor-pointer"
                >
                  检查拼写
                </button>
              </div>
              {checked !== 'idle' && (
                <FeedbackLine ok={checked === 'right'} answer={currentWord.en} />
              )}
            </div>
          )}

          {/* 6. Write (Strictly CN-only OR Image-only, NO audio button) */}
          {mode === 'write' && currentWord && (
            <div className="w-full max-w-md space-y-5">
              <div className="inline-flex items-center rounded-2xl border border-[#F2DFD3] bg-[#FFF7F3] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setWritePromptType('cn');
                    setIndex(0);
                    resetInteraction();
                  }}
                  className={`px-3.5 py-1.5 text-xs font-extrabold rounded-xl cursor-pointer ${
                    writePromptType === 'cn'
                      ? 'bg-white text-[#C93E5B] shadow-xs'
                      : 'text-[#7A5C52]'
                  }`}
                >
                  仅看中文
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWritePromptType('img');
                    setIndex(0);
                    resetInteraction();
                  }}
                  className={`px-3.5 py-1.5 text-xs font-extrabold rounded-xl cursor-pointer ${
                    writePromptType === 'img'
                      ? 'bg-white text-[#C93E5B] shadow-xs'
                      : 'text-[#7A5C52]'
                  }`}
                >
                  仅看图片
                </button>
              </div>

              {writePromptType === 'cn' ? (
                <div className="py-3">
                  <p className="text-xs text-[#8C6D63] mb-1">看中文默写英文（无发音提示）</p>
                  <h2 className="font-display text-2xl font-black text-[#3B2823]">
                    {currentWord.cn}
                  </h2>
                </div>
              ) : (
                <div className="py-2">
                  <p className="text-xs text-[#8C6D63] mb-2">看图片默写英文（无中文与发音提示）</p>
                  {iconSrc ? (
                    <img
                      src={iconSrc}
                      alt="默写提示图片"
                      className="w-28 h-28 mx-auto rounded-3xl object-cover border-2 border-[#F2DFD3]"
                    />
                  ) : (
                    <p className="text-sm text-[#7A5C52]">该词暂无配图，请切换「仅看中文」</p>
                  )}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCheckTyped(currentWord.en, currentWord.en);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={typed}
                  onChange={(e) => {
                    setTyped(e.target.value);
                    setChecked('idle');
                  }}
                  placeholder="输入英文单词或短语..."
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="flex-1 h-11 px-3.5 rounded-2xl border border-[#E8C8B8] text-base font-semibold focus:outline-none focus:border-[#C93E5B]"
                />
                <button
                  type="submit"
                  className="h-11 px-5 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold hover:bg-[#B1304C] whitespace-nowrap cursor-pointer"
                >
                  核对
                </button>
              </form>

              <button
                type="button"
                onClick={() => setShowAnswer((s) => !s)}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#8C6D63] hover:text-[#3B2823] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{showAnswer ? `答案：${currentWord.en}` : '查看答案'}</span>
              </button>

              {checked !== 'idle' && (
                <FeedbackLine
                  ok={checked === 'right'}
                  answer={`${currentWord.en}（${currentWord.cn}）`}
                />
              )}
            </div>
          )}

          {/* 7. Listen (Strictly Audio-only prompt) */}
          {mode === 'listen' && currentWord && (
            <div className="w-full max-w-md space-y-5">
              <p className="text-xs font-extrabold text-[#8C6D63]">
                纯听音默写（先升调 ↗ 后降调 ↘，不显示中文与图片）
              </p>
              <button
                type="button"
                onClick={() => void speakTwice(currentWord.en)}
                className="w-22 h-22 mx-auto rounded-full bg-[#C93E5B] text-white flex flex-col items-center justify-center gap-1 hover:bg-[#B1304C] active:scale-95 transition cursor-pointer shadow-md"
                aria-label="播放听写录音"
              >
                <Volume2 className="w-7 h-7" />
                <span className="text-[11px] font-extrabold">升调+降调</span>
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCheckTyped(currentWord.en, currentWord.en);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={typed}
                  onChange={(e) => {
                    setTyped(e.target.value);
                    setChecked('idle');
                  }}
                  placeholder="听录音输入英文..."
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="flex-1 h-11 px-3.5 rounded-2xl border border-[#E8C8B8] text-base font-semibold focus:outline-none focus:border-[#C93E5B]"
                />
                <button
                  type="submit"
                  className="h-11 px-5 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold hover:bg-[#B1304C] whitespace-nowrap cursor-pointer"
                >
                  核对
                </button>
              </form>

              <button
                type="button"
                onClick={() => setShowAnswer((s) => !s)}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#8C6D63] hover:text-[#3B2823] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>
                  {showAnswer ? `答案：${currentWord.en}（${currentWord.cn}）` : '查看答案'}
                </span>
              </button>

              {checked !== 'idle' && (
                <FeedbackLine
                  ok={checked === 'right'}
                  answer={`${currentWord.en}（${currentWord.cn}）`}
                />
              )}
            </div>
          )}

          {/* 8. Cloze */}
          {mode === 'cloze' && currentWord && (
            <div className="w-full max-w-lg space-y-5">
              <div>
                <p className="text-xs font-extrabold text-[#8C6D63] mb-2">
                  根据中文提示补全句子：{currentWord.cn}
                </p>
                <p className="text-xl font-black text-[#3B2823] leading-relaxed">
                  {currentWord.cloze}
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCheckTyped(currentWord.en, currentWord.en);
                }}
                className="flex gap-2 max-w-md mx-auto"
              >
                <input
                  type="text"
                  value={typed}
                  onChange={(e) => {
                    setTyped(e.target.value);
                    setChecked('idle');
                  }}
                  placeholder="填入缺失的单词或短语..."
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="flex-1 h-11 px-3.5 rounded-2xl border border-[#E8C8B8] text-base font-semibold focus:outline-none focus:border-[#C93E5B]"
                />
                <button
                  type="submit"
                  className="h-11 px-5 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold hover:bg-[#B1304C] cursor-pointer"
                >
                  核对
                </button>
              </form>
              {checked !== 'idle' && (
                <FeedbackLine ok={checked === 'right'} answer={currentWord.en} />
              )}
            </div>
          )}

          {/* 9. Form drills */}
          {mode === 'forms' && currentDrill && (
            <div className="w-full max-w-lg space-y-5">
              <div>
                <p className="text-xs font-extrabold text-[#C93E5B] mb-1.5">{currentDrill.cat}</p>
                <p className="text-xl font-black text-[#3B2823] leading-relaxed">
                  {currentDrill.prompt}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {currentDrill.opts.map((opt) => {
                  const isCorrect = opt === currentDrill.ans;
                  const isPicked = selectedOpt === opt;
                  let cls =
                    'border-[#F2DFD3] bg-[#FFFDFB] text-[#3B2823] hover:border-[#C93E5B]';
                  if (selectedOpt !== null) {
                    if (isCorrect) cls = 'border-[#0F8B6D] bg-[#ECFBF5] text-[#095C47]';
                    else if (isPicked) cls = 'border-[#E11D48] bg-[#FFF0F3] text-[#9F1239]';
                    else cls = 'border-[#F5E6DC] bg-[#FAF4F0] text-[#B39A90]';
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={selectedOpt !== null}
                      onClick={() => handleMcqPick(isCorrect, opt, currentDrill.ans)}
                      className={`p-3.5 rounded-2xl border text-base font-extrabold transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {selectedOpt !== null && (
                <div className="text-left text-sm bg-[#FFF8F5] rounded-2xl border border-[#F2DFD3] p-4 text-[#5B4037]">
                  <EnglishText text={currentDrill.exp} onSpeak={(p) => onSpeak(p)} />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer prev/next */}
        <div className="px-5 py-3.5 bg-[#FFF7F3] border-t border-[#F6E6DC] flex items-center justify-between">
          <button
            type="button"
            onClick={() => step(-1)}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-2xl border border-[#F2DFD3] bg-white text-sm font-extrabold text-[#5B4037] hover:border-[#C93E5B] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>上一个</span>
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold hover:bg-[#B1304C] cursor-pointer shadow-xs"
          >
            <span>下一个</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

function FeedbackLine({ok, answer}: {ok: boolean; answer: string}) {
  return (
    <div
      className={`inline-flex items-center gap-1.5 text-sm font-extrabold ${
        ok ? 'text-[#0F8B6D]' : 'text-[#BE123C]'
      }`}
    >
      {ok ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
      <span>{ok ? `回答正确！${answer}` : `正确答案：${answer}`}</span>
    </div>
  );
}
