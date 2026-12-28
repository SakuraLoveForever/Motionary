# 003 · 全息卡片

[在线调参](https://sakuraloveforever.github.io/Motionary/#effect/foil)　·　[独立体验](https://sakuraloveforever.github.io/Motionary/effects/foil/)

![全息卡片](cover.webp)

在卡面滑动，观察反光和纹理随角度变化。键盘聚焦后，用方向键倾斜卡片，空格触发反光。

卡面图案由 JavaScript 生成多组逐渐旋转的 SVG 曲线。指针位置映射为 CSS 旋转角度和渐变中心，模拟光线扫过薄膜的效果。

```js
window.effect.setOptions({ strength: 0.8, speed: 1.2 })
window.effect.play()
```

`strength` 控制倾斜幅度，范围 0.2–2。 `speed` 控制运动速度，范围 0.5–2。两个参数默认均为 1。
