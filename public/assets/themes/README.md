# 美术主题包目录规范 (`public/assets/themes/`)

每个主题对应一个子文件夹，例如：
- `public/assets/themes/default/`（默认：阳光林间游园会）
- `public/assets/themes/space/`（未来可扩展：太空陨石靶场）
- `public/assets/themes/dinosaurs/`（未来可扩展：喂食挑食恐龙）

## 每个主题包内的标准文件名

| 文件名 | 格式要求 | 建议尺寸 | 用途说明 |
| :--- | :--- | :--- | :--- |
| `bg.jpg` | JPG（无需透明） | `1920 × 1080` (16:9) | 远景全景背景图 |
| `target_normal.png` | **透明底 RGBA PNG** | `512 × 512` (1:1) | 常规计分靶 / 主目标 |
| `target_gold.png` | **透明底 RGBA PNG** | `512 × 512` (1:1) | 贪婪高分奖励靶（需卡 128 暴击） |
| `target_decoy.png` | **透明底 RGBA PNG** | `512 × 512` (1:1) | 顽皮假靶 / 扣分陷阱目标 |

## 如何接入一套新主题？

1. 把按上面 4 个名字整理好的图片放进 `public/assets/themes/<新主题ID>/`。
2. 打开 `src/assets/themeRegistry.ts`，在 `THEMES` 数组里新增一条配置（路径务必使用 `./assets/themes/<新主题ID>/...`）。
3. 刷新页面后按 **`G`** 打开「造物主调参面板」，在顶部下拉框里即可一键实时切换主题！
