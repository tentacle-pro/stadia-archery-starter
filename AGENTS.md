# AGENTS.md — StadiaWave 超级教具 · 通用 Web 游戏开发底座

欢迎来到 **同构者俱乐部 (`builderclub.io`)** 的 **StadiaWave 超级教具开发底座**！
你正在协助创作者（可能是家长 + 孩子、独立创客或初学者），用 **Google Stadia 手柄 + StadiaWave ESP32-S3 适配器** 和 **TypeScript + Three.js**，把任意脑洞变成可在浏览器直连手柄游玩、并能提交上线到 **`play.builderclub.io/<slug>/`** 的 Web 游戏。

---

## 一、首次启动自动引导协议（极其重要！）

当用户刚打开项目，说出类似 **“帮我把游戏运行起来” / “启动项目”** 时：
1. 检查是否已安装 `node_modules/`；如未安装，执行 `npm install`。
   - 如果下载过慢或超时（常见于国内网络），先提示或切换国内镜像再重试：`npm config set registry https://registry.npmmirror.com && npm install`。
2. 启动开发服务器 `npm run dev`，把本地预览地址 **`http://localhost:5173/`**（以及手柄诊脉页 **`http://localhost:5173/controller-check.html`**）清楚地告诉用户，并提醒使用 **桌面版 Chrome 或 Edge** 打开。
3. **启动后立即在聊天框主动输出以下「4 选 1 灵感菜单」**（不要等用户去翻文档复制提示词）：

> 🎉 空白起跑舞台已经跑起来啦！你可以先用手柄推摇杆、捏 `R2/L2`（试试黄金 `128`）、按 `Assistant`/`△Y` 喊话、按 `Capture` 截图确认硬件全通。
>
> 接下来想把这个底座改成什么游戏？直接回复数字或说出你的脑洞：
> 1. **0–255 线性控力系**：比如 *深海潜艇浮力平衡*、*黄金油门漂移赛车*、*怪兽气球打气王*（参考 `docs/recipes/01-analog-trigger-physics.md`）
> 2. **Assistant 语音 + Capture 键脑洞系**：比如 *魔法咒语厨房*、*幽灵摄影师图鉴*、*子弹时间分身躲避*（参考 `docs/recipes/02-voice-and-capture-action.md`）
> 3. **亲子双人不对称协战系**：*孩子握 Stadia 手柄 + 家长敲键盘控盾炮/捣蛋 + 6 岁小宝 `Space` 彩虹救场键*（参考 `docs/recipes/03-parent-child-coop.md`）
> 4. **我有自己的原创想法**：直接告诉我世界观、主角、怎么赢和想怎么用手柄！

---

## 二、人类与 AI 协作铁律

1. **人类是总策划、审美提供者、资源闭环者和最终验证者**：
   - 你写代码很快，但**你没有手**，感受不到扳机弹簧手感和笑点。
   - 每次接到新需求，先用 2–3 句大白话确认 1–2 个明确改动，再动手写代码，不要自作主张一次性重构整个工程。
   - 每次改完功能，必须用通俗中文告诉用户两件事：
     1. 怎么用手柄/键盘测试刚刚改好的效果；
     2. 哪些难度/速度/手感参数可以在按 **`G`** 或 **`L1+R1`** 打开的「造物主调参面板」里实时拖动微调。
2. **保持开箱即用**：
   - `npm run build` 必须保持仅执行 `vite build`（不要改成 `tsc && vite build`，以免未用变量卡死打包）；如需检查类型，运行 `npm run typecheck`。

---

## 三、StadiaWave 硬件接入铁律（严禁自己重写猜索引！）

本项目已完整封装硬件驱动：[src/input/stadiaInput.ts](src/input/stadiaInput.ts)。**除非用户明确要求改造底层协议，否则严禁另行手写 `navigator.getGamepads()` 映射猜测或重复调用 `requestDevice()`！**

