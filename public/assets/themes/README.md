# 美术主题包目录 (`public/assets/themes/`)

目前已内置 **9 套即插即用主题**（可在游戏顶部下拉框或按 `G` 在「造物主调参面板」中实时切换）：

| 主题 ID | 名称 | 分组 | 包含素材 |
| :--- | :--- | :--- | :--- |
| `default` | 阳光林间游园会 | 经典默认 | `bg.jpg`, `target_normal.png`, `target_gold.png`, `target_decoy.png` |
| `dragon` | 云龙天关 | 四境主题 | `bg.jpg`, `target_normal.png`, `badge.png`（小云龙徽章） |
| `falcon` | 雷隼空港 | 四境主题 | `bg.jpg`, `target_normal.png`, `badge.png`（飞行隼徽章） |
| `orange` | 橘子风车岛 | 四境主题 | `bg.jpg`, `target_normal.png`, `badge.png`（橘子仔徽章） |
| `candy` | 星糖游园夜 | 四境主题 | `bg.jpg`, `target_normal.png`, `badge.png`（月亮兔徽章） |
| `stadium` | 奥运风赛场 | 特色赛场 | `bg.jpg`, `target_normal.png` |
| `ice` | 冰晶遗迹 | 特色赛场 | `bg.jpg`, `target_normal.png` |
| `lava` | 熔岩观测站 | 特色赛场 | `bg.jpg`, `target_normal.png` |
| `neon` | 霓虹竞技场 | 特色赛场 | `bg.jpg`, `target_normal.png`, `target_gold.png` |

> 未单独提供 `target_gold.png` 或 `target_decoy.png` 的主题，默认复用 `default` 的黄金皇冠靶与炸弹假靶（可在 `src/assets/themeRegistry.ts` 中自由指定）。

---

## 新增自定义主题包的标准文件名

1. 在 `public/assets/themes/<新主题ID>/` 下放入：
   - `bg.jpg`（建议 `1920 × 1080` 或 `16:9` 远景全景图）
   - `target_normal.png`（**透明底 RGBA PNG**，建议 `512 × 512` 1:1）
   - `target_gold.png`（可选，透明底 RGBA PNG）
   - `target_decoy.png`（可选，透明底 RGBA PNG）
   - `badge.png`（可选，透明底主题徽章，会显示在左上角并盖章进 Capture 拍立得里）
2. 打开 `src/assets/themeRegistry.ts`，在 `THEMES` 数组里新增一条配置（路径务必使用 `./assets/themes/<新主题ID>/...`）。
3. 刷新页面后在顶部主题下拉框中一键实时切换！
