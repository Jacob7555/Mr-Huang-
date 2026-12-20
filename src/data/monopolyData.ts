export type CharacterId =
  | 'bunny'
  | 'panda'
  | 'bears'
  | 'ggbond'
  | 'nailong'
  | 'niulai'
  | 'baxian'
  | 'nezha';

export type CharacterTier = 'B' | 'A' | 'S' | 'SSR';

export type JumpStyle =
  | 'bunny_double_hop'
  | 'panda_somersault'
  | 'bears_waddle'
  | 'ggbond_super_dash'
  | 'nailong_jelly_bounce'
  | 'niulai_bull_stomp'
  | 'baxian_cloud_glide'
  | 'nezha_firewheel_spin';

export type StageId =
  | 'zhangcha'
  | 'zumiao'
  | 'diejiao'
  | 'shiwan'
  | 'nanzhuang'
  | 'foshan_metro'
  | 'lecong'
  | 'chencun'
  | 'gz_south'
  | 'beijiao'
  | 'lunjiao'
  | 'longjiang'
  | 'leliu'
  | 'daliang'
  | 'ronggui'
  | 'xingtan'
  | 'junan';

export type DistrictGroup = '禅城区' | '广佛枢纽' | '顺德区';

export type TileKind =
  | 'start'
  | 'spell'
  | 'dictation'
  | 'quiz'
  | 'speak'
  | 'chance'
  | 'rest'
  | 'boss_gate';

export type AchievementId =
  | 'first_roll'
  | 'daily_hero'
  | 'task_10'
  | 'perfect_boss'
  | 'chancheng_clear'
  | 'clear_6'
  | 'boss_streak_3'
  | 'shunde_10_clear'
  | 'clear_10'
  | 'roadtrip_master';

export type BoostItemId = 'double_coin' | 'lucky_dice' | 'boss_shield' | 'hint_scroll';

export interface MonopolyCharacter {
  id: CharacterId;
  name: string;
  tier: CharacterTier;
  tagline: string;
  jumpStyle: JumpStyle;
  jumpLabel: string;
  perkLabel: string;
  /** Balanced coin bonus per completed tile task */
  taskCoinBonus: number;
  /** Balanced star bonus on boss clear */
  bossStarBonus: number;
  /** Balanced extra coin multiplier for boss exam (1.0 - 1.25) */
  bossCoinMultiplier: number;
  /** Specialty bonus tile kind */
  specialtyKind?: TileKind;
  specialtyExtraCoins?: number;
  unlockKind: 'starter' | 'stage' | 'achievement';
  unlockStageId?: StageId;
  unlockAchievementId?: AchievementId;
  unlockRequirementLabel: string;
  accentHex: string;
  tierBadgeClass: string;
  cheerLine: string;
}

export interface MonopolyTileDef {
  index: number;
  name: string;
  kind: TileKind;
  rewardCoins: number;
  rewardStars: number;
}

export interface StageChanceCard {
  title: string;
  story: string;
  coinsDelta: number;
  starsDelta: number;
  bonusSteps: number;
}

export interface MonopolyStage {
  id: StageId;
  index: number;
  name: string;
  shortName: string;
  district: DistrictGroup;
  kmFromStart: number;
  driveRoadLabel: string;
  subtitle: string;
  landmarkTip: string;
  unitIds: string[];
  bgmName: string;
  bgmStyleLabel: string;
  themeColorHex: string;
  bannerVariant: 'drive' | 'panorama' | 'dice' | 'dragon';
  tiles: MonopolyTileDef[];
  chanceCards: StageChanceCard[];
}

export interface AchievementDef {
  id: AchievementId;
  title: string;
  desc: string;
  rewardCoins: number;
  unlocksCharId?: CharacterId;
  targetCount: number;
}

export interface BoostShopItem {
  id: BoostItemId;
  name: string;
  costCoins: number;
  desc: string;
  badgeClass: string;
}

/**
 * Balanced Tier List (B -> A -> S -> SSR):
 * - B Tier: Available right from start (solid, friendly onboarding bonuses)
 * - A Tier: Unlocked progressively by clearing key road-trip stages
 * - S Tier: Unlocked via meaningful gameplay achievements
 * - SSR Tier: Unlocked via top mastery achievement (balanced +6 coins / 1.25x boss, never game-breaking)
 */
