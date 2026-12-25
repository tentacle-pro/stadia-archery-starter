# 🎮 StadiaWave 超级教具 · Web 游戏开发底座

用一块 **ESP32-S3 (`StadiaWave`)** 适配器复活 **Google Stadia 手柄**，结合 **TypeScript + Three.js** 与 AI 编程智能体，把任意脑洞变成可在浏览器直连手柄游玩、并提交上线到 **`play.builderclub.io`** 的 Web 游戏！

> 一键下载最新底座包：**[play.builderclub.io/starter/stadiawave-starter-latest.zip](https://play.builderclub.io/starter/stadiawave-starter-latest.zip)**（国内海外直连秒下，推送 `v*` 标签或手动运行 GitHub Action 自动双发至 GitHub Releases 与 R2 镜像）  
> 底座仓库：**[github.com/tentacle-pro/stadiawave-game-starter](https://github.com/tentacle-pro/stadiawave-game-starter)** · 了解硬件与套件：**[builderclub.io/p/stadia-wave](https://builderclub.io/p/stadia-wave)**  
> 早期完整「3D 射箭共创工作坊版（含 9 套主题 / 后门演示 / 投影 PPT）」已安全归档在 git 分支 **`archive/archery-v1`**（标签 `archery-v1`）。

---

## 3 分钟快速开始

1. **准备环境**
   - 安装 **Node.js (v18+ / v20+ / v22+，推荐 v22)** 与桌面版 **Chrome** 或 **Edge** 浏览器。
   - **StadiaWave 设为「单手柄模式」**，并先退出桌面端 **`StadiaWave Companion`**。
2. **用你的 AI 编程智能体打开本文件夹**，直接说一句：
   > “帮我把游戏运行起来”
   
   或者自己终端执行：
   ```bash
   # 如果国内网络下载 npm 包很慢，可先切换淘宝镜像：
   npm config set registry https://registry.npmmirror.com

   npm install
   npm run dev
   ```
3. **在 Chrome / Edge 打开 `http://localhost:5173/`**（不要双击 HTML 打开，否则浏览器会拦截 WebHID 与麦克风权限）。

---

## 两个内置页面

- **空白起跑舞台（`http://localhost:5173/`）**  
  中立的 3D 能量核心舞台——推左摇杆移动、右摇杆视角、捏 `R2 (0–255)` 黄金 `128` 释放脉冲、`L2` 线性慢放、按 `L3` 居中复位、按 `Assistant`（或 `△/Y`、`V`）喊语音指令、按 `Capture`（或 `C`）拍拍立得截图、按 `G` 或 `L1+R1` 打开造物主调参面板。**零玩法偏见，立刻验证全通道并开始共创！**
- **手柄诊脉台（`http://localhost:5173/controller-check.html`）**  
  一页检查标准 Gamepad API（双摇杆、`R2/L2` 实时示波器、全按键与震动测试）、伴生 WebHID (`0xFF00`) `Report ID 0x10` 19 字节原始报文，以及麦克风语音识别。

---

## 底座里内置了什么？

- **`game.json`（作品身份证）**：记录游戏名、简介、作者、版本、封面、用到的 Stadia 按键；构建时自动写入 `dist/game.json`，直接对接 `play.builderclub.io` 游戏库与审核流。
- **5 个实用 Agent Skills（`.agents/skills/`）**：
  - `svg-game-asset`（画封面/图标/徽章）
  - `stadia-interaction-design`（榨干线性扳机、语音、Capture 与亲子协战）
  - `web-audio-sfx`（Web Audio 零素材音效）
  - `game-feel-juice`（顿帧、震屏、粒子与儿童友好容错）
  - `builderclub-publish`（相对路径、存储隔离与打包自检）
- **3 份「非射箭」创意配方（`docs/recipes/`）**：线性控力系、语音 + 截图脑洞系、亲子双人不对称协战系。
- **底层工具模块**：`src/input/stadiaInput.ts`、`src/input/voiceSpell.ts`、`src/audio/audioSynth.ts`、`src/ui/godModePanel.ts`、`src/utils/storage.ts`（按路径隔离 `localStorage`）。

---

## 常用命令

```bash
npm run dev                     # 启动本地开发预览 (http://localhost:5173)
npm run typecheck               # TypeScript 类型检查
npm run build                   # 构建 dist/（包含 dist/game.json）
npm run check:publish           # 开发态自检（会提醒默认占位 slug）
npm run check:publish -- --strict  # 提交审核前的严格自检
npm run publish                 # 对接 api.builderclub.io 增量投稿/发布（自动读 game.json）
npm run pack:starter            # 维护者专用：生成干净的微信分发 zip 包
```

> **提示**：服务端网关（Cloudflare Worker + D1 + R2 + 审核后台）已独立维护在 **`builderclub-api`** 仓库，本仓库保持极致轻量（无 `wrangler` / `qrcode` 重依赖），`npm run pack:starter` 打出的微信群分发包 < 100 KB。

---

## 发布到 `play.builderclub.io`（含未用 Git 管理的本地游戏）

### 给本机编程智能体直接复制的指令
如果你已经用智能体做出了游戏，可以直接把下面这段话发给它：

> 请阅读项目里的 `AGENTS.md` 和 `.agents/skills/builderclub-publish/SKILL.md`，帮我把这个游戏提交到 `https://api.builderclub.io` 进入审核：先按实际玩法补全 `game.json`（改掉默认 `my-stadia-game`），检查相对路径 `./assets/...`、本地存储隔离和封面图，跑通 `npm run build && npm run check:publish -- --strict`；然后引导我把邀请码/密钥写进 `.publish.local`，先跑 `npm run publish -- --dry-run` 确认，再正式执行 `npm run publish`，最后把预览链接和后续步骤告诉我。

### 手动流程概要
1. 确保 `game.json` 已更新（唯一 2–48 位小写连字符 `slug`、游戏名、作者、版本、封面与操控说明）；
2. 运行 `npm run build && npm run check:publish -- --strict` 确认零错误；
3. 复制 `.publish.example` 为 `.publish.local` 并选择一种凭证（**无 Git 管理时，压缩分享本文件夹前务必先排除 `.publish.local`**）：
   - **首次投稿**：填写 `PUBLISH_INVITE_CODE` 或 `SWAV_ENTITLEMENT_TOKEN`（可选填 `PUBLISH_CONTACT`），先 `npm run publish -- --dry-run` 确认清单，再跑 `npm run publish` → 获得 `https://preview.builderclub.io/<release_id>/` 隔离预览链接；
   - **管理员审核上线**：管理员在 `https://api.builderclub.io/admin/games` 试玩点击 **Approve** → 正式上线至 **`https://play.builderclub.io/<slug>/`** 并签发仅绑定该 `<slug>` 的 `bcg_...` 专属更新密钥；
   - **后续更新 / 工作坊直发**：填入 `PUBLISH_SLUG` 与 `PUBLISH_TOKEN=bcg_...`，随时跑 `npm run publish` 增量更新（支持一键回滚）。

### 如果游戏是基于旧版底座（v1 / 无 Git）做的
在提交审核前，只需补齐这 4 项即可无缝接入：
1. 从本仓库拷入 **`game.json`**、**`scripts/publish.mjs`**、**`scripts/check-publish.mjs`** 和 **`.publish.example`**（也可顺带拷入最新的 `AGENTS.md` 与 `.agents/skills/builderclub-publish/SKILL.md`）；
2. 在 `package.json` 的 `scripts` 中加上 `"publish": "node scripts/publish.mjs"` 和 `"check:publish": "node scripts/check-publish.mjs"`；
3. 确认 `vite.config.ts` 中有 `base: './'`（旧版没有 `emitGameMetaPlugin` 也没关系，`scripts/publish.mjs` 会在构建后自动把 `game.json` 补拷进 `dist/`）；
4. 检查代码中无 `/assets/...` 根绝对路径、无裸 `localStorage.` 调用，然后直接按上面指令提交即可。
