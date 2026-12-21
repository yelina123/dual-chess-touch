# 对弈 · 双人棋室

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc/blob/main/LICENSE)

单文件双人同屏棋类网页：左侧棋盘，右侧棋谱与控制面板；支持国际象棋与中国象棋，可逐步复盘。

## 玩法

- 国际象棋：标准、弃子棋、炸弹棋、疯狂屋、山丘之王、三次将军、部落棋
- 中国象棋：标准、让一马、让双马、让一车
- 同屏轮流走子、升变选择、疯狂屋手牌落子
- 悔棋、翻转棋盘、认输、和棋、复制棋谱（PGN）
- 点击棋谱跳转，`←` `→` / `Home` `End` 逐步复盘

## 使用

直接用浏览器打开 `index.html`。页面无外部依赖，CSS、JS 与 12 枚 cburnett 棋子 SVG 全部内联。

## IE11 兼容

页面按 IE11 可用的写法实现：

- ES5 语法，补充 `Element.closest` polyfill
- SVG 使用 `xlink:href`
- float / table 传统布局，不使用 CSS Grid、Flex gap、CSS 变量、`clamp()`、`aspect-ratio`
- 不使用 `classList.toggle(force)`、`element.hidden`、`navigator.clipboard`

## 开发

仓库同时保留可维护的源码：

```text
src/engine-chess.js   国际象棋规则引擎
src/engine-xq.js      中国象棋规则引擎
src/app.js            界面与交互
src/style.css         样式
src/shell.html        页面骨架
src/pieces.html       棋子 SVG 雪碧图
build.py              拼装单文件 index.html
test-perft.js         规则引擎 perft 回归
```

```bash
python3 build.py      # 生成 index.html
node test-perft.js    # 规则回归
```

## 开发日志

开发进度、IE11 兼容笔记与决策记录放在 [`backstage` 分支](https://github.com/yelina123/dual-chess-touch/tree/backstage/backstage)。

## 许可

GPLv3。规则引擎改自 [Kindle-chess](https://github.com/yelina123/Kindle-chess)。
