# 001 · 日食开关

[▶ 高清视频](https://sakuraloveforever.github.io/Motionary/effects/eclipse/preview.mp4)　·　[在线调参](https://sakuraloveforever.github.io/Motionary/#effect/eclipse)　·　[独立体验](https://sakuraloveforever.github.io/Motionary/effects/eclipse/)

[![日食开关拖拽与日夜切换演示](preview.webp)](https://sakuraloveforever.github.io/Motionary/effects/eclipse/preview.mp4)

按住黑洞慢慢向左拖，然后快速反向。球心跟着指针水平移动，光带与星尘稍晚跟上，停住时仍能看到星尘向内旋转。松手时越过中点会切换模式，未过中点则弹回原位。

用键盘操作时，左右键分别选择浅色与深色，空格或回车切换状态。

程序在球面上生成不同尺度的噪声与环形坑，依据表面起伏计算受光变化。黑洞与光带分别计算运动。球心锁在开关中线上，光带根据指针速度与方向拉伸，松手后用阻尼弹簧收拢。吸积盘由前后两层发光曲线构成，远侧曲线绕过黑洞上缘，近侧曲线从前方穿过。

```js
window.eclipse.setOptions({ particles: 1200, speed: 1.2, glow: 0.8, stretch: 1.4 })
window.eclipse.toggle()
console.log(window.eclipse.dark)
```

| 参数 | 范围 | 默认值 |
| --- | --- | --- |
| 粒子数量 `particles` | 0–3000 | 2000 |
| 切换速度 `speed` | 0.5–2 | 1 |
| 光晕强度 `glow` | 0–2 | 1 |
| 拉伸强度 `stretch` | 0–2 | 1 |

[灵感来源](https://x.com/sergizal/status/2137166712927592644) · 原始创作者未确认。仓库只记录公开链接，不包含参考视频和从中提取的画面。
