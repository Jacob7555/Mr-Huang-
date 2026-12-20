import type {QuizQuestion, UnitData, VocabItem} from '../types/learning';
import {
  BOOST_SHOP_ITEMS,
  CHANCHENG_STAGE_IDS,
  getCharacterById,
  MONOPOLY_ACHIEVEMENTS,
  MONOPOLY_CHARACTERS,
  MONOPOLY_STAGES,
  SHUNDE_10_STAGE_IDS,
  type AchievementId,
  type BoostItemId,
  type CharacterId,
  type MonopolyStage,
  type MonopolyTileDef,
  type StageChanceCard,
  type StageId,
  type TileKind,
} from '../data/monopolyData';

export const BOARD_TILE_COUNT = 16;

export interface MonopolySaveState {
  version: number;
  characterId: CharacterId;
  currentStageIdx: number;
  unlockedStageIdx: number;
  tileIndex: number;
  /** True once a roll happens in the current stage; resets to false ONLY after clearing the stage so characters cannot be swapped mid-stage */
  stageInProgress: boolean;
  coins: number;
  gameStars: number;
  laps: number;
  totalRolls: number;
  tasksCompleted: number;
  bossWinStreak: number;
  perfectBossCount: number;
  clearedStages: StageId[];
  unlockedAchievements: AchievementId[];
  inventory: Record<BoostItemId, number>;
  activeDoubleCoinTurns: number;
  activeBossShield: boolean;
  activeHintScroll: boolean;
  bgmEnabled: boolean;
  bgmVolume: number; // 0.0 .. 0.35
}

export interface AdvanceResult {
  nextState: MonopolySaveState;
  pathIndices: number[];
  crossedStart: boolean;
  landedTile: MonopolyTileDef;
  triggerBossPrompt: boolean;
}

export interface BossExamResult {
  nextState: MonopolySaveState;
  passed: boolean;
  usedShield: boolean;
  newlyCleared: boolean;
  unlockedNextStageName: string | null;
  bonusCoins: number;
  bonusStars: number;
}

export interface AchievementCheckResult {
  nextState: MonopolySaveState;
  newlyUnlocked: AchievementId[];
  rewardCoinsEarned: number;
  newlyUnlockedChars: CharacterId[];
}

export type MonopolyTileTask =
  | {kind: 'start'; tile: MonopolyTileDef; title: string; message: string}
  | {kind: 'rest'; tile: MonopolyTileDef; title: string; message: string}
  | {kind: 'spell'; tile: MonopolyTileDef; word: VocabItem}
  | {kind: 'dictation'; tile: MonopolyTileDef; word: VocabItem}
  | {kind: 'quiz'; tile: MonopolyTileDef; question: QuizQuestion}
  | {
      kind: 'speak';
      tile: MonopolyTileDef;
      sentenceEn: string;
      sentenceCn: string;
      speaker: string;
    }
  | {kind: 'chance'; tile: MonopolyTileDef; card: StageChanceCard}
  | {kind: 'boss_gate'; tile: MonopolyTileDef; title: string; message: string};

const VALID_CHAR_IDS = new Set<string>(MONOPOLY_CHARACTERS.map((c) => c.id));
const VALID_STAGE_IDS = new Set<string>(MONOPOLY_STAGES.map((s) => s.id));
const VALID_ACH_IDS = new Set<string>(MONOPOLY_ACHIEVEMENTS.map((a) => a.id));

function emptyInventory(): Record<BoostItemId, number> {
  return {
    double_coin: 0,
    lucky_dice: 0,
    boss_shield: 0,
    hint_scroll: 0,
  };
}

export function createInitialMonopolyState(): MonopolySaveState {
  return {
    version: 2,
    characterId: 'bunny',
    currentStageIdx: 0,
    unlockedStageIdx: 0,
    tileIndex: 0,
    stageInProgress: false,
    coins: 30,
    gameStars: 0,
    laps: 0,
    totalRolls: 0,
    tasksCompleted: 0,
    bossWinStreak: 0,
    perfectBossCount: 0,
    clearedStages: [],
    unlockedAchievements: [],
    inventory: emptyInventory(),
    activeDoubleCoinTurns: 0,
    activeBossShield: false,
    activeHintScroll: false,
    bgmEnabled: true,
    bgmVolume: 0.12,
  };
}

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(raw)));
}

