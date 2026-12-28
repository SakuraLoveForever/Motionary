# Motionary · 动效词典

把网页动效收进一本能动手试的词典。**Motion + Dictionary**，每个词条都可以在线体验、调整参数、查看源码，也可以单独带走。

[打开动效词典 ↗](https://sakuraloveforever.github.io/Motionary/)　·　[添加词条](docs/CONTRIBUTING.md)　·　[设计规范](docs/DESIGN.md)　·　[MIT](LICENSE)

<!-- catalog:start -->
| [001 · 日食开关](effects/eclipse/) | [002 · 文字涟漪](effects/ripple/) | [003 · 全息卡片](effects/foil/) |
| :---: | :---: | :---: |
| [![日食开关](effects/eclipse/cover.webp)](https://sakuraloveforever.github.io/Motionary/effects/eclipse/) | [![文字涟漪](effects/ripple/cover.webp)](https://sakuraloveforever.github.io/Motionary/effects/ripple/) | [![全息卡片](effects/foil/cover.webp)](https://sakuraloveforever.github.io/Motionary/effects/foil/) |
| Eclipse Toggle | Type Ripple | Prismatic Foil |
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

编辑词条的 `meta.json` 后运行下面两条命令，更新网站索引和此处的预览表，再检查所有词条是否完整。

```sh
node scripts/catalog.mjs
node scripts/catalog.mjs --check
```

## 来源与许可

本仓库自行编写的代码使用 [MIT 许可证](LICENSE)。转载或集成时请保留许可声明。

[日食开关的灵感链接](https://x.com/sergizal/status/2137166712927592644) 记录了看到效果的地方，原始创作者尚未确认。月面、光照和粒子在网页中生成。仓库中的封面来自本项目的运行画面。外部参考作品的权利归各自权利人所有，不在本项目的许可范围内。
