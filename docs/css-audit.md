# CSS 重复规则与 `!important` 审计（v7.4.20）

审计对象：`index.html` 内联 `<style>`（第 41–6440 行，共 6398 行）。
方法：用括号配平解析顶层规则与 `@media` / `@keyframes` 块，对注释与空白归一化后比对
「同块重复」「同媒体头重复」「同名关键帧重定义」「同选择器同声明重复」；逐条统计
`!important` 所在上下文。**只做可证明无影响的清理，其余只记录不删改**——级联顺序、
断点互斥与减弱动效都可能依赖这些写法，未做浏览器逐视口复验前不动。

## 一、已做的唯一清理：5 个空 `@media` 块（确证无任何声明）

v7.0.2 / v7.0.8 两次改版留下的空壳（花括号内无任何声明或注释，属死代码），本次删除：

| 原行号 | 内容 | 来源段 |
| --- | --- | --- |
| 4057–4058 | `@media (min-width:641px){}` | v7.0.2 创建/加入房间页重设计前 |
| 4639–4640 | `@media (min-width:641px){}` | v7.0.8 比牌提示条零位移段后 |
| 4641–4642 | `@media (orientation:landscape) and (max-height:520px){}` | 同上 |
| 4643–4644 | `@media (max-width:640px){}` | 同上 |
| 4645–4646 | `@media (max-width:359px){}` | 同上 |

清理后全样式表已 **0 个空 `@media` 块**；`node scripts/check.mjs` 422 项与 `node --test tests/*.test.mjs` 420 条全部通过。

## 二、`@media` 审计结果

- 共 **259 个 `@media` 块**，媒体头去重后 **37 种**。
- 重复出现最多的媒体头（均为按版本追加的覆盖规则，顺序即级联语义，**未合并**）：

| 媒体头 | 次数 |
| --- | --- |
| `@media (max-width:640px)` | 67 |
| `@media (prefers-reduced-motion: reduce)` | 35 |
| `@media (max-width:640px) and (orientation:portrait)` | 24 |
| `@media (max-width:640px) and (orientation:portrait) and (max-height:700px)` | 17 |
| `@media (min-width:641px)` | 14 |
| `@media (orientation:landscape) and (max-height:520px)` | 14 |
| `@media (min-width:1280px)` | 14 |
| `@media (min-width:1600px)` | 11 |
| `@media (min-width:1024px)` | 10 |

- 同一媒体头下「内容逐字相同」的非空块：**0 组**。
- 不同媒体头下「内容逐字相同」的非空块：**1 组**——
  `.raise-chip{ height:48px; min-height:48px; }` 同时出现在
  第 745 行（`@media (max-width:640px)`）与第 1006 行（`@media (min-width:641px)`）。
  两档断点互斥，各管一半设备，属有意对齐，不合并。
- 其余同媒体头的多块规则均为逐版微调（如 640px 档不同组件分别覆盖），
  合并会改变「同权后写覆盖前写」的先后关系，需逐视口实测，**本次不动**。

## 三、`@keyframes` 重名审计（后定义覆盖前定义，均有不同内容）

| 关键帧名 | 定义行号 | 不同定义份数 | 说明 |
| --- | --- | --- | --- |
| `potPulse` | 860 / 2160 / 4990 | 3 | v3 初版（1.18 放大 + 变白）→ 中版（1.08 + 金光）→ 末版（1.04 收档） |
| `ring-urgent` | 3107 / 3480 | 2 | 后版删掉动画里的 `filter`（只动 transform） |
| `screen-in-ios` | 3388 / 3466 | 2 | 后版去缩放，只淡入 + 上浮 8px |
| `pot-verdict-flash` | 3711 / 5019 | 2 | 后版时长 .7s、降低亮度峰值 |
| `toast-in-top` | 4300 / 5979 | 2 | 后版位移 −6px、时长 .24s |
| `bubble-pop` | 4310 / 5952 | 2 | 后版缩放 .94、时长 .18s |

同名重定义是 CSS 合法覆盖，但删掉前一份需要确认没有旧浏览器/旧选择器依赖旧曲线，
**只记录不动**。

## 四、普通规则重复审计

- 顶层普通规则 1617 条，选择器 1076 个；其中 **275 个选择器出现多次**（多数是
  不同媒体块之外的分段微调或状态覆盖，属正常级联，不逐条展开）。
- 「选择器 + 声明逐字相同」的重复块共 **9 对**（纯冗余，但删改会移动级联位置，
  本次只记录）：

| 行号 | 选择器 | 声明 |
| --- | --- | --- |
| 1704 / 2725 | `.icon-btn` | `position:relative;` |
| 2068 / 3063 | `.raise-chip:active` | `transform:scale(.94) translateY(1px);` |
| 2194 / 3115 | `.table-center.settled .pot-chips` | `display:none;` |
| 3639 / 5566 | `.icon-btn::after` | `inset:-5px;` |
| 3649 / 3981 | `.seat .plate .chips .ic` | `width:12px; height:12px;` |
| 4492 / 4860 | `.seat.me` | `--bet-bottom:40px;` |
| 4940 / 5155 | `#screen-home .home-alt-row` | `max-width:380px;` |
| 5015 / 5179 | `.table-center.settled .pot-chips` | `display:flex; opacity:1; visibility:visible; transition:opacity .65s var(--ease-io), visibility 0s linear 0s;` |
| 5770 / 6249 | `html` | `background:linear-gradient(180deg,var(--bg-top),var(--bg-bottom));` |

## 五、`!important` 审计（共 109 处，分布在 71 个块）

按用途分类：

| 用途 | 处数 | 说明 |
| --- | --- | --- |
| `@media (prefers-reduced-motion: reduce)` 内 | 57 | 无障碍硬关闭动画/过渡，必须压过普通与状态选择器，**保留** |
| `[hidden]` 显隐守卫（`display:none !important`） | 18 | 组件本身是 `display:flex/grid/inline-*`，不写 `!important` 藏不住，**保留** |
| 状态/瞬时覆盖（`toast-item.leaving`、`swap-ghost`、`swap-reveal`、`rotate-lock`、`page-hidden`、`dragging` 等） | 34 | JS 直接改样式或需压过同权后写规则，**保留** |

按属性统计（前三类占 85/109）：`animation` 35、`display` 25、`transition` 25、
`transform` 6、`opacity` 5，其余 `background` / `border` / `backdrop-filter` 等共 13。

结论：**未删除任何 `!important`**——它们都有明确对抗对象（内联样式、状态类、
`prefers-reduced-motion` 或 UA 的 `[hidden]`），删掉会回退无障碍或显隐保护；
本文件给出逐条位置与理由，后续若要精简须先在真实浏览器按 11 个视口与减弱动效复验。
