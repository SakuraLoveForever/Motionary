# 002 · 莲池开关

[▶ 高清视频](https://sakuraloveforever.github.io/Motionary/effects/lotus/preview.mp4)　·　[在线调参](https://sakuraloveforever.github.io/Motionary/#effect/lotus)　·　[独立体验](https://sakuraloveforever.github.io/Motionary/effects/lotus/)

[![莲池开关昼夜切换与涟漪演示](preview.webp)](https://sakuraloveforever.github.io/Motionary/effects/lotus/preview.mp4)

点击莲池或左右拖动，切换昼夜。睡莲滑向左侧时，花瓣逐层合拢，萤火从花心散开。切回白天，花朵舒展，露珠落入水面，荡起涟漪。拖动后松手，按花朵所在位置确定状态。

用键盘操作时，先按 Tab 聚焦开关，← 选择夜晚，→ 选择白天，空格或回车切换状态。

复制本目录的 `index.html`、`style.css` 和 `effect.js`，放在同一目录即可独立运行，也可以通过 iframe 嵌入网页。无需下载外部素材或安装框架。

```js
window.effect.setOptions({ speed: 1.2, fireflies: 120, water: 0.8, glow: 1.4 })
window.effect.play()
console.log(window.effect.dark)
```

| 参数 | 范围 | 默认值 |
| --- | --- | --- |
| 切换速度 `speed` | 0.5–2 | 1 |
| 萤火密度 `fireflies` | 0–200% | 100% |
| 水面流速 `water` | 0–2 | 1 |
| 光晕 `glow` | 0–2 | 1 |

主渲染使用 WebGL 2，花瓣、叶片、水面、倒影和萤火均由程序生成。浏览器未提供 WebGL 2 时使用较简化的 Canvas 2D 渲染，保留昼夜切换和交互。启用系统的减少动态效果设置后，切换立即完成并停止持续运动。页面隐藏时暂停绘制。

[灵感来源](https://x.com/justnadeem7/status/2137661115261923342) · 原始创作者未确认。仓库只记录公开链接，不包含参考视频、截取的画面或原片纹理。封面、动图和视频均录自本项目运行画面。
