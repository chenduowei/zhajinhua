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

---

# v7.8.0 安全瘦身实录（只删可证明零视觉变化的死规则）

对象：`src/02-styles.html`（`index.html` 内联 `<style>`，371,087 字节 / 6,432 行；`@media` 342 个、`!important` 140 处、`@keyframes` 87 个）。
方法：用括号配平把整张样式表解析成「规则 / @media / @supports / @keyframes」树，只做三类可证明等价的清理，
再用「子序列 + 覆盖」两道机械校验证明级联结果不变，最后在真实浏览器里对拍计算样式。

## 一、只做三类清理

| 类别 | 规则 | 为什么零视觉变化 |
| --- | --- | --- |
| A 同体重复 | 同一媒体条件（同 `@media` / 顶层）、同一选择器、声明逐字相同的多条规则，**只删更早的**、保留最后一条 | 后面那条同权重、同声明、更晚出现，在级联里永远压过前面那条，前面那条不可能胜出 |
| B 被完全遮蔽 | 同一媒体条件、同一选择器，更早的规则其**每一条声明**（含 `!important` 级别）都被后面某条同选择器规则覆盖 → 删更早的 | 同上：同权重、更晚、全属性覆盖，被删规则在任何元素、任何状态下都不可能成为胜者（与中间夹了什么规则无关） |
| C 变空的 @media | 规则全被删后，块内只剩空白的 `@media` / `@supports`（含单行块）整块删 | 空块本身不产生任何声明 |

**不碰**（保守边界）：
- 任何含视口单位（`vh` / `dvh` / `svh` / `lvh` / `vw` / `dvw` …）的规则——`height:100vh` → `100dvh` 这类旧浏览器兜底对一律不删；
- 「朴素值 → `min()/max()/clamp()/calc()/env()/dvh`」的疑似兜底遮蔽对（16 条）——跳过不删；
- 任何被 `tests/*.mjs` / `scripts/check.mjs` 按文本断言过的规则——全部原样保留（本轮删掉的 334 条里没有一条是测试按文本断言的）；
- `@keyframes`（已无重名）、`!important`（140 处一处未动）、`@media` 头合并（顺序即语义）、任何注释。

## 二、前后对照（实测）

| 指标 | 瘦身前 | 瘦身后 | 变化 |
| --- | ---: | ---: | ---: |
| `src/02-styles.html` 字节 | 371,087 | 347,652 | −23,435（−6.3%） |
| `src/02-styles.html` 行数 | 6,432 | 6,080 | −352 |
| 规则条数（解析计数） | 3,075 | 2,741 | −334（A 同体重复 23 · B 被遮蔽 311） |
| `@media` 块 | 342 | 329 | −13（清空的块整块删） |
| `!important` | 140 | 140 | 0 |
| `@keyframes` | 87 | 87 | 0 |
| `index.html` 字节 | 1,021,820 | 998,385 | −23,435 |

## 三、两道机械校验（`node` 脚本，均 0 差异）

1. **子序列 + 覆盖**：瘦身后规则序列是瘦身前规则序列的子序列（只删不加、顺序不变）；每一条被删规则都能在「同一媒体条件、同一选择器、原顺序更晚、属性与 `!important` 级别全覆盖」的保留规则里找到覆盖者（334/334 条通过，0 条例外）。
2. **最终胜者对照**：对每个 `(媒体条件, 选择器, 属性)` 求级联胜者（`!important` 优先、同权取最后），瘦身前后 0 处差异。

## 四、真实浏览器对拍（GitHub Pages 线上，1920×993）

- 首页（`screen-home`，710 个元素）：对全部元素取 75 项非动效计算样式 + `offsetWidth/offsetHeight` 做摘要，瘦身前后都是 `4ed505c2`（重复测量一致）。
- 单机开局瞬间（6 人桌 923 个元素，`startSingle()` 后立刻冻结计时器）：摘要 `9d2fc362`、按「标签+id+class」归并的签名摘要 `170c87c7`（406 个签名），瘦身前后逐字相同。
- 截图：`browser/zjh-css-before-home-1920-*.png` / `browser/zjh-css-after-home-1920-*.png`，`browser/zjh-css-before-game-1920-*.png` / `browser/zjh-css-after-game-1920-*.png`。
- 说明：浏览器工具固定 1920×993 视口，手机/横屏等视口以第三节的机械等价证明覆盖（证明对所有媒体条件同时成立，不依赖视口）。

## 五、回归

- `node scripts/build.mjs --check` ✓（`index.html` 与 `src/` 逐字节一致）
- `node scripts/check.mjs` 421 项全过
- `node --test tests/*.test.mjs` 608 条全过（新增 `tests/css-slim-v780.test.mjs` 6 条）
