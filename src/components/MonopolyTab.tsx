import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Award,
  Car,
  CheckCircle2,
  Coins,
  Dices,
  Flag,
  Lock,
  Mic,
  Music,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Trophy,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {MainTab, QuizQuestion, QuizTrack} from '../types/learning';
import type {DailyMissionSummary} from '../utils/learningLogic';
import {DB, getIconSrc} from '../data/curriculum';
import {
  BOOST_SHOP_ITEMS,
  getCharacterById,
  MONOPOLY_ACHIEVEMENTS,
  MONOPOLY_CHARACTERS,
  MONOPOLY_STAGES,
  type BoostItemId,
  type CharacterId,
  type CharacterTier,
  type TileKind,
} from '../data/monopolyData';
import {
  advanceToken,
  applyTileReward,
  buyBoostItem,
  canSwitchCharacter,
  checkWordAnswer,
  consumeLuckyDice,
  createInitialMonopolyState,
  evaluateAchievements,
  getAchievementProgress,
  isCharacterUnlocked,
  pickBossExamQuestions,
  pickTileTask,
  resolveBossExam,
  rollDice,
  sanitizeMonopolyState,
  selectCharacter,
  switchStage,
  type MonopolySaveState,
  type MonopolyTileTask,
} from '../utils/monopolyLogic';
import {bgmEngine} from '../utils/bgmEngine';
import {CharacterAvatar} from './CharacterAvatar';
import {Monopoly3DTurntable} from './Monopoly3DTurntable';
import driveDioramaImg from '../assets/images/nb_chancheng_shunde_drive_1797746472696.jpg';

const STORAGE_KEY = 'xc_pep4a_monopoly_v2';
const LEGACY_STORAGE_KEY = 'xc_pep4a_monopoly_v1';

interface MonopolyTabProps {
  dailyMission: DailyMissionSummary;
  onSelectTab: (tab: MainTab) => void;
  onSpeak: (text: string, opts?: {doubleIfWord?: boolean; tone?: string}) => void;
  onEvaluate: (en: string, cn: string) => void;
  onWordDone: (wordEn: string, stars: number) => void;
  onQuizSubmit: (
    track: QuizTrack,
    correct: number,
    total: number,
    wrongIds: string[],
    rightIds: string[],
  ) => void;
  onToast: (msg: string) => void;
}

const ALL_QUIZ_QUESTIONS: QuizQuestion[] = [
  ...DB.listeningBank,
  ...DB.writtenBank,
  ...DB.readingBank,
];

function loadMonopolyState(): MonopolySaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createInitialMonopolyState();
    return sanitizeMonopolyState(JSON.parse(raw));
  } catch {
    return createInitialMonopolyState();
  }
}

function stripOptionLetterPrefix(raw: string): string {
  return String(raw || '').replace(/^[A-Da-d][.．、]\s*/, '').trim();
}

function tileKindLabel(kind: TileKind): string {
  switch (kind) {
    case 'start':
      return '发车起点';
    case 'spell':
      return '单词默写';
    case 'dictation':
      return '语音听写';
    case 'quiz':
      return '单题挑战';
    case 'speak':
      return '口语跟读';
    case 'chance':
      return '岭南奇遇';
    case 'rest':
      return '水乡驿站';
    case 'boss_gate':
      return '5题套题大考';
    default:
      return '趣味格子';
  }
}

function buildWordHint(word: string, extraLetters: boolean): string {
  const clean = word.trim();
  if (clean.length <= 2) return clean[0] + '_'.repeat(Math.max(0, clean.length - 1));
  const revealCount = extraLetters ? Math.min(clean.length - 1, 3) : 1;
  return clean
    .split('')
    .map((ch, idx) => {
      if (ch === ' ' || ch === '-' || ch === "'") return ch;
      if (idx < revealCount || idx === clean.length - 1) return ch;
      return '_';
    })
    .join(' ');
}

const TIER_ORDER: CharacterTier[] = ['SSR', 'S', 'A', 'B'];
const TIER_SECTION_TITLES: Record<CharacterTier, {title: string; desc: string}> = {
  SSR: {title: 'SSR 传说级', desc: '高阶成就解锁 · 全能巅峰伙伴'},
  S: {title: 'S 典藏级', desc: '专项成就解锁 · 岭南福运搭档'},
  A: {title: 'A 进阶组', desc: '自驾闯关解锁 · 人气特长明星'},
  B: {title: 'B 启航组', desc: '开局直接可用 · 温柔贴心领航'},
};

