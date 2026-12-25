export type SpellId = 'boost' | 'freeze' | 'mega' | 'rainbow' | 'roarFallback';

export interface SpellDefinition {
  id: SpellId;
  name: string;
  badge: string;
  description: string;
  keywords: string[];
  color: string;
}

export const SPELLS: SpellDefinition[] = [
  {
    id: 'boost',
    name: '能量冲刺',
    badge: '⚡ 加速推进',
    description: '触发金色能量光环，核心旋转与移动速度暂时飙升！',
    keywords: ['加速', '冲', '冲刺', 'boost', 'speed', 'stadia', 'save me', '快'],
    color: '#f59e0b',
  },
  {
    id: 'freeze',
    name: '时间减速',
    badge: '❄️ 冰封慢放',
    description: '舞台进入冰蓝慢动作状态 5 秒，方便精准操作！',
    keywords: ['定', '停', '冰', '冻', '慢', 'freeze', 'stop', 'slow', '定住'],
    color: '#0ea5e9',
  },
  {
    id: 'mega',
    name: '超级巨化',
    badge: '🟣 体积暴增',
    description: '主角核心放大 1.7 倍并爆发强震动反馈！',
    keywords: ['变大', '超级', '巨', '大', 'big', 'mega', 'giant', 'grow'],
    color: '#8b5cf6',
  },
  {
    id: 'rainbow',
    name: '彩虹派对',
    badge: '🌈 彩带狂欢',
    description: '触发彩虹流光变色与全场彩带粒子爆发！',
    keywords: ['彩虹', '派对', '开心', '哇', 'rainbow', 'party', 'happy', 'yay'],
    color: '#ec4899',
  },
];

export const ROAR_FALLBACK_SPELL: SpellDefinition = {
  id: 'roarFallback',
  name: '狮吼声波',
  badge: '🦁 声波震荡',
  description: '在吵闹环境里不用认出具体字，声音够大就能触发震撼冲击波！',
  keywords: [],
  color: '#f97316',
};

export function matchSpellFromTranscript(transcript: string): SpellDefinition | null {
  const normalized = transcript.trim().toLowerCase();
  if (!normalized) return null;
  for (const spell of SPELLS) {
    if (spell.keywords.some((kw) => normalized.includes(kw.toLowerCase()))) {
      return spell;
    }
  }
  return null;
}