function clampFloat(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, raw));
}

export function isCharacterUnlocked(state: MonopolySaveState, charId: CharacterId): boolean {
  const char = getCharacterById(charId);
  if (char.unlockKind === 'starter') return true;
  if (char.unlockKind === 'stage' && char.unlockStageId) {
    return state.clearedStages.includes(char.unlockStageId);
  }
  if (char.unlockKind === 'achievement' && char.unlockAchievementId) {
    return state.unlockedAchievements.includes(char.unlockAchievementId);
  }
  return false;
}

export function canSwitchCharacter(state: MonopolySaveState): boolean {
  return !state.stageInProgress;
}

export function selectCharacter(
  state: MonopolySaveState,
  charId: CharacterId,
): {nextState: MonopolySaveState; ok: boolean; reason?: string} {
  if (!canSwitchCharacter(state)) {
    return {
      nextState: state,
      ok: false,
      reason: '当前关卡进行中，不能中途换人！通关本关 5 题大考后即可更换角色。',
    };
  }
  if (!isCharacterUnlocked(state, charId)) {
    const c = getCharacterById(charId);
    return {
      nextState: state,
      ok: false,
      reason: `尚未解锁「${c.name}」：${c.unlockRequirementLabel}`,
    };
  }
  return {
    nextState: {...state, characterId: charId},
    ok: true,
  };
}

export function sanitizeMonopolyState(raw: unknown): MonopolySaveState {
  const base = createInitialMonopolyState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const obj = raw as Record<string, unknown>;
  const maxStage = MONOPOLY_STAGES.length - 1;

  const clearedRaw = Array.isArray(obj.clearedStages) ? obj.clearedStages : [];
  const clearedSet = new Set<StageId>();
  for (const item of clearedRaw) {
    if (typeof item === 'string' && VALID_STAGE_IDS.has(item)) {
      clearedSet.add(item as StageId);
    }
  }

  const achRaw = Array.isArray(obj.unlockedAchievements) ? obj.unlockedAchievements : [];
  const achSet = new Set<AchievementId>();
  for (const item of achRaw) {
    if (typeof item === 'string' && VALID_ACH_IDS.has(item)) {
      achSet.add(item as AchievementId);
    }
  }

  const unlockedStageIdx = clampInt(
    obj.unlockedStageIdx,
    0,
    maxStage,
    Math.min(maxStage, clearedSet.size),
  );
  const currentStageIdx = clampInt(obj.currentStageIdx, 0, unlockedStageIdx, 0);

  const invRaw =
    obj.inventory && typeof obj.inventory === 'object' && !Array.isArray(obj.inventory)
      ? (obj.inventory as Record<string, unknown>)
      : {};
  const inventory: Record<BoostItemId, number> = {
    double_coin: clampInt(invRaw.double_coin, 0, 99, 0),
    lucky_dice: clampInt(invRaw.lucky_dice, 0, 99, 0),
    boss_shield: clampInt(invRaw.boss_shield, 0, 99, 0),
    hint_scroll: clampInt(invRaw.hint_scroll, 0, 99, 0),
  };

  const draft: MonopolySaveState = {
    version: 2,
    characterId:
      typeof obj.characterId === 'string' && VALID_CHAR_IDS.has(obj.characterId)
        ? (obj.characterId as CharacterId)
        : base.characterId,
    currentStageIdx,
    unlockedStageIdx,
    tileIndex: clampInt(obj.tileIndex, 0, BOARD_TILE_COUNT - 1, 0),
    stageInProgress: typeof obj.stageInProgress === 'boolean' ? obj.stageInProgress : false,
    coins: clampInt(obj.coins, 0, 999999, base.coins),
    gameStars: clampInt(obj.gameStars, 0, 999999, 0),
    laps: clampInt(obj.laps, 0, 99999, 0),
    totalRolls: clampInt(obj.totalRolls, 0, 999999, 0),
    tasksCompleted: clampInt(obj.tasksCompleted, 0, 999999, 0),
    bossWinStreak: clampInt(obj.bossWinStreak, 0, 9999, 0),
    perfectBossCount: clampInt(obj.perfectBossCount, 0, 9999, 0),
    clearedStages: Array.from(clearedSet),
    unlockedAchievements: Array.from(achSet),
    inventory,
    activeDoubleCoinTurns: clampInt(obj.activeDoubleCoinTurns, 0, 30, 0),
    activeBossShield: typeof obj.activeBossShield === 'boolean' ? obj.activeBossShield : false,
    activeHintScroll: typeof obj.activeHintScroll === 'boolean' ? obj.activeHintScroll : false,
    bgmEnabled: typeof obj.bgmEnabled === 'boolean' ? obj.bgmEnabled : base.bgmEnabled,
    bgmVolume: clampFloat(obj.bgmVolume, 0, 0.35, base.bgmVolume),
  };

  // Ensure persisted character is actually unlocked (prevents invalid Tier migration)
  if (!isCharacterUnlocked(draft, draft.characterId)) {
    draft.characterId = 'bunny';
  }
  return draft;
}