### 1. 硬件运行前提
- **必须处于「单手柄模式」**：伴生 WebHID (`0xFF00`) 接口**仅在 StadiaWave 单手柄模式下暴露**（1 拖 2 双手柄模式会隐藏该接口）。因此双人玩法推荐：**孩子握 Stadia 手柄，家长用电脑键盘协战/捣蛋**。
- **必须先退出桌面端 `StadiaWave Companion`**：避免多个客户端争抢 HID 接口。
- **浏览器与安全上下文**：需使用 **桌面版 Chrome 或 Edge**，并通过 **`http://localhost:5173`** 或 **`https://`** 打开（双击 HTML 打开无效）。
- **排障优先引导去诊脉台**：如果用户说“按键没反应 / 连不上 WebHID / 震动没感觉”，优先让其打开 `./controller-check.html`。

### 2. 双通道输入架构（Gamepad API + 伴生 WebHID `0xFF00`）
- 常规双摇杆、按键、`L2/R2` 与双马达震动走标准 **Gamepad API**；
- **`Assistant`、`Capture` 及精确 `0–255` 原始扳机**走伴生 **WebHID (`usagePage: 0xFF00`)**：

| 平台模式 | Vendor ID | Product ID | Usage Page |
| :--- | :--- | :--- | :--- |
| macOS (DS4 模式) | `0x054C` | `0x09CC` | `0xFF00` |
| Windows (XInput 模式) | `0x1209` | `0x57A1` | `0xFF00` |
| Remote (遥控模式) | `0x1209` | `0x57A2` | `0xFF00` |

### 3. `Report ID 0x10`（63 字节小端序）字节速查表
所有字段位于 `ev.data`（不含 Report ID 字节）：

| 偏移（`ev.data`） | 类型（Little-Endian） | 字段 | 说明 |
| :--- | :--- | :--- | :--- |
| `0` | `uint8` | `proto_ver` | 协议版本（`0x02`） |
| `1` | `uint8` | `seq` | 序号（`0–255`） |
| `2` | `uint8` | `flags` | `bit0`: ready，`bit1`: headset，`bit2`: mic_on，`bit4`: rumble_ready |
| `3..6` | `uint32` | `buttons` | 全量按键位：**`Assistant = 1 << 10`**、**`Capture = 1 << 11`** |
| `7..8` | `int16` | `lx` | 左摇杆 X |
| `9..10` | `int16` | `ly` | 左摇杆 Y |
| `11..12` | `int16` | `rx` | 右摇杆 X |
| `13..14` | `int16` | `ry` | 右摇杆 Y |
| **`15`** | **`uint8`** | **`l2`** | **L2 线性扳机（`0–255`）** |
| **`16`** | **`uint8`** | **`r2`** | **R2 线性扳机（`0–255`）** |
| `17` | `uint8` | `battery_pct` | 电量（`0–100`，`0xFF` 未知） |
| `18` | `uint8` | `gamepad_mode` | `0 = DS4`，`1 = XInput` |

### 4. 防踩坑四条规范
1. **`Capture` 去重**：macOS DS4 下按 `Capture` 会同时触发 `gamepad.buttons[17]` 与 WebHID `bit 11`；`stadiaInput.ts` 已自动去重，切勿重复监听。
2. **`Assistant` 键兜底**：未连接 WebHID 时，手柄 **`△ / Y` (`buttons[3]`)** 与键盘 **`V`** 键自动作为语音指令兜底；`VoiceSpellController` 内置嘈杂环境狮吼音量阈值兜底。
3. **扳机松手“平台锁定”**：玩家稳在 `128` 后松手时弹簧会归零；必须使用 `onTriggerRelease(power, usedPlateauLock)`（内部已取松手前 `60–145ms` 稳定中位数）。
4. **鼠标模拟默认关闭**：`gameConfig.mouseControlEnabled` 默认为 `false`，确保家长操作键盘协战或碰鼠标时不会抢走孩子的手柄视角。

---