export const MONOPOLY_CHARACTERS: MonopolyCharacter[] = [
  {
    id: 'bunny',
    name: '仙涌小兔',
    tier: 'B',
    tagline: '桔乡伴读兔 · 温柔领航员',
    jumpStyle: 'bunny_double_hop',
    jumpLabel: '轻盈双连兔蹦',
    perkLabel: '全任务 +2 币 · 过关额外 +1 星',
    taskCoinBonus: 2,
    bossStarBonus: 1,
    bossCoinMultiplier: 1.0,
    unlockKind: 'starter',
    unlockRequirementLabel: '开局默认可用',
    accentHex: '#C93E5B',
    tierBadgeClass: 'bg-[#EEF6FF] text-[#1D5494] border-[#BCD8F8]',
    cheerLine: '一蹦一跳出发啦！先从佛山禅城自驾到顺德均安！',
  },
  {
    id: 'panda',
    name: '萌熊猫',
    tier: 'B',
    tagline: '竹林国宝 · 稳健单词王',
    jumpStyle: 'panda_somersault',
    jumpLabel: '滚滚翻跟头跳',
    perkLabel: '全任务 +2 币 · 默写额外 +2 币',
    taskCoinBonus: 2,
    bossStarBonus: 0,
    bossCoinMultiplier: 1.05,
    specialtyKind: 'spell',
    specialtyExtraCoins: 2,
    unlockKind: 'starter',
    unlockRequirementLabel: '开局默认可用',
    accentHex: '#0F8B6D',
    tierBadgeClass: 'bg-[#EEF6FF] text-[#1D5494] border-[#BCD8F8]',
    cheerLine: '翻个可爱的跟头，单词默写全部拿下！',
  },
  {
    id: 'bears',
    name: '熊大熊二',
    tier: 'A',
    tagline: '森林双熊 · 默契听写搭档',
    jumpStyle: 'bears_waddle',
    jumpLabel: '双熊摇摆并肩跳',
    perkLabel: '全任务 +3 币 · 听写额外 +3 币',
    taskCoinBonus: 3,
    bossStarBonus: 0,
    bossCoinMultiplier: 1.1,
    specialtyKind: 'dictation',
    specialtyExtraCoins: 3,
    unlockKind: 'stage',
    unlockStageId: 'zumiao',
    unlockRequirementLabel: '通关第 2 站「祖庙街道」解锁',
    accentHex: '#A0522D',
    tierBadgeClass: 'bg-[#F5EEFF] text-[#6B2CA8] border-[#DAC2FA]',
    cheerLine: '熊二别惦记蜂蜜啦，咱们一起把听写做全对！',
  },
  {
    id: 'ggbond',
    name: '猪猪侠',
    tier: 'A',
    tagline: '红披风超人 · 勇闯题库侠',
    jumpStyle: 'ggbond_super_dash',
    jumpLabel: '超人冲刺飞跃',
    perkLabel: '全任务 +3 币 · 单题额外 +3 币',
    taskCoinBonus: 3,
    bossStarBonus: 1,
    bossCoinMultiplier: 1.1,
    specialtyKind: 'quiz',
    specialtyExtraCoins: 3,
    unlockKind: 'stage',
    unlockStageId: 'nanzhuang',
    unlockRequirementLabel: '通关第 5 站「南庄镇」解锁',
    accentHex: '#E0384C',
    tierBadgeClass: 'bg-[#F5EEFF] text-[#6B2CA8] border-[#DAC2FA]',
    cheerLine: '猪猪侠变身！任何英语选择题都难不倒我！',
  },
  {
    id: 'nailong',
    name: '奶龙',
    tier: 'A',
    tagline: '软弹小黄龙 · 顺德美食迷',
    jumpStyle: 'nailong_jelly_bounce',
    jumpLabel: '软弹Q弹肚皮跳',
    perkLabel: '全任务 +4 币 · 奇遇格额外 +5 币',
    taskCoinBonus: 4,
    bossStarBonus: 1,
    bossCoinMultiplier: 1.12,
    specialtyKind: 'chance',
    specialtyExtraCoins: 5,
    unlockKind: 'stage',
    unlockStageId: 'chencun',
    unlockRequirementLabel: '通关第 8 站「陈村镇·仙涌桔乡」解锁',
    accentHex: '#F5B700',
    tierBadgeClass: 'bg-[#F5EEFF] text-[#6B2CA8] border-[#DAC2FA]',
    cheerLine: 'duang~弹起来！通关奖励陈村粉和双皮奶！',
  },
  {
    id: 'niulai',
    name: '牛来',
    tier: 'S',
    tagline: '顺德牛来仔 · 岭南福运金牛',
    jumpStyle: 'niulai_bull_stomp',
    jumpLabel: '金牛稳健大踏步',
    perkLabel: '全任务 +5 币 · 口语格额外 +4 币',
    taskCoinBonus: 5,
    bossStarBonus: 1,
    bossCoinMultiplier: 1.18,
    specialtyKind: 'speak',
    specialtyExtraCoins: 4,
    unlockKind: 'achievement',
    unlockAchievementId: 'task_10',
    unlockRequirementLabel: '达成成就「禅顺寻味家」解锁',
    accentHex: '#D97706',
    tierBadgeClass: 'bg-[#FFF5D6] text-[#9A5300] border-[#F6CF71]',
    cheerLine: '牛来报喜！大步迈进，英语越说越响亮！',
  },
  {
    id: 'baxian',
    name: '八仙',
    tier: 'S',
    tagline: '逍遥小仙童 · 驾云渡河手',
    jumpStyle: 'baxian_cloud_glide',
    jumpLabel: '驾云飘逸腾空',
    perkLabel: '全任务 +5 币 · 套题大考 +20% 币',
    taskCoinBonus: 5,
    bossStarBonus: 1,
    bossCoinMultiplier: 1.2,
    unlockKind: 'achievement',
    unlockAchievementId: 'clear_6',
    unlockRequirementLabel: '达成成就「岭南词霸」解锁',
    accentHex: '#0F8B6D',
    tierBadgeClass: 'bg-[#FFF5D6] text-[#9A5300] border-[#F6CF71]',
    cheerLine: '驾云游遍禅顺水乡，各显神通轻松通关！',
  },
  {
    id: 'nezha',
    name: '哪吒',
    tier: 'SSR',
    tagline: '风火轮少年 · 湾区巅峰传说',
    jumpStyle: 'nezha_firewheel_spin',
    jumpLabel: '风火轮360°旋风跃',
    perkLabel: '全任务 +6 币 · 过关 +2 星 +25% 币',
    taskCoinBonus: 6,
    bossStarBonus: 2,
    bossCoinMultiplier: 1.25,
    unlockKind: 'achievement',
    unlockAchievementId: 'clear_10',
    unlockRequirementLabel: '达成成就「湾区全能王」解锁',
    accentHex: '#D92E3E',
    tierBadgeClass: 'bg-[#FFE7EC] text-[#A81632] border-[#F28EA3]',
    cheerLine: '风火轮全开！自北向南 17 站一口气全拿满分！',
  },
];

