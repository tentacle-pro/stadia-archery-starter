export interface ThemePack {
  id: string;
  name: string;
  description: string;
  skyTop: string;
  skyBottom: string;
  groundColor: string;
  fogColor: string;
  bg: string;
  targetNormal: string;
  targetGold: string;
  targetDecoy: string;
}

export const THEMES: ThemePack[] = [
  {
    id: 'default',
    name: '阳光林间游园会',
    description: '温暖明亮的绘本林间靶场，适合作为默认起手主题。',
    skyTop: '#6ec6f5',
    skyBottom: '#f7efd8',
    groundColor: '#69a74b',
    fogColor: '#e7f2df',
    bg: './assets/themes/default/bg.jpg',
    targetNormal: './assets/themes/default/target_normal.png',
    targetGold: './assets/themes/default/target_gold.png',
    targetDecoy: './assets/themes/default/target_decoy.png',
  },
];

export function getThemeById(id: string): ThemePack {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