## 四、作品身份证 `game.json` 强制更新规范

根目录的 [`game.json`](game.json) 是本作在 **`play.builderclub.io`** 游戏库展示、审核与版本管理的**唯一元数据身份证**，构建时会自动输出到 `dist/game.json`。

**硬规则：每当你替用户完成以下任意改动，必须同步更新 `game.json`！**
- 更换了游戏名称、玩法类型（`genre`）、一句话简介（`tagline`）或作者署名（`author`） → 同步更新对应字段；
- 新增、删改或重新绑定了手柄/键盘操作 → 同步更新 `stadiaFeatures` 与 `controls`；
- 重画或更换了封面图 → 同步更新 `cover`（必须为 `./assets/...`）；
- 完成一轮可游玩迭代 → 递增 `version`（例如 `0.1.0 → 0.2.0`）；
- 准备提交审核上线前 → **必须把占位 `slug: "my-stadia-game"` 改为全局唯一的小写连字符短名**（如 `bubble-submarine`）。

---

## 五、工程地图与上线硬红线

| 文件/目录 | 职责 | 说明 |
| :--- | :--- | :--- |
| `game.json` | 作品身份证 | 展示与审核元数据，改玩法必同步更新 |
| `index.html` / `src/main.ts` | 主入口 | 空白起跑舞台与 HUD、弹窗连线 |
| `src/sandbox/starterStage.ts` | 3D 舞台示例 | 改造成你的真正游戏场景（**保留 `preserveDrawingBuffer: true` 以支持截图**） |
| `controller-check.html` / `src/controllerCheckMain.ts` | 独立硬件诊脉台 | 排障专用，一般不要删改 |
| `src/config/gameConfig.ts` | 全局数值中心 | 新增难度/速度/物理参数放进 `CONFIG_SLIDERS`，自动出现在 `G` 面板 |
| `src/config/spells.ts` | 语音指令表 | 自定义 `Assistant` 语音关键词 |
| `src/input/stadiaInput.ts` | StadiaWave 融合驱动 | 通常不需要动 |
| `src/input/voiceSpell.ts` | 语音识别 + 狮吼兜底 | 通常不需要动 |
| `src/audio/audioSynth.ts` | Web Audio 零素材音效 | 优先复用或扩展，无需 MP3 |
| `src/utils/storage.ts` | **路径隔离本地存储** | 排行榜/最高分/存档必须走这里 |
| `public/assets/` | 静态资源目录 | 内置矢量封面 `cover.svg`，新增图片/音效都放此处 |

### 三条上线硬红线
1. **保持 `vite.config.ts` 中 `base: './'`**：所有图片/音效/页面链接一律使用**相对路径 `./assets/...`**，严禁写 `/assets/...`。
2. **禁止裸用 `localStorage`**：`play.builderclub.io/<slug>/` 下所有游戏共享同一个 Origin，**必须使用 `src/utils/storage.ts` 的 `saveGameData` / `loadGameData` / `removeGameData`**，防止排行榜和存档互相覆盖。
3. **控制包体积**：`dist/` 总大小控制在 **30 MB 以内**，UI 图标优先 SVG。

---

## 六、内置 Skills 与非射箭玩法配方

执行对应任务前，**先读取对应的 Skill 文档**：

| 当你在做… | 先读这个 Skill |
| :--- | :--- |
| 画封面图、HUD 图标、徽章、准星或 2D 道具 | `.agents/skills/svg-game-asset/SKILL.md` |
| 设计手柄交互、线性扳机玩法、语音或 Capture 技能 | `.agents/skills/stadia-interaction-design/SKILL.md` |
| 增加/调整音效（蓄力、连击、爆炸、施法、快门） | `.agents/skills/web-audio-sfx/SKILL.md` |
| 提升打击感与爽感（顿帧、震屏、粒子、童趣容错） | `.agents/skills/game-feel-juice/SKILL.md` |
| 检查并打包准备提交 `play.builderclub.io` | `.agents/skills/builderclub-publish/SKILL.md` |

