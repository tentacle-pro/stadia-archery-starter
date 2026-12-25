---
name: web-audio-sfx
description: 使用 Web Audio API 为网页游戏零素材实时合成音效（蓄力音高递增、黄金甜点提示音、连击升调、碰撞、失误、语音施法、快门声）。
---

# Web Audio 零素材音效合成指南

本项目已有现成模块 `src/audio/audioSynth.ts`，所有音效都通过浏览器内置 Web Audio API 实时生成——**不需要找 MP3，打包体积为 0，永远不会 404**。

## 现成方法（优先直接复用）
- `audioSynth.unlock()`：在第一次点击/按键事件里调用，解锁浏览器自动播放限制。
- `audioSynth.playChargeTick(value0to255, inSweetSpot)`：蓄力/按住扳机时音高随 `0–255` 平滑爬升。
- `audioSynth.playSweetChime()`：进入黄金甜点区的一瞬间响起清脆大三和弦。
- `audioSynth.playTriggerRelease(isGolden)`：松手释放时的呼啸/金光和弦。
- `audioSynth.playSuccess(comboLevel)`：得分/连击，自动按 `comboLevel` 半音升调，越连越爽。
- `audioSynth.playImpact(heavy)`：碰撞、跳跃落地、按钮反馈。
- `audioSynth.playError()`：失误、撞障碍、超时。
- `audioSynth.playSpellCast()`：语音技能施法。
- `audioSynth.playShutter()`：Capture 拍照快门声。

## 新增音效规范
1. **必须加 `exponentialRampToValueAtTime(0.0001, ...)` 包络收尾**，严禁直接 `stop()` 产生刺耳爆音。
2. **高频触发必须节流**（例如蓄力 tick 间隔 ≥ `0.12s`），避免每帧创建几十个振荡器爆音。
3. **音量克制**：单音效峰值 `gain` 控制在 `0.04 ~ 0.18`，避免多音叠加破音。
4. **常用音色配方**：
   - 机械/爆炸/断弦：白噪声 Buffer + Bandpass 滤波器 + 快速指数衰减；
   - 复古 8-bit 跳跃：`square` 或 `triangle` 频率上滑 `220Hz → 640Hz`；
   - 奖励铃声：`sine` 叠加 2–4 个大三和弦音，每个延迟 `40–50ms`。