export const MONOPOLY_ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_roll',
    title: '广佛启程',
    desc: '在 3D 旋转大富翁转盘上完成首次掷骰跳跃',
    rewardCoins: 15,
    targetCount: 1,
  },
  {
    id: 'daily_hero',
    title: '自律小达人',
    desc: '完成本日 15–20 分钟四项学习目标并解锁大富翁',
    rewardCoins: 20,
    targetCount: 1,
  },
  {
    id: 'task_10',
    title: '禅顺寻味家',
    desc: '累计完成 10 次棋盘格子任务（默写/听写/单题/口语/奇遇）',
    rewardCoins: 30,
    unlocksCharId: 'niulai',
    targetCount: 10,
  },
  {
    id: 'perfect_boss',
    title: '满分通关王',
    desc: '在任意镇街 5 题套题大考中取得 5/5 满分',
    rewardCoins: 40,
    targetCount: 1,
  },
  {
    id: 'chancheng_clear',
    title: '禅城四街通',
    desc: '全部通关禅城 4 镇街（张槎、祖庙、石湾、南庄）',
    rewardCoins: 50,
    targetCount: 4,
  },
  {
    id: 'clear_6',
    title: '岭南词霸',
    desc: '累计通关 6 个自驾站点',
    rewardCoins: 50,
    unlocksCharId: 'baxian',
    targetCount: 6,
  },
  {
    id: 'boss_streak_3',
    title: '连胜三城',
    desc: '连续 3 次关卡 5 题套题一次通关不失手',
    rewardCoins: 45,
    targetCount: 3,
  },
  {
    id: 'shunde_10_clear',
    title: '顺德十镇全满贯',
    desc: '通关顺德区全部 10 个镇街（乐从/陈村/北滘/伦教/龙江/勒流/大良/容桂/杏坛/均安）',
    rewardCoins: 80,
    targetCount: 10,
  },
  {
    id: 'clear_10',
    title: '湾区全能王',
    desc: '累计通关 10 个站点（或达成 3 连胜套题）',
    rewardCoins: 60,
    unlocksCharId: 'nezha',
    targetCount: 10,
  },
  {
    id: 'roadtrip_master',
    title: '自北向南环游冠军',
    desc: '通关全部 17 站，自驾抵达顺德最南端均安镇',
    rewardCoins: 150,
    targetCount: 17,
  },
];

export const BOOST_SHOP_ITEMS: BoostShopItem[] = [
  {
    id: 'double_coin',
    name: '双皮奶双倍币卡',
    costCoins: 25,
    desc: '激活后接下来 3 次格子任务获得双倍桔子币（2×）',
    badgeClass: 'bg-[#FFF5D6] text-[#9A5300] border-[#F6CF71]',
  },
  {
    id: 'lucky_dice',
    name: '遥控幸运骰',
    costCoins: 35,
    desc: '下一次掷骰可直接自选 1–6 点数，精准跳到心仪格或终点门',
    badgeClass: 'bg-[#FFF0F4] text-[#B02247] border-[#F6B7C8]',
  },
  {
    id: 'boss_shield',
    name: '醒狮护盾卡',
    costCoins: 40,
    desc: '本关 5 题套题大考获得 +1 题保底加分（答对 2 题即可稳过）',
    badgeClass: 'bg-[#ECFBF5] text-[#095C47] border-[#AEE3CF]',
  },
  {
    id: 'hint_scroll',
    name: '岭南锦囊提示',
    costCoins: 20,
    desc: '下次默写/听写多提示 2 个字母，或单题自动排除 1 个干扰项',
    badgeClass: 'bg-[#EEF6FF] text-[#1D5494] border-[#BDD9F9]',
  },
];

export const CHANCHENG_STAGE_IDS: readonly StageId[] = [
  'zhangcha',
  'zumiao',
  'shiwan',
  'nanzhuang',
];

export const SHUNDE_10_STAGE_IDS: readonly StageId[] = [
  'lecong',
  'chencun',
  'beijiao',
  'lunjiao',
  'longjiang',
  'leliu',
  'daliang',
  'ronggui',
  'xingtan',
  'junan',
];

function buildStageTiles(
  labels: [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ],
): MonopolyTileDef[] {
  const kinds: TileKind[] = [
    'start',
    'spell',
    'quiz',
    'dictation',
    'chance',
    'speak',
    'quiz',
    'spell',
    'rest',
    'dictation',
    'quiz',
    'speak',
    'chance',
    'spell',
    'quiz',
    'boss_gate',
  ];
  const coins = [10, 10, 12, 12, 10, 10, 12, 10, 8, 12, 12, 10, 10, 10, 12, 24];
  const stars = [1, 1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 3];

  return kinds.map((kind, index) => ({
    index,
    name: labels[index],
    kind,
    rewardCoins: coins[index],
    rewardStars: stars[index],
  }));
}

/**
 * 17-Stage Authentic North-to-South Self-Driving Route (自北向南广佛禅顺自驾路线):
 * Covers ALL 4 Chancheng subdistricts/towns (张槎、祖庙、石湾、南庄)
 * + ALL 10 Shunde subdistricts/towns (乐从、陈村、北滘、伦教、龙江、勒流、大良、容桂、杏坛、均安)
 * + Classic highlights (叠滘舞狮龙舟、佛山地铁、广州南站).
 */
