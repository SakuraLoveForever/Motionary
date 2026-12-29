# Motionary · 动效词典

把网页动效收进一本能动手试的词典。**Motion + Dictionary**，每个词条都可以在线体验、调整参数、查看源码，也可以单独带走。

[打开动效词典 ↗](https://sakuraloveforever.github.io/Motionary/)　·　[添加词条](docs/CONTRIBUTING.md)　·　[设计规范](docs/DESIGN.md)　·　[MIT](LICENSE)

## 动效预览

点击动图播放高清短片，或选择「在线体验」亲手操作。

<!-- catalog:start -->
| [001 · 日食开关](effects/eclipse/) | [002 · 莲池开关](effects/lotus/) | [003 · 向日葵开关](effects/sunflower/) |
| :---: | :---: | :---: |
| [![日食开关演示](effects/eclipse/preview.webp)](https://sakuraloveforever.github.io/Motionary/effects/eclipse/preview.mp4) | [![莲池开关演示](effects/lotus/preview.webp)](https://sakuraloveforever.github.io/Motionary/effects/lotus/preview.mp4) | [![向日葵开关演示](effects/sunflower/preview.webp)](https://sakuraloveforever.github.io/Motionary/effects/sunflower/preview.mp4) |
| Eclipse Toggle | Lotus Pond Toggle | Sunflower Toggle |
| [▶ 高清视频](https://sakuraloveforever.github.io/Motionary/effects/eclipse/preview.mp4) · [在线体验](https://sakuraloveforever.github.io/Motionary/#effect/eclipse) | [▶ 高清视频](https://sakuraloveforever.github.io/Motionary/effects/lotus/preview.mp4) · [在线体验](https://sakuraloveforever.github.io/Motionary/#effect/lotus) | [▶ 高清视频](https://sakuraloveforever.github.io/Motionary/effects/sunflower/preview.mp4) · [在线体验](https://sakuraloveforever.github.io/Motionary/#effect/sunflower) |
<!-- catalog:end -->

## 带走一个效果

复制 `effects/<id>/` 中的 `index.html`、`style.css` 和 `effect.js`，放在同一目录即可运行。不需要安装框架或连接素材服务。嵌入已有网站时，可以使用独立的 iframe 隔离样式。

```html
<iframe
  src="./effects/eclipse/index.html"
  title="日食开关"
  style="display:block;width:100%;aspect-ratio:4/3;border:0"
></iframe>
```

## 本地运行

在仓库根目录启动静态服务器，访问 [localhost:8000](http://localhost:8000/)。这样可以在词典内读取各词条的源文件。

```sh
python -m http.server 8000 --bind 127.0.0.1
```

新增词条时，先[录制演示](docs/CONTRIBUTING.md#录制演示)，再运行下面两条命令更新网站索引和 README，检查所有词条是否完整。

```sh
node scripts/catalog.mjs
node scripts/catalog.mjs --check
```

## 来源与许可

本仓库自行编写的代码使用 [MIT 许可证](LICENSE)。转载或集成时请保留许可声明。

[日食开关的灵感链接](https://x.com/sergizal/status/2137166712927592644) 记录了看到效果的地方，原始创作者尚未确认。月面、光照和粒子在网页中生成。封面、动图和视频均录自本项目的运行画面。外部参考作品的权利归各自权利人所有，不在本项目的许可范围内。

[莲池开关的灵感链接](https://x.com/justnadeem7/status/2137661115261923342) 同样仅记录公开来源，原始创作者尚未确认。花瓣、叶片、水面、倒影和萤火由程序生成，封面、动图和视频均录自本项目运行画面。仓库不包含参考视频和原片纹理。

[向日葵开关的灵感链接](https://x.com/rohangotwal/status/2137448847026929912) 仅记录公开来源，原始创作者尚未确认。花瓣、花盘、光点和背景由程序生成，封面、动图和视频均录自本项目运行画面。仓库不包含参考视频和原片纹理。
