import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOST_SHOP_ITEMS,
  CHANCHENG_STAGE_IDS,
  MONOPOLY_ACHIEVEMENTS,
  MONOPOLY_CHARACTERS,
  MONOPOLY_STAGES,
  SHUNDE_10_STAGE_IDS,
} from '../data/monopolyData';
import {DB} from '../data/curriculum';

const ALL_QUIZ_QUESTIONS = [...DB.listeningBank, ...DB.writtenBank, ...DB.readingBank];
import {
  advanceToken,
  applyTileReward,
  BOARD_TILE_COUNT,
  buyBoostItem,
  canSwitchCharacter,
  checkWordAnswer,
  consumeLuckyDice,
  createInitialMonopolyState,
  evaluateAchievements,
  isCharacterUnlocked,
  pickBossExamQuestions,
  pickTileTask,
  resolveBossExam,
  rollDice,
  sanitizeMonopolyState,
  selectCharacter,
  switchStage,
} from './monopolyLogic';

test('17-stage North-to-South driving route covers all 4 Chancheng + all 10 Shunde towns with strictly ascending km', () => {
  assert.equal(MONOPOLY_STAGES.length, 17);
  const ids = new Set(MONOPOLY_STAGES.map((s) => s.id));

  for (const cid of CHANCHENG_STAGE_IDS) {
    assert.ok(ids.has(cid), `Missing Chancheng subdistrict/town: ${cid}`);
  }
  for (const sid of SHUNDE_10_STAGE_IDS) {
    assert.ok(ids.has(sid), `Missing Shunde subdistrict/town: ${sid}`);
  }
  assert.ok(ids.has('diejiao'));
  assert.ok(ids.has('foshan_metro'));
  assert.ok(ids.has('gz_south'));

  let prevKm = -1;
  for (let i = 0; i < MONOPOLY_STAGES.length; i++) {
    const st = MONOPOLY_STAGES[i];
    assert.equal(st.index, i);
    assert.equal(st.tiles.length, BOARD_TILE_COUNT);
    assert.ok(st.kmFromStart > prevKm, `Stage ${st.id} km should increase monotonically`);
    prevKm = st.kmFromStart;
  }
  assert.equal(MONOPOLY_STAGES[0].kmFromStart, 0);
  assert.equal(MONOPOLY_STAGES[MONOPOLY_STAGES.length - 1].kmFromStart, 128);
});

test('8 balanced Tier List characters have distinct jumpStyles and proper starter/stage/achievement unlock rules', () => {
  assert.equal(MONOPOLY_CHARACTERS.length, 8);
  const jumpStyles = new Set(MONOPOLY_CHARACTERS.map((c) => c.jumpStyle));
  assert.equal(jumpStyles.size, 8);

  const initial = createInitialMonopolyState();
  assert.equal(isCharacterUnlocked(initial, 'bunny'), true);
  assert.equal(isCharacterUnlocked(initial, 'panda'), true);
  assert.equal(isCharacterUnlocked(initial, 'bears'), false);
  assert.equal(isCharacterUnlocked(initial, 'ggbond'), false);
  assert.equal(isCharacterUnlocked(initial, 'nailong'), false);
  assert.equal(isCharacterUnlocked(initial, 'niulai'), false);
  assert.equal(isCharacterUnlocked(initial, 'baxian'), false);
  assert.equal(isCharacterUnlocked(initial, 'nezha'), false);

  // Balanced progression: starter bonus <= A <= S <= SSR and SSR multiplier <= 1.25
  const bunny = MONOPOLY_CHARACTERS.find((c) => c.id === 'bunny')!;
  const nezha = MONOPOLY_CHARACTERS.find((c) => c.id === 'nezha')!;
  assert.ok(bunny.taskCoinBonus <= nezha.taskCoinBonus);
  assert.ok(nezha.bossCoinMultiplier <= 1.25);
});

