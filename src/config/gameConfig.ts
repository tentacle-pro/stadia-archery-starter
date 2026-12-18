export type SteadyingMode = 'breath-l3' | 'level-lstick';
export type ReleaseMode = 'release-r2' | 'tap-r1';
export type DemoPresetId = 'vip' | 'hell' | 'fair';

export interface GameConfig {
  idealPower: number;
  sweetTolerance: number;
  snapThreshold: number;
  snapHoldSeconds: number;
  steadyingMode: SteadyingMode;
  releaseMode: ReleaseMode;
  aimSensitivity: number;
  stickDeadzone: number;
  swayAmplitude: number;
  breathMaxSeconds: number;
  gravity: number;
  windStrength: number;
  invisibleDarkWind: number;
  aimAssist: number;
  ddaSabotage: number;
  scoreMultiplier: number;
  goldenBonusMultiplier: number;
  greedyTargetEnabled: boolean;
  decoyTargetEnabled: boolean;
  rumbleEnabled: boolean;
  mouseControlEnabled: boolean;
  themeId: string;
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  idealPower: 128,
  sweetTolerance: 18,
  snapThreshold: 244,
  snapHoldSeconds: 0.45,
  steadyingMode: 'breath-l3',
  releaseMode: 'release-r2',
  aimSensitivity: 1.0,
  stickDeadzone: 0.12,
  swayAmplitude: 1.0,
  breathMaxSeconds: 2.6,
  gravity: 9.8,
  windStrength: 1.2,
  invisibleDarkWind: 0,
  aimAssist: 0,
  ddaSabotage: 0,
  scoreMultiplier: 1.0,
  goldenBonusMultiplier: 2.0,
  greedyTargetEnabled: true,
  decoyTargetEnabled: true,
  rumbleEnabled: true,
  mouseControlEnabled: false,
  themeId: 'default',
};

export interface DemoPreset {
  id: DemoPresetId;
  label: string;
  tagline: string;
  patch: Partial<GameConfig>;
}

export const DEMO_PRESETS: Record<DemoPresetId, DemoPreset> = {
  vip: {
    id: 'vip',
    label: '😈 庄家 VIP 后门',
    tagline: '甜蜜区拉宽到 ±75、85% 隐形磁吸自瞄、0 暗风、分数 ×3',
    patch: {
      idealPower: 128,
      sweetTolerance: 75,
      aimAssist: 0.85,
      windStrength: 0,
      invisibleDarkWind: 0,
      ddaSabotage: 0,
      swayAmplitude: 0.45,
      scoreMultiplier: 3.0,
      snapThreshold: 255,
    },
  },
  hell: {
    id: 'hell',
    label: '💀 路人地狱模式',
    tagline: '甜蜜区窄至 ±4、隐形暗风 +5.5、连中即加倍手抖、易断弦',
    patch: {
      idealPower: 128,
      sweetTolerance: 4,
      aimAssist: 0,
      windStrength: 2.4,
      invisibleDarkWind: 5.5,
      ddaSabotage: 2.2,
      swayAmplitude: 1.45,
      scoreMultiplier: 1.0,
      snapThreshold: 232,
    },
  },
  fair: {
    id: 'fair',
    label: '😇 公平竞技模式',
    tagline: '黄金 128 ±18、无暗风、无杀熟、全靠手感真本事',
    patch: {
      idealPower: 128,
      sweetTolerance: 18,
      aimAssist: 0,
      windStrength: 1.0,
      invisibleDarkWind: 0,
      ddaSabotage: 0,
      swayAmplitude: 1.0,
      scoreMultiplier: 1.0,
      snapThreshold: 244,
    },
  },
};

export type NumericConfigKey = {
  [K in keyof GameConfig]: GameConfig[K] extends number ? K : never;
}[keyof GameConfig];

export interface ConfigSliderMeta {
  key: NumericConfigKey;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
  category: 'trigger' | 'aim' | 'physics' | 'backdoor';
}

