# 添加一个动效

从一个可以单独打开的网页开始。每个词条保存在 `effects/<id>/`，目录名用小写英文、数字和连字符。把渲染逻辑放在词条内，避免互相依赖。

| 文件 | 用途 |
| --- | --- |
| `index.html` | 包含视口设置、可访问名称和本地相对资源路径 |
| `effect.js` | 动画、键盘和指针交互 |
| `style.css` | 独立样式，含初始背景和减少动态效果设置 |
| `meta.json` | 标题、编号、类别、检索标签、参数和参考信息 |
| `cover.webp` | 网站封面，建议 960 × 720 |
| `preview.mp4` | 几秒钟的交互演示，960 × 720、30 fps、H.264、无声 |
| `preview.webp` | README 内的循环动图，由同一段视频生成 |

## 连接词典

以 [日食开关](../effects/eclipse/meta.json) 为例。分配唯一的字符串编号，在 `controls` 中为每个参数指定键名、标签、范围、步长、初值和单位。如果不需要参数，填空数组。新词条通过 `window.effect` 暴露两个方法。

```js
window.effect = {
  play() { /* 触发一次交互 */ },
  setOptions(patch) { /* 仅更新传入的参数，保留其它参数 */ }
}
```

日食开关保留了专用的 `window.eclipse.toggle()` 和 `window.eclipse.setOptions(patch)`。处理动画时根据实际经过时间计算进度，页面不可见时停止多余渲染。键盘也应能触发主要交互，启用减少动态效果时避免持续运动。

## 记录灵感

`reference` 可填写任意平台的公开 HTTPS 网址，本地文件或无法确认来源时填 `null`。只有确认创作者时才写 `creator`，否则填 `null`。不要把本机路径、访问令牌、带签名的临时链接、参考视频或截取的原片纹理提交进来。使用外部资源时请确认允许再分发，并单独保留其许可和署名。

## 录制演示

每个词条都要有一段几秒钟的演示。录下最能体现效果的交互，比如一次拖动、一次反向和松手后的变化。请用本项目运行的画面，保留原始参考视频在仓库之外。

网站和词条运行时只需要浏览器。录制演示需要 Python 3.10+、Playwright、Chromium 和 FFmpeg。请确保命令行能找到 `ffmpeg` 和 `ffprobe`，并且支持 `libx264` 和 `libwebp_anim` 编码器。索引更新需要 Node.js。

```sh
python -m pip install playwright
python -m playwright install chromium
python scripts/covers.py eclipse
python scripts/previews.py eclipse
node scripts/catalog.mjs
node scripts/catalog.mjs --check
python tests/smoke.py
python tests/eclipse_motion.py
```

将 `eclipse` 替换为新词条的 id。可以在元数据里用 `coverMs` 指定默认截图时间，单位为毫秒。录制脚本只传一个 id 时仅更新对应词条，省略 id 会重新生成所有词条的演示。试录时加 `--output-dir test-results`，即可保留已发布的视频。新特效默认调用 `window.effect.play()`，需要特别操作时可参考脚本里的日食拖拽。

网站继续使用静态封面，README 直接显示动图并链接到 GitHub Pages 上的 MP4。索引脚本会检查两份演示文件是否齐全。提交前请查看动图和高清短片，实测鼠标、触摸和键盘，并确认桌面和窄屏都能打开词条和源码。

网站通过 GitHub Pages 从 `main` 根目录发布。资源和内部链接使用相对路径，以便在仓库子目录下运行。