export function seededRand(seed: number): () => number {
  let s = (Math.floor(seed) || 1) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function rollDice(seed?: number): number {
  const r = typeof seed === 'number' ? seededRand(seed)() : Math.random();
  return Math.max(1, Math.min(6, Math.floor(r * 6) + 1));
}

export function advanceToken(state: MonopolySaveState, stepsRaw: number): AdvanceResult {
  const steps = Math.max(1, Math.min(12, Math.floor(stepsRaw) || 1));
  const stage = MONOPOLY_STAGES[state.currentStageIdx] || MONOPOLY_STAGES[0];
  const pathIndices: number[] = [];
  let cursor = ((state.tileIndex % BOARD_TILE_COUNT) + BOARD_TILE_COUNT) % BOARD_TILE_COUNT;
  let crossedStart = false;

  for (let i = 0; i < steps; i++) {
    cursor = (cursor + 1) % BOARD_TILE_COUNT;
    pathIndices.push(cursor);
    if (cursor === 0) {
      crossedStart = true;
    }
  }

  const landedTile = stage.tiles[cursor] || stage.tiles[0];
  const lapBonus = crossedStart ? 10 : 0;
  const nextState: MonopolySaveState = {
    ...state,
    tileIndex: cursor,
    stageInProgress: true,
    laps: state.laps + (crossedStart ? 1 : 0),
    totalRolls: state.totalRolls + 1,
    coins: Math.min(999999, state.coins + lapBonus),
  };

  return {
    nextState,
    pathIndices,
    crossedStart,
    landedTile,
    triggerBossPrompt: landedTile.kind === 'boss_gate' || crossedStart,
  };
}

export function applyTileReward(
  state: MonopolySaveState,
  baseCoins: number,
  baseStars: number,
  tileKind: TileKind = 'quiz',
): {nextState: MonopolySaveState; earnedCoins: number; earnedStars: number; doubled: boolean} {
  const char = getCharacterById(state.characterId);
  const specialtyExtra =
    char.specialtyKind && char.specialtyKind === tileKind ? char.specialtyExtraCoins || 0 : 0;
  const rawCoins = Math.max(0, Math.round(baseCoins) + char.taskCoinBonus + specialtyExtra);
  const doubled = state.activeDoubleCoinTurns > 0;
  const earnedCoins = doubled ? rawCoins * 2 : rawCoins;
  const earnedStars = Math.max(0, Math.round(baseStars));

  return {
    nextState: {
      ...state,
      coins: Math.min(999999, state.coins + earnedCoins),
      gameStars: Math.min(999999, state.gameStars + earnedStars),
      tasksCompleted: state.tasksCompleted + 1,
      activeDoubleCoinTurns: doubled ? Math.max(0, state.activeDoubleCoinTurns - 1) : 0,
      activeHintScroll: false,
    },
    earnedCoins,
    earnedStars,
    doubled,
  };
}

export function buyBoostItem(
  state: MonopolySaveState,
  itemId: BoostItemId,
): {nextState: MonopolySaveState; ok: boolean; reason?: string} {
  const item = BOOST_SHOP_ITEMS.find((b) => b.id === itemId);
  if (!item) return {nextState: state, ok: false, reason: '道具不存在'};
  if (state.coins < item.costCoins) {
    return {
      nextState: state,
      ok: false,
      reason: `桔子币不足，需要 ${item.costCoins} 币（当前 ${state.coins} 币）`,
    };
  }
  const nextCoins = state.coins - item.costCoins;

  if (itemId === 'double_coin') {
    return {
      nextState: {
        ...state,
        coins: nextCoins,
        activeDoubleCoinTurns: Math.min(30, state.activeDoubleCoinTurns + 3),
      },
      ok: true,
    };
  }
  if (itemId === 'boss_shield') {
    if (state.activeBossShield) {
      return {nextState: state, ok: false, reason: '醒狮护盾卡已生效，通关套题后再买吧！'};
    }
    return {
      nextState: {...state, coins: nextCoins, activeBossShield: true},
      ok: true,
    };
  }
  if (itemId === 'hint_scroll') {
    return {
      nextState: {
        ...state,
        coins: nextCoins,
        activeHintScroll: true,
        inventory: {...state.inventory, hint_scroll: state.inventory.hint_scroll + 1},
      },
      ok: true,
    };
  }
  // lucky_dice goes into inventory to use right before rolling
  return {
    nextState: {
      ...state,
      coins: nextCoins,
      inventory: {
        ...state.inventory,
        lucky_dice: Math.min(99, state.inventory.lucky_dice + 1),
      },
    },
    ok: true,
  };
}

export function consumeLuckyDice(state: MonopolySaveState): MonopolySaveState {
  if (state.inventory.lucky_dice <= 0) return state;
  return {
    ...state,
    inventory: {
      ...state.inventory,
      lucky_dice: state.inventory.lucky_dice - 1,
    },
  };
}

export function resolveBossExam(
  state: MonopolySaveState,
  correctCount: number,
  totalCount: number,
): BossExamResult {
  const safeTotal = Math.max(1, Math.floor(totalCount));
  const safeCorrect = Math.max(0, Math.min(safeTotal, Math.floor(correctCount)));
  const usedShield = state.activeBossShield;
  const effectiveCorrect = Math.min(safeTotal, safeCorrect + (usedShield ? 1 : 0));
  const passed = effectiveCorrect >= Math.ceil(safeTotal * 0.6);

  const stage = MONOPOLY_STAGES[state.currentStageIdx] || MONOPOLY_STAGES[0];
  const char = getCharacterById(state.characterId);

  if (!passed) {
    const consolationCoins = safeCorrect * 4;
    return {
      nextState: {
        ...state,
        coins: Math.min(999999, state.coins + consolationCoins),
        tasksCompleted: state.tasksCompleted + 1,
        bossWinStreak: 0,
        activeBossShield: false,
      },
      passed: false,
      usedShield,
      newlyCleared: false,
      unlockedNextStageName: null,
      bonusCoins: consolationCoins,
      bonusStars: 0,
    };
  }

  const alreadyCleared = state.clearedStages.includes(stage.id);
  const nextCleared = alreadyCleared ? state.clearedStages : [...state.clearedStages, stage.id];
  const maxStage = MONOPOLY_STAGES.length - 1;
  const nextUnlocked = Math.min(
    maxStage,
    Math.max(state.unlockedStageIdx, state.currentStageIdx + 1),
  );
  const unlockedNew = nextUnlocked > state.unlockedStageIdx;

  const baseBossCoins = 28 + safeCorrect * 4;
  const bonusCoins = Math.round(baseBossCoins * char.bossCoinMultiplier);
  const bonusStars = 3 + char.bossStarBonus;
  const isPerfect = safeCorrect === safeTotal;

  return {
    nextState: {
      ...state,
      clearedStages: nextCleared,
      unlockedStageIdx: nextUnlocked,
      stageInProgress: false, // Unlocked! Player can now switch character after clearing stage!
      activeBossShield: false,
      coins: Math.min(999999, state.coins + bonusCoins),
      gameStars: Math.min(999999, state.gameStars + bonusStars),
      tasksCompleted: state.tasksCompleted + 1,
      bossWinStreak: state.bossWinStreak + 1,
      perfectBossCount: state.perfectBossCount + (isPerfect ? 1 : 0),
    },
    passed: true,
    usedShield,
    newlyCleared: !alreadyCleared,
    unlockedNextStageName: unlockedNew ? MONOPOLY_STAGES[nextUnlocked].shortName : null,
    bonusCoins,
    bonusStars,
  };
}

export function getAchievementProgress(
  state: MonopolySaveState,
  achId: AchievementId,
  dailyGoalCompleted: boolean,
): number {
  const clearedSet = new Set(state.clearedStages);
  switch (achId) {
    case 'first_roll':
      return Math.min(1, state.totalRolls);
    case 'daily_hero':
      return dailyGoalCompleted ? 1 : 0;
    case 'task_10':
      return Math.min(10, state.tasksCompleted);
    case 'perfect_boss':
      return Math.min(1, state.perfectBossCount);
    case 'chancheng_clear':
      return CHANCHENG_STAGE_IDS.filter((id) => clearedSet.has(id)).length;
    case 'clear_6':
      return Math.min(6, state.clearedStages.length);
    case 'boss_streak_3':
      return Math.min(3, state.bossWinStreak);
    case 'shunde_10_clear':
      return SHUNDE_10_STAGE_IDS.filter((id) => clearedSet.has(id)).length;
    case 'clear_10':
      return state.bossWinStreak >= 3 ? 10 : Math.min(10, state.clearedStages.length);
    case 'roadtrip_master':
      return Math.min(MONOPOLY_STAGES.length, state.clearedStages.length);
    default:
      return 0;
  }
}

export function evaluateAchievements(
  state: MonopolySaveState,
  dailyGoalCompleted: boolean,
): AchievementCheckResult {
  const existing = new Set<AchievementId>(state.unlockedAchievements);
  const newlyUnlocked: AchievementId[] = [];
  const newlyUnlockedChars: CharacterId[] = [];
  let rewardCoinsEarned = 0;

  for (const def of MONOPOLY_ACHIEVEMENTS) {
    if (existing.has(def.id)) continue;
    const progress = getAchievementProgress(state, def.id, dailyGoalCompleted);
    if (progress >= def.targetCount) {
      existing.add(def.id);
      newlyUnlocked.push(def.id);
      rewardCoinsEarned += def.rewardCoins;
      if (def.unlocksCharId) {
        newlyUnlockedChars.push(def.unlocksCharId);
      }
    }
  }

  if (newlyUnlocked.length === 0) {
    return {
      nextState: state,
      newlyUnlocked: [],
      rewardCoinsEarned: 0,
      newlyUnlockedChars: [],
    };
  }

  return {
    nextState: {
      ...state,
      unlockedAchievements: Array.from(existing),
      coins: Math.min(999999, state.coins + rewardCoinsEarned),
    },
    newlyUnlocked,
    rewardCoinsEarned,
    newlyUnlockedChars,
  };
}

export function switchStage(state: MonopolySaveState, targetIdx: number): MonopolySaveState {
  const maxStage = MONOPOLY_STAGES.length - 1;
  const clamped = Math.max(0, Math.min(maxStage, Math.floor(targetIdx)));
  if (clamped > state.unlockedStageIdx) {
    return state;
  }
  return {
    ...state,
    currentStageIdx: clamped,
    tileIndex: 0,
    stageInProgress: false,
  };
}

function pickFromArray<T>(arr: readonly T[], seed: number): T {
  const idx = Math.floor(seededRand(seed)() * arr.length);
  return arr[Math.max(0, Math.min(arr.length - 1, idx))];
}

function collectStageSentences(
  stage: MonopolyStage,
  units: readonly UnitData[],
): Array<{en: string; cn: string; sp: string}> {
  const unitSet = new Set(stage.unitIds);
  const matchedUnits = units.filter((u) => unitSet.has(u.id));
  const sourceUnits = matchedUnits.length > 0 ? matchedUnits : units;
  const lines: Array<{en: string; cn: string; sp: string}> = [];

  for (const u of sourceUnits) {
    for (const sec of [u.sections.a_talk, u.sections.b_talk, u.sections.read]) {
      for (const line of sec.lines) {
        if (line.en && line.en.trim().length >= 6 && line.en.trim().length <= 85) {
          lines.push({en: line.en.trim(), cn: line.cn || '', sp: line.sp || '对话'});
        }
      }
    }
  }
  if (lines.length === 0) {
    lines.push({
      en: 'I can help my family at home.',
      cn: '我可以在家帮助家人。',
      sp: '课本例句',
    });
  }
  return lines;
}

export function pickTileTask(
  stage: MonopolyStage,
  tile: MonopolyTileDef,
  vocab: readonly VocabItem[],
  allQuestions: readonly QuizQuestion[],
  units: readonly UnitData[],
  seed: number,
): MonopolyTileTask {
  if (tile.kind === 'start') {
    return {
      kind: 'start',
      tile,
      title: `${tile.name} · 自驾补给站`,
      message: `抵达起点补给站！领取 +${tile.rewardCoins} 桔子币与 +${tile.rewardStars} 颗学习星，继续畅游${stage.shortName}！`,
    };
  }
  if (tile.kind === 'rest') {
    return {
      kind: 'rest',
      tile,
      title: `${tile.name} · 岭南惬意驿站`,
      message: `在${tile.name}歇歇脚喝杯凉茶，直接收获 +${tile.rewardCoins} 桔子币与 +${tile.rewardStars} 颗学习星！`,
    };
  }
  if (tile.kind === 'boss_gate') {
    return {
      kind: 'boss_gate',
      tile,
      title: `${tile.name} · 镇街通关 5 题套题`,
      message: `抵达${stage.shortName}通关检票口！完成本关 5 道精选套题（答对 3 题及以上，或使用醒狮护盾卡），即可盖章解锁下一自驾站并开放更换角色！`,
    };
  }
  if (tile.kind === 'chance') {
    const cards =
      stage.chanceCards.length > 0
        ? stage.chanceCards
        : [
            {
              title: '岭南幸运星降临',
              story: '坚持学英语的好习惯为你带来了额外金币奖励！',
              coinsDelta: 15,
              starsDelta: 1,
              bonusSteps: 0,
            },
          ];
    return {kind: 'chance', tile, card: pickFromArray(cards, seed + tile.index * 31)};
  }

  const unitSet = new Set(stage.unitIds);
  if (tile.kind === 'spell' || tile.kind === 'dictation') {
    const stageVocab = vocab.filter((v) => unitSet.has(v.u) && v.en.trim().length > 0);
    const pool = stageVocab.length > 0 ? stageVocab : vocab;
    return {kind: tile.kind, tile, word: pickFromArray(pool, seed + tile.index * 17)};
  }

  if (tile.kind === 'speak') {
    const sentences = collectStageSentences(stage, units);
    const picked = pickFromArray(sentences, seed + tile.index * 23);
    return {
      kind: 'speak',
      tile,
      sentenceEn: picked.en,
      sentenceCn: picked.cn,
      speaker: picked.sp,
    };
  }

  const stageQs = allQuestions.filter((q) => unitSet.has(q.u));
  const pool = stageQs.length > 0 ? stageQs : allQuestions;
  return {kind: 'quiz', tile, question: pickFromArray(pool, seed + tile.index * 41)};
}

export function pickBossExamQuestions(
  stage: MonopolyStage,
  allQuestions: readonly QuizQuestion[],
  seed: number,
  count = 5,
): QuizQuestion[] {
  const unitSet = new Set(stage.unitIds);
  const stageQs = allQuestions.filter((q) => unitSet.has(q.u));
  const primary = stageQs.length >= count ? [...stageQs] : [...allQuestions];
  const rand = seededRand(seed);

  for (let i = primary.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [primary[i], primary[j]] = [primary[j], primary[i]];
  }

  const seen = new Set<string>();
  const picked: QuizQuestion[] = [];
  for (const q of primary) {
    if (seen.has(q.id)) continue;
    seen.add(q.id);
    picked.push(q);
    if (picked.length >= count) break;
  }
  return picked;
}

export function checkWordAnswer(userInput: string, expectedEn: string): boolean {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z\s'-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const target = clean(expectedEn);
  const given = clean(userInput);
  if (!given || !target) return false;
  return given === target;
}