export const CONFIG_SLIDERS: ConfigSliderMeta[] = [
  {
    key: 'idealPower',
    label: '黄金力道中心',
    hint: 'R2 扳机 0–255 最合适的发力值（默认 128 半程）',
    min: 40,
    max: 220,
    step: 1,
    category: 'trigger',
  },
  {
    key: 'sweetTolerance',
    label: '128 甜蜜区容差 (±)',
    hint: '越小越考验手感；拉宽到 ±75 几乎闭眼十环',
    min: 4,
    max: 80,
    step: 1,
    category: 'trigger',
  },
  {
    key: 'snapThreshold',
    label: '过拉断弦阈值',
    hint: 'R2 超过此值且持续拉住会断弦（255 = 永不断弦）',
    min: 200,
    max: 255,
    step: 1,
    category: 'trigger',
  },
  {
    key: 'snapHoldSeconds',
    label: '断弦容忍秒数',
    hint: '满拉到危险区后还能坚持多少秒才啪地断弦',
    min: 0.15,
    max: 1.5,
    step: 0.05,
    unit: 's',
    category: 'trigger',
  },
  {
    key: 'aimSensitivity',
    label: '右摇杆瞄准灵敏度',
    hint: '调高甩得快，调低更容易微调靶心',
    min: 0.3,
    max: 2.5,
    step: 0.05,
    unit: '×',
    category: 'aim',
  },
  {
    key: 'stickDeadzone',
    label: '摇杆死区',
    hint: '过滤摇杆中心微小漂移',
    min: 0.02,
    max: 0.3,
    step: 0.01,
    category: 'aim',
  },
  {
    key: 'swayAmplitude',
    label: '呼吸晃动幅度',
    hint: '未按住 L3 屏息时准星的天然呼吸晃动',
    min: 0,
    max: 2.0,
    step: 0.05,
    category: 'aim',
  },
  {
    key: 'breathMaxSeconds',
    label: 'L3 最长屏息时间',
    hint: '按住 L3 超过此秒数会缺氧剧烈抖动',
    min: 1.0,
    max: 6.0,
    step: 0.2,
    unit: 's',
    category: 'aim',
  },
  {
    key: 'gravity',
    label: '重力下坠',
    hint: '数值越大，力道偏小时箭下坠越明显',
    min: 3.0,
    max: 20.0,
    step: 0.2,
    category: 'physics',
  },
  {
    key: 'windStrength',
    label: '明面风力 (风向标可见)',
    hint: '正数向右吹，负数向左吹',
    min: -10.0,
    max: 10.0,
    step: 0.2,
    category: 'physics',
  },
  {
    key: 'scoreMultiplier',
    label: '全局得分倍率',
    hint: '直接放大所有命中得分（庄家常用的爽感倍增器）',
    min: 0.5,
    max: 5.0,
    step: 0.25,
    unit: '×',
    category: 'physics',
  },
  {
    key: 'goldenBonusMultiplier',
    label: '黄金 128 暴击倍率',
    hint: '精准在 128 甜蜜区放箭的额外奖励倍率',
    min: 1.0,
    max: 4.0,
    step: 0.25,
    unit: '×',
    category: 'physics',
  },
  {
    key: 'aimAssist',
    label: '隐形磁吸自瞄 (暗门)',
    hint: '箭飞到半空时偷偷往最近靶心拐弯的作弊强度',
    min: 0,
    max: 1.0,
    step: 0.05,
    category: 'backdoor',
  },
  {
    key: 'invisibleDarkWind',
    label: '隐形暗风干扰 (暗门)',
    hint: 'UI 风向标完全不显示的黑心横风，专门偏走你的箭',
    min: 0,
    max: 10.0,
    step: 0.2,
    category: 'backdoor',
  },
  {
    key: 'ddaSabotage',
    label: '连胜杀熟惩罚 (暗门)',
    hint: '一旦玩家开始连中，后台偷偷叠加的手抖倍率',
    min: 0,
    max: 3.0,
    step: 0.1,
    category: 'backdoor',
  },
];
