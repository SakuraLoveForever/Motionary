# 001 · 日食开关

[在线调参](https://sakuraloveforever.github.io/Motionary/#effect/eclipse)　·　[独立体验](https://sakuraloveforever.github.io/Motionary/effects/eclipse/)

![日食开关](cover.webp)

点击开关，月球会先滑动一小段，稍稍回拉，再滑向另一端。按住月球左右拖动，观察光影和星尘随位置变化。松手时，越过中点会切换模式，未过中点会回到原位。

用键盘操作时，左右键分别选择浅色与深色，空格或回车切换状态。

程序在球面上生成不同尺度的噪声与环形坑，依据表面起伏计算受光变化。星尘、日冕和太阳由 Canvas 绘制，无需加载外部月面贴图。

```js
window.eclipse.setOptions({ particles: 1200, speed: 1.2, glow: 0.8 })
window.eclipse.toggle()
console.log(window.eclipse.dark)
```

| 参数 | 范围 | 默认值 |
| --- | --- | --- |
| 粒子数量 `particles` | 0–3000 | 2000 |
| 切换速度 `speed` | 0.5–2 | 1 |
| 光晕强度 `glow` | 0–2 | 1 |

[灵感来源](https://x.com/sergizal/status/2137166712927592644) · 原始创作者未确认。仓库只记录公开链接，不包含参考视频和从中提取的画面。
