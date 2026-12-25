---
name: builderclub-publish
description: 检查并打包 StadiaWave Web 游戏，确保满足 play.builderclub.io/<slug>/ 的子路径托管、存储隔离、game.json 元数据与审核上线规范。
---

# BuilderClub 发布与自检指南

## 上线目标架构
- 品牌与产品站：`https://builderclub.io`（StadiaWave 硬件页：`https://builderclub.io/p/stadia-wave`）
- 统一 API 与审核后台：`https://api.builderclub.io`（后台：`https://api.builderclub.io/admin/games`）
- 游戏预览审核域：`https://preview.builderclub.io/<release_id>/`
- 审核通过正式运行域：`https://play.builderclub.io/<slug>/`

## 提交前 5 条硬红线
1. **完善 `game.json`（作品身份证）**：
   - 必须把默认占位 `slug: "my-stadia-game"` 改成**仅含小写字母、数字和连字符的唯一短名**（如 `neon-drift-kids`、`bubble-submarine`）；
   - 不能使用系统保留字：`api`, `submit`, `assets`, `about`, `review`, `admin`, `static`, `play`, `games`, `studio`, `login`, `logout`, `auth`, `p`, `e`, `blog`, `index`, `healthz`, `games.json`, `favicon.ico`, `robots.txt`；
   - 同步更新 `title`、`tagline`、`author`、`version`、`genre`、`cover`、`stadiaFeatures`、`controls`。
2. **相对路径铁律**：
   - 保持 `vite.config.ts` 中 `base: './'`；
   - 所有图片、音频、跳转链接必须写 `./assets/...`、`./controller-check.html`，**严禁写 `/assets/...`**。
3. **本地数据隔离**：
   - 所有排行榜、最高分、存档必须走 `src/utils/storage.ts`（`saveGameData` / `loadGameData`），**严禁直接调用裸 `localStorage`**，否则会与 `play.builderclub.io` 上其他游戏串台。
4. **保持构建畅通与体积精简**：
   - `npm run build` 保持为 `vite build`；总产物 `dist/` 控制在 **30 MB 以内**（单文件 ≤ 8 MiB，优先 SVG/WebP/压缩 PNG）。
   - 确认 `dist/game.json`、`dist/index.html`、`dist/assets/...` 均已生成。
5. **预演、自检与发布命令**：
   ```bash
   npm run build
   npm run check:publish -- --strict
   # 在 .publish.local 填入 PUBLISH_INVITE_CODE / SWAV_ENTITLEMENT_TOKEN（首次投稿）
   # 或填入 PUBLISH_SLUG + PUBLISH_TOKEN=bcg_...（获批后更新 / 工作坊直发）
   npm run publish -- --dry-run
   npm run publish
   ```
   `scripts/publish.mjs` 兼容 Node 18+，会自动调用 `https://api.builderclub.io` 完成 SHA-256 增量上传（未获批先生成 `preview.builderclub.io/<release_id>/`，获批后上线 `play.builderclub.io/<slug>/` 并签发专属 `bcg_...` 更新密钥）。如当前文件夹未使用 Git，手动分享压缩包前务必排除 `.publish.local`。

## 常见接口报错自修表
| 报错码 | 含义 | 处理办法 |
| :--- | :--- | :--- |
| `401 invalid_invite_code` | 邀请码错误、已停用或次数用完 | 向管理员确认新邀请码后更新 `.publish.local` |
| `401 invalid_game_token` | `bcg_...` 密钥无效或已被吊销 | 检查 `.publish.local` 是否粘贴完整，或联系管理员重新签发 |
| `403 token_slug_mismatch` | 密钥绑定的 `slug` 与当前提交不一致 | 核对 `game.json` / `PUBLISH_SLUG` 是否与获批作品名完全一致 |
| `403 device_revoked` | 提交使用的 StadiaWave 硬件凭证已被吊销 | 改用邀请码或联系管理员核实设备状态 |
| `409 slug_already_taken` | 首次投稿的 `slug` 已被他人上线或预留 | 修改 `game.json` 的 `slug` 为其他唯一短名；若是自己作品改版，改填 `PUBLISH_TOKEN` |
| `400 invalid_slug` | `slug` 长度不在 2–48、含非法字符或命中保留字 | 改为 2–48 位小写字母、数字和连字符（`-`） |
| `400 invalid_cover` | `cover` 文件不存在或格式不在白名单 | 确保文件位于 `public/assets/` 且为 `.svg/.png/.jpg/.webp/.gif` |
| `400 missing_entry` | `dist/` 中缺少 `index.html` | 确认 `vite.config.ts` 未改坏入口并重跑 `npm run build` |
