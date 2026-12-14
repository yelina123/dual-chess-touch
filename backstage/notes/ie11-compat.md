# IE11 兼容清单

目标：单文件页面在 IE11 标准模式下可打开、可走子、可复盘。不是「看起来差不多」，而是布局和事件都要正确。

## 1. CSS：不要用会自动降级成错布局的特性

| 特性 | IE11 | 替代 |
| :-- | :-- | :-- |
| CSS 变量 `var(--x)` | 不支持 | 字面色值，重复写 |
| CSS Grid | 不支持（旧语法也不稳） | float / table / absolute |
| Flex `gap` | 不支持 | margin |
| `aspect-ratio` | 不支持 | JS 设高度 |
| `clamp()` / `min()` / `max()` | 不支持 | 固定值 + 媒体查询 |
| `position: sticky` | 不支持 | 本页不需要吸顶，直接 static |
| `backdrop-filter` | 不支持 | 半透明纯色 |
| `inset` | 不支持 | 分别写 left/top/width/height |

本页最终布局：

- 顶栏：`float` 左右。
- 左右两屏：`.board-col { float:left }`、`.panel { float:right }`，父级 `:after` 清浮动。
- 玩家条：`display: table` + `table-cell`，垂直居中不依赖 flex。
- 棋盘：`.board` 相对定位，每个 `.sq` 绝对定位，`left/top` 由 JS 写成百分比；中国象棋的 9×10 点同样处理。
- 按钮行：`float` + 百分比宽度，最后一项加 `.last` 去右边距。

## 2. JS：ES5 + DOM 补丁

页面主体本来就是 `var` + `function`，没有箭头函数、模板字符串、`const/let`。真正要补的是 DOM API：

```js
if (!Element.prototype.matches) {
  Element.prototype.matches = Element.prototype.msMatchesSelector ||
    Element.prototype.webkitMatchesSelector;
}
```

- `Element.closest`：IE11 没有，补 polyfill；但 SVG 元素可能拿不到 `matches`，所以业务代码统一用 `closestEl(node, sel)`，从 `parentNode` 向上走。
- `classList.toggle(name, force)`：IE11 忽略第二个参数，改成 `setClass(el, cls, on)` 内部 add/remove。
- `element.hidden`：IE11 不认这个 IDL 属性，统一 `setHidden` 写 `style.display`，同时加 `[hidden]{display:none!important}` 兜底。
- `navigator.clipboard`：IE11 没有，保留能力检测，回退 `textarea + document.execCommand('copy')`。
- 键盘：IE11 的 `event.key` 是 `Esc` / `Left` / `Right`，先归一化再判断。
- 事件目标可能是 SVG：给 `.pc`、按钮内 SVG 加 `pointer-events:none`，并让 `closestEl` 能跳过 SVG 继续向上。

## 3. SVG

- `<use href="#id">` 在 IE11 不生效，必须 `xlink:href`。
- 外层 `<svg>` 和雪碧图根节点都要声明 `xmlns:xlink="http://www.w3.org/1999/xlink"`。
- 雪碧图根节点用 `position:absolute;width:0;height:0;overflow:hidden`，避免占位。
- 棋子 `<svg>` 用 CSS 宽高 94%，`viewBox="0 0 45 45"`，IE11 能正常缩放。

## 4. 布局尺寸的坑

- 国际象棋：8×8，方块宽高都是 12.5%，容器高度 = 容器宽度，JS 在 `renderBoard` 后设 `board.style.height = w + 'px'`。
- 中国象棋：9×10，容器高度 = 宽度 × 10 / 9；棋子字号/行高也由 JS 按 `w / 9` 算，否则 IE11 下中文会溢出圆。
- 窗口 resize 只重算尺寸，不重渲染棋盘，避免走子状态丢失。
- 首次渲染时 `clientWidth` 必须已经可读；`renderAll()` 放在 DOM 解析完之后执行。

## 5. 验证方式

- Chromium/Playwright 做布局与交互回归（IE11 无法在本机启动）。
- 静态扫描：`var(--`、`display:grid`、`gap:`、`clamp(`、`aspect-ratio`、`sticky`、`backdrop-filter`、`inset:` 必须为 0。
- 静态扫描：`=>`、反引号、`const/let`、`includes(`、`Object.assign`、`Array.from` 必须为 0。
- 真机 IE11 仍是待办，不能把 Chromium 的结果当成 IE11 已通过。