test('character switching is allowed before rolling, strictly blocked mid-stage, and re-enabled after boss pass', () => {
  let state = createInitialMonopolyState();
  assert.equal(canSwitchCharacter(state), true);

  // Switch between unlocked starter B-tier characters before rolling
  const sw1 = selectCharacter(state, 'panda');
  assert.equal(sw1.ok, true);
  state = sw1.nextState;
  assert.equal(state.characterId, 'panda');

  // Cannot pick locked character
  const swLocked = selectCharacter(state, 'nailong');
  assert.equal(swLocked.ok, false);

  // Roll dice -> stageInProgress becomes true -> switching blocked!
  const adv = advanceToken(state, 3);
  state = adv.nextState;
  assert.equal(state.stageInProgress, true);
  assert.equal(canSwitchCharacter(state), false);

  const swMid = selectCharacter(state, 'bunny');
  assert.equal(swMid.ok, false);
  assert.equal(state.characterId, 'panda');

  // Failing boss exam keeps stageInProgress true
  const failRes = resolveBossExam(state, 1, 5);
  assert.equal(failRes.passed, false);
  assert.equal(failRes.nextState.stageInProgress, true);

  // Passing boss exam clears stageInProgress -> switching works again!
  const passRes = resolveBossExam(failRes.nextState, 4, 5);
  assert.equal(passRes.passed, true);
  assert.equal(passRes.nextState.stageInProgress, false);
  assert.equal(canSwitchCharacter(passRes.nextState), true);

  const swAfter = selectCharacter(passRes.nextState, 'bunny');
  assert.equal(swAfter.ok, true);
  assert.equal(swAfter.nextState.characterId, 'bunny');
});

test('boost shop items deduct coins accurately and apply gameplay effects', () => {
  assert.equal(BOOST_SHOP_ITEMS.length, 4);
  let state = {...createInitialMonopolyState(), coins: 200};

  // Buy double_coin (25 coins -> 3 turns)
  const b1 = buyBoostItem(state, 'double_coin');
  assert.equal(b1.ok, true);
  state = b1.nextState;
  assert.equal(state.coins, 175);
  assert.equal(state.activeDoubleCoinTurns, 3);

  // Apply tile reward -> doubled coins & decrements turns
  const r1 = applyTileReward(state, 10, 1, 'quiz');
  assert.equal(r1.doubled, true);
  assert.equal(r1.earnedCoins, (10 + 2) * 2); // bunny +2 task bonus -> 12 * 2 = 24
  state = r1.nextState;
  assert.equal(state.activeDoubleCoinTurns, 2);

  // Buy lucky_dice (35 coins) and consume
  const b2 = buyBoostItem(state, 'lucky_dice');
  assert.equal(b2.ok, true);
  state = b2.nextState;
  assert.equal(state.inventory.lucky_dice, 1);
  state = consumeLuckyDice(state);
  assert.equal(state.inventory.lucky_dice, 0);

  // Buy boss_shield (40 coins) -> lets 2/5 pass boss exam!
  const b3 = buyBoostItem(state, 'boss_shield');
  assert.equal(b3.ok, true);
  state = b3.nextState;
  assert.equal(state.activeBossShield, true);

  const bossPassWithShield = resolveBossExam(state, 2, 5);
  assert.equal(bossPassWithShield.passed, true);
  assert.equal(bossPassWithShield.usedShield, true);
  assert.equal(bossPassWithShield.nextState.activeBossShield, false);

  // Buy hint_scroll (20 coins)
  const b4 = buyBoostItem(bossPassWithShield.nextState, 'hint_scroll');
  assert.equal(b4.ok, true);
  assert.equal(b4.nextState.activeHintScroll, true);
});