export function MonopolyTab({
  dailyMission,
  onSelectTab,
  onSpeak,
  onEvaluate,
  onWordDone,
  onQuizSubmit,
  onToast,
}: MonopolyTabProps) {
  const [state, setState] = useState<MonopolySaveState>(() => loadMonopolyState());
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [diceValue, setDiceValue] = useState<number>(6);
  const [hopPath, setHopPath] = useState<number[] | null>(null);
  const [hopRunId, setHopRunId] = useState<number>(0);
  const [selectedTilePreview, setSelectedTilePreview] = useState<number | null>(null);
  const [luckyPickerOpen, setLuckyPickerOpen] = useState<boolean>(false);

  // Modals
  const [charModalOpen, setCharModalOpen] = useState<boolean>(false);
  const [shopModalOpen, setShopModalOpen] = useState<boolean>(false);
  const [achModalOpen, setAchModalOpen] = useState<boolean>(false);

  // Active Per-Hop Task
  const [activeTask, setActiveTask] = useState<MonopolyTileTask | null>(null);
  const [taskInput, setTaskInput] = useState<string>('');
  const [taskQuizChoice, setTaskQuizChoice] = useState<number | null>(null);
  const [taskFeedback, setTaskFeedback] = useState<{ok: boolean; msg: string} | null>(null);
  const [taskEliminatedOpt, setTaskEliminatedOpt] = useState<number | null>(null);

  // 5-Question Stage Boss Exam
  const [bossOpen, setBossOpen] = useState<boolean>(false);
  const [bossQuestions, setBossQuestions] = useState<QuizQuestion[]>([]);
  const [bossAnswers, setBossAnswers] = useState<Record<string, number | string>>({});
  const [bossSubmitted, setBossSubmitted] = useState<boolean>(false);
  const [bossSummary, setBossSummary] = useState<{
    correct: number;
    total: number;
    passed: boolean;
    usedShield: boolean;
    bonusCoins: number;
    bonusStars: number;
    unlockedNextStageName: string | null;
  } | null>(null);

  const pendingRollRef = useRef<{
    finalTileIdx: number;
    crossedStart: boolean;
    seed: number;
  } | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  const currentStage = MONOPOLY_STAGES[state.currentStageIdx] || MONOPOLY_STAGES[0];
  const currentChar = getCharacterById(state.characterId);
  const canSwitchNow = canSwitchCharacter(state);

  // Persist save state cleanly
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  // Evaluate achievements cleanly whenever state changes or daily goal is achieved
  const runAchievementCheck = useCallback(
    (nextState: MonopolySaveState): MonopolySaveState => {
      const res = evaluateAchievements(nextState, dailyMission.allDone);
      if (res.newlyUnlocked.length > 0) {
        bgmEngine.playSfx('achievement');
        const firstTitle =
          MONOPOLY_ACHIEVEMENTS.find((a) => a.id === res.newlyUnlocked[0])?.title || '新成就';
        const charNotice =
          res.newlyUnlockedChars.length > 0
            ? `，解锁新角色「${getCharacterById(res.newlyUnlockedChars[0]).name}」！`
            : `，奖励 +${res.rewardCoinsEarned} 桔子币！`;
        onToast(`达成成就「${firstTitle}」${charNotice}`);
      }
      return res.nextState;
    },
    [dailyMission.allDone, onToast],
  );

  // Award "自律小达人" achievement as soon as user enters unlocked Monopoly
  useEffect(() => {
    if (!dailyMission.allDone) return;
    setState((prev) => {
      if (prev.unlockedAchievements.includes('daily_hero')) return prev;
      return runAchievementCheck(prev);
    });
  }, [dailyMission.allDone, runAchievementCheck]);

  // BGM lifecycle (only plays when unlocked & enabled)
  useEffect(() => {
    if (!dailyMission.allDone || !state.bgmEnabled) {
      bgmEngine.stop();
      return;
    }
    bgmEngine.start(currentStage.id, state.bgmVolume);
    return () => {
      bgmEngine.stop();
    };
  }, [dailyMission.allDone, state.bgmEnabled, state.bgmVolume, currentStage.id]);

  // Trigger a dice roll (normal random 1-6 or lucky dice chosen 1-6)
  const executeRoll = useCallback(
    (chosenSteps?: number) => {
      if (isRolling || activeTask || bossOpen) return;
      const useLucky = typeof chosenSteps === 'number' && chosenSteps >= 1 && chosenSteps <= 6;
      const steps = useLucky ? chosenSteps : rollDice();

      setLuckyPickerOpen(false);
      setSelectedTilePreview(null);
      setDiceValue(steps);
      setIsRolling(true);
      bgmEngine.playSfx('dice');

      const baseState = useLucky ? consumeLuckyDice(stateRef.current) : stateRef.current;
      const adv = advanceToken(baseState, steps);
      const checkedNext = runAchievementCheck(adv.nextState);
      setState(checkedNext);

      pendingRollRef.current = {
        finalTileIdx: adv.landedTile.index,
        crossedStart: adv.crossedStart,
        seed: Date.now() + checkedNext.totalRolls * 97,
      };
      setHopPath(adv.pathIndices);
      setHopRunId((id) => id + 1);

      if (useLucky) {
        onToast(`遥控幸运骰生效：精准跳跃 ${steps} 步！`);
      }
    },
    [activeTask, bossOpen, isRolling, onToast, runAchievementCheck],
  );

  const handleHopStep = useCallback((_tileIdx: number) => {
    bgmEngine.playSfx('step');
  }, []);

  const handleHopComplete = useCallback(
    (finalTileIdx: number) => {
      setIsRolling(false);
      setHopPath(null);

      const pending = pendingRollRef.current;
      pendingRollRef.current = null;
      const stageNow = MONOPOLY_STAGES[stateRef.current.currentStageIdx] || MONOPOLY_STAGES[0];
      const landedTile = stageNow.tiles[finalTileIdx] || stageNow.tiles[0];
      const task = pickTileTask(
        stageNow,
        landedTile,
        DB.vocab,
        ALL_QUIZ_QUESTIONS,
        DB.units,
        pending?.seed || Date.now(),
      );

      setTaskInput('');
      setTaskQuizChoice(null);
      setTaskFeedback(null);

      // If Hint Scroll is active and landed on multiple-choice quiz, eliminate 1 wrong option
      if (
        task.kind === 'quiz' &&
        !task.question.input &&
        stateRef.current.activeHintScroll &&
        task.question.opts &&
        task.question.opts.length >= 3
      ) {
        const wrongIdx = task.question.opts.findIndex((_, idx) => idx !== Number(task.question.ans));
        setTaskEliminatedOpt(wrongIdx >= 0 ? wrongIdx : null);
      } else {
        setTaskEliminatedOpt(null);
      }

      setActiveTask(task);

      if (task.kind === 'dictation') {
        onSpeak(task.word.en, {doubleIfWord: true});
      } else if (task.kind === 'quiz' && task.question.audio) {
        onSpeak(task.question.audio, {doubleIfWord: false});
      }
    },
    [onSpeak],
  );

  // Open 5-question stage boss exam
  const openBossExam = useCallback(() => {
    if (isRolling) return;
    const stageNow = MONOPOLY_STAGES[stateRef.current.currentStageIdx] || MONOPOLY_STAGES[0];
    const picked = pickBossExamQuestions(
      stageNow,
      ALL_QUIZ_QUESTIONS,
      Date.now() + stageNow.index * 131 + stateRef.current.totalRolls * 17,
      5,
    );
    setActiveTask(null);
    setBossQuestions(picked);
    setBossAnswers({});
    setBossSubmitted(false);
    setBossSummary(null);
    setBossOpen(true);
  }, [isRolling]);

  // Complete a simple tile (start / rest / chance / speak)
  const handleClaimTileTask = () => {
    if (!activeTask) return;
    const tile = activeTask.tile;

    if (activeTask.kind === 'boss_gate') {
      openBossExam();
      return;
    }

    let extraSteps = 0;
    let baseCoins = tile.rewardCoins;
    let baseStars = tile.rewardStars;
    if (activeTask.kind === 'chance') {
      baseCoins = activeTask.card.coinsDelta;
      baseStars = activeTask.card.starsDelta;
      extraSteps = activeTask.card.bonusSteps;
    }

    const reward = applyTileReward(stateRef.current, baseCoins, baseStars, tile.kind);
    const nextWithAch = runAchievementCheck(reward.nextState);
    setState(nextWithAch);
    bgmEngine.playSfx('correct');
    onToast(
      `收获 +${reward.earnedCoins} 桔子币${reward.doubled ? '（2×双倍！）' : ''}，+${reward.earnedStars} ★`,
    );
    setActiveTask(null);

    // If chance card grants bonus steps, animate an automatic bonus hop on the 3D board!
    if (extraSteps > 0) {
      setTimeout(() => {
        const adv = advanceToken(stateRef.current, extraSteps);
        setState(runAchievementCheck(adv.nextState));
        setDiceValue(extraSteps);
        setIsRolling(true);
        pendingRollRef.current = {
          finalTileIdx: adv.landedTile.index,
          crossedStart: adv.crossedStart,
          seed: Date.now() + 777,
        };
        setHopPath(adv.pathIndices);
        setHopRunId((id) => id + 1);
      }, 220);
    }
  };

  // Submit spell / dictation word task
  const handleSubmitWordTask = () => {
    if (!activeTask || (activeTask.kind !== 'spell' && activeTask.kind !== 'dictation')) return;
    const ok = checkWordAnswer(taskInput, activeTask.word.en);
    if (ok) {
      const reward = applyTileReward(
        stateRef.current,
        activeTask.tile.rewardCoins,
        activeTask.tile.rewardStars,
        activeTask.tile.kind,
      );
      setState(runAchievementCheck(reward.nextState));
      onWordDone(activeTask.word.en, 1);
      bgmEngine.playSfx('correct');
      setTaskFeedback({
        ok: true,
        msg: `拼写完全正确！「${activeTask.word.en}」+${reward.earnedCoins} 桔子币${reward.doubled ? '（2×）' : ''}`,
      });
    } else {
      bgmEngine.playSfx('wrong');
      setTaskFeedback({
        ok: false,
        msg: `差一点点！正确拼写是 ${activeTask.word.en}（${activeTask.word.cn}），再试一次或直接继续。`,
      });
    }
  };

  // Submit single-question quiz tile
  const handleSubmitSingleQuiz = (optIdx: number) => {
    if (!activeTask || activeTask.kind !== 'quiz' || taskFeedback?.ok) return;
    setTaskQuizChoice(optIdx);
    const q = activeTask.question;
    const ok = optIdx === Number(q.ans);
    if (ok) {
      const reward = applyTileReward(
        stateRef.current,
        activeTask.tile.rewardCoins,
        activeTask.tile.rewardStars,
        'quiz',
      );
      setState(runAchievementCheck(reward.nextState));
      onQuizSubmit(q.audio ? 'listening' : 'written', 1, 1, [], [q.id]);
      bgmEngine.playSfx('correct');
      setTaskFeedback({
        ok: true,
        msg: `答对啦！+${reward.earnedCoins} 桔子币${reward.doubled ? '（2×）' : ''}。${q.exp || ''}`,
      });
    } else {
      onQuizSubmit(q.audio ? 'listening' : 'written', 0, 1, [q.id], []);
      bgmEngine.playSfx('wrong');
      setTaskFeedback({
        ok: false,
        msg: `这题选错啦！解析：${q.exp || '结合词义和句型再想一想哦！'}`,
      });
    }
  };

  // Submit 5-question stage boss exam
  const handleSubmitBossExam = () => {
    if (bossSubmitted || bossQuestions.length === 0) return;
    let correct = 0;
    const wrongIds: string[] = [];
    const rightIds: string[] = [];

    for (const q of bossQuestions) {
      const ans = bossAnswers[q.id];
      const ok = q.input
        ? checkWordAnswer(String(ans || ''), q.ansText || '')
        : Number(ans) === Number(q.ans);
      if (ok) {
        correct++;
        rightIds.push(q.id);
      } else {
        wrongIds.push(q.id);
      }
    }

    const res = resolveBossExam(stateRef.current, correct, bossQuestions.length);
    const nextWithAch = runAchievementCheck(res.nextState);
    setState(nextWithAch);
    setBossSubmitted(true);
    setBossSummary({
      correct,
      total: bossQuestions.length,
      passed: res.passed,
      usedShield: res.usedShield,
      bonusCoins: res.bonusCoins,
      bonusStars: res.bonusStars,
      unlockedNextStageName: res.unlockedNextStageName,
    });

    onQuizSubmit('written', correct, bossQuestions.length, wrongIds, rightIds);
    bgmEngine.playSfx(res.passed ? 'clear' : 'wrong');

    if (res.passed) {
      const unlockMsg = res.unlockedNextStageName
        ? `已解锁下一站「${res.unlockedNextStageName}」！现在可以更换角色啦！`
        : '通关成功！现在可以自由更换角色或重游任意已解锁站点！';
      onToast(unlockMsg);
    }
  };

  // Switch character (respects Tier unlock & mid-stage lock!)
  const handlePickCharacter = (charId: CharacterId) => {
    const res = selectCharacter(stateRef.current, charId);
    if (!res.ok) {
      onToast(res.reason || '当前无法切换该角色');
      return;
    }
    setState(res.nextState);
    bgmEngine.playSfx('correct');
    const c = getCharacterById(charId);
    onToast(`已切换为 ${c.tier} 级伙伴「${c.name}」· ${c.jumpLabel}！`);
    setCharModalOpen(false);
  };

  // Buy boost item in shop
  const handleBuyBoost = (itemId: BoostItemId) => {
    const res = buyBoostItem(stateRef.current, itemId);
    if (!res.ok) {
      onToast(res.reason || '购买失败');
      return;
    }
    setState(res.nextState);
    bgmEngine.playSfx('buy');
    const item = BOOST_SHOP_ITEMS.find((b) => b.id === itemId);
    onToast(`已兑换「${item?.name || '道具'}」并放入背包/生效！`);
  };

  // Switch driving station
  const handleSwitchStage = (targetIdx: number) => {
    if (isRolling) return;
    if (targetIdx > state.unlockedStageIdx) {
      const target = MONOPOLY_STAGES[targetIdx];
      onToast(`通关「${MONOPOLY_STAGES[targetIdx - 1]?.shortName || '上一站'}」后解锁「${target.shortName}」！`);
      return;
    }
    setState((prev) => switchStage(prev, targetIdx));
    setSelectedTilePreview(null);
    onToast(`自驾抵达 ${MONOPOLY_STAGES[targetIdx].name}（${MONOPOLY_STAGES[targetIdx].kmFromStart} km）`);
  };

  // Group characters by Tier for the Tier List modal
  const charactersByTier = useMemo(() => {
    return TIER_ORDER.map((tier) => ({
      tier,
      meta: TIER_SECTION_TITLES[tier],
      chars: MONOPOLY_CHARACTERS.filter((c) => c.tier === tier),
    }));
  }, []);

  const currentTileDef = currentStage.tiles[state.tileIndex] || currentStage.tiles[0];
  const previewTileDef =
    selectedTilePreview !== null ? currentStage.tiles[selectedTilePreview] || null : null;

  // =========================================================================
  // STRICT DAILY LEARNING GOAL GATE (完成了本日学习目标才能玩)
  // =========================================================================
  if (!dailyMission.allDone) {
    return (
      <section className="space-y-4">
        <div className="rounded-3xl border-2 border-[#F4D8CE] bg-white overflow-hidden shadow-xs">
          {/* Scenic Nano Banana Banner */}
          <div className="relative h-44 sm:h-52 w-full overflow-hidden bg-[#FFF0E8]">
            <img
              src={driveDioramaImg}
              alt="禅城顺德 17 站 3D 自驾大富翁预览"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#3B2823]/80 via-[#3B2823]/30 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-end justify-between gap-2 text-white">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#E85D75] text-xs font-extrabold mb-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  完成本日学习目标即可解锁 3D 大富翁
                </div>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                  3D 广佛禅顺自驾大富翁 · 自北向南 17 站
                </h2>
              </div>
              <span className="px-3 py-1 rounded-xl bg-white/95 text-[#3B2823] text-xs font-extrabold">
                今日进度 {dailyMission.completedCount}/{dailyMission.totalSteps} 项（{dailyMission.overallPct}%）
              </span>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#FFF6F0] border border-[#F5DDD3] p-4">
              <div className="space-y-1">
                <p className="text-sm sm:text-base font-extrabold text-[#3B2823]">
                  先完成今天 15–20 分钟的四项学习任务，再来转盘跳跃赢桔子币！
                </p>
                <p className="text-xs text-[#7D635B]">
                  解锁后可畅玩 3D 旋转大富翁、8 位 Tier List 卡通角色专属跳跃动作、禅城 4 镇街 + 顺德 10 镇街 128 公里自驾路线、成就殿堂与增益道具商店！
                </p>
              </div>
              <div className="flex items-center -space-x-2 shrink-0">
                {(['bunny', 'panda', 'nailong', 'nezha'] as CharacterId[]).map((cid) => (
                  <CharacterAvatar key={cid} characterId={cid} size="sm" />
                ))}
              </div>
            </div>

            {/* 4-Task Live Checklist with One-Click Jump Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {dailyMission.steps.map((step) => (
                <div
                  key={step.id}
                  className={`rounded-2xl border-2 p-4 flex items-center justify-between gap-3 transition-colors ${
                    step.done
                      ? 'bg-[#ECFBF5] border-[#9CE0C6]'
                      : 'bg-[#FFFCFA] border-[#F4DFD6]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {step.done ? (
                        <CheckCircle2 className="w-5 h-5 text-[#0F8B6D] shrink-0" />
                      ) : (
                        <span className="w-5 h-5 rounded-full bg-[#FFE7EC] text-[#C93E5B] text-xs font-black flex items-center justify-center shrink-0">
                          {step.stepNumber}
                        </span>
                      )}
                      <span className="font-extrabold text-sm text-[#3B2823] truncate">
                        {step.title}
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full rounded-full bg-[#F4E3DC] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          step.done ? 'bg-[#0F8B6D]' : 'bg-[#E85D75]'
                        } ${
                          step.pct >= 100
                            ? 'w-full'
                            : step.pct >= 80
                              ? 'w-4/5'
                              : step.pct >= 66
                                ? 'w-2/3'
                                : step.pct >= 50
                                  ? 'w-1/2'
                                  : step.pct >= 33
                                    ? 'w-1/3'
                                    : step.pct >= 20
                                      ? 'w-1/5'
                                      : step.pct > 0
                                        ? 'w-[12%]'
                                        : 'w-0'
                        }`}
                      />
                    </div>
                    <p className="mt-1.5 text-xs font-bold text-[#7D635B]">
                      进度：{step.current} / {step.target} {step.unitLabel}（约 {step.minutes} 分钟）
                    </p>
                  </div>

                  {step.done ? (
                    <span className="px-3 py-1.5 rounded-xl bg-[#0F8B6D] text-white text-xs font-extrabold shrink-0">
                      已完成
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectTab(step.tab)}
                      className="px-3.5 py-2 rounded-xl bg-[#E85D75] hover:bg-[#D44862] text-white text-xs font-extrabold shrink-0 shadow-xs transition-colors"
                    >
                      去完成
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // =========================================================================
  // UNLOCKED 3D TURNTABLE MONOPOLY EXPERIENCE
  // =========================================================================
  return (
    <section className="space-y-4">
      {/* 1. Top Command HUD: Active Character + Coins/Stamps/Achievements + 3 Feature Modals */}
      <div className="rounded-3xl border-2 border-[#F4D8CE] bg-white p-3.5 sm:p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Active Character Identity */}
          <div className="flex items-center gap-3 min-w-0">
            <CharacterAvatar characterId={currentChar.id} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-lg border text-[11px] font-black ${currentChar.tierBadgeClass}`}
                >
                  {currentChar.tier} 级
                </span>
                <h2 className="text-base sm:text-lg font-black text-[#3B2823] truncate">
                  {currentChar.name}
                </h2>
                <span className="px-2 py-0.5 rounded-lg bg-[#FFF4E8] border border-[#F6D7B8] text-[11px] font-bold text-[#9A5300]">
                  {currentChar.jumpLabel}
                </span>
              </div>
              <p className="text-xs text-[#7D635B] truncate mt-0.5">{currentChar.perkLabel}</p>
            </div>
          </div>

          {/* Resource Counters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1.5 rounded-2xl bg-[#FFF7DF] border border-[#F5D680] flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-[#D97706]" />
              <span className="text-sm font-black text-[#8C4D00]">{state.coins}</span>
              <span className="text-[11px] font-bold text-[#A5671B]">桔子币</span>
            </div>
            <div className="px-3 py-1.5 rounded-2xl bg-[#ECFBF5] border border-[#AEE3CF] flex items-center gap-1.5">
              <Flag className="w-4 h-4 text-[#0F8B6D]" />
              <span className="text-sm font-black text-[#095C47]">
                {state.clearedStages.length}/{MONOPOLY_STAGES.length}
              </span>
              <span className="text-[11px] font-bold text-[#1D7860]">站</span>
            </div>
            <div className="px-3 py-1.5 rounded-2xl bg-[#FFF0F4] border border-[#F6B7C8] flex items-center gap-1.5">
              <Star className="w-4 h-4 text-[#E0385E]" />
              <span className="text-sm font-black text-[#A8163A]">{state.gameStars}</span>
            </div>
          </div>
        </div>

        {/* Action Buttons + Compact BGM Controller */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F8E7DF]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCharModalOpen(true)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 transition-colors ${
                canSwitchNow
                  ? 'bg-[#FFF0F4] hover:bg-[#FFE3EB] border-[#F4B6C7] text-[#B02247]'
                  : 'bg-[#F8F3F0] hover:bg-[#F1E7E2] border-[#E5D3CA] text-[#7D635B]'
              }`}
            >
              {canSwitchNow ? <Users className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              角色 TierList
              {!canSwitchNow && <span className="text-[10px] font-bold">(通关换人)</span>}
            </button>

            <button
              type="button"
              onClick={() => setShopModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-[#FFF5DF] hover:bg-[#FFEDC4] border border-[#F5D285] text-xs font-extrabold text-[#9A5300] flex items-center gap-1.5 transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              道具商店
              {state.inventory.lucky_dice > 0 && (
                <span className="px-1.5 py-0.2 rounded-md bg-[#E0385E] text-white text-[10px]">
                  骰×{state.inventory.lucky_dice}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setAchModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-[#EEF6FF] hover:bg-[#DFEEFF] border border-[#BFD9F8] text-xs font-extrabold text-[#1D5494] flex items-center gap-1.5 transition-colors"
            >
              <Trophy className="w-3.5 h-3.5" />
              成就殿堂 {state.unlockedAchievements.length}/{MONOPOLY_ACHIEVEMENTS.length}
            </button>
          </div>

          {/* Gentle Stage-Themed BGM Bar */}
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-[#FFF8F3] border border-[#F4DFD6]">
            <button
              type="button"
              onClick={() => setState((prev) => ({...prev, bgmEnabled: !prev.bgmEnabled}))}
              className="p-1 rounded-lg text-[#C93E5B] hover:bg-[#FFE8EE]"
              aria-label={state.bgmEnabled ? '关闭背景音乐' : '开启背景音乐'}
            >
              {state.bgmEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <div className="flex items-center gap-1 text-[11px] font-bold text-[#6E544C]">
              <Music className="w-3.5 h-3.5 text-[#E07A5F]" />
              <span className="max-w-[110px] truncate">{currentStage.bgmName}</span>
            </div>
            <input
              type="range"
              min={0}
              max={35}
              value={Math.round(state.bgmVolume * 100)}
              onChange={(e) => {
                const v = Number(e.target.value) / 100;
                setState((prev) => ({...prev, bgmVolume: v}));
                bgmEngine.setVolume(v);
              }}
              className="w-16 accent-[#E85D75]"
              aria-label="背景音乐音量（上限35%，跟读自动轻音）"
            />
            <span className="text-[10px] font-bold text-[#9C7F76] w-7">
              {Math.round(state.bgmVolume * 100)}%
            </span>
          </div>
        </div>
      </div>

      {/* 2. 17-Station North-to-South Self-Driving Route Strip (禅城 4 镇街 -> 枢纽 -> 顺德 10 镇街) */}
      <div className="rounded-3xl border-2 border-[#F4D8CE] bg-white p-3.5 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Car className="w-4 h-4 text-[#E85D75]" />
            <span className="text-xs sm:text-sm font-black text-[#3B2823]">
              自北向南广佛禅顺自驾路线 · 共 17 站（0 km → 128 km）
            </span>
          </div>
          <span className="text-[11px] font-bold text-[#7D635B]">
            当前路段：{currentStage.driveRoadLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1.5">
          {MONOPOLY_STAGES.map((st) => {
            const isCurrent = st.index === state.currentStageIdx;
            const isUnlocked = st.index <= state.unlockedStageIdx;
            const isCleared = state.clearedStages.includes(st.id);

            return (
              <button
                key={st.id}
                type="button"
                onClick={() => handleSwitchStage(st.index)}
                className={`shrink-0 px-3 py-2 rounded-2xl border-2 text-left transition-colors ${
                  isCurrent
                    ? 'bg-[#FFF0F4] border-[#E85D75] text-[#3B2823]'
                    : isCleared
                      ? 'bg-[#ECFBF5] border-[#9EDCC4] text-[#0B5A45]'
                      : isUnlocked
                        ? 'bg-[#FFFAF6] border-[#F0D6CA] text-[#4E3831] hover:border-[#E85D75]'
                        : 'bg-[#F8F5F3] border-[#EAE0DB] text-[#A28D86]'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-white/85 border border-black/5">
                    {st.district}
                  </span>
                  <span className="text-[10px] font-bold opacity-80">{st.kmFromStart}km</span>
                  {isCleared ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0F8B6D]" />
                  ) : !isUnlocked ? (
                    <Lock className="w-3 h-3 opacity-70" />
                  ) : null}
                </div>
                <div className="text-xs font-black mt-1 whitespace-nowrap">
                  {st.index + 1}. {st.shortName}
                </div>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-[#7D635B] bg-[#FFF8F3] rounded-xl px-3 py-2 border border-[#F7E4DA]">
          <strong className="text-[#C93E5B]">{currentStage.name}：</strong>
          {currentStage.landmarkTip}
        </p>
      </div>

      {/* 3. Real 3D Rotating Turntable Board (Unobstructed Center Viewport) */}
      <Monopoly3DTurntable
        stage={currentStage}
        character={currentChar}
        tileIndex={state.tileIndex}
        hopPath={hopPath}
        hopRunId={hopRunId}
        rolledDiceValue={diceValue}
        isRolling={isRolling}
        onHopStep={handleHopStep}
        onHopComplete={handleHopComplete}
        onTileClick={(idx) => setSelectedTilePreview(idx)}
      />

      {/* 4. Unified Compact Bottom Control Dock (Directly beneath 3D canvas — zero occlusion!) */}
      <div className="rounded-3xl border-2 border-[#F4D8CE] bg-white p-4 shadow-xs space-y-3">
        {/* Current Tile + Active Boosts Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-xl bg-[#FFF0F4] border border-[#F6B7C8] text-xs font-black text-[#B02247]">
              当前 #{currentTileDef.index + 1} · {currentTileDef.name}（{tileKindLabel(currentTileDef.kind)}）
            </span>
            {previewTileDef && previewTileDef.index !== currentTileDef.index && (
              <span className="px-2.5 py-1 rounded-xl bg-[#EEF6FF] border border-[#BDD9F9] text-xs font-bold text-[#1D5494]">
                查看 #{previewTileDef.index + 1} {previewTileDef.name}（{tileKindLabel(previewTileDef.kind)}）
              </span>
            )}
          </div>

          {/* Active Buff Badges */}
          <div className="flex flex-wrap items-center gap-1.5">
            {state.activeDoubleCoinTurns > 0 && (
              <span className="px-2 py-1 rounded-xl bg-[#FFF5D6] border border-[#F6CF71] text-[11px] font-extrabold text-[#9A5300]">
                2×双倍币（剩 {state.activeDoubleCoinTurns} 次）
              </span>
            )}
            {state.activeBossShield && (
              <span className="px-2 py-1 rounded-xl bg-[#ECFBF5] border border-[#9FE0C8] text-[11px] font-extrabold text-[#095C47]">
                醒狮护盾生效中
              </span>
            )}
            {state.activeHintScroll && (
              <span className="px-2 py-1 rounded-xl bg-[#EEF6FF] border border-[#BDD9F9] text-[11px] font-extrabold text-[#1D5494]">
                锦囊提示生效中
              </span>
            )}
            {state.stageInProgress && (
              <span className="px-2 py-1 rounded-xl bg-[#F8EFEA] border border-[#E7CFC4] text-[11px] font-bold text-[#7D635B]">
                本关进行中 · 通关后可换人
              </span>
            )}
          </div>
        </div>

        {/* Optional Lucky Dice Selector Strip */}
        {luckyPickerOpen && state.inventory.lucky_dice > 0 && (
          <div className="rounded-2xl bg-[#FFF4F7] border border-[#F5B8C8] p-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#B02247]">
              遥控幸运骰（剩余 {state.inventory.lucky_dice} 个）— 选择要跳的步数：
            </span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => executeRoll(n)}
                  className="w-9 h-9 rounded-xl bg-white hover:bg-[#E85D75] hover:text-white border-2 border-[#F4B4C6] text-sm font-black text-[#B02247] transition-colors"
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setLuckyPickerOpen(false)}
                className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#7D635B] hover:bg-white"
              >
                取消
              </button>
            </div>
          </div>
        )}

        {/* Primary Roll + Lucky Dice + 5-Question Boss Challenge */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            disabled={isRolling}
            onClick={() => executeRoll()}
            className="flex-1 py-3.5 px-5 rounded-2xl bg-[#E85D75] hover:bg-[#D54862] disabled:opacity-60 text-white font-black text-base shadow-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Dices className="w-5 h-5" />
            {isRolling
              ? `${currentChar.name} 正在「${currentChar.jumpLabel}」...`
              : `掷骰子跳跃（上轮 ${diceValue} 点）`}
          </button>

          {state.inventory.lucky_dice > 0 && (
            <button
              type="button"
              disabled={isRolling}
              onClick={() => setLuckyPickerOpen((v) => !v)}
              className="py-3.5 px-4 rounded-2xl bg-[#FFF5D6] hover:bg-[#FFEBAD] disabled:opacity-60 border-2 border-[#F4CC6A] text-[#8F4D00] font-extrabold text-sm flex items-center justify-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              自选骰子 ({state.inventory.lucky_dice})
            </button>
          )}

          <button
            type="button"
            disabled={isRolling}
            onClick={openBossExam}
            className="py-3.5 px-5 rounded-2xl bg-[#0F8B6D] hover:bg-[#0B735A] disabled:opacity-60 text-white font-black text-sm shadow-sm flex items-center justify-center gap-1.5 transition-colors"
          >
            <Award className="w-4 h-4" />
            挑战本站 5 题套题通关
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MODAL 1: BALANCED TIER LIST CHARACTER PICKER (WITH MID-STAGE LOCK)     */}
      {/* ===================================================================== */}
      {charModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="角色 Tier List 图鉴"
        >
          <div className="w-full max-w-3xl max-h-[86vh] overflow-y-auto rounded-3xl bg-white border-2 border-[#F4D8CE] p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-[#3B2823]">
                  卡通伙伴 Tier List · 专属 3D 跳跃动作与平衡增益
                </h3>
                <p className="text-xs text-[#7D635B] mt-0.5">
                  B 级开局可用 · A 级自驾闯关解锁 · S / SSR 级达成成就解锁
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCharModalOpen(false)}
                className="p-2 rounded-xl bg-[#FFF4EE] text-[#6E544C] hover:bg-[#FFE6DC]"
                aria-label="关闭角色弹窗"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!canSwitchNow && (
              <div className="rounded-2xl bg-[#FFF5DF] border-2 border-[#F4CB6A] p-3.5 flex items-center gap-2.5 text-xs font-extrabold text-[#8A4A00]">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  当前站点「{currentStage.shortName}」正在进行中，不能中途切换角色！请完成本站 5 题套题通关后再自由换人。
                </span>
              </div>
            )}

            <div className="space-y-4">
              {charactersByTier.map(({tier, meta, chars}) => (
                <div key={tier} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#3B2823] text-white text-xs font-black">
                      {meta.title}
                    </span>
                    <span className="text-xs font-bold text-[#7D635B]">{meta.desc}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {chars.map((c) => {
                      const unlocked = isCharacterUnlocked(state, c.id);
                      const isActive = state.characterId === c.id;
                      return (
                        <div
                          key={c.id}
                          className={`rounded-2xl border-2 p-3.5 flex items-center gap-3 ${
                            isActive
                              ? 'bg-[#FFF0F4] border-[#E85D75]'
                              : unlocked
                                ? 'bg-[#FFFCFA] border-[#F2DDD4]'
                                : 'bg-[#F8F5F3] border-[#E8DFDA]'
                          }`}
                        >
                          <CharacterAvatar characterId={c.id} size="lg" locked={!unlocked} />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded-md border text-[10px] font-black ${c.tierBadgeClass}`}
                              >
                                {c.tier}
                              </span>
                              <span className="font-black text-sm text-[#3B2823]">{c.name}</span>
                              {isActive && (
                                <span className="px-1.5 py-0.5 rounded-md bg-[#E85D75] text-white text-[10px] font-black">
                                  出战中
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-bold text-[#9A5300]">
                              3D 动作：{c.jumpLabel}
                            </p>
                            <p className="text-[11px] text-[#6E544C]">{c.perkLabel}</p>
                            <p className="text-[11px] font-bold text-[#9A7E75]">
                              {unlocked ? '已解锁' : `解锁条件：${c.unlockRequirementLabel}`}
                            </p>

                            <div className="pt-1">
                              {isActive ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#C93E5B]">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> 当前使用中
                                </span>
                              ) : unlocked ? (
                                <button
                                  type="button"
                                  disabled={!canSwitchNow}
                                  onClick={() => handlePickCharacter(c.id)}
                                  className="px-3 py-1 rounded-xl bg-[#E85D75] hover:bg-[#D44862] disabled:bg-[#D9C7C0] text-white text-xs font-extrabold transition-colors"
                                >
                                  {canSwitchNow ? '选择出战' : '通关后可换'}
                                </button>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#EFE8E4] text-[#8A746C] text-[11px] font-bold">
                                  <Lock className="w-3 h-3" /> 待解锁
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: TOKEN BOOST SHOP (4 ITEMS)                                   */}
      {/* ===================================================================== */}
      {shopModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="桔子币增益道具商店"
        >
          <div className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl bg-white border-2 border-[#F4D8CE] p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-[#3B2823]">桔子币增益道具商店</h3>
                <p className="text-xs text-[#7D635B]">
                  用答对英语题赚到的桔子币兑换强力辅助道具，助你轻松通关 17 站！
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShopModalOpen(false)}
                className="p-2 rounded-xl bg-[#FFF4EE] text-[#6E544C]"
                aria-label="关闭道具商店"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#FFF7DF] border border-[#F5D680] px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#8C4D00]">当前可用余额</span>
              <span className="text-base font-black text-[#8C4D00] flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-[#D97706]" />
                {state.coins} 桔子币
              </span>
            </div>

            <div className="space-y-3">
              {BOOST_SHOP_ITEMS.map((item) => {
                const canAfford = state.coins >= item.costCoins;
                const shieldAlreadyActive = item.id === 'boss_shield' && state.activeBossShield;
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border-2 border-[#F4DFD6] bg-[#FFFCFA] p-4 flex items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-lg border text-xs font-black ${item.badgeClass}`}
                        >
                          {item.name}
                        </span>
                        {item.id === 'lucky_dice' && state.inventory.lucky_dice > 0 && (
                          <span className="text-[11px] font-extrabold text-[#B02247]">
                            背包×{state.inventory.lucky_dice}
                          </span>
                        )}
                        {item.id === 'double_coin' && state.activeDoubleCoinTurns > 0 && (
                          <span className="text-[11px] font-extrabold text-[#9A5300]">
                            剩 {state.activeDoubleCoinTurns} 次
                          </span>
                        )}
                        {shieldAlreadyActive && (
                          <span className="text-[11px] font-extrabold text-[#0F8B6D]">已生效</span>
                        )}
                      </div>
                      <p className="text-xs text-[#6E544C]">{item.desc}</p>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford || shieldAlreadyActive}
                      onClick={() => handleBuyBoost(item.id)}
                      className="shrink-0 px-3.5 py-2 rounded-xl bg-[#E85D75] hover:bg-[#D54862] disabled:bg-[#DFCFC9] text-white text-xs font-black transition-colors"
                    >
                      {shieldAlreadyActive ? '已激活' : `${item.costCoins} 币兑换`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 3: 10-ACHIEVEMENT HALL OF FAME                                  */}
      {/* ===================================================================== */}
      {achModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="成就殿堂"
        >
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl bg-white border-2 border-[#F4D8CE] p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-[#3B2823]">
                  岭南环游成就殿堂（{state.unlockedAchievements.length}/{MONOPOLY_ACHIEVEMENTS.length}）
                </h3>
                <p className="text-xs text-[#7D635B]">
                  完成成就赢取海量桔子币，还可解锁 S 级「牛来」「八仙」与 SSR 级「哪吒」！
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAchModalOpen(false)}
                className="p-2 rounded-xl bg-[#FFF4EE] text-[#6E544C]"
                aria-label="关闭成就殿堂"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MONOPOLY_ACHIEVEMENTS.map((ach) => {
                const earned = state.unlockedAchievements.includes(ach.id);
                const prog = getAchievementProgress(state, ach.id, dailyMission.allDone);
                const unlockChar = ach.unlocksCharId ? getCharacterById(ach.unlocksCharId) : null;
                return (
                  <div
                    key={ach.id}
                    className={`rounded-2xl border-2 p-3.5 space-y-2 ${
                      earned
                        ? 'bg-[#ECFBF5] border-[#9CDDC5]'
                        : 'bg-[#FFFCFA] border-[#F3DFD6]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {earned ? (
                          <CheckCircle2 className="w-4 h-4 text-[#0F8B6D] shrink-0" />
                        ) : (
                          <Trophy className="w-4 h-4 text-[#D98C36] shrink-0" />
                        )}
                        <span className="font-black text-sm text-[#3B2823]">{ach.title}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-[#FFF5D6] text-[#9A5300] text-[11px] font-black shrink-0">
                        +{ach.rewardCoins} 币
                      </span>
                    </div>

                    <p className="text-xs text-[#6E544C]">{ach.desc}</p>

                    <div className="flex items-center justify-between text-[11px] font-extrabold">
                      <span className={earned ? 'text-[#0F8B6D]' : 'text-[#8C7066]'}>
                        进度：{Math.min(prog, ach.targetCount)} / {ach.targetCount}
                      </span>
                      {unlockChar && (
                        <span className="inline-flex items-center gap-1 text-[#B02247]">
                          <Unlock className="w-3 h-3" />
                          解锁 {unlockChar.tier}·{unlockChar.name}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 4: PER-HOP TILE TASK                                            */}
      {/* ===================================================================== */}
      {activeTask && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="棋盘格子任务"
        >
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-3xl bg-white border-2 border-[#F4D8CE] p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CharacterAvatar characterId={currentChar.id} size="sm" />
                <div>
                  <span className="text-[11px] font-black text-[#E85D75]">
                    #{activeTask.tile.index + 1} · {tileKindLabel(activeTask.tile.kind)}
                  </span>
                  <h3 className="text-base font-black text-[#3B2823]">{activeTask.tile.name}</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTask(null)}
                className="p-2 rounded-xl bg-[#FFF4EE] text-[#6E544C]"
                aria-label="关闭任务"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* START / REST / BOSS_GATE */}
            {(activeTask.kind === 'start' ||
              activeTask.kind === 'rest' ||
              activeTask.kind === 'boss_gate') && (
              <div className="space-y-4">
                <p className="text-sm text-[#5A423A] bg-[#FFF8F3] p-4 rounded-2xl border border-[#F5E0D7]">
                  {activeTask.message}
                </p>
                <button
                  type="button"
                  onClick={handleClaimTileTask}
                  className="w-full py-3 rounded-2xl bg-[#E85D75] hover:bg-[#D44862] text-white font-black text-sm transition-colors"
                >
                  {activeTask.kind === 'boss_gate' ? '立刻挑战 5 题套题通关！' : '开心领取奖励！'}
                </button>
              </div>
            )}

            {/* CHANCE CARD */}
            {activeTask.kind === 'chance' && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#FFF7DF] border-2 border-[#F6D57A] p-4 space-y-1.5">
                  <div className="font-black text-base text-[#8F4D00]">{activeTask.card.title}</div>
                  <p className="text-xs text-[#6E544C]">{activeTask.card.story}</p>
                  <div className="flex flex-wrap gap-2 pt-1 text-xs font-extrabold text-[#B05B00]">
                    <span>+{activeTask.card.coinsDelta} 桔子币</span>
                    {activeTask.card.starsDelta > 0 && <span>+{activeTask.card.starsDelta} ★</span>}
                    {activeTask.card.bonusSteps > 0 && (
                      <span>额外前进 {activeTask.card.bonusSteps} 格！</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClaimTileTask}
                  className="w-full py-3 rounded-2xl bg-[#E85D75] hover:bg-[#D44862] text-white font-black text-sm transition-colors"
                >
                  收下岭南奇遇！
                </button>
              </div>
            )}

            {/* SPELL / DICTATION */}
            {(activeTask.kind === 'spell' || activeTask.kind === 'dictation') && (
              <div className="space-y-3.5">
                <div className="rounded-2xl bg-[#FFF8F3] border border-[#F4DFD6] p-4 space-y-2 text-center">
                  <p className="text-xs font-bold text-[#7D635B]">
                    {activeTask.kind === 'dictation'
                      ? '请仔细听英美自然升降调朗读，听写英文单词：'
                      : '请根据中文意思与首尾提示，默写英文单词：'}
                  </p>
                  <div className="text-xl font-black text-[#3B2823]">{activeTask.word.cn}</div>
                  <div className="text-sm font-mono font-extrabold tracking-widest text-[#C93E5B]">
                    提示：{buildWordHint(activeTask.word.en, state.activeHintScroll)}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSpeak(activeTask.word.en, {doubleIfWord: true})}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#F2CFC2] text-xs font-extrabold text-[#C93E5B]"
                  >
                    <Volume2 className="w-4 h-4" />
                    再听一遍发音（升调+降调）
                  </button>
                </div>

                <input
                  type="text"
                  value={taskInput}
                  onChange={(e) => setTaskInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !taskFeedback?.ok) handleSubmitWordTask();
                  }}
                  placeholder="输入英文单词..."
                  className="w-full px-4 py-3 rounded-2xl border-2 border-[#EED3C8] focus:border-[#E85D75] outline-none text-base font-bold text-[#3B2823]"
                />

                {taskFeedback && (
                  <div
                    className={`p-3 rounded-2xl text-xs font-bold ${
                      taskFeedback.ok
                        ? 'bg-[#ECFBF5] text-[#095C47] border border-[#9CE0C6]'
                        : 'bg-[#FFF0F4] text-[#B02247] border border-[#F5B7C8]'
                    }`}
                  >
                    {taskFeedback.msg}
                  </div>
                )}

                {taskFeedback?.ok ? (
                  <button
                    type="button"
                    onClick={() => setActiveTask(null)}
                    className="w-full py-3 rounded-2xl bg-[#0F8B6D] text-white font-black text-sm"
                  >
                    继续 3D 转盘冒险
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleSubmitWordTask}
                      className="flex-1 py-3 rounded-2xl bg-[#E85D75] hover:bg-[#D54862] text-white font-black text-sm"
                    >
                      提交检查
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTask(null)}
                      className="px-4 py-3 rounded-2xl bg-[#F5ECE7] text-[#6E544C] font-bold text-xs"
                    >
                      先跳过
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* SPEAK */}
            {activeTask.kind === 'speak' && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#F7F1FF] border border-[#DFC9FA] p-4 space-y-2">
                  <div className="text-xs font-extrabold text-[#6B2CA8]">
                    {activeTask.speaker} · 大声朗读句子
                  </div>
                  <p className="text-base font-black text-[#3B2823]">{activeTask.sentenceEn}</p>
                  <p className="text-xs text-[#6E544C]">{activeTask.sentenceCn}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onSpeak(activeTask.sentenceEn, {doubleIfWord: false})}
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#D8C0F8] text-xs font-extrabold text-[#6B2CA8] inline-flex items-center gap-1"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> 听原声示范
                    </button>
                    <button
                      type="button"
                      onClick={() => onEvaluate(activeTask.sentenceEn, activeTask.sentenceCn)}
                      className="px-3 py-1.5 rounded-xl bg-[#7B3FD1] text-white text-xs font-extrabold inline-flex items-center gap-1"
                    >
                      <Mic className="w-3.5 h-3.5" /> 录音测评发音
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClaimTileTask}
                  className="w-full py-3 rounded-2xl bg-[#0F8B6D] text-white font-black text-sm"
                >
                  已大声跟读，领取桔子币！
                </button>
              </div>
            )}

            {/* SINGLE QUIZ */}
            {activeTask.kind === 'quiz' && (
              <div className="space-y-3.5">
                <div className="rounded-2xl bg-[#FFF8F3] border border-[#F4DFD6] p-4 space-y-2">
                  <p className="text-sm font-black text-[#3B2823] leading-relaxed">
                    {activeTask.question.q}
                  </p>
                  {activeTask.question.audio && (
                    <button
                      type="button"
                      onClick={() => onSpeak(activeTask.question.audio || '', {doubleIfWord: false})}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#F2CFC2] text-xs font-extrabold text-[#C93E5B]"
                    >
                      <Volume2 className="w-4 h-4" /> 播放本题听力
                    </button>
                  )}
                </div>

                {activeTask.question.imgs && activeTask.question.imgs.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    {activeTask.question.imgs.map((imgKey, idx) => {
                      const letter = String.fromCharCode(65 + idx);
                      const src = getIconSrc(imgKey);
                      const eliminated = taskEliminatedOpt === idx;
                      const picked = taskQuizChoice === idx;
                      return (
                        <button
                          key={imgKey + idx}
                          type="button"
                          disabled={eliminated || Boolean(taskFeedback?.ok)}
                          onClick={() => handleSubmitSingleQuiz(idx)}
                          className={`rounded-2xl border-2 p-2.5 text-center transition-colors ${
                            eliminated
                              ? 'opacity-35 bg-[#F5F1EF] border-[#E5DDD9]'
                              : picked
                                ? 'bg-[#FFF0F4] border-[#E85D75]'
                                : 'bg-white border-[#F0DDD4] hover:border-[#E85D75]'
                          }`}
                        >
                          {src ? (
                            <img
                              src={src}
                              alt={imgKey}
                              className="w-full h-24 object-contain rounded-xl bg-[#FFF9F6]"
                            />
                          ) : (
                            <div className="w-full h-24 rounded-xl bg-[#FFF9F6] flex items-center justify-center text-sm font-black text-[#C93E5B]">
                              {imgKey}
                            </div>
                          )}
                          <div className="text-xs font-black text-[#3B2823] mt-1.5">
                            {letter}. {stripOptionLetterPrefix(activeTask.question.opts?.[idx] || imgKey)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(activeTask.question.opts || []).map((opt, idx) => {
                      const letter = String.fromCharCode(65 + idx);
                      const eliminated = taskEliminatedOpt === idx;
                      const picked = taskQuizChoice === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={eliminated || Boolean(taskFeedback?.ok)}
                          onClick={() => handleSubmitSingleQuiz(idx)}
                          className={`w-full text-left px-4 py-3 rounded-2xl border-2 text-sm font-bold transition-colors ${
                            eliminated
                              ? 'opacity-40 line-through bg-[#F6F2F0] border-[#E6DCD7]'
                              : picked
                                ? 'bg-[#FFF0F4] border-[#E85D75] text-[#A8163A]'
                                : 'bg-white border-[#F2DFD6] hover:border-[#E85D75] text-[#3B2823]'
                          }`}
                        >
                          <span className="font-black mr-2 text-[#E85D75]">{letter}.</span>
                          {stripOptionLetterPrefix(opt)}
                        </button>
                      );
                    })}
                  </div>
                )}

                {taskFeedback && (
                  <div
                    className={`p-3 rounded-2xl text-xs font-bold ${
                      taskFeedback.ok
                        ? 'bg-[#ECFBF5] text-[#095C47] border border-[#9CE0C6]'
                        : 'bg-[#FFF0F4] text-[#B02247] border border-[#F5B7C8]'
                    }`}
                  >
                    {taskFeedback.msg}
                  </div>
                )}

                {taskFeedback && (
                  <button
                    type="button"
                    onClick={() => setActiveTask(null)}
                    className="w-full py-3 rounded-2xl bg-[#0F8B6D] text-white font-black text-sm"
                  >
                    继续 3D 转盘冒险
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 5: 5-QUESTION STAGE BOSS EXAM                                   */}
      {/* ===================================================================== */}
      {bossOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="镇街通关 5 题套题大考"
        >
          <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white border-2 border-[#F4D8CE] p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-lg bg-[#0F8B6D] text-white text-xs font-black">
                    通关套题大考
                  </span>
                  {state.activeBossShield && !bossSubmitted && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFF5D6] text-[#9A5300] text-xs font-extrabold">
                      <ShieldCheck className="w-3.5 h-3.5" /> 醒狮护盾 +1 题保底生效
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-black text-[#3B2823] mt-1">
                  {currentStage.name} · 5 题综合通关挑战
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBossOpen(false)}
                className="p-2 rounded-xl bg-[#FFF4EE] text-[#6E544C]"
                aria-label="关闭通关考试"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {bossQuestions.map((q, qIdx) => {
                const userAns = bossAnswers[q.id];
                const isRight =
                  bossSubmitted &&
                  (q.input
                    ? checkWordAnswer(String(userAns || ''), q.ansText || '')
                    : Number(userAns) === Number(q.ans));

                return (
                  <div
                    key={q.id}
                    className={`rounded-2xl border-2 p-4 space-y-2.5 ${
                      bossSubmitted
                        ? isRight
                          ? 'bg-[#ECFBF5] border-[#9CDDC5]'
                          : 'bg-[#FFF2F5] border-[#F4B4C5]'
                        : 'bg-[#FFFCFA] border-[#F3DFD6]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-black text-[#3B2823]">
                        {qIdx + 1}. {q.q}
                      </p>
                      {q.audio && (
                        <button
                          type="button"
                          onClick={() => onSpeak(q.audio || '', {doubleIfWord: false})}
                          className="shrink-0 px-2.5 py-1 rounded-xl bg-white border border-[#F0CFC3] text-xs font-extrabold text-[#C93E5B] inline-flex items-center gap-1"
                        >
                          <Volume2 className="w-3.5 h-3.5" /> 听录音
                        </button>
                      )}
                    </div>

                    {q.input ? (
                      <input
                        type="text"
                        disabled={bossSubmitted}
                        value={String(userAns || '')}
                        onChange={(e) =>
                          setBossAnswers((prev) => ({...prev, [q.id]: e.target.value}))
                        }
                        placeholder="输入英文答案..."
                        className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#EED3C8] bg-white text-sm font-bold"
                      />
                    ) : q.imgs && q.imgs.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {q.imgs.map((imgKey, idx) => {
                          const letter = String.fromCharCode(65 + idx);
                          const src = getIconSrc(imgKey);
                          return (
                            <button
                              key={imgKey + idx}
                              type="button"
                              disabled={bossSubmitted}
                              onClick={() => setBossAnswers((prev) => ({...prev, [q.id]: idx}))}
                              className={`rounded-xl border-2 p-2 text-center ${
                                Number(userAns) === idx
                                  ? 'bg-[#FFF0F4] border-[#E85D75]'
                                  : 'bg-white border-[#EFE0D9]'
                              }`}
                            >
                              {src ? (
                                <img
                                  src={src}
                                  alt={imgKey}
                                  className="w-full h-16 object-contain rounded-lg"
                                />
                              ) : (
                                <div className="w-full h-16 rounded-lg bg-[#FFF9F6] flex items-center justify-center text-xs font-black text-[#C93E5B]">
                                  {imgKey}
                                </div>
                              )}
                              <div className="text-[11px] font-black mt-1">
                                {letter}. {stripOptionLetterPrefix(q.opts?.[idx] || imgKey)}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(q.opts || []).map((opt, idx) => {
                          const letter = String.fromCharCode(65 + idx);
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={bossSubmitted}
                              onClick={() => setBossAnswers((prev) => ({...prev, [q.id]: idx}))}
                              className={`text-left px-3.5 py-2.5 rounded-xl border-2 text-xs font-bold ${
                                Number(userAns) === idx
                                  ? 'bg-[#FFF0F4] border-[#E85D75] text-[#A8163A]'
                                  : 'bg-white border-[#EFE0D9] text-[#3B2823]'
                              }`}
                            >
                              <span className="font-black mr-1.5 text-[#E85D75]">{letter}.</span>
                              {stripOptionLetterPrefix(opt)}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {bossSubmitted && (
                      <p className="text-xs font-bold text-[#5E4740]">
                        {isRight ? '答对！' : '加油！'} {q.exp}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {bossSummary ? (
              <div className="rounded-2xl bg-[#FFF6EE] border-2 border-[#F5D2B8] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-base font-black text-[#3B2823]">
                    {bossSummary.passed ? '🎉 恭喜通关本站！' : '再接再厉，差一点就通关啦！'}
                  </div>
                  <span className="px-3 py-1 rounded-xl bg-white border border-[#F0D3C5] text-xs font-black text-[#C93E5B]">
                    答对 {bossSummary.correct} / {bossSummary.total} 题
                    {bossSummary.usedShield ? '（醒狮护盾 +1）' : ''}
                  </span>
                </div>
                <p className="text-xs font-bold text-[#6E544C]">
                  获得 +{bossSummary.bonusCoins} 桔子币、+{bossSummary.bonusStars} 颗学习星。
                  {bossSummary.passed
                    ? ' 角色更换锁已解除，您可以前往角色 TierList 切换新伙伴！'
                    : ' 答对 3 题及以上（或在道具商店兑换醒狮护盾卡）即可通关！'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {bossSummary.passed && state.currentStageIdx < state.unlockedStageIdx && (
                    <button
                      type="button"
                      onClick={() => {
                        setBossOpen(false);
                        handleSwitchStage(state.currentStageIdx + 1);
                      }}
                      className="flex-1 py-3 rounded-2xl bg-[#0F8B6D] text-white font-black text-sm"
                    >
                      自驾前往下一站「{MONOPOLY_STAGES[state.currentStageIdx + 1]?.shortName}」
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setBossOpen(false)}
                    className="flex-1 py-3 rounded-2xl bg-[#E85D75] text-white font-black text-sm"
                  >
                    返回 3D 转盘
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSubmitBossExam}
                className="w-full py-3.5 rounded-2xl bg-[#0F8B6D] hover:bg-[#0B735A] text-white font-black text-base transition-colors"
              >
                交卷批改（答对 3/5 题即通关）
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
