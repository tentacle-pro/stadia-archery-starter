---
name: svg-game-asset
description: 为 StadiaWave 网页小游戏制作干净、透明背景、统一配色的 SVG 游戏素材（封面图、HUD 徽章、准星、技能图标、简洁 2D 道具）。
---

# SVG 游戏素材制作指南

## 何时用 SVG vs 何时用 PNG
- **优先用 SVG**：`public/assets/cover.svg` 封面图、准星/指示环、按钮图标、技能徽章、奖牌、极简几何/剪影角色或道具。
- **改用 PNG/JPG**：写实风景背景、手绘拍照去底角色、复杂材质贴图（不要用几百个 `<path>` 硬拼写实画）。

## 硬性规范
1. **必须带 `viewBox` 且无死白底**：封面图推荐 `viewBox="0 0 1200 630"`，图标推荐 `viewBox="0 0 64 64"` 或 `128 128`；图标类背景保持透明，不加外框阴影裁切。
2. **统一配色与描边**：同一款游戏选定 1 个主色 + 1 个强调色 + 1 个中性深色（描边建议 `stroke-linecap="round" stroke-linejoin="round"`）。
3. **零外链依赖**：禁止在 SVG 中引用外部字体 URL 或外部图片 URL（防止离线/子路径加载失败）。
4. **相对路径铁律**：所有素材放在 `public/assets/` 下，代码中统一用 **`./assets/<文件名>.svg`** 引用，**严禁写 `/assets/...`**。
5. **封面联动**：每次重绘封面图并更换文件名后，**必须同步更新根目录 `game.json` 的 `cover` 字段**。

## 常用模板骨架（64×64 透明图标）
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <!-- 只用简洁几何图形 + 统一描边 -->
  <circle cx="32" cy="32" r="24" fill="#0ea5e9" stroke="#0f172a" stroke-width="4"/>
  <path d="M22 33l7 7 14-16" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
```
