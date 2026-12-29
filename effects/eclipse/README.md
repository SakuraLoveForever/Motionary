# 001 · 日食开关

[▶ 高清视频](https://sakuraloveforever.github.io/Motionary/effects/eclipse/preview.mp4)　·　[在线调参](https://sakuraloveforever.github.io/Motionary/#effect/eclipse)　·　[独立体验](https://sakuraloveforever.github.io/Motionary/effects/eclipse/)　·　[从白天开始](https://sakuraloveforever.github.io/Motionary/effects/eclipse/#day)

[![日食开关拖拽与日夜切换演示](preview.webp)](https://sakuraloveforever.github.io/Motionary/effects/eclipse/preview.mp4)

月球从左侧沿水平轨道遮住右侧太阳。临近全食时，钻石环点亮金色火花，火花逐渐向外扩展成红紫星流，月球边缘留下柔和日冕。向左拖动月球，星流向内回收，太阳与背景逐渐复明。

按住月球左右拖动，球心跟着指针水平移动，星流会随手速拉长，也会随快速反向改变牵引。松手后按月球是否越过中点决定状态，并带着惯性回弹。悬停封面或打开词条时，先播放一次金色火花向外扩散的过程。点击「重播日食」可以从白天完整观看月球靠近太阳、稍微退回、再次遮住太阳的过程。

用键盘操作时，左右键分别选择浅色与深色，空格或回车切换状态。嵌入页面后可调用 `window.eclipse.replay()` 从白天重播。

程序在球面上生成不同尺度的噪声与环形坑，依据表面起伏、月球位置和环境明暗计算月面受光。遮合程度控制夜色、钻石环和日冕，星流在遮合后继续扩散，复明时再逐步回收。月球运动与粒子牵引分别计算，松手后用阻尼弹簧收拢，静止后停止绘制。开启系统减少动态效果时，切换会直接到达目标状态。

```js
window.eclipse.setOptions({ particles: 1200, speed: 1.2, glow: 0.8, stretch: 1.4 })
window.eclipse.toggle()
console.log(window.eclipse.dark)
```

| 参数 | 范围 | 默认值 |
| --- | --- | --- |
| 粒子数量 `particles` | 0–3000 | 2000 |
| 切换速度 `speed` | 0.5–2 | 0.6 |
| 光晕强度 `glow` | 0–2 | 1 |
| 拉伸强度 `stretch` | 0–2 | 1 |

[灵感来源](https://x.com/sergizal/status/2137166712927592644) · 原始创作者未确认。仓库只记录公开链接，不包含参考视频和从中提取的画面。