创意枯竭时，随时带用户浏览：
- `docs/recipes/01-analog-trigger-physics.md`（线性扳机控力系）
- `docs/recipes/02-voice-and-capture-action.md`（语音 + 截图脑洞系）
- `docs/recipes/03-parent-child-coop.md`（亲子双人不对称协战系）

---

## 七、自检与提交审核完整流程（本地无 Git 文件夹通用 SOP）

当用户说 **“帮我提交游戏” / “发布到 builderclub” / “提交审核”** 时，请严格按以下 **5 步** 执行：

1. **核对并补全 `game.json`（作品身份证）**
   - 确认 `slug` 已从占位 `my-stadia-game` 改为 **2–48 位小写字母/数字/连字符**的唯一短名（不可用保留字）；
   - 根据实际做出来的游戏补全 `title`、`tagline`、`author`、`version`、`genre`、`players`、`recommendedAge`、`stadiaFeatures` 与 `controls`。
2. **检查封面图**
   - 确认 `game.json` 的 `cover` 指向 `public/assets/...` 下真实存在的文件（支持 `.svg` / `.png` / `.jpg` / `.webp` / `.gif`）；
   - 如果仍是底座通用封面 `cover.svg`，主动问用户是否先按 `.agents/skills/svg-game-asset/SKILL.md` 为本作画一张专属矢量封面 `public/assets/cover.svg`。
3. **构建与严格自检**
   - 运行：
     ```bash
     npm run build
     npm run check:publish -- --strict
     ```
   - 若检测到根绝对路径 `/assets/` 或裸 `localStorage.` 调用，**主动修好**后重新自检直到通过。
4. **确认发布凭证（严禁瞎编！）**
   - 检查项目根目录是否已有 `.publish.local`（或终端环境变量已传入凭证）；如无，向用户询问：
     - **首次投稿**：索要 `PUBLISH_INVITE_CODE`（邀请码）或 `SWAV_ENTITLEMENT_TOKEN`（正版 StadiaWave 硬件凭证），以及可选的 `PUBLISH_CONTACT`（微信/邮箱，用于审核通过后接收专属密钥）；
     - **审核后更新 / 工作坊席位**：索要 `PUBLISH_SLUG` 与 `PUBLISH_TOKEN=bcg_...`。
   - 帮用户写入 `.publish.local` 后，**提醒用户**：如果当前文件夹**没有用 Git 管理**，将来手动打包发给别人时**务必先排除 `.publish.local`**（以免泄露口令/邀请码）。
5. **先预演再提交，并汇报链接**
   ```bash
   npm run publish -- --dry-run   # 可选：确认 slug、标题、封面、鉴权模式和文件体积
   npm run publish                # 正式增量上传至 https://api.builderclub.io
   ```
   完成后把终端输出的以下信息清楚告诉用户：
   - 隔离预览地址：**`https://preview.builderclub.io/<release_id>/`**（可先打开自测）；
   - 正式地址：**`https://play.builderclub.io/<slug>/`**；
   - 若状态为 `pending`，提示管理员在 **`https://api.builderclub.io/admin/games`** 试玩并点击 **Approve**，通过后会签发仅绑定该 `<slug>` 的 `bcg_...` 专属更新密钥（以后改版填入 `PUBLISH_TOKEN` 即可一键更新）。

> **如果是基于旧版底座（v1 / 无 Git）做的游戏**：缺少 `game.json`、`scripts/publish.mjs`、`scripts/check-publish.mjs` 或 `.publish.example` 时，可从 `https://github.com/tentacle-pro/stadiawave-game-starter` 同步这几个文件，并在 `package.json` 的 `scripts` 里补上 `"publish": "node scripts/publish.mjs"` 和 `"check:publish": "node scripts/check-publish.mjs"`（`scripts/publish.mjs` 会在 `dist/game.json` 缺失时自动补拷一份）。
