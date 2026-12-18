export interface ThemePack {
  id: string;
  name: string;
  group: string;
  description: string;
  skyTop: string;
  skyBottom: string;
  groundColor: string;
  fogColor: string;
  bg: string;
  targetNormal: string;
  targetGold: string;
  targetDecoy: string;
  badge?: string;
}

const DEFAULT_GOLD_TARGET = './assets/themes/default/target_gold.png';
const DEFAULT_DECOY_TARGET = './assets/themes/default/target_decoy.png';

export const THEMES: ThemePack[] = [
  {
    id: 'default',
    name: '阳光林间游园会',
    group: '经典默认',
    description: '温暖明亮的绘本林间靶场，适合作为默认起手主题。',
    skyTop: '#6ec6f5',
    skyBottom: '#f7efd8',
    groundColor: '#69a74b',
    fogColor: '#e7f2df',
    bg: './assets/themes/default/bg.jpg',
    targetNormal: './assets/themes/default/target_normal.png',
    targetGold: DEFAULT_GOLD_TARGET,
    targetDecoy: DEFAULT_DECOY_TARGET,
  },
  {
    id: 'dragon',
    name: '云龙天关',
    group: '四境主题',
    description: '晨曦石桥与金色双龙玉璧靶，搭配小云龙徽章。',
    skyTop: '#e28b5a',
    skyBottom: '#fce4b8',
    groundColor: '#b59d82',
    fogColor: '#f3d9b8',
    bg: './assets/themes/dragon/bg.jpg',
    targetNormal: './assets/themes/dragon/target_normal.png',
    targetGold: DEFAULT_GOLD_TARGET,
    targetDecoy: DEFAULT_DECOY_TARGET,
    badge: './assets/themes/dragon/badge.png',
  },
  {
    id: 'falcon',
    name: '雷隼空港',
    group: '四境主题',
    description: '晴空云海飞行甲板与涡轮环靶，搭配飞行隼徽章。',
    skyTop: '#0b66d4',
    skyBottom: '#9bd3ff',
    groundColor: '#3c5980',
    fogColor: '#c5e4ff',
    bg: './assets/themes/falcon/bg.jpg',
    targetNormal: './assets/themes/falcon/target_normal.png',
    targetGold: DEFAULT_GOLD_TARGET,
    targetDecoy: DEFAULT_DECOY_TARGET,
    badge: './assets/themes/falcon/badge.png',
  },
  {
    id: 'orange',
    name: '橘子风车岛',
    group: '四境主题',
    description: '阳光海岸木栈道与鲜橙切片靶，搭配橘子仔徽章。',
    skyTop: '#38a8eb',
    skyBottom: '#dff5ff',
    groundColor: '#c99b63',
    fogColor: '#eaf6f2',
    bg: './assets/themes/orange/bg.jpg',
    targetNormal: './assets/themes/orange/target_normal.png',
    targetGold: DEFAULT_GOLD_TARGET,
    targetDecoy: DEFAULT_DECOY_TARGET,
    badge: './assets/themes/orange/badge.png',
  },
  {
    id: 'candy',
    name: '星糖游园夜',
    group: '四境主题',
    description: '梦幻晚霞摩天轮与星光花轮靶，搭配月亮兔徽章。',
    skyTop: '#3e2f78',
    skyBottom: '#e58eb5',
    groundColor: '#6e5c8f',
    fogColor: '#7c5c94',
    bg: './assets/themes/candy/bg.jpg',
    targetNormal: './assets/themes/candy/target_normal.png',
    targetGold: DEFAULT_GOLD_TARGET,
    targetDecoy: DEFAULT_DECOY_TARGET,
    badge: './assets/themes/candy/badge.png',
  },
  {
    id: 'stadium',
    name: '奥运风赛场',
    group: '特色赛场',
    description: '晴朗阳光下的绿茵竞技场与五色标准靶。',
    skyTop: '#4ba3e8',
    skyBottom: '#f5dcc4',
    groundColor: '#3b9b69',
    fogColor: '#dfeef4',
    bg: './assets/themes/stadium/bg.jpg',
    targetNormal: './assets/themes/stadium/target_normal.png',
    targetGold: DEFAULT_GOLD_TARGET,
    targetDecoy: DEFAULT_DECOY_TARGET,
  },
  {
    id: 'ice',
    name: '冰晶遗迹',
    group: '特色赛场',
    description: '极地冰原拱门与六棱冰环靶，清冽冰蓝视角。',
    skyTop: '#8bc2e8',
    skyBottom: '#e5f3fc',
    groundColor: '#7ab3d4',
    fogColor: '#d8edf8',
    bg: './assets/themes/ice/bg.jpg',
    targetNormal: './assets/themes/ice/target_normal.png',
    targetGold: DEFAULT_GOLD_TARGET,
    targetDecoy: DEFAULT_DECOY_TARGET,
  },
  {
    id: 'lava',
    name: '熔岩观测站',
    group: '特色赛场',
    description: '暮色火山平台与熔岩岩环靶，高反差挑战感。',
    skyTop: '#3d2846',
    skyBottom: '#d9633e',
    groundColor: '#4a4042',
    fogColor: '#5e3838',
    bg: './assets/themes/lava/bg.jpg',
    targetNormal: './assets/themes/lava/target_normal.png',
    targetGold: DEFAULT_GOLD_TARGET,
    targetDecoy: DEFAULT_DECOY_TARGET,
  },
  {
    id: 'neon',
    name: '霓虹竞技场',
    group: '特色赛场',
    description: '夜间赛博赛道与荧光霓虹双靶（含专属品红金靶）。',
    skyTop: '#0e1726',
    skyBottom: '#24344d',
    groundColor: '#293241',
    fogColor: '#1b283b',
    bg: './assets/themes/neon/bg.jpg',
    targetNormal: './assets/themes/neon/target_normal.png',
    targetGold: './assets/themes/neon/target_gold.png',
    targetDecoy: DEFAULT_DECOY_TARGET,
  },
];

export function getThemeById(id: string): ThemePack {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
