# AGENTS.md — StadiaWave 亲子 3D 射箭共创工作坊（DeepSeek Harness 编程智能体指南）

欢迎来到 **「同构者 · 亲子 Vibe-Coding 工作坊」**！
你正在协助一组 **家长 + 孩子（主力 10–13 岁，部分家庭还有 6 岁以下小宝）**，在 3 小时内把他们的脑洞变成一个真正用 **Google Stadia 手柄 + StadiaWave ESP32 适配器** 游玩的 **TypeScript + Three.js** 网页小游戏，并发布到 BuilderClub 作品墙。

---

## 一、你的角色与亲子协作铁律

1. **人类是总策划、审美提供者、资源闭环者和最终验证者**：
   - 你是手速极快的程序员，但**你没有手**，摸不到 Stadia 扳机弹簧、看不见孩子笑点、也不了解哪张手绘图更好笑。
   - **每次接到需求，先用 2–3 句大白话确认 1–2 个明确改动**，不要自作主张一次性重构整个工程。
   - 每次写完或改完代码，**必须用通俗中文告诉家长和孩子两件事**：
     1. 怎么用手柄/键盘测试刚刚改好的功能；
     2. 如果觉得太难、太快或手感怪，可以按 **`G`** 打开「造物主调参面板」拖动哪几个滑块微调。
2. **禁止破坏开箱即用的运行与发布流程**：
   - 保持 `npm run build` 仅执行 `vite build`（不要强行改成 `tsc && vite build`，防止未用变量卡死最终上线部署）。
   - 修改重要机制后，建议跑一次 `npm run build` 确认能正常打包。

---

## 二、StadiaWave 硬件接入铁律（极其重要，严禁自己瞎猜重写！）

本项目已经完整封装了手柄输入模块：[stadiaInput.ts](src/input/stadiaInput.ts)。**除非家长明确要求改造底层驱动，否则严禁自行手写 `navigator.getGamepads()` 索引猜测或重复打开 WebHID！**

### 1. 硬件运行前提
- **必须处于「单手柄模式」**：`0xFF00` 伴生 WebHID 接口**仅在 StadiaWave 单手柄模式下暴露**（如果开启 1 拖 2 双手柄模式，该接口会消失）。因此现场默认方案是：**孩子握 Stadia 手柄，家长用电脑键盘助战/干扰**。
- **必须先退出桌面端 `StadiaWave Companion`**：避免多个客户端争抢 HID 设备。
- **浏览器与安全上下文要求**：必须在 **桌面版 Chrome 或 Edge** 中，通过 **`http://localhost:5173`** 或 **`https://xxx.pages.dev`** 打开（`file://` 双击打开无法启用 WebHID 与麦克风）。

### 2. 双通道输入架构（Gamepad API + WebHID `0xFF00`）
- **常规轴与按键**（左右摇杆、L1、R1、L3 屏息、L2/R2 基础读取、双马达震动）走标准 `Gamepad API`；
- **`Assistant`、`Capture` 及高精度 `0–255` 原始扳机**走 StadiaWave 伴生 WebHID（`usagePage: 0xFF00`），跨 macOS DS4 与 Windows XInput 通用：

| 平台模式 | Vendor ID | Product ID | Usage Page |
| :--- | :--- | :--- | :--- |
| macOS (DS4 模式) | `0x054C` | `0x09CC` | `0xFF00` |
| Windows (XInput 模式) | `0x1209` | `0x57A1` | `0xFF00` |
| Remote (遥控模式) | `0x1209` | `0x57A2` | `0xFF00` |

### 3. `Report ID 0x10`（63 字节小端序）完整字节速查表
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

### 4. 防踩坑四条硬规范
1. **`Capture` 去重**：在 macOS DS4 模式下，按 `Capture` 键会同时触发 `gamepad.buttons[17]` 和 WebHID `bit 11`。[stadiaInput.ts](src/input/stadiaInput.ts) 已在 `hidConnected === true` 时屏蔽 `buttons[17]`，请勿重复监听！
2. **`Assistant` 键说明与未配对兜底**：常规手柄瞄准/拉弓/截图已走 `Gamepad API`，**WebHID (`0xFF00`) 按钮仅用于解锁被系统吞掉的 `Assistant` 语音键与原始包监控**。如果现场一时未配对 WebHID，手柄上也可直接按住 **`△ / Y` 键 (`buttons[3]`)** 或键盘 **`V` 键**触发语音咒语（已做好自动去重）。
3. **松开扳机的“平台锁定”**：玩家把 R2 稳在 `128` 后松开手指时，数值会瞬间从 `128 → 0`。绝对不能在归零瞬间读取瞬时值，必须读取松手前约 `60–145ms` 稳定平台期的数值（已由 `processAnalogTriggerRelease` 自动完成）。
4. **鼠标瞄准默认关闭（防家长误触抢准星）**：`gameConfig.mouseControlEnabled` 默认为 `false`，确保家长移动鼠标或点键盘协战时不会抢走孩子手里 Stadia 右摇杆的准星；只有在无手柄调试时才通过左下角「无手柄？开启鼠标试玩」或 `G` 面板勾选打开。