test('10 achievements unlock progressively and unlock S/SSR characters (niulai, baxian, nezha)', () => {
  assert.equal(MONOPOLY_ACHIEVEMENTS.length, 10);
  let state = createInitialMonopolyState();

  // First roll + daily goal completed
  state = advanceToken(state, 2).nextState;
  const ach1 = evaluateAchievements(state, true);
  assert.ok(ach1.newlyUnlocked.includes('first_roll'));
  assert.ok(ach1.newlyUnlocked.includes('daily_hero'));
  state = ach1.nextState;

  // Complete 10 tasks -> unlocks task_10 & S-tier niulai
  state = {...state, tasksCompleted: 10};
  const ach2 = evaluateAchievements(state, true);
  assert.ok(ach2.newlyUnlocked.includes('task_10'));
  assert.ok(ach2.newlyUnlockedChars.includes('niulai'));
  state = ach2.nextState;
  assert.equal(isCharacterUnlocked(state, 'niulai'), true);

  // Clear all 4 Chancheng stages + 2 more (6 total) -> unlocks chancheng_clear, clear_6, and baxian
  state = {
    ...state,
    clearedStages: ['zhangcha', 'zumiao', 'diejiao', 'shiwan', 'nanzhuang', 'foshan_metro'],
  };
  const ach3 = evaluateAchievements(state, true);
  assert.ok(ach3.newlyUnlocked.includes('chancheng_clear'));
  assert.ok(ach3.newlyUnlocked.includes('clear_6'));
  assert.equal(isCharacterUnlocked(ach3.nextState, 'baxian'), true);
  assert.equal(isCharacterUnlocked(ach3.nextState, 'bears'), true); // zumiao cleared
  assert.equal(isCharacterUnlocked(ach3.nextState, 'ggbond'), true); // nanzhuang cleared

  // Clear all 17 stages + 3 streak -> unlocks shunde_10_clear, clear_10 (nezha), roadtrip_master
  state = {
    ...ach3.nextState,
    clearedStages: MONOPOLY_STAGES.map((s) => s.id),
    bossWinStreak: 3,
    perfectBossCount: 1,
  };
  const ach4 = evaluateAchievements(state, true);
  assert.ok(ach4.newlyUnlocked.includes('shunde_10_clear'));
  assert.ok(ach4.newlyUnlocked.includes('clear_10'));
  assert.ok(ach4.newlyUnlocked.includes('roadtrip_master'));
  assert.equal(isCharacterUnlocked(ach4.nextState, 'nezha'), true);
  assert.equal(isCharacterUnlocked(ach4.nextState, 'nailong'), true);
  assert.equal(ach4.nextState.unlockedAchievements.length, 10);
});

test('sanitizeMonopolyState recovers safely from corrupted/legacy saves and enforces unlock integrity', () => {
  const dirty = sanitizeMonopolyState({
    characterId: 'nezha', // locked on fresh save -> should fall back to bunny
    currentStageIdx: 99,
    unlockedStageIdx: -5,
    tileIndex: NaN,
    coins: -999,
    bgmVolume: 9.9,
    clearedStages: ['invalid_stage', 'zhangcha'],
  });
  assert.equal(dirty.characterId, 'bunny');
  assert.equal(dirty.bgmVolume, 0.35);
  assert.equal(dirty.tileIndex, 0);
  assert.deepEqual(dirty.clearedStages, ['zhangcha']);
});

test('1,500-roll endurance fuzz test across all 17 stages produces zero crashes, NaNs, or empty tasks', () => {
  let state = createInitialMonopolyState();
  for (let i = 0; i < 1500; i++) {
    const dice = rollDice(i * 7919 + 13);
    assert.ok(dice >= 1 && dice <= 6);

    const adv = advanceToken(state, dice);
    state = adv.nextState;
    const stage = MONOPOLY_STAGES[state.currentStageIdx];
    const task = pickTileTask(stage, adv.landedTile, DB.vocab, ALL_QUIZ_QUESTIONS, DB.units, i + 101);
    assert.ok(task && task.tile.index === state.tileIndex);

    if (task.kind === 'spell' || task.kind === 'dictation') {
      assert.equal(checkWordAnswer(task.word.en, task.word.en), true);
    }

    state = applyTileReward(state, adv.landedTile.rewardCoins, adv.landedTile.rewardStars, adv.landedTile.kind)
      .nextState;

    if (i % 25 === 0) {
      const qs = pickBossExamQuestions(stage, ALL_QUIZ_QUESTIONS, i + 999, 5);
      assert.equal(qs.length, 5);
      const bossRes = resolveBossExam(state, 4, 5);
      state = evaluateAchievements(bossRes.nextState, true).nextState;
      if (state.currentStageIdx < state.unlockedStageIdx) {
        state = switchStage(state, state.currentStageIdx + 1);
      }
    }

    assert.ok(Number.isFinite(state.coins) && state.coins >= 0);
    assert.ok(Number.isFinite(state.tileIndex) && state.tileIndex >= 0 && state.tileIndex < 16);
  }
  assert.equal(state.clearedStages.length, 17);
  assert.equal(state.unlockedAchievements.length >= 8, true);
});