export const MONOPOLY_STAGES: MonopolyStage[] = [
  {
    id: 'zhangcha',
    index: 0,
    name: '第 1 站 · 张槎街道',
    shortName: '张槎街道',
    district: '禅城区',
    kmFromStart: 0,
    driveRoadLabel: '自驾起点 · 季华北路 / 王借岗',
    subtitle: '禅城西北自驾起点 · 王借岗古火山与针织名镇 · Unit 1',
    landmarkTip: '自北向南发车！从禅城张槎王借岗森林公园出发，打卡古火山遗址，开启 128 公里广佛禅顺英语自驾！',
    unitIds: ['u1'],
    bgmName: '《张槎启程》',
    bgmStyleLabel: '清新木琴晨风 · 轻快启航',
    themeColorHex: '#E06B58',
    bannerVariant: 'drive',
    tiles: buildStageTiles([
      '王借岗发车点',
      '张槎针织广场',
      '莲塘龙狮馆',
      '东鄱湖公园',
      '沙口笋奇遇',
      '智慧新城角',
      '季华西大道',
      '古火山栈道',
      '榕荫补给站',
      '张槎书屋',
      '大富村牌坊',
      '晨读绿道',
      '针织好运袋',
      '家庭词卡坊',
      '东平河畔',
      '张槎出城门',
    ]),
    chanceCards: [
      {
        title: '品尝脆嫩张槎沙口笋',
        story: '清爽鲜甜的传统美味让你精神百倍，直接奖励桔子币和学习星！',
        coinsDelta: 15,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '沿着季华北路一路绿灯',
        story: '导航提示前方畅通无阻，欢快向前顺游 2 格！',
        coinsDelta: 8,
        starsDelta: 0,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'zumiao',
    index: 1,
    name: '第 2 站 · 祖庙街道',
    shortName: '祖庙街道',
    district: '禅城区',
    kmFromStart: 6,
    driveRoadLabel: '季华路 → 祖庙路 · 约 6 km',
    subtitle: '佛山古镇核心 · 祖庙万福台与岭南天地 · Unit 1',
    landmarkTip: '沿季华路向东驶入佛山祖庙！欣赏百年陶塑瓦脊与黄飞鸿醒狮，通关解锁 A 级「熊大熊二」！',
    unitIds: ['u1'],
    bgmName: '《岭南古韵》',
    bgmStyleLabel: '温柔古筝弹拨 · 雅致喜庆',
    themeColorHex: '#C93E5B',
    bannerVariant: 'drive',
    tiles: buildStageTiles([
      '佛山祖庙牌坊',
      '万福台古戏楼',
      '岭南天地青砖巷',
      '黄飞鸿纪念馆',
      '盲公饼奇遇',
      '叶问堂朗读角',
      '简氏别墅',
      '文会里嫁娶屋',
      '祖庙茶歇亭',
      '仁寿寺塔影',
      '中山公园桥',
      '岭南双语角',
      '醒狮送福卡',
      '飞鸿武术词坊',
      '钟楼古道',
      '祖庙通关门',
    ]),
    chanceCards: [
      {
        title: '万福台看精彩醒狮表演',
        story: '金狮腾跃送上“学业进步”彩头，赢得满堂喝彩与金币！',
        coinsDelta: 16,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '尝一块酥香佛山盲公饼',
        story: '香甜可口能量爆棚，开心向前迈进 2 格！',
        coinsDelta: 10,
        starsDelta: 0,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'diejiao',
    index: 2,
    name: '第 3 站 · 叠滘舞狮龙舟',
    shortName: '叠滘龙舟',
    district: '广佛枢纽',
    kmFromStart: 11,
    driveRoadLabel: '海三路 → 叠滘水乡 · 约 11 km',
    subtitle: '南海叠滘水乡 · S弯龙舟漂移与醒狮鼓点 · Unit 2',
    landmarkTip: '自驾 10 分钟抵达叠滘！窄窄河道上龙舟高速漂移过 S 弯，跟着轻快鼓点学好朋友对话！',
    unitIds: ['u2'],
    bgmName: '《醒狮龙舟鼓》',
    bgmStyleLabel: '轻快竹笛木鱼 · 喜庆不吵耳',
    themeColorHex: '#D43B32',
    bannerVariant: 'dragon',
    tiles: buildStageTiles([
      '叠滘龙舟码头',
      '圣堂S弯水道',
      '醒狮练功房',
      '茶基十番亭',
      '龙舟漂移卡',
      '潭头C弯桥',
      '东胜东古祠',
      '彩绸狮头坊',
      '龙船饭驿站',
      '锣鼓节拍台',
      '青砖水乡巷',
      '醒狮助威角',
      '点睛好运签',
      '荷塘桨影渡',
      '观赛古石桥',
      '龙舟夺锦终点',
    ]),
    chanceCards: [
      {
        title: '完美漂移过 S 弯！',
        story: '河岸掌声雷动，龙舟鼓手为你送上幸运桔子币！',
        coinsDelta: 18,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '吃上一碗香喷喷龙船饭',
        story: '划桨如飞，向前冲刺 2 格！',
        coinsDelta: 10,
        starsDelta: 1,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'shiwan',
    index: 3,
    name: '第 4 站 · 石湾镇街道',
    shortName: '石湾镇街道',
    district: '禅城区',
    kmFromStart: 18,
    driveRoadLabel: '岭南大道南 → 南风古灶 · 约 18 km',
    subtitle: '千年陶都 · 南风古灶龙窑与美陶湾 · Unit 2',
    landmarkTip: '一路向南开进石湾美陶湾！五百年薪火不灭的南风古灶龙窑，用英语描述泥塑与好友！',
    unitIds: ['u2'],
    bgmName: '《陶都窑火》',
    bgmStyleLabel: '温润陶笛清音 · 舒缓灵动',
    themeColorHex: '#C76D2C',
    bannerVariant: 'drive',
    tiles: buildStageTiles([
      '南风古灶大门',
      '五百年龙窑',
      '石湾陶瓷博物馆',
      '高灶陶艺街',
      '陶偶奇遇卡',
      '美陶湾朗读角',
      '公仔街手坊',
      '石湾公园湖',
      '古窑歇脚亭',
      '拉坯听写坊',
      '佛山创意园',
      '陶艺双语台',
      '釉彩好运罐',
      '好友单词墙',
      '东平桥头',
      '石湾出窑关',
    ]),
    chanceCards: [
      {
        title: '亲手捏出一只小陶龙',
        story: '陶艺大师夸你创意满分，送你精致釉彩币！',
        coinsDelta: 16,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '搭上美陶湾观光电车',
        story: '轻快穿梭陶艺街区，前进 2 格！',
        coinsDelta: 8,
        starsDelta: 0,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'nanzhuang',
    index: 4,
    name: '第 5 站 · 南庄镇',
    shortName: '南庄镇',
    district: '禅城区',
    kmFromStart: 27,
    driveRoadLabel: '季华西路 → 绿岛湖 · 约 27 km',
    subtitle: '禅城西南水韵 · 绿岛湖湿地与紫南村 · Unit 3',
    landmarkTip: '自驾绿岛湖环湖绿道看白鹭飞翔！通关禅城最后一站南庄，解锁 A 级「猪猪侠」并冲击禅城四街通成就！',
    unitIds: ['u3'],
    bgmName: '《绿岛鹭影》',
    bgmStyleLabel: '清甜竖琴湖风 · 宁静惬意',
    themeColorHex: '#1F8A70',
    bannerVariant: 'drive',
    tiles: buildStageTiles([
      '绿岛湖湿地入口',
      '中心湖观鹭台',
      '紫南文化园',
      '罗格孔家古村',
      '白鹭奇遇卡',
      '湖畔朗读亭',
      '陶瓷总部基地',
      '广佛水乡栈道',
      '清风荷塘驿',
      '季华大桥听写',
      '南庄文化中心',
      '湿地英语角',
      '龙舟水韵卡',
      '社区场所坊',
      '东平河渡口',
      '南庄通关桥',
    ]),
    chanceCards: [
      {
        title: '偶遇成群洁白鹭鸟',
        story: '你用英文流利说出 park 和 lake，绿岛湖为你点赞！',
        coinsDelta: 17,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '湖畔清风助力前行',
        story: '顺风骑行环湖绿道，轻松前进 2 格！',
        coinsDelta: 10,
        starsDelta: 0,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'foshan_metro',
    index: 5,
    name: '第 6 站 · 佛山地铁',
    shortName: '佛山地铁',
    district: '广佛枢纽',
    kmFromStart: 34,
    driveRoadLabel: '禅顺交界 · 2/3号线东平枢纽 · 约 34 km',
    subtitle: '广佛轨交动脉 · 换乘穿梭禅城顺德 · Unit 3',
    landmarkTip: '驶入佛山新城 P+R 枢纽换乘佛山地铁 2/3 号线，一边听双语报站一边跨越东平河进入顺德！',
    unitIds: ['u3'],
    bgmName: '《广佛地铁律动》',
    bgmStyleLabel: '轻盈马林巴节拍 · 都市童趣',
    themeColorHex: '#2563EB',
    bannerVariant: 'dice',
    tiles: buildStageTiles([
      '绿岛湖站进站',
      '魁奇路换乘厅',
      '湾华枢纽站',
      '东平河下穿隧',
      '双语报站卡',
      '岳步公园站',
      '登洲文创廊',
      '花卉世界站',
      '暖心候车厅',
      '仙涌站听写',
      '北滘公园换乘',
      '广播跟读台',
      '广佛通福利',
      '大良钟楼站',
      '林岳西车辆段',
      '跨区检票关',
    ]),
    chanceCards: [
      {
        title: '听懂全程英文报站',
        story: '“Next station, Dongping!” 播音员为你点赞！',
        coinsDelta: 18,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '无缝换乘直达快车',
        story: '列车一路绿灯，飞速前进 3 格！',
        coinsDelta: 10,
        starsDelta: 0,
        bonusSteps: 3,
      },
    ],
  },
  {
    id: 'lecong',
    index: 6,
    name: '第 7 站 · 乐从镇',
    shortName: '乐从镇',
    district: '顺德区',
    kmFromStart: 40,
    driveRoadLabel: '佛山大道南 → 世纪莲 · 约 40 km',
    subtitle: '顺德西北第一站 · 佛山新城与家具之都 · Unit 4',
    landmarkTip: '正式驶入顺德区第一站乐从镇！打卡世纪莲体育中心、坊塔与家具大道，认识热心社区帮手！',
    unitIds: ['u4'],
    bgmName: '《东平欢歌》',
    bgmStyleLabel: '温暖八音盒 · 阳光跳跃',
    themeColorHex: '#0F8B6D',
    bannerVariant: 'dice',
    tiles: buildStageTiles([
      '世纪莲广场',
      '佛山图书馆',
      '乐从家具大道',
      '东平河滨公园',
      '热心帮手卡',
      '佛山科学馆',
      '坊塔观景台',
      '沙良河绿道',
      '河畔长椅驿',
      '大剧院听音厅',
      '乐从文化公园',
      '社区广播角',
      '莲花好运风',
      '小木匠工坊',
      '荷岳路路口',
      '乐从通关站',
    ]),
    chanceCards: [
      {
        title: '偶遇热心社区志愿者',
        story: '齐心协力帮邻居整理图书，收获社区表扬与金币！',
        coinsDelta: 18,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '东平河江风助力',
        story: '沿滨江景观道畅行，顺游前进 2 格！',
        coinsDelta: 8,
        starsDelta: 1,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'chencun',
    index: 7,
    name: '第 8 站 · 陈村镇·仙涌桔乡',
    shortName: '陈村仙涌',
    district: '顺德区',
    kmFromStart: 51,
    driveRoadLabel: '佛陈路 → 仙涌年桔园 · 约 51 km',
    subtitle: '顺德东北花乡 · 仙涌小学年桔园与陈村粉 · Unit 4',
    landmarkTip: '回到可爱的仙涌桔乡与千年花乡陈村！品尝陈村粉、赏蝴蝶兰，通关本站解锁 A 级人气王「奶龙」！',
    unitIds: ['u4'],
    bgmName: '《桔乡花韵》',
    bgmStyleLabel: '岭南清脆弹拨 · 温暖香甜',
    themeColorHex: '#EA7A1C',
    bannerVariant: 'panorama',
    tiles: buildStageTiles([
      '仙涌小学门楼',
      '年桔示范果园',
      '陈村花卉世界',
      '陈村粉老字号',
      '黄金年桔卡',
      '紫阳公园晨读',
      '三字经文化园',
      '蝴蝶兰花坊',
      '古榕茶亭驿',
      '芳华大道听写',
      '潭洲水道绿道',
      '童声广播台',
      '陈村粉加蛋',
      '桔香单词坊',
      '花乡观景桥',
      '仙涌通关门',
    ]),
    chanceCards: [
      {
        title: '摘到一颗特大黄金年桔',
        story: '仙涌果农阿婆夸你英语朗读响亮，送上一篮甜桔和金币！',
        coinsDelta: 20,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '蝴蝶兰花车巡游',
        story: '伴着淡淡花香轻快向前 2 格！',
        coinsDelta: 10,
        starsDelta: 0,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'gz_south',
    index: 8,
    name: '第 9 站 · 广州南站',
    shortName: '广州南站',
    district: '广佛枢纽',
    kmFromStart: 59,
    driveRoadLabel: '海华大桥 → 广州南站 · 约 59 km',
    subtitle: '跨桥 8 分钟直达 · 湾区高铁超级枢纽 · Unit 4',
    landmarkTip: '从陈村驶过海华大桥瞬间抵达广州南站！在复兴号候车厅帮国际旅客指路，锻炼英语实战力！',
    unitIds: ['u1', 'u2', 'u3', 'u4'],
    bgmName: '《湾区高铁启航》',
    bgmStyleLabel: '明亮马林巴冲刺 · 阳光开阔',
    themeColorHex: '#C93E5B',
    bannerVariant: 'dice',
    tiles: buildStageTiles([
      '海华大桥入口',
      '广州南站西广场',
      '复兴号检票口',
      '广深港站台',
      '高铁头等座卡',
      '国际旅客问询',
      '岭南手信街',
      '双语导航屏',
      '贵宾候车室',
      '广播听写台',
      '城际换乘廊',
      '英语志愿角',
      '准点加速卡',
      '高铁科普窗',
      '东广场落客区',
      '南站折返关',
    ]),
    chanceCards: [
      {
        title: '帮外国旅客成功指路',
        story: '你用清晰英语指引检票口方向，收获湾区小大使奖章！',
        coinsDelta: 22,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '感受时速 350 公里复兴号',
        story: '高铁加速前行 2 格！',
        coinsDelta: 12,
        starsDelta: 0,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'beijiao',
    index: 9,
    name: '第 10 站 · 北滘镇',
    shortName: '北滘镇',
    district: '顺德区',
    kmFromStart: 68,
    driveRoadLabel: '广珠西线 → 林上路 · 约 68 km',
    subtitle: '智造魅力小镇 · 和美术馆与岭南和园 · Unit 5',
    landmarkTip: '从广州南站向西南驶入北滘！打卡安藤忠雄和美术馆与碧江金楼，聊聊晴雨好天气！',
    unitIds: ['u5'],
    bgmName: '《和美智造》',
    bgmStyleLabel: '灵动木琴叮咚 · 明快现代',
    themeColorHex: '#2268B2',
    bannerVariant: 'panorama',
    tiles: buildStageTiles([
      '北滘公园广场',
      '和美术馆楼梯',
      '岭南和园水榭',
      '碧江金楼',
      '建筑灵感卡',
      '北滘图书馆',
      '市民活动中心',
      '科创体验馆',
      '和园凉亭驿',
      '潭洲绿廊听写',
      '智造小镇街',
      '美术馆导览台',
      '和园好运签',
      '天气词卡屋',
      '美的大道',
      '北滘通关站',
    ]),
    chanceCards: [
      {
        title: '和美术馆双螺旋打卡',
        story: '阳光洒进旋转楼梯，你流利说出 sunny 和 warm！',
        coinsDelta: 18,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '智能小机器人热心领路',
        story: '科技感满满，自动带你加速 2 格！',
        coinsDelta: 10,
        starsDelta: 0,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'lunjiao',
    index: 10,
    name: '第 11 站 · 伦教街道',
    shortName: '伦教街道',
    district: '顺德区',
    kmFromStart: 75,
    driveRoadLabel: '105 国道南行 → 伦教 · 约 75 km',
    subtitle: '香云纱故里 · 678文化街与清甜伦教糕 · Unit 5',
    landmarkTip: '沿 105 国道向南来到顺德伦教！逛 678 文化街、赏国家级非遗香云纱晒莨，品尝清甜松软伦教糕！',
    unitIds: ['u5'],
    bgmName: '《晒莨清风》',
    bgmStyleLabel: '柔美竹笛丝弦 · 岭南雅调',
    themeColorHex: '#9C5E2A',
    bannerVariant: 'panorama',
    tiles: buildStageTiles([
      '678文化街入口',
      '伦教糕老作坊',
      '香云纱晒莨场',
      '鸣石花园古楼',
      '伦教糕奇遇',
      '三洲百里芳华',
      '珠宝名镇广场',
      '乌洲水闸风光',
      '河涌凉风驿',
      '非遗听写馆',
      '羊额古村街',
      '文化街朗读角',
      '云纱好运绸',
      '天气句型坊',
      '顺德水道堤',
      '伦教通关门',
    ]),
    chanceCards: [
      {
        title: '尝一块雪白清甜伦教糕',
        story: '微微清甜、弹牙爽口，背单词速度瞬间翻倍！',
        coinsDelta: 19,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '漫步晒莨草坪微风拂面',
        story: '心情舒畅，顺着花道前进 2 格！',
        coinsDelta: 10,
        starsDelta: 0,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'longjiang',
    index: 11,
    name: '第 12 站 · 龙江镇',
    shortName: '龙江镇',
    district: '顺德区',
    kmFromStart: 86,
    driveRoadLabel: '龙洲路西行 → 龙江 · 约 86 km',
    subtitle: '岭南美食名镇 · 仁园古宅与龙江煎堆 · Unit 5',
    landmarkTip: '转入龙洲路探访龙江镇！打卡左滩酱鱼干与龙江煎堆，把天气与日常活动句型练得滚瓜烂熟！',
    unitIds: ['u5'],
    bgmName: '《龙洲欢步》',
    bgmStyleLabel: '欢快铃鼓木琴 · 热闹亲切',
    themeColorHex: '#B8532A',
    bannerVariant: 'drive',
    tiles: buildStageTiles([
      '龙江盈信广场',
      '仁园岭南古宅',
      '左滩甘竹滩',
      '龙江煎堆坊',
      '黄金煎堆卡',
      '紫云阁晨读',
      '家具设计展馆',
      '桑园围古堤',
      '甘竹发电站驿',
      '古堤听写角',
      '龙江文化广场',
      '西江双语台',
      '煎堆碌碌好运',
      '天气默写铺',
      '龙峰山步道',
      '龙江通关桥',
    ]),
    chanceCards: [
      {
        title: '“煎堆碌碌，金银满屋”',
        story: '金灿灿的龙江大煎堆带来满满好运与金币！',
        coinsDelta: 20,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '甘竹滩洪波观景顺游',
        story: '江水奔腾，豪迈向前 2 格！',
        coinsDelta: 10,
        starsDelta: 0,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'leliu',
    index: 12,
    name: '第 13 站 · 勒流街道',
    shortName: '勒流街道',
    district: '顺德区',
    kmFromStart: 94,
    driveRoadLabel: '百安路南行 → 黄连古村 · 约 94 km',
    subtitle: '中华美食厨师之乡 · 黄连古村与龙眼点睛 · Unit 6',
    landmarkTip: '顺百安路南下勒流！“食在广州，厨出凤城，味在勒流”，逛黄连画家村，学四季穿搭新单词！',
    unitIds: ['u6'],
    bgmName: '《黄连水韵》',
    bgmStyleLabel: '悠扬古筝清泉 · 温润书香',
    themeColorHex: '#0F7F79',
    bannerVariant: 'dragon',
    tiles: buildStageTiles([
      '黄连古村牌坊',
      '龙眼太尉庙',
      '黄连画家艺术村',
      '勒流美食街',
      '厨师之乡卡',
      '翰林湖晨读',
      '江义生态村',
      '雪梨瓜甜园',
      '古村茶室驿',
      '龙眼点睛听写',
      '澳心街老巷',
      '古庙双语台',
      '龙舟点睛彩',
      '四季穿搭坊',
      '勒流港口堤',
      '勒流通关门',
    ]),
    chanceCards: [
      {
        title: '观看勒流龙眼点睛盛事',
        story: '百年民俗龙舟点睛仪式为你祈福，收获双份幸运币！',
        coinsDelta: 20,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '逛黄连古村彩绘壁画巷',
        story: '赏心悦目，轻快向前迈步 2 格！',
        coinsDelta: 10,
        starsDelta: 0,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'daliang',
    index: 13,
    name: '第 14 站 · 大良街道',
    shortName: '大良街道',
    district: '顺德区',
    kmFromStart: 102,
    driveRoadLabel: '南国路东行 → 清晖园 · 约 102 km',
    subtitle: '凤城中心 · 清晖园、顺峰山牌坊与双皮奶 · Unit 6',
    landmarkTip: '抵达顺德主城大良！漫步广东四大名园清晖园、华盖路吃双皮奶、看顺峰山亚洲第一牌坊！',
    unitIds: ['u6'],
    bgmName: '《清晖雅韵》',
    bgmStyleLabel: '岭南五声古风 · 温婉怡人',
    themeColorHex: '#C94A2A',
    bannerVariant: 'panorama',
    tiles: buildStageTiles([
      '清晖园大门',
      '华盖路步行街',
      '双皮奶甜品屋',
      '顺峰山大牌坊',
      '寻味顺德卡',
      '桂畔湖湿地',
      '金榜牛乳街',
      '西山庙古阶',
      '荷花池茶亭',
      '顺德博物馆',
      '欢乐海岸摩天轮',
      '凤城英语角',
      '姜撞奶惊喜',
      '锦鲤观鱼桥',
      '钟楼公园',
      '大良通关牌坊',
    ]),
    chanceCards: [
      {
        title: '吃到一碗香浓大良双皮奶',
        story: '奶皮醇厚、香滑浓郁，学习干劲瞬间拉满！',
        coinsDelta: 22,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '登上欢乐海岸摩天轮',
        story: '俯瞰整个顺德凤城美景，开心跃进 2 格！',
        coinsDelta: 12,
        starsDelta: 0,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'ronggui',
    index: 14,
    name: '第 15 站 · 容桂街道',
    shortName: '容桂街道',
    district: '顺德区',
    kmFromStart: 109,
    driveRoadLabel: '容奇大桥 → 渔人码头 · 约 109 km',
    subtitle: '德胜河南岸 · 蓝白灯塔与柴油机1959 · 全册复习',
    landmarkTip: '跨越容奇大桥进入容桂！在渔人码头蓝白灯塔吹江风、逛红砖柴油机1959，开始全册综合复习！',
    unitIds: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'],
    bgmName: '《灯塔晚风》',
    bgmStyleLabel: '清甜拇指琴 · 悠然江风',
    themeColorHex: '#157A8C',
    bannerVariant: 'panorama',
    tiles: buildStageTiles([
      '容桂渔人码头',
      '蓝白网红灯塔',
      '柴油机1959',
      '德胜河畔步道',
      '江风彩蛋卡',
      '容桂时光书屋',
      '工业发展馆',
      '树生桥古榕',
      '码头暖茶驿',
      '花溪公园听写',
      '红砖文创巷',
      '江边朗读台',
      '灯塔落日签',
      '旧粮仓画廊',
      '容奇大桥夜景',
      '容桂灯塔终关',
    ]),
    chanceCards: [
      {
        title: '蓝白灯塔日落合影',
        story: '晚霞映照德胜河，全册词句信手拈来！',
        coinsDelta: 22,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '乘坐德胜河观光渡轮',
        story: '江风吹拂，顺流直进 2 格！',
        coinsDelta: 12,
        starsDelta: 0,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'xingtan',
    index: 15,
    name: '第 16 站 · 杏坛镇',
    shortName: '杏坛镇',
    district: '顺德区',
    kmFromStart: 118,
    driveRoadLabel: '杏龙路 → 逢简水乡 · 约 118 km',
    subtitle: '岭南周庄 · 逢简水乡古石桥与桑基鱼塘 · 全册冲刺',
    landmarkTip: '驶入顺德西南水乡杏坛！坐乌篷船穿过逢简明远桥、巨济桥，冲刺四年级上册全册综合题库！',
    unitIds: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'],
    bgmName: '《逢简摇橹》',
    bgmStyleLabel: '柔波琵琶水韵 · 诗意水乡',
    themeColorHex: '#1C8068',
    bannerVariant: 'dragon',
    tiles: buildStageTiles([
      '逢简水乡牌坊',
      '宋代明远古桥',
      '巨济桥石阶',
      '青云书院',
      '乌篷船奇遇',
      '桑基鱼塘晨读',
      '右滩状元村',
      '进士牌坊',
      '河畔甜姜茶驿',
      '古祠听写堂',
      '杏坛水乡巷',
      '画舫双语角',
      '锦鲤跃桥签',
      '全册词句坊',
      '水乡落霞渡',
      '逢简出乡门',
    ]),
    chanceCards: [
      {
        title: '乌篷船穿过宋代明远桥',
        story: '小桥流水人家，你在船头朗诵英文赢得岸边阵阵掌声！',
        coinsDelta: 24,
        starsDelta: 1,
        bonusSteps: 0,
      },
      {
        title: '顺水摇橹轻舟疾行',
        story: '水乡水道一路顺畅，前进 2 格！',
        coinsDelta: 12,
        starsDelta: 1,
        bonusSteps: 2,
      },
    ],
  },
  {
    id: 'junan',
    index: 16,
    name: '第 17 站 · 均安镇（终点站）',
    shortName: '均安镇',
    district: '顺德区',
    kmFromStart: 128,
    driveRoadLabel: '百安南路 → 顺德最南端 · 128 km',
    subtitle: '功夫小镇终点站 · 李小龙乐园、碧桂园与均安蒸猪 · 巅峰通关',
    landmarkTip: '恭喜自驾 128 公里抵达顺德最南端均安镇！打卡功夫之乡李小龙乐园、冰玉堂，通过终极 5 题荣膺环游冠军！',
    unitIds: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'],
    bgmName: '《功夫均安终章》',
    bgmStyleLabel: '豪迈岭南庆典 · 冠军凯旋',
    themeColorHex: '#C93E5B',
    bannerVariant: 'dragon',
    tiles: buildStageTiles([
      '李小龙乐园广场',
      '功夫文化展馆',
      '均安蒸猪老店',
      '沙头冰玉堂',
      '功夫秘籍卡',
      '南沙岛江堤',
      '奎福古寺',
      '牛仔文创街',
      '江岛清风驿',
      '终极听写擂台',
      '星槎古村落',
      '冠军英语台',
      '均安鱼饼奖',
      '全册词霸榜',
      '环游凯旋道',
      '17站冠军终门',
    ]),
    chanceCards: [
      {
        title: '领悟“英语双截棍”绝招',
        story: '听、说、读、写四连击行云流水，收获巅峰冠军金币！',
        coinsDelta: 28,
        starsDelta: 2,
        bonusSteps: 0,
      },
      {
        title: '南沙岛江风伴你冲线',
        story: '终点就在眼前，豪迈跃进 2 格！',
        coinsDelta: 15,
        starsDelta: 1,
        bonusSteps: 2,
      },
    ],
  },
];

export function getCharacterById(id: CharacterId): MonopolyCharacter {
  return MONOPOLY_CHARACTERS.find((c) => c.id === id) || MONOPOLY_CHARACTERS[0];
}

export function getStageById(id: StageId): MonopolyStage {
  return MONOPOLY_STAGES.find((s) => s.id === id) || MONOPOLY_STAGES[0];
}
