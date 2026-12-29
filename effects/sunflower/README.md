# 003 · 向日葵开关

[▶ 高清视频](https://sakuraloveforever.github.io/Motionary/effects/sunflower/preview.mp4)　·　[在线调参](https://sakuraloveforever.github.io/Motionary/#effect/sunflower)　·　[独立体验](https://sakuraloveforever.github.io/Motionary/effects/sunflower/)

[![向日葵开关昼夜切换与花瓣飞散演示](preview.webp)](https://sakuraloveforever.github.io/Motionary/effects/sunflower/preview.mp4)

点击或左右拖动向日葵，切换昼夜。入夜时，花瓣翻转着飞向四周，花盘停在左侧。切回白天，光点沿螺旋靠近，金色花瓣依次展开。拖动后松手，按花盘所在位置确定状态。

用键盘操作时，先按 Tab 聚焦开关，← 选择夜晚，→ 选择白天，空格或回车切换状态。页面默认打开夜景，在独立页面地址末尾加上 `#day` 可直接打开白天的盛开态，也可以[打开盛开态演示](https://sakuraloveforever.github.io/Motionary/effects/sunflower/#day)。

复制本目录的 `index.html`、`style.css` 和 `effect.js`，放在同一目录即可独立运行，也可以通过 iframe 嵌入网页。无需下载外部素材或安装框架。

```js
window.effect.setOptions({ speed: 1.2, scatter: 1.3, lights: 120, glow: 1.4 })
window.effect.play()
console.log(window.effect.dark)
```

| 参数 | 范围 | 默认值 |
| --- | --- | --- |
| 切换速度 `speed` | 0.5–2 | 1 |
| 飞散距离 `scatter` | 0.5–1.6 | 1 |
| 光点密度 `lights` | 0–200% | 100% |
| 光晕 `glow` | 0–2 | 1 |

渲染使用 Canvas 2D，花瓣、花盘、光点和背景均由程序生成。启用系统的减少动态效果设置后，切换立即完成并停止持续运动。页面隐藏时暂停绘制。

[灵感来源](https://x.com/rohangotwal/status/2137448847026929912) · 原始创作者未确认。仓库只记录公开链接，不包含参考视频、截取的画面或原片纹理。封面、动图和视频均录自本项目运行画面。