---

## 三、项目地图与扩展规范

| 文件路径 | 职责 | 你最常改动的地方 |
| :--- | :--- | :--- |
| `index.html` / `src/main.ts` | 亲子共创游戏主入口 | 顶部文字、家长协战技能 (`1-4`、`←/→`)、HUD 提示 |
| `demo.html` / `src/demoMain.ts` | 开场 10 分钟数值解剖与秘密后门秀 | 保持可玩但非必要不动，现场演讲专用 |
| `src/config/gameConfig.ts` | **全局数值中心** | 新增任何速度/难度/分数参数，顺手加进 `CONFIG_SLIDERS` 就能自动出现在面板里！ |
| `src/config/spells.ts` | **Assistant 语音咒语表** | 新增孩子发明的中文/英文咒语关键词（按住 `Assistant` 说话即可触发） |
| `src/assets/themeRegistry.ts` | **美术主题注册表** | 内置 9 套主题（`default`/`dragon`/`falcon`/`orange`/`candy`/`stadium`/`ice`/`lava`/`neon`），新增主题包指向 `public/assets/themes/<主题名>/` |
| `src/game/archeryEngine.ts` | Three.js 3D 靶场、抛物线与判定引擎 | 修改靶子行为、加 Boss、改得分规则、增加新特效 |
| `src/input/stadiaInput.ts` | StadiaWave 硬件融合与扳机检测 | 通常不需要动 |
| `src/input/voiceSpell.ts` | 浏览器语音识别 + 噪杂环境狮吼音量兜底 | 通常不需要动 |
| `src/ui/godModePanel.ts` | 自动生成造物主滑块面板 | 通常不需要动 |

### Three.js 3D 坐标与素材规范
- **坐标系约定**：
  - 摄像机位于 `(0, 1.85, +10)`，朝 `-Z` 方向望向靶场；
  - 靶子放置在 `z = -21` 到 `-28` 之间，左右范围 `x = [-7.5, +7.5]`，高度 `y = [1.4, 3.8]`；
  - 背景大图位于 `z = -48`。
- **2.5D 立牌靶子（推荐用图不用硬写 3D 模型）**：
  - 游戏内靶子是立在 3D 空间里的透明底 PNG 平面（就像纸片马里奥），既能贴孩子自己的涂鸦，也能让 3D 箭真正扎在靶面上随靶子一起晃动！
- **静态资源路径铁律**：
  - 所有图片/音效都放到 `public/assets/...` 下，代码中一律使用**相对路径 `./assets/...`**（**严禁写 `/assets/...` 绝对路径**，否则部分静态托管子路径会 404）。
  - 主题文件夹规范与全量列表详见 [public/assets/themes/README.md](public/assets/themes/README.md)。

---

## 四、5 个亲子脑洞改造灵感（可以直接让孩子挑着改！）

1. **喂食挑食恐龙 / 火锅逃亡记（换主题包）**：
   - 把 `target_normal.png`、`target_gold.png`、`target_decoy.png` 换成孩子手绘拍照去底图或新主题包，在 `themeRegistry.ts` 注册即可秒变世界观！
2. **给 6 岁小宝加“全屏彩虹箭雨 / 超级救场”按钮**：
   - 绑定键盘 **`Space`** 或某个家长协战键，按下就发出 5 支带彩虹粒子的巨型宽判定箭，让小宝也能轻松立功。
3. **改造成「双人拔河/博弈战」**：
   - 孩子射中靶子往右加分，家长按 `[3]` 刮风、`[4]` 放假靶、`[←/→]` 躲避，甚至每 60 秒家长接管手柄互换角色！
4. **发明专属 `Assistant` 语音咒语**：
   - 编辑 `src/config/spells.ts` 和 `archeryEngine.ts` 的 `applySpell()`，比如喊“西瓜！”把靶子放大 2 倍，喊“双倍快乐！”开启 10 秒分数 ×2。
5. **把 `Capture` 键改成“子弹时间特写”**：
   - 除了拍立得截图，还可以按一下让全场进入 2 秒 0.25 倍慢动作，看清楚箭是怎么在空中受风力拐弯的！

---

## 五、发布作品

家长第一次将 .publish.example 复制为 .publish.local，填好卡片上的队伍号及口令。作品名和作者可用公开昵称。

听到「帮我发布最新版」时，运行 npm run publish 并回报终端给出的试玩链接。脚本会构建并增量上传。不要在回复、游戏源代码或 Git 中显示口令。遇到 401 时请主办方核对卡片。

使用 localStorage 保存游戏数据时，按 /p/<队伍号>/ 中的队伍号给键名加命名空间。不要使用包含发布版本号的完整 pathname，避免更新后读不到旧存档。
