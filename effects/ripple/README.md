# 002 · 文字涟漪

[在线调参](https://sakuraloveforever.github.io/Motionary/#effect/ripple)　·　[独立体验](https://sakuraloveforever.github.io/Motionary/effects/ripple/)

![文字涟漪](cover.webp)

移动指针改变波形，点击或拖动发出波纹。键盘聚焦后，空格和回车触发中心波纹，左右键从两侧触发。

字形使用系统字体绘制到离屏 Canvas，再按位置和波纹传播时间调整文字切片。不同操作系统会选用不同的本地字形。

```js
window.effect.setOptions({ strength: 1.5, speed: 0.8 })
window.effect.play()
```

`strength` 控制变形强度，范围 0.2–2。 `speed` 控制运动速度，范围 0.5–2。两个参数默认均为 1。
