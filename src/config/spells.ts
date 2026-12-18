export type SpellId = 'revive' | 'freeze' | 'calmWind' | 'giantArrow' | 'roarFallback';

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
    id: 'revive',
    name: 'Stadia 满血复活',
    badge: '💖 复活祝福',
    description: '恢复连击护盾，接下来 2 箭进入超级黄金宽容区 (±55)',
    keywords: ['save me', 'stadia', '救命', '复活', '满血', '帮帮我', '听话', '救我'],
    color: '#ef4444',
  },
  {
    id: 'freeze',
    name: '时间静止',
    badge: '❄️ 冰封定格',
    description: '所有移动靶子原地冻结 6 秒，稳稳瞄准！',
    keywords: ['定', '停', '冰', '冻', 'freeze', 'stop', '时间静止', '别动'],
    color: '#0ea5e9',
  },
  {
    id: 'calmWind',
    name: '呼风唤晴',
    badge: '🍃 风平浪静',
    description: '吹散所有横风与暗风 8 秒，指哪打哪！',
    keywords: ['风', '晴', '稳', '顺风', 'wind', 'calm', '停风'],
    color: '#10b981',
  },
  {
    id: 'giantArrow',
    name: '超级巨箭',
    badge: '⚡ 巨箭连发',
    description: '接下来 3 支箭变为 2.4 倍粗巨型金箭，命中范围暴增！',
    keywords: ['大', '巨', '超级', '变大', 'big', 'giant', '巨箭'],
    color: '#f59e0b',
  },
];

export const ROAR_FALLBACK_SPELL: SpellDefinition = {
  id: 'roarFallback',
  name: '狮吼冲击波',
  badge: '🦁 声波震荡',
  description: '声音够响就能触发！震晕靶子并吹平横风 4 秒',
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
