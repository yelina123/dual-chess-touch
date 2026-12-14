# 规则引擎与 perft

## 来源

- 国际象棋、中国象棋引擎均从 `yelina123/Kindle-chess` 的单文件页面中抽出，保留纯规则部分，去掉原页面的 DOM/样式。
- 许可：GPLv3。`dual-chess-touch` 仓库沿用 GPLv3 LICENSE。

## 国际象棋

- 棋盘：0x88，`sq = rank * 16 + file`，`rank` 从 0（白方底线）到 7。
- 模式常量：`VAR_STD=0, VAR_ANTI=1, VAR_ATOMIC=2, VAR_CRAZY=3, VAR_HILL=4, VAR_THREE=5, VAR_HORDE=6`。
- 山丘中心：`HILL_SQ=[51,52,67,68]`（d4/e4/d5/e5 的 0x88 下标）。
- 已实现：SAN、FEN、易位、吃过路兵、升变、疯狂屋手牌与落子、原子棋爆炸、部落棋 36 兵。
- 原子棋补丁：
  1. 禁止吃过路兵（爆炸棋没有过路兵）。
  2. 禁止易位（原 `genCastlesAtomic` 仍会生成易位）。

## 中国象棋

- 常量：`RED=0, BLACK=1`；`GENERAL=1, ADVISOR=2, ELEPHANT=3, HORSE=4, CHARIOT=5, CANNON=6, SOLDIER=7`。
- 已实现：九宫、河界、马腿、象眼、炮架、将帅照面、FEN、posKey。
- 让子局通过删子实现：让一马删黑方一马，让双马删两马，让一车删黑方一车。

## perft 基线

```text
chess perft 1 20
chess perft 2 400
chess perft 3 8902
chess perft 4 197281
xq perft 1 44
xq perft 2 1920
xq perft 3 79666
```

变体冒烟：部落棋 52 子、黑方 8 个合法着法；其余模式初始均 20 个着法。

## UI 与引擎的坐标

- 引擎用 0x88；UI 的 `data-sq` 也用 0x88，所以点击 `e2` 是 20，`e4` 是 52。
- 渲染时 `rank = flip ? dr : 7 - dr`、`file = flip ? 7 - dc : dc`，再算 `sq`。
- 中国象棋的 `idx(file, rank)` 是 9 列，和国象的 0x88 不同，别混用。

## 胜负判定

- 国象标准：将杀、逼和、五十回合、子力不足、三次重复。
- 弃子棋：弃光棋子或对手无子可动。
- 炸弹棋：炸掉王。
- 三次将军：先达到三次将军。
- 山丘之王：王进入中心四格。
- 部落棋：黑方吃光 36 兵，或白方将杀黑王。
- 中国象棋：将杀、困毙、六十回合无吃子、三次重复；长将目前简化处理。
