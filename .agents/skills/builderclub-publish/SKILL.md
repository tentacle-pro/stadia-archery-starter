---
name: builderclub-publish
description: 检查并打包 StadiaWave Web 游戏，确保满足 play.builderclub.io/<slug>/ 的子路径托管、存储隔离、game.json 元数据与审核上线规范。
---

# BuilderClub 发布与自检指南

## 上线目标架构
- 品牌与产品站：`https://builderclub.io`（StadiaWave 硬件页：`https://builderclub.io/p/stadia-wave`）
- 游戏预览审核域：`https://preview.builderclub.io/<submission-id>/`
- 审核通过正式运行域：`https://play.builderclub.io/<slug>/`

## 提交前 5 条硬红线
1. **完善 `game.json`（作品身份证）**：
   - 必须把默认占位 `slug: "my-stadia-game"` 改成**仅含小写字母、数字和连字符的唯一短名**（如 `neon-drift-kids`、`bubble-submarine`）；
   - 不能使用系统保留字：`api`, `submit`, `assets`, `about`, `review`, `admin`, `static`, `play`, `games`, `studio`, `login`, `logout`, `auth`, `p`, `e`, `blog`, `index`；
   - 同步更新 `title`、`tagline`、`author`、`version`、`genre`、`cover`、`stadiaFeatures`、`controls`。
2. **相对路径铁律**：
   - 保持 `vite.config.ts` 中 `base: './'`；
   - 所有图片、音频、跳转链接必须写 `./assets/...`、`./controller-check.html`，**严禁写 `/assets/...`**。
3. **本地数据隔离**：
   - 所有排行榜、最高分、存档必须走 `src/utils/storage.ts`（`saveGameData` / `loadGameData`），**严禁直接调用裸 `localStorage`**，否则会与 `play.builderclub.io` 上其他游戏串台。
4. **保持构建畅通与体积精简**：
   - `npm run build` 保持为 `vite build`；总产物 `dist/` 控制在 **30 MB 以内**（优先 SVG/WebP/压缩 PNG）。
   - 确认 `dist/game.json`、`dist/index.html`、`dist/assets/...` 均已生成。
5. **一键自检与发布命令**：
   ```bash
   npm run build
   npm run check:publish -- --strict
   # 如已获发 .publish.local 队伍口令（标题/作者/封面留空自动读取 game.json）：
   npm run publish
   ```
   全部通过后，无口令的首次投稿将 `dist/` 打包提交到 BuilderClub 审阅通道（`preview.builderclub.io/<id>/` 预览通过后上线至 `play.builderclub.io/<slug>/`）；已获发专属口令的队伍可直接跑 `npm run publish` 增量更新。
