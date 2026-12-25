# 🎮 StadiaWave 超级教具 · Web 游戏开发底座

用一块 **ESP32-S3 (`StadiaWave`)** 适配器复活 **Google Stadia 手柄**，结合 **TypeScript + Three.js** 与 AI 编程智能体，把任意脑洞变成可在浏览器直连手柄游玩、并提交上线到 **`play.builderclub.io`** 的 Web 游戏！

> 了解硬件与套件：**[builderclub.io/p/stadia-wave](https://builderclub.io/p/stadia-wave)**  
> 早期完整「3D 射箭共创工作坊版（含 9 套主题 / 后门演示 / 投影 PPT）」已安全归档在 git 分支 **`archive/archery-v1`**（标签 `archery-v1`）。

---

## 3 分钟快速开始

1. **准备环境**
   - 安装 **Node.js (v20+ / v22)** 与桌面版 **Chrome** 或 **Edge** 浏览器。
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
npm run publish                 # 使用 .publish.local 口令一键增量发布（自动读 game.json）
npm run pack:starter            # 维护者专用：生成干净的微信分发 zip 包
```

> **提示**：`release/` 下的分发 zip 包会自动剔除 `node_modules/`、`.git/`、`dist/`、服务端部署配置及 `.DS_Store`，保留学生端所需的 `scripts/publish.mjs` 与 `.publish.example`，体积小巧（< 100 KB），方便直接发到微信群供大家下载解压。

---

## 发布到 `play.builderclub.io`

1. 确保 AI 已按 `AGENTS.md` 同步更新好 **`game.json`**（包含唯一小写连字符 `slug`、游戏名、封面与操控说明）；
2. 运行 `npm run build && npm run check:publish -- --strict` 确认零错误；
3. **已获发队伍口令**：复制 `.publish.example` 为 `.publish.local` 填入口令后直接执行 `npm run publish`（标题、作者、封面自动从 `game.json` 读取，无需重复填）；
4. **首次提交审核**：提交 `dist/`，在 `preview.builderclub.io/<id>/` 试玩通过后正式发布到 **`https://play.builderclub.io/<slug>/`** 并分配专属更新密钥，后续改版可随时更新并支持回滚。
