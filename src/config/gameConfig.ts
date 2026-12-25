export type TriggerReleaseMode = 'release-r2' | 'tap-r1';

export interface GameConfig {
  stickDeadzone: number;
  aimSensitivity: number;
  triggerSweetCenter: number;
  triggerSweetTolerance: number;
  triggerReleaseMode: TriggerReleaseMode;
  rumbleEnabled: boolean;
  mouseControlEnabled: boolean;
  cameraFov: number;
  sandboxMoveSpeed: number;
  sandboxPulseScale: number;
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  stickDeadzone: 0.12,
  aimSensitivity: 1.0,
  triggerSweetCenter: 128,
  triggerSweetTolerance: 18,
  triggerReleaseMode: 'release-r2',
  rumbleEnabled: true,
  mouseControlEnabled: false,
  cameraFov: 52,
  sandboxMoveSpeed: 5.5,
  sandboxPulseScale: 1.0,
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
  category: 'controller' | 'sandbox' | 'gameplay';
}

export const CONFIG_SLIDERS: ConfigSliderMeta[] = [
  {
    key: 'triggerSweetCenter',
    label: '扳机黄金甜点中心',
    hint: 'R2 (0–255) 的最佳蓄力目标值，默认半程 128',
    min: 40,
    max: 220,
    step: 1,
    category: 'controller',
  },
  {
    key: 'triggerSweetTolerance',
    label: '黄金甜点容差 (±)',
    hint: '数值越大越容易命中甜点，对低龄小宝更友好',
    min: 4,
    max: 80,
    step: 1,
    category: 'controller',
  },
  {
    key: 'aimSensitivity',
    label: '右摇杆灵敏度',
    hint: '控制视角或瞄准旋转速度',
    min: 0.3,
    max: 2.5,
    step: 0.05,
    unit: '×',
    category: 'controller',
  },
  {
    key: 'stickDeadzone',
    label: '摇杆死区',
    hint: '过滤摇杆回中时的微小硬件漂移',
    min: 0.02,
    max: 0.3,
    step: 0.01,
    category: 'controller',
  },
  {
    key: 'sandboxMoveSpeed',
    label: '核心移动速度',
    hint: '左摇杆驱动 3D 物体在舞台上移动的快慢',
    min: 2.0,
    max: 12.0,
    step: 0.5,
    category: 'sandbox',
  },
  {
    key: 'cameraFov',
    label: '摄像机视野 (FOV)',
    hint: '数值越大空间透视感越强，越小越聚焦',
    min: 36,
    max: 78,
    step: 1,
    unit: '°',
    category: 'sandbox',
  },
  {
    key: 'sandboxPulseScale',
    label: '脉冲粒子爽感倍率',
    hint: '松开 R2 时爆发冲击波与粒子的视觉放大系数',
    min: 0.5,
    max: 2.2,
    step: 0.1,
    unit: '×',
    category: 'gameplay',
  },
];
