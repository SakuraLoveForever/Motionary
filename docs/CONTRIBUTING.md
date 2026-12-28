# 添加一个动效

从一个可以单独打开的网页开始。每个词条保存在 `effects/<id>/`，目录名用小写英文、数字和连字符。把渲染逻辑放在词条内，避免互相依赖。

| 文件 | 用途 |
| --- | --- |
| `index.html` | 包含视口设置、可访问名称和本地相对资源路径 |
| `effect.js` | 动画、键盘和指针交互 |
| `style.css` | 独立样式，含初始背景和减少动态效果设置 |
| `meta.json` | 标题、编号、类别、检索标签、参数和参考信息 |
| `cover.webp` | 4∶3 运行画面，建议 960 × 720 |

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

## 生成封面和检查

网站和词条运行时只需要浏览器。下面的命令使用 Node.js 和 Python Playwright 执行维护任务。首次使用时，在独立的 Python 环境中安装 Playwright 及 Chromium。

```sh
python -m pip install playwright
python -m playwright install chromium
python scripts/covers.py eclipse
node scripts/catalog.mjs
node scripts/catalog.mjs --check
python tests/smoke.py
python tests/eclipse_motion.py
```

将 `eclipse` 替换为新词条的 id。可以在元数据里用 `coverMs` 指定默认截图时间，单位为毫秒。省略 id 将重新渲染全部封面。提交前请查看封面，实测鼠标、触摸和键盘，并确认桌面和窄屏都能打开词条和源码。

网站通过 GitHub Pages 从 `main` 根目录发布。资源和内部链接使用相对路径，以便在仓库子目录下运行。
