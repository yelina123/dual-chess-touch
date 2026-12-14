# dual-chess-touch · Backstage

[dual-chess-touch](https://github.com/yelina123/dual-chess-touch) 的幕后仓库：开发进度、IE11 兼容笔记、规则引擎说明与决策记录。

前台只放「用户需要知道的事」；凡是「下次改这块时会想知道、但用户不关心」的，都写在这里。

## 目录

| 路径 | 放什么 |
| :-- | :-- |
| [`logs/`](logs/) | 开发日志，按日期分文件，只写「做了什么 / 卡在哪 / 结论」 |
| [`notes/`](notes/) | 专题笔记：一块技术摸透之后写下机制与坑，可复用 |
| [`decisions/`](decisions/) | 决策记录：当时有哪些选项、为什么选这个、代价是什么 |
| [`archive/`](archive/) | 归档：没进主线的实现，留待以后查 |

## 当前状态

- 单文件页面已完成并发布：`https://yelina123.github.io/dual-chess-touch/`
- 国际象棋 7 种玩法、中国象棋 4 种开局
- 双人同屏、升变、疯狂屋手牌、悔棋、翻转、认输/和棋、棋谱复制、逐步复盘
- IE11 兼容层已落盘：ES5 + `closest` polyfill + `xlink:href` + float/table 布局
- Chromium 1440×900 / 1366×768 / 390×844 已验收，控制台无报错
- 待办：真实 IE11 实机冒烟；中国象棋长将/循环规则的完整裁决；棋谱持久化

## 索引

**专题**

- [IE11 兼容清单](notes/ie11-compat.md) —— 这个页面为什么这样写，哪些现代写法必须避开
- [规则引擎与 perft](notes/chess-rules.md) —— 0x88 棋盘、变体常量、已验证的 perft 基线
- [布局与视觉](notes/layout.md) —— 左棋盘右面板的尺寸、颜色与响应式断点

**决策**

- [001 单文件 + 复用规则引擎](decisions/001-single-file.md)
- [002 IE11 优先的兼容策略](decisions/002-ie11.md)
