## 更新日志 CHANGELOG

## v7.8.13（2027-01-02）· 8 人桌气泡跑偏与拥挤

用户实测：「8人座位出现了互动气泡跑在底池上方位置的现象，而且略显拥挤」；`sw.js` 缓存名升到 `zjh-v7.8.13`（`index.html` 1,024,370 字节；421 项检查 / 683 条单测，114 个测试文件）。

- **根因（375×667 8 人桌实测）**：`SLOT_POS_M[8]` 中线位（第 2 / 第 6 座）手牌上沿 y=234 与上邻名牌底边 y=208 只隔 25px（障碍含 1px 安全边净 23px），小于原表情气泡 28px + gap 4 → 没有零重叠的「手牌上方」候选；旧 `placeBubble` 把底池障碍只取中间 44% 宽（`r.width*.28..`），侧翻位 `side-right/side-left`（x≈101..139 / 236..274）不算压池，于是 `bestClear` 选中侧翻，气泡落在底池 x132..244 左右上沿；`bestBase` 兜底又完全不看障碍。
- **底池硬禁区**：`placeBubble` 把 `.table-center` 整块入障碍并标 `pot:true`；`bubblePlace` 在零重叠候选不存在时，也只从 `potPen===0` 的候选里按 base 选位（宁可轻擦邻座名牌 1-2px，绝不跳进/停在底池区域；v7.8.3 居中优先仍保留）。
- **7-8 人桌窄屏收紧（`@media (max-width:640px)` 专属）**：`.table[data-seats="7"/"8"] .seat .bubble` 文字 10px / 内距 `.07rem .45rem`、`.bubble.emoji` 30×20（原 38×28）、`.bubble.chat` 10px / 行高 1.25 / 限宽 30vw（375→112px，与底池留出安全间距）；5-6 人与桌面样式一字未动。收紧后中线位表情与短句可零重叠稳站自己手牌上方，2 行聊天夹在视口 pad 与底池左沿之间不压池。
- **不动红线**：v7.8.9 `--arrow-x`/`--arrow-y` 箭头对齐、v7.8.8 `slot-pop-in`/`slot-tuck-out` 同槽动效、`topOnly` 聊天口径与 2px 贴手牌 gap 原样保留；不碰 `.github/workflows/` 与 CloudBase。
- **测试与验证**：新增 `tests/bubble-8p-v7813.test.mjs` 5 条（375×667 真实几何复现侧翻压池根因 + pot 硬禁区两侧对称 + 收紧后 32×20 零重叠与 30vw 长聊不压池 + 接线/箭头/动效保留 + 仅 7-8 人桌窄屏样式）；旧断言同步（`css-slim-v780` 计数与 `index.html` 字节、`responsive-v735` 底池整块障碍、各版 sw 摘要与 `version-check-v762` fixture 到 v7.8.14）。`build.mjs --check` 逐字节一致；`check.mjs` 421 项全过；`node --test tests/*.test.mjs` 683 条全过（114 个文件）。

## v7.8.12（2027-01-02）· 长按看牌（280ms）

用户选定交互：「短长按 280ms 看牌（加微震 + 轻点一下提示「长按看牌」）」；`sw.js` 缓存名升到 `zjh-v7.8.12`（`index.html` 1,022,491 字节；421 项检查 / 678 条单测，113 个测试文件）。

- **文案与可达性**：`.look-tag` 从「点击看牌」改为「长按看牌」（与「点击亮牌」同为四字胶囊同形）；卡片 `aria-label` 改为「你的手牌，未看牌。长按或按回车看牌，看牌后下注翻倍」；键盘 Enter/Space、行动栏看牌钮、`.reveal-tag` 亮牌链路均不动。
- **长按手势**：`bindLookPress` 改为 280ms（`LOOK_HOLD_MS = 280`）：pointerdown 挂 `.hold-peek-pressing`（三张牌微错峰下压 2px/scale .985 + 提亮 1.07，看牌胶囊底部金线 `look-hold-fill` 280ms 走满），到点 `doAction({ type:'look' })`（其内 `Haptics.play('peek')` 微震）并摘按压态；pointerup/pointerleave/pointercancel/pointermove>10px 取消；右键忽略；`contextmenu` 仍阻止。
- **轻点提示**：<280ms 松手不翻牌，只弹一次限频（2.2s）轻提示 `toast('长按看牌', 1500, true)`。
- **补发 click 吞掉**：看牌态下 `.cards` 的 click `preventDefault + stopPropagation`，长按完成/轻点后浏览器补发 click 不会误触其它逻辑（亮牌态是另一套监听，互斥不冲突）。
- **减弱动效**：`prefers-reduced-motion` 关压牌 `transform` 与进度动画（不弹不抖），280ms 时长不变。
- **测试与验证**：新增 `tests/hold-to-peek-v7812.test.mjs` 5 条（vm 真跑 280ms 到点/松手/吞 click、轻点限频提示、取消路径与 10px 抖动/右键、文案接线与微震单次、进度压牌样式与减弱动效）；旧断言同步（polish-v769 看牌文案与胶囊同形、css-slim-v780 计数、titles 平移）；全仓版本平移到 v7.8.12（`version-check-v762` fixture 到 v7.8.13）。`build.mjs --check` 逐字节一致；`check.mjs` 421 项全过；`node --test tests/*.test.mjs` 678 条全过（113 个文件）。不碰 `.github/workflows/` 与 CloudBase。

## v7.8.11（2027-01-02）· 亮牌整手可点

用户：「收尾结束要亮牌，但是因为点手牌没反应，以为没法亮牌」；`sw.js` 缓存名升到 `zjh-v7.8.11`（`index.html` 1,019,311 字节；421 项检查 / 673 条单测，112 个测试文件）。

- **整手可点亮牌**：`viewCanShowHand(view)` 亮牌资格在位时（偷池收尾、尚未亮牌、我是赢家），`.seat.me .cards` 加 `tappable reveal-ready`、`role="button"`、`tabIndex=0`、`aria-label="你的手牌，点击亮牌，把牌亮给全桌看"`，点击手牌任意位置 → `doShowHand()`（`bindRevealCards`）；与「看牌」同一 hit-area / 指针手型 / 按压提亮。
- **不双触发**：`.reveal-tag` 胶囊仍是 `.cards` 之前的 DOM 兄弟节点，自带 `click → stopPropagation → doShowHand()`；`bindRevealCards` 里再兜一层 `target.closest('.reveal-tag')` 守卫。键盘 Enter/Space 在 `.cards` 或胶囊上都可亮牌；资格口径与已亮/下局自动消失不变。
- **测试与验证**：新增 `tests/tap-cards-reveal-v7811.test.mjs` 4 条（`bindRevealCards` 真跑：手牌点击/胶囊守卫/Enter-Space/空守卫；接线与资格口径；兄弟结构与不双触发；`.reveal-ready` 指针/按压样式）；全仓版本平移到 v7.8.11（`version-check-v762` fixture 到 v7.8.12）；`css-slim-v780` 计数同步。`build.mjs --check` 逐字节一致；`check.mjs` 421 项全过；`node --test tests/*.test.mjs` 673 条全过（112 个文件）。不碰 `.github/workflows/` 与 CloudBase。

## v7.8.10（2027-01-02）· 结算条元素尺寸统一

用户：「结算条中元素大小应该统一才好看：第几局胶囊、净胜筹码数字、连胜胶囊、偷池胶囊」；`sw.js` 缓存名升到 `zjh-v7.8.10`（`index.html` 1,017,731 字节；421 项检查 / 669 条单测，111 个测试文件）。

- **一组共用几何**：`.rs-round` / `.rs-net` / `.rs-streak` / `.rs-steal` 四枚共用 `display:inline-flex; align-items:center; justify-content:center; height:var(--rs-cap-h); padding:0 var(--rs-cap-pad); border-radius:999px; font-size:var(--rs-cap-fs); font-weight:800; line-height:1; font-variant-numeric:tabular-nums; white-space:nowrap`；净额保留极性色（金/暖红/米白）+ 900 字重 + 同色微底与微边，一眼可读。
- **三档统一收紧**：默认 `24px / 12px / 8px`；≤640 `20px / 10.5px / 5px`；≤380 `19px / 10px / 4px`；≤340 `18px / 9.5px / 3px`，只改变量；删掉旧的分散字号/高度覆盖（含 v7.6.4 的 10.5px/10px 补丁）。≤640 `.rs-remain` 仍隐藏，右侧按钮区（44px 主 CTA 香槟金）与单行不换行保护不动。
- **测试与验证**：新增 `tests/result-strip-uniform-v7810.test.mjs` 4 条（四枚共用几何与旧覆盖删除 / 极性色可读性 / 三档变量与单行保护 / 375 与 320 单行宽度预算）；旧断言同步（craft-v764 手机标签、polish-v765 结算条重设计、css-slim-v780 计数）；全仓版本平移到 v7.8.10（`version-check-v762` fixture 到 v7.8.11）。`build.mjs --check` 逐字节一致；`check.mjs` 421 项全过；`node --test tests/*.test.mjs` 669 条全过（111 个文件）。不碰 `.github/workflows/` 与 CloudBase。

## v7.8.9（2027-01-02）· 左右边座手牌↔名牌居中对齐 + 左上/右上气泡黑色小箭头修复

用户手机实测两条：左右两侧玩家手牌和头像名牌胶囊没居中对齐；左上/右上玩家发互动气泡后出现黑色小箭头；`sw.js` 缓存名升到 `zjh-v7.8.9`（`index.html` 1,017,946 字节；421 项检查 / 665 条单测，110 个测试文件）。

- **边座对齐根因**：旧贴边规则只把 `.plate` 用 `translateX(-40%/-60%)` 向内挪（基准 -50%），375×667 实测 `pos-edge-l` 名牌中心比手牌中心偏 **+9.47px**、`pos-edge-r` 偏 **-9.56px**（牌型胶囊与手牌本来同轴）。修复：边座整组共用 `--edge-dx`（cards / plate / seat-hand-label / 已下注药丸同一平移量，`transform:translateX(calc(-50% + var(--edge-dx,0px)))`），窄屏 10px、桌面 6px、320/7-8 人 8px，对称向内让位，375 下 cards 29→345、plate 36→339 仍留在视口内。
- **黑色小箭头根因**：`.seat.pos-tl/.pos-tr/.pos-tc.has-hlabel` 的旧箭头平移（`left:calc(50% ± 64px)` / `calc(38% - var(--bub-shift))` 等，5 类选择器）优先级高于 `.seat .bubble.placed::after{ left:var(--arrow-x) }`（3 类），落位气泡 `--arrow-x: 19px` 被甩到 **-46px / 82px** 气泡外成游离黑三角。修复：全部旧箭头规则加 `:not(.placed)`（未落位兜底保留），落位气泡箭头只认 `placeBubble` 算出的 `--arrow-x`。
- **测试与验证**：新增 `tests/side-align-arrow-v789.test.mjs` 2 条（边座共享 --edge-dx 与三档让位量/几何复算、旧箭头规则全部 :not(.placed) 与根因数值复算）；旧断言同步（plate-toast-v706、polish-v732、ui-refine-v711、css-slim-v780）；全仓版本平移到 v7.8.9（`version-check-v762` fixture 到 v7.8.10）。`build.mjs --check` 逐字节一致；`check.mjs` 421 项全过；`node --test tests/*.test.mjs` 665 条全过（110 个文件）。不碰 `.github/workflows/` 与 CloudBase。

## v7.8.8（2027-01-02）· 同槽位轮换统一「平滑收起 → 弹出」动效

用户要顶级细节：「手牌上方已亮牌胶囊和牌型胶囊同槽位轮换…平滑弹出和收起，而不是直接淡出；互动表情/互动文字也按这样设计」；`sw.js` 缓存名升到 `zjh-v7.8.8`（`index.html` 1,017,244 字节；421 项检查 / 663 条单测，109 个测试文件）。

- **一对共享关键帧**：`slot-tuck-out`（160ms `cubic-bezier(.4,0,1,1)`：`scale 1→.88`、`translateY 0→3px`、`opacity 1→0`）与 `slot-pop-in`（240ms `cubic-bezier(.22,1.15,.36,1)`：`.84/4px → 1.03/-1px → 1/0`，opacity 0→1）；只动独立 `translate/scale/opacity`，不碰 `.bubble.placed` 的 `transform:none !important`；`transform-origin:center bottom` 贴手牌上方生长；旧 `bubble-pop` 平淡出删除。
- **全同槽位统一接线**：牌型胶囊 `.seat-hand-label`（退 `.slot-tuck` / 回 `.slot-pop`，回场经 `_slotPopBack` + `renderGame` 尾部 `restoreSlotPops()` 补弹）；已亮牌胶囊 `.toast.toast-near-hand.show` 进 `slot-pop-in`、到期先挂 `.slot-tuck` 160ms 收起再交还槽位（排队气泡接槽 / 牌型胶囊弹回 / 清场清动画类）；互动表情/文字气泡 `.seat .bubble.placed` 进 `slot-pop-in`，同槽旧气泡先 160ms 收起，错开 ~10ms（150ms 定时）再插入新气泡（期间被更新气泡接管则放弃插入），过期 `.fading + .slot-tuck` 180ms 后清理。
- **减弱动效**：CSS 整段关闭动画/过渡，`.slot-tuck` 直接隐藏；JS `slotTuck/slotPop` 直接返回、气泡换槽 0ms。
- **测试与验证**：新增 `tests/slot-pop-v788.test.mjs` 8 条（共享关键帧与缓动 / 三处选择器接线 / 减弱动效 / `slotTuck/slotPop/tuckSlotLabel` 真跑含回流与 320ms 自摘 / `attachBubble` 先后与接管 / 已亮牌与气泡到期接线）；旧断言 `bubble-pop`、`.seat-hand-label` transition 锚点与 210ms 的测试（bubble-swap-v715、polish-v733、polish-v736、revert-polish-v716）同步；`css-slim-v780` 计数同步；全仓版本平移到 v7.8.8（`version-check-v762` fixture 到 v7.8.9）。`build.mjs --check` 逐字节一致；`check.mjs` 421 项全过；`node --test tests/*.test.mjs` 663 条全过（109 个文件）。不碰 `.github/workflows/` 与 CloudBase。

## v7.8.7（2027-01-02）· 换座动画统一旋转 + 克隆体不裁名牌胶囊

用户手机实测两个换座问题：① 换座时玩家头像名牌胶囊左右边缘被截断；② 最上方↔最下方换座动画与其他换座不一致；`sw.js` 缓存名升到 `zjh-v7.8.7`（`index.html` 1,012,941 字节；421 项检查 / 655 条单测，108 个测试文件）。

- **左右边缘截断根因与修复**：换座克隆体 `.swap-ghost` 带 `contain:layout paint`，而座位盒宽 118px（窄屏）而名牌胶囊 `max-width:168px`，左右各溢出 25px 被 paint containment 裁掉；改为 `contain:layout style` 不再裁子元素（幽灵挂在 `body` fixed，不受 `#screen-game overflow:hidden` 影响）。
- **最上↔最下动画不一致根因与修复**：旧两步对「我↔对家」先换半圈、再反向转回（来回 360°），其他换座是单段弧；现改为逻辑换座先完成后沿椭圆桌环单段最短弧平滑旋转：顺时针/逆时针取最短弧，正好 ±180°（含浮点误差）统一走顺时针；槽位没动的玩家（「我」永远锚底、最上↔最下时对家仍在最上）直接可见不插克隆；不再有 `disp1Of / step1Dur / step2Dur / holdMs` 两步。保留不错峰、零缩放、WAAPI 合成层、末 140ms 真交叉淡化与减弱动效直达。
- **测试与验证**：新增 `tests/seat-swap-v787.test.mjs` 7 条（`.swap-ghost` 不再 paint 裁切 / `wrapDelta` 最短弧与 180° 统一顺时针 / 真跑 `playSwapAnim`：最上↔最下 4 人同向顺时针半圈且我与对家不动、旁人互换最短弧、我↔邻座同向逆时针、减弱动效 / 源码头）；旧换座单测（v7.2.3/7.2.4/7.2.9/7.3.1/7.3.2/7.3.4/7.3.6/7.3.8/7.4.0）同步到单段旋转口径，`scripts/check.mjs` 对应断言同步；`tests/css-slim-v780.test.mjs` 计数与 `index.html` 字节同步；全仓版本断言平移到 v7.8.7（`version-check-v762` fixture 移到 v7.8.8）。`build.mjs --check` 逐字节一致；`check.mjs` 421 项全过；`node --test tests/*.test.mjs` 655 条全过（108 个文件）。不碰 `.github/workflows/` 与 CloudBase。

## v7.8.6（2027-01-02）· 开房页三修与全局防误触

用户手机实测报的 5 个问题一次修完；`sw.js` 缓存名升到 `zjh-v7.8.6`（`index.html` 1,013,614 字节；421 项检查 / 648 条单测，107 个测试文件）。

- **开房页座位 × 按钮垂直居中**：旧 `.seat-remove{ top:5px; height:26px }` 又被全局 `button{ min-height:2.25rem }` 撑成 26×36 椭圆，42px 胶囊里中心偏下约 3px、底部被 `overflow:hidden` 裁掉；改 `top:50%; transform:translateY(-50%); min-height:0`，42/44/46/54/56px 各档胶囊中心严格对齐。v7.5.38 红线不动：点 × 移除单个玩家仍即时、无确认、无 toast。
- **复制邀请链接 / 选文案补点击音**：`copyInviteWords()` 与主按钮直拷分支在点击手势里同步先 `AudioFX.revive(true)` 再 `AudioFX.click()`（与 `#btn-start` 同口径），随后才 `copyText`；选文案/随机都经 `copyInviteWords` 只响一声，已选文案的主按钮分支直接 return 不重复响，`openInviteLinesSheet` 开弹层那声不动；`Haptics.play('copy')`、toast、对勾行为保持。
- **解散房间二次确认**：`disBtn` 不再一键 `dissolveRoom()`，改为 `AudioFX.click(); openDissolveConfirm()`；复用既有 `transferModal`（`#transfer-mask`）弹「解散房间？」+「确定后，桌上的朋友会被移出，当前房间进度也将清空。」+「取消」（ghost）/「解散」（`.btn.danger` 危险色），只有点「解散」才真正 `dissolveRoom()`；弹层支持点遮罩 / Esc 等同取消（仅传 `dismissFn` 的弹层，其余转让/入座/换座流程不受影响）；非房主调用仍直接走 `dissolveRoom()` 的 `leaveToHome()` 分支、不弹确认。
- **全局防选中 / 长按菜单**：此前 `user-select:none / -webkit-touch-callout:none` 只盖部分元素白名单，标题/副标题/房号标签/统计/背景/结算条仍会被双击或长按选中；改为 `html, body` 全局禁用，并用 `input, textarea, select, [contenteditable="true"], .allow-select` 显式恢复 `user-select:text` / `touch-callout:default`（昵称、房号 OTP、聊天输入照常选字复制）。
- **全局防双击缩放**：`html, body` 加 `touch-action:manipulation`（抽屉 `.modal.sheet` / `.toast-item` 的 `pan-y`、`.seat.me .cards` / `.ptt-btn` 的 `none` 全部保留）；viewport 保持干净的 `width=device-width, initial-scale=1, viewport-fit=cover`（不加 `user-scalable=no`）；新增 `installTouchGuards()`：非输入区 `dblclick` `preventDefault()`、`gesturestart/gesturechange` 拦截，不注册 `click/touchstart/touchend`，连点加注/跟注/甩道具每次照常触发。
- **测试与验证**：新增 `tests/lobby-and-touch-v786.test.mjs` 9 条（× 居中几何 + 免确认红线 / 邀请点击音顺序与不重复 / 解散确认 vm 真跑 + 接线 / 全局防选中 CSS / 防双击缩放 CSS + `installTouchGuards` 行为与连点 10 次）；同步 `tests/css-slim-v780.test.mjs` 的 CSS 计数与 `index.html` 字节数、全仓版本断言平移到 v7.8.6（`version-check-v762` 的「更新版」fixture 移到 v7.8.7）。`node scripts/build.mjs --check` 逐字节一致（1,013,614 字节）；`node scripts/check.mjs` 421 项全过；`node --test tests/*.test.mjs` 648 条全过（107 个文件）。不碰 `.github/workflows/` 与 CloudBase。

## v7.8.5（2027-01-02）· 定版收尾：文档口径对齐 + 升版（无玩法改动）

用户「第一条删掉不做，其余全做，定版7.8.5」：本版是 v7.8.4 之后的干净收官——只对齐文档里的过期数字与文案、升版刷新缓存，玩法、样式、联机代码一字未改；`sw.js` 缓存名升到 `zjh-v7.8.5`（`index.html` 1,009,329 字节，与 v7.8.4 等长；421 项检查 / 639 条单测，106 个测试文件）。

- **文档口径对齐**：ROADMAP「版本口径」的过期质量门数字 `626 条单测` → `639 条单测`（`421 项检查` 不变）；README 的 `626 条单测（104 个文件）` → `639 条单测（106 个文件）`、目录速览 `104 个测试文件 / 626 条用例` → `106 个测试文件 / 639 条用例`；README 入口话术跟上 v7.8.2 的邀请主按钮改名（「复制邀请链接」，`▾` 还能挑一条文案）与 v7.8.4 的键鼠宽短横屏 844×390（触屏横屏仍请你转回来）。
- **升版**：`node scripts/bump-version.mjs v7.8.5` 同步 14 处（`index.html` 首页版本标签与 `APP_VERSION`、README 徽章 / 入口表 / 当前版本、ROADMAP 当前版本、`sw.js` 头注释 / 本轮说明 / `VERSION`、`scripts/check.mjs` 的 `VERSION`、`tests/flip-sync-v697.test.mjs` 4 处）并同步 `src/03-body.html`、`src/04-arch-diag.html` 2 处；`sw.js` 本轮说明改写为 v7.8.5 定版收尾；其余测试里的版本断言随之平移到 v7.8.5（`version-check-v762` 的「更新版」fixture 移到 v7.8.6）。
- **明确不做**：不碰 `.github/workflows/`，不启用 CloudBase 自动同步（用户明确第一条删掉不做）；`src/02-styles.html`、`src/08-network-voice.html` 一字未动；`PROTO_VERSION` 仍为 v7.2.0。
- **验证**：`node scripts/build.mjs --check` 逐字节一致（1,009,329 字节）；`node scripts/check.mjs` 421 项全过；`node --test tests/*.test.mjs` 639 条全过（106 个文件，无新增测试文件）。国内 CloudBase 入口由用户自行覆盖上传 `index.html` / `sw.js` 即可同步到 v7.8.5。

## v7.8.4（2027-01-02）· 四项打磨（气泡换行 / 气泡 CSS 合并 / Voice 复用 AudioContext / 844×390 不裁底）

用户一句「全做」：四项打磨一次收完；`sw.js` 缓存名升到 `zjh-v7.8.4`（`index.html` 1,009,329 字节；421 项检查 / 639 条单测，106 个测试文件）。

- **① 打字气泡换行**：`.seat .bubble.chat` 的 `word-break:break-all` 改为 `word-break:normal; overflow-wrap:anywhere`，英文与数字（`2-3-5`、`666`、`GG`）不再被拆成断字；`.spec-bubble` 观战气泡改为 `width:max-content; max-width:min(86vw,420px); border-radius:18px; line-height:1.35; text-align:center; white-space:normal; overflow-wrap:anywhere`，窄屏长观战发言换行居中而不是省略号截断，单行外观不变。
- **② 气泡 CSS 合并去重**：散落 20+ 条 `.seat .bubble` 规则审计后只做可证明等价的合并——深色玻璃主题/边框/字号/内边距 `.1rem .55rem`/基宽 `min(46vw,220px)`/`overflow-wrap:anywhere` 全部收进唯一基础规则 `.seat .bubble`（删除被遮蔽的旧米白底、旧 padding `2px 9px`/`3px 10px`/`.16rem .6rem`、旧 `max-width:42vw`、重复 `::after` 颜色、重复 `.swap-in .14s`、重复 `.placed` 动画）；`.chat` / `.emoji` / 各媒体微调保留原优先级与生效值。新增最小级联求值器在 375×667、1280×800、844×390 三档逐项验证 padding / max-width / 主题 / 字号 / 换行零漂移。
- **③ Voice 复用 AudioFX AudioContext**：`Voice.attachStream` 不再无条件 `new AudioContext()` 只为一只 `AnalyserNode`，改为 `Voice.ensureAnalyserCtx()` 优先 `AudioFX.ensure()` 取共享 ctx（iOS 上不再两只 ctx 互抢），仅当 AudioFX 不可用或 ensure 拿不到 ctx 时才自建并记 `actxShared=false`；`Voice.off()`/`detach()` 只摘 analysers，绝不 `close()` 共享 `AudioFX.ctx`；`Voice.revive()` 若共享 ctx 被 AudioFX 重建则跟到新上下文并 `resume()`，非共享旧行为不变。
- **④ 宽短横屏 fine-pointer 844×390 不裁底**：新增 `@media (orientation:landscape) and (max-height:520px) and (pointer:fine)` 专用块：首页 compact（logo 46 / 标题 2.1rem / 图标与按钮变量 `44/36/6/34`、隐藏分隔线，实测 844×390 卡片 39–351 全在视口内、`scrollHeight=390`）；牌桌改 `#screen-game{overflow:hidden}` + `.table-wrap{flex:1;min-height:0}` + 桌宽按 `100dvh - 146px` 收窄 + 结算条紧凑（按钮 38px），实测结算条底 385 < 390、整屏 `scrollHeight=390`、无裁底。不碰 `pointer:coarse` 的 `.rotate-lock` 遮罩与竖屏布局。
- **测试**：新增 `tests/polish-v784.test.mjs` 7 条（四项逐一覆盖：换行/观战气泡样式、级联求值与去重、Voice 复用/降级/off 不 close/revive 跟随、844×390 媒体块与 coarse rotate-lock 红线）；其余版本断言同步到 v7.8.4。

## v7.8.3（2027-01-02）· 打字互动文字气泡不居中修复

修复手机 375×667 等窄屏下打字发出去的互动文字气泡被两侧邻座名牌挤偏的问题；`sw.js` 缓存名升到 `zjh-v7.8.3`（`index.html` 1,006,926 字节；421 项检查 / 632 条单测，105 个测试文件）。

- **根因**：`bubblePlace()` 对所有候选先按障碍重叠罚分 `pen²×10 + ox·oy×0.5` 与横向偏移偏好 `|fx|×width×2.2` 求和取最小。窄屏自己座位上方，15 字打字气泡（实测 189.5px）比左右两座名牌之间空隙（约 131px）更宽，**任何**候选都躲不开重叠；旧评分为了把重叠集中到一侧（`min(ox,oy)` 饱和），选 `fx=+0.14` 横移约 27px，气泡中心从手牌中心 187.6 偏到 214.3，箭头也偏离中心（68px vs 94.8px）。短短语气泡更窄能避开两侧名牌，所以只有打字长句明显偏。
- **修复（居中优先）**：`bubblePlace()` 改为两档选位——先收集「对锚点与所有障碍零重叠」的候选 `bestClear`（按原 `base` 分择优），存在就仍完全避让（沿用 v7.3.3/v7.3.9 红线）；若所有候选都躲不开障碍，则不再为压缩局部重叠而横移，退回按 `base`（`overflow + pref + 锚点重叠`）选出的 `bestBase`，即居中贴在手牌上方、箭头正对手牌中心。空间不足贴视口边时仍由 `overflow` 项驱动钳位与让位。
- **文字居中**：`.seat .bubble.chat` 的 `text-align:left` 改为 `text-align:center`，换行时两行都以气泡中线对齐。
- **测试**：新增 `tests/chat-bubble-center-v783.test.mjs` 6 条（375×667 实测障碍回归：气泡中心与手牌中心误差 <0.01px、`arrowX == width/2`；短气泡居中；零重叠避让仍在；全被挡 topOnly 不翻面仍居中；贴边钳位；样式与 `bestClear || bestBase` 接线）；其余版本号断言同步到 v7.8.3。

## v7.8.2（2027-01-02）· 第一局发牌没声音修复 + 邀请按钮改名「复制邀请链接」

修复 iOS Safari / 微信 WKWebView 第一局开桌时洗牌与发牌几乎全部静音的问题；同步把房间邀请主按钮改名为「复制邀请链接」。`sw.js` 缓存名升到 `zjh-v7.8.2`（`index.html` 1,006,318 字节；421 项检查 / 626 条单测，104 个测试文件）。

- **根因**：首次点击「开始单机 / 开局」时新建的 `AudioContext` 处于 `suspended`，iOS Safari 的 `ctx.resume()` 异步兑现（约 40ms）；旧 `tone()` / `noise()` 在 `ctx.state !== 'running'` 时直接丢弃，只留一个 350ms 节流的单槽重试（t0 硬编码 0）。第一局 6 次洗牌 + 18 次发牌同步触发时几乎全部落空。
- **有界待播队列**：`AudioFX` 新增 `_pending`（上限 48，满了丢最旧）、`PENDING_TTL` 1500ms、过期阈值 0.25s；挂起期间 `tone()` / `noise()` 不再丢弃而是入队；ctx 变 running（`statechange`、`resume().then`、`_tryResume` 已 running 分支、`revive()`）立即 `_flushPending()`，按 `t0 - elapsed` 保留错峰补播；另留 180ms 安全检查兜底。旧 `_toneRetryAt` / `_noiseRetryAt` 单槽重试移除。
- **静音/隐藏**：`setSound(false)` 走 `AudioFX.setEnabled(on)`，静音立即清空 `_pending`，静音期间不入队；`document.hidden` 时不入队。
- **手势提前解锁**：`#btn-start` 点击处理先 `AudioFX.revive(true)` 再 `AudioFX.click(); startSingle()`（与 `pointerdown` / `touchend` 互补）。
- **邀请按钮改名**：创建房间页主按钮「复制邀请文案」→「复制邀请链接」，复制成功 toast「邀请文案已复制」→「邀请链接已复制」（主按钮与 `▾` 选文案弹层两条路径同步）；`▾` 按钮 `aria-label` / `title`「选择邀请文案」与弹层文案保持不变。
- **邀请文案收敛**：`INVITE_LINES` 由 19 条收敛为 10 条精选文案（逐条定稿，保留最强老文案与 4 条点名新文案，清掉重复/凑数句），随机与选中复制逻辑不变。
- **测试**：新增 `tests/first-deal-audio-v782.test.mjs`（异步 resume 假 Web Audio 沙盒：挂起期间 0 噪声源、恢复后 24 噪声 + click 全部补播且最大 t0 1.32s、有界队列 48、TTL 过期、0.4s 过期阈值、180ms 安全补播、静音清空、hidden 不入队、#btn-start 接线与旧重试移除、邀请按钮改名）；其余版本号断言同步到 v7.8.2。
- **说明**：真实 iPhone 上的首次发牌声音需用户在手机上点底部版本号更新到 v7.8.2 后实测一次。
## v7.8.1（2027-01-02）· 移动端来电 / 切后台后音频复活

修复手机（iOS Safari / 微信 WKWebView 等）在来电或切后台回来后「音效全哑、语音也听不见」的问题；不碰 `navigator.audioSession`，只做可验证的恢复链路。`sw.js` 缓存名升到 `zjh-v7.8.1`（`index.html` 1,004,602 字节；421 项检查 / 617 条单测，103 个测试文件）。

- **根因 1 · `_resumePending` 永久死锁**：`AudioContext.resume()` 在 iOS 来电打断后可能返回永不 resolve / reject 的 promise，旧代码 `_resumePending` 一直为 true，后续非手势 `_tryResume(false)` 全被挡住。现记录 `_resumePendingAt` + 1500ms 超时计时器，并把回调绑定到 `_resumeSeq` 与当前 ctx（旧 ctx 的迟到回调 / 旧 promise 不会污染新 ctx）。
- **根因 2 · 僵尸 AudioContext**：来电 / 切后台后 `ctx.state` 可能卡在 `interrupted` / `suspended`，或表面 `running` 但 `currentTime` 不再前进。新增 `AudioFX._rebuild(fromGesture, force)`：干净停止音景、`close()` 旧 ctx（try/catch）、清空 ctx / master / buses 与所有恢复计时器、重新 `ensure()`（保留 `enabled` / `vol` / `ambienceOn`，音景在新 ctx 上重建不重复），手势触发时立即 `_tryResume(true)`。
- **恢复看门狗与冷却**：手势后 800ms 仍非 running → 重建；running 时 500ms 采样 `currentTime`，一点没前进 → 重建。重建冷却 2500ms，绝不连环重建；`revive(false)` 安全用于 `pageshow` / `focus` / `visibilitychange`（定时重试 350 / 1200 / 2400ms），桌面 / 无头环境零噪音。
- **statechange 归属校验**：监听器捕获创建时的 ctx，`this.ctx !== myCtx` 直接忽略，已关闭 / 替换的旧上下文事件不再干扰新 ctx。
- **Voice 远端音频复活 `Voice.revive()`**：仅在 `Voice.on` 时恢复已有的 `Voice.actx` 并重新 `play()` 被系统暂停的远端 `<audio>`（`muted` 同步、拒绝静默吞掉；没有远端流时不无端新建 AudioContext）；接入手势 / `pageshow` / `focus` / `visibilitychange` 六个入口。
- **测试**：新增 `tests/audio-revive-v781.test.mjs` 9 条（可控时钟假 Web Audio 沙盒真跑：挂起超时解锁、跨 ctx 旧回调隔离、interrupted 手势 800ms 重建且保留 vol / enabled / ambienceOn 与音景不泄漏、冷却不连环重建、假 running 冻结时钟看门狗与健康时钟不动手、旧 ctx statechange 忽略、`Voice.revive()` 仅开启时恢复 / 重播 / 静默失败、六个入口接线与常量断言）。
- **说明**：真实 iPhone 来电后的硬件表现无法在无头环境验证；代码路径已用假 Web Audio 全覆盖，需要用户在手机上实测一次来电 / 切后台回来。

## v7.8.0（2027-01-01）· 工程收官四项（双入口核验 / CloudBase 模板 / AI 模拟校准 / CSS 安全瘦身）

四件事按「独立 PR、逐个 squash 合并」做完：先测量后动手，只加工具、只调参数、只删证明无用的死规则。`sw.js` 缓存名升到 `zjh-v7.8.0`（`index.html` 998,385 字节，较 v7.7.0 −23,435 字节；421 项检查 / 608 条单测，102 个测试文件）。

- **① 双入口一致性核验 `scripts/check-mirrors.mjs`（零依赖，PR #130）**：同时抓 GitHub Pages 与腾讯云 CloudBase 的 `index.html` / `sw.js`，请求带 `Cache-Control: no-cache` + `Pragma: no-cache` 绕开两边 CDN 短缓存；逐文件列字节数、SHA-256、Last-Modified（UTC）、版本号（`app-version` / `VERSION`）；SHA-256 不同或某侧缺文件判漂移（退出码 1），网络/HTTP 失败退出码 2，一致退出 0；`--json` / `--pages` / `--cloudbase` / `--timeout` 可选。只读核验，不上传、不碰凭证。开工实测：Pages v7.7.0（1,021,820 字节）↔ CloudBase v7.6.0（959,207 字节，落后三个版本），脚本如实报漂移。
- **② CloudBase 自动同步模板 `docs/deploy-cloudbase.workflow.yml`（PR #130）**：恢复 #97 精简时删掉的模板并补全说明——触发限定 `main` 上的线上静态文件变更或手动 `workflow_dispatch`；三个 Secrets 名写清（`TCB_ENV_ID` / `TCB_SECRET_ID` / `TCB_SECRET_KEY`），缺任一自动跳过且工作流成功；同步清单 `index.html`、`sw.js`、`manifest.webmanifest`、4 个 `icon-*-v3.png`；部署前跑 `node scripts/build.mjs --check`。文件头注明这是 docs/ 模板，需仓库拥有者复制为 `.github/workflows/deploy-cloudbase.yml` 提交（GitHub App 令牌无 workflows 权限）。
- **③ AI 人设蒙特卡洛模拟 `scripts/sim-ai.mjs` + PERSONAS 两处校准（PR #131）**：零依赖脚本从 `index.html` 抽真实引擎与 AI 决策进 `node:vm`，种子随机数（mulberry32 替换 `Math.random` 与 `crypto.getRandomValues`）让五位人设同桌真打，默认 5 种子 × 10,000 手 = 50,000 手（设置同单机：底注 10 / 封顶 10 圈 / 带入 2000 / 喜钱开 / normal），逐手校验筹码守恒与零非法动作，统计胜率、净 EV/手、闷牌出手率、看牌率、弃牌率、加注局、均加注、比牌局、比牌胜率、激进度、补码倾向、补码/百手、重整/百手与收局方式。**BEFORE 诊断**：EV 分布合理（零和，最好阿稳 +0.67 底注/手、最差大炮 −0.49 底注/手，不改），闷神 / 阿稳 / 小狐看家本领全成立；但「大炮加注最勤」名不副实（加注局 20.4% 仅比小狐 19.7% 高 0.7pp，激进度 13.9% 反被小狐 14.7% 压过），「豪哥加注大方」没有落点（`raiseJumps` 与大众同为 `[1,2,2,2]`，均加注 77≈大炮 75）。**最小校准**：`fox.raiseP 0.20→0.12`、`rich.raiseJumps [1,2,2,2]→[2,2,3,3]`，其余一字未改。**AFTER（同 5 万手）**：大炮加注局 20.4% 第一、激进度 14.0% 第一（领先小狐 2.2pp），豪哥均加注 77→87 全桌最高，小狐仍主动比牌第一（4.1%）与诈唬第一，补码倾向排序不变，EV 离散度不变、零异常零和。hard / easy 复核顺序同样成立（easy 档 15% 人设化失误让阿稳垫底属简单档既有设计，未改）。
- **④ `src/02-styles.html` 零像素变化安全瘦身（PR #132）**：括号配平解析整张样式表，只做三类可证明等价的清理——A 同条件同选择器同声明重复只删更早的（23 条）；B 同条件同选择器、每条声明（含 `!important` 级别）都被更晚规则完全覆盖的更早规则（311 条）；C 规则删光后变空的 `@media` / `@supports` 整块删（13 个）。**不碰**：含视口单位（`vh/dvh/vw/dvw`）的规则、疑似旧浏览器兜底遮蔽对 16 条、被单测/`check.mjs` 按文本断言过的规则、`!important`（140 处一处未动）、`@keyframes`（87 个）、`@media` 头合并、注释。**实测**：`src/02-styles.html` 371,087 → 347,652 字节（−23,435，−6.3%），6,432 → 6,080 行，规则 3,075 → 2,741，`@media` 342 → 329；`index.html` 1,021,820 → 998,385 字节。**校验**：被删 334 条规则每条都有「同条件、同选择器、更晚、属性+`!important` 全覆盖」的保留规则（子序列+覆盖，334/334 通过）；每个 `(条件, 选择器, 属性)` 的级联最终胜者前后 0 处差异；线上真实浏览器 1920×993 对拍首页 710 元素摘要 `4ed505c2`、单机开局 923 元素摘要 `9d2fc362` / 签名摘要 `170c87c7`，前后逐字相同。
- **测试与文档**：新增 `tests/mirrors-v780.test.mjs` 9 条（默认入口与 README 一致、零依赖、版本提取、`compareMirrors` 一致/仅时间戳不同不算漂移/内容漂移/取不到、本机双 HTTP 服务真跑 CLI 退出码 0/1/2 与 `Cache-Control: no-cache`、同步模板含三 Secrets 与静态文件清单）、`tests/ai-sim-v780.test.mjs` 6 条（PERSONAS 校准值与看家参数、零依赖与默认 5 万手、同种子逐手可复现、600 手零异常零和、2500 手行为指纹快照、CLI `--json`）、`tests/css-slim-v780.test.mjs` 6 条（0 空规则/0 空 @media、计数与审计一致、兜底对保留、关键 token 未动、死规则不回潮、index.html 体积一致）；`docs/css-audit.md` 追加「v7.8.0 安全瘦身实录」，README 增「双入口一致性与 CloudBase 自动同步」与模拟说明、ROADMAP 移除已完成的 AI 候选并记入已收官，tests/README 登记 3 个新文件。合计 102 个测试文件 / 608 条单测，`check.mjs` 421 项全绿。

## v7.7.0（2026-12-31）· 跨年四项锦上添花（克制 · 专业 · 大道至简）

用户一句「全上」：把四项已拍板的克制级高质感打磨一起落地，`sw.js` 缓存名升到 `zjh-v7.7.0`。每项都先审计旧代码再动手，不重复造轮子、不往牌桌塞新元素。

- **① 分级微震（审计：已有 `Haptics`、`Prefs.haptics` 开关、`Vibration API` 支持检测与 `enabled/supported/document.hidden` 三道守卫；`call` / `raise` 图案已定义却未直连，看牌只发通用 `tap`，道具命中无震感）**：`patterns` 补齐并定档——看牌 `peek:9`、跟注 `call:10`（8–12ms 轻点）、加注 `raise:16` 干脆一记、比牌赢 `compareWin:[14,40,18]` 柔和双脉冲、道具命中 `propHit:[10,30,8]` 轻拍；新增 `Haptics.forAction(act)`，跟注 / 加注走专属图案、其余沿用原金额分档；`doAction` 的看牌统一走 `peek`（`bindLookPress` 不再叠 `tap`），`flyProp` 落点补 `propHit`。静音联动：`AudioFX.enabled === false` 时一律不震；`supported` 收紧为 `'vibrate' in navigator && typeof vibrate === 'function'`，桌面 / iOS Safari 静默跳过、`try/catch` 兑错。
- **② 底池蓄势呼吸（审计：已有 `.pot-amount.pulse`（无人调用）、`.table-center.pot-verdict-flash` 判定金光与 `.pot-settle-glow` 结算微光；无蓄势预热）**：新增 `.table-center.pot-anticipate` 下的 `.pot-amount` / `.pot-chips` 1 秒香槟金轻脉动（scale 1.055、亮度 1.12、`rgba(246,227,174,.45)` 微光；筹码轻抬 2px）；只在两处触发——大额加注（纯函数 `isBigRaise`：新注 ≥ max(4×底注, 前注×2)，小加一档不喘）与比牌判定前 1 秒（`duelAt(potAnticipateDelay(prof))`，`prof.verdict - 1000`）；`duelVerdictShow` / 1 秒定时器收回；`reducedMotion()` 与 CSS `prefers-reduced-motion` 双层关停；空闲态不喘。
- **③ 单机 AI 瞬时人设表情（审计：已有 `AI_SOCIAL` / `aiSocialReply`（单机+房主概率接话）/ `aiChatReply`（v7.6.1 单机文字接话）/ `showEmojiBubble` / `aiSocialObserve`（比牌结果概率反应）；没有「玩家比牌赢 / 道具砸中」的确定性短表情）**：新增 `AI_REACT_EMOJI` 五人设表情——阿稳 `steady:😌`、大炮 `cannon:😤`、闷神 `blind:😑`、小狐 `fox:🫣`、豪哥 `rich:😏`；`aiReactPlan` 纯函数 + `aiReactEmoji`：仅单机 AI 座位、0.52s 后经现有 `showEmojiBubble` 闪一枚、2.6s 冷却；`aiChatReply` 记录待发 `seat`，该 AI 有文字回复待发（或正在显示文字气泡）时自动让位、不叠气泡。触发两处：`aiSocialObserve` 里玩家比牌赢 AI（含决胜比牌，按 `handId:seq` 每次只触发一次）与 `flyProp` 落点（我在单机扔道具砸中 AI）；落点 0.52s 后再闪人设表情，自然接替道具表情。
- **④ 本地高光战绩（审计：已有 `Career` 与 `localStorage['zjh-career']` 的 `{hands,wins,net}`、首页「我的战绩」`#home-stats-grid`（净胜/对局/胜率/称号）；无单局最高 / 豹子 / 最长连胜）**：`Career.data` 扩为 `{hands,wins,net,maxWin,leopards,streak,bestStreak}`，旧存档缺字段按 0 补、脏数据钳位、零网络；`record(won, netDelta, {leopard})` 记单局最高净胜、豹子次数（`isLeopardHand`：牌型标签优先、回退看牌面）、当前与最长连胜（输一把断当前、最长保留）；`updateHomeStats` 在原有统计下多一行紧凑三栏 `careerHighlightsHTML`（单局最高 / 豹子 / 最长连胜，`.career-hl` 发丝分隔 + 香槟金数字），只在首页「我的战绩」里出现，不进牌桌。
- **测试与文档**：新增 `tests/craft-v770.test.mjs` 15 条（vm 真跑 `Haptics` 五档图案 / 静音 / 无 API / 后台 / forAction；`isBigRaise` / `potAnticipateDelay` / `potAnticipate` 与样式、触发点、减弱动效；`AI_REACT_EMOJI` 五人设覆盖 / `aiReactPlan` 冷却与让位 / `aiReactEmoji` 真跑 / 接线；`Career` 记账 / 持久化 / 旧存档兼容 / 脏数据钳位 / `isLeopardHand` / 高光行模板与样式 / 零网络；版本与 sw）；`tests/polish-v7420.test.mjs` 的 `Career.record` 断言同步新签名；`scripts/check.mjs` 的震感图案红线改为验证 `raise:16`；`tests/prop-arc-v7610.test.mjs` 锚点去版本化；全仓版本断言同步 v7.7.0（`SW_NEWER` fixture 升到 v7.7.1）。合计 99 个测试文件 / 587 条单测，`check.mjs` 421 项全绿；`index.html` 1,021,820 字节（+8,689）。

## v7.6.11（2026-12-31）· 扔道具抛物线回精：大道至简

用户一句「感觉有点复杂和刻意了，没有力度，我的想法是在原来的基础上稍微放慢速度即可，这样应该就能看清路线了」「好的就这样」：`flyProp` 去掉 v7.6.10 加的装饰，只留一条干净的二次贝塞尔弧线，稍放慢到 920ms，`sw.js` 缓存名升到 `zjh-v7.6.11`。

- **删掉装饰**：移除 `<svg class="prop-arc">` 虚线弧、5 颗 `.prop-trail` 拖尾光点、落点 `.prop-ring` 细环与 6 颗 `.prop-particle` 微粒，连同 `spawnPropLandFx`、`PROP_FX_COLORS` 与 `src/02-styles.html` 里对应的四组样式（含减弱动效里的隐藏规则）；`index.html` 不再出现这些节点与类名。
- **留下骨架**：头像中心锚点 `propAnchorCenter`（`.avatar-wrap` 中心 → `.plate` 中心 → 座位 `top + 26`）、`propArcCtrl` / `propArcPoint` 二次贝塞尔抛物线（拱顶 `Math.max(58, 距离 × 0.28)`、控制点 `cy` 保底 28px 不出屏顶）、15 个采样关键帧、`.prop-hit` 头像抖动 + 气泡 + `AudioFX.propHit`、`animScale() <= 0` 与 `prefers-reduced-motion` 直达落点、`landed` 防重与 `setTimeout` 兜底清理全部保留。
- **力度感**：时长 800 → 920ms（× `animScale()`），整程缓动 `cubic-bezier(.22,.65,.28,1)` 起手利落、落点干脆；顺投掷方向旋转 320° 不变，缩放弧线由 0.9→1.2→0.96 收成更克制的 0.95→1.15→0.94；不再逐帧淡出透明度。
- **测试与文档**：`tests/prop-arc-v7610.test.mjs`（文件名保持不变）改写为极简 920ms 版 8 条断言——锚点 / 拱顶 / 取点三条纯函数不变，新增缓动与 0 特效节点、色表与 helper 归零、减弱动效与样式守卫；版本断言全仓同步 v7.6.11。合计 98 个测试文件 / 572 条单测；`check.mjs` 421 项与单测全绿。

## v7.6.10（2026-12-31）· 互动扔道具抛物线升级（克制版）

用户选定卡片里的克制版方案：互动投掷（`flyProp`）从普通位移升级为真二次贝塞尔拱弧，配极轻的虚线轨迹、拖尾光点与落点微反馈，`sw.js` 缓存名升到 `zjh-v7.6.10`。

- **真二次贝塞尔抛物线 + 更高拱弧**：`propArcCtrl` 水平取起终点中点，控制点抬 2×拱高（拱顶高度 `Math.max(58, 距离 × 0.28)`），`cy` 保底 28px 不飞出屏顶；`propArcPoint` 沿曲线采 15 个关键帧（t=0.5 正好落在中点帧）；时长 680ms → 800ms（× `animScale()`）；缩放 0.9 → 1.2 → 0.96，旋转 320° 顺投掷方向（`dx >= 0 ? 1 : -1`）。
- **淡香槟金虚线轨迹 + 拖尾光点**：飞行时插入 `<svg class="prop-arc">`（`position:fixed; inset:0; z-index:35`，在道具 `.prop-fly` 36 之下），一条 `stroke="rgba(246,227,174,.45)"`、`stroke-dasharray="4 6"`、`stroke-width="1.5"` 的二次曲线 `<path>` 快淡入、随落点化开；沿进度在 t=0.22/0.38/0.54/0.70/0.85 放 5 颗 `.prop-trail` 香槟金光点渐显渐隐。
- **头像中心锚点**：起终点优先取座位内 `.avatar-wrap` 中心，其次 `.plate` 中心，再退座位 `top + 26`；谁扔向谁一眼可辨。
- **落点克制微反馈**：保留 `.prop-hit` 头像抖动 + `showEmojiBubble` + `AudioFX.propHit`，新增一圈 `.prop-ring` 香槟金细环（scale .4 → 1.65，380ms）与 6 颗同色系 `.prop-particle` 微粒轻散（360–440ms；鸡蛋暖米金 / 花粉色 / 飞吻红）。所有临时节点 `onfinish` 即移除并有 `setTimeout` 兜底清理；`animScale() <= 0` 与 `prefers-reduced-motion` 下不建轨迹 / 拖尾 / 细环 / 微粒，直达落点；v7.5.45 的 `.seat.prop-hit .plate` 关毛玻璃规则保持。
- **测试与文档**：新增 `tests/prop-arc-v7610.test.mjs` 8 条（锚点回退、拱顶与 cy 钳位、取点、vm 真跑 `flyProp` 关键帧 / 时长 / 缩放旋转、落点细环微粒与自清、减弱动效、样式层与毛玻璃不回退、版本与 sw）；版本断言全仓同步 v7.6.10。合计 98 个测试文件 / 572 条单测；`check.mjs` 421 项与单测全绿。

## v7.6.9（2026-12-31）· 手牌亮牌钮文案改为「点击亮牌」

用户一句「手牌上的亮牌按钮应该是点击亮牌呗」：本人手牌上方的 `.reveal-tag` 胶囊从「亮牌」改成「点击亮牌」，与同位置的「点击看牌」对仗，`sw.js` 缓存名升到 `zjh-v7.6.9`。

- **文案与无障碍名同步**：`.reveal-tag` 按钮文字 `亮牌` → `点击亮牌`，`aria-label` 改为「点击亮牌，把你的牌亮给全桌看」；类名、`.reveal-tag` 样式（与 `.look-tag` 同位置同形状同质感）、`::after` 热区、`doShowHand` 点击处理与资格口径 `viewCanShowHand` 一律未动。四字文案与「点击看牌」同长，胶囊尺寸与位置不变。
- **结算弹窗不动**：`#modal-show` 的「亮牌」钮保持原样（仍是结算弹窗里的按钮）。
- **测试与文档**：新增 `tests/polish-v769.test.mjs` 3 条（文案 / aria-label / 与点击看牌对仗 / 弹窗不动 / 版本与 sw 同步）；`tests/polish-v765.test.mjs` 的 `revealHtml` 断言同步新文案；版本断言全仓同步 v7.6.9。合计 97 个测试文件 / 564 条单测；`check.mjs` 421 项与单测全绿。

## v7.6.8（2026-12-31）· 全场景座位两段间距统一：手牌↔药丸 6.2px、药丸↔名牌 4.4px（公式化）

用户先说「间距有点大了」，又补一句「所有玩家、所有情况、所有屏幕下的手牌、已下注药丸、名牌胶囊间距应当适中并统一才对」。本版把 v7.6.7 的 9.2–9.4px 统一块重写成样式表最末的一条公式，同时把「已下注药丸 ↔ 名牌胶囊」这一段也统一了，`sw.js` 缓存名升到 `zjh-v7.6.8`。

- **一条公式、两个间距变量**：座位只给四个尺寸（`--card-w` 手牌宽 / `--pill-h` 药丸高 / `--plate-h` 名牌高 / `--seat-anchor` 底边锚点），全场景只调 `--seat-gap:6.2px`（Gap A 手牌 ↔ 已下注药丸）与 `--seat-gap-pill:4.4px`（Gap B 已下注药丸 ↔ 名牌胶囊）：`--seat-h = --card-w × 1.4 + --pill-h + --plate-h + --seat-gap + --seat-gap-pill`；`--bet-bottom = --plate-h + --seat-gap-pill`；`margin-top = --seat-anchor − --seat-h`。药丸高、名牌高也改由 `--pill-h` / `--plate-h` 驱动；底边锚点（`height + margin-top`）逐档保持原值，名牌胶囊位置不动，手牌 / 药丸按公式收放。
- **Gap A 手牌 ↔ 已下注药丸**：全场景 9.2–9.4px → **6.2px**（收紧 3px）：竖屏三档宽（≤340 / 341–380 / 381–640）× 两档高（默认 / ≤700）、7-8 人桌、窄横屏窗、横屏手机（≤520 高）、平板竖屏、桌面 641/1024/1280/1600 四档及 7-8 人桌面档。
- **Gap B 已下注药丸 ↔ 名牌胶囊**：原先 −1…20px 乱飘（横屏 7-8 人他家 −1px 已压到名牌、≥1024 横屏 7-8 人 15–20px 悬空、手机竖屏 0–6px、桌面 3–7px）→ 全场景 **4.4px**。
- **全量复算**：遍历 38 宽 × 32 高 × 5-6/7-8 人 × 本人/他家共 4864 组合（合并为 44 组视口簇，v7.6.7 为 48 组），Gap A 全为 6.2px、Gap B 全为 4.4px，负重叠归零。关键档位（高/上边距）：390×844 本人 123.4/−63.4（原 126/−66）、他家 116.4/−59.4；375×667 本人 118.2/−61.2、他家 111.2/−57.2；320×568 本人 118.2/−61.2、他家 111.2/−57.2；667×375 横屏本人 108.4/−56.4、他家 100/−56；768×1024 平板本人 157.6/−79.6、他家 140.8/−74.8；1920×1080 桌面本人 181.4/−90.4、他家 167.4/−84.4，7-8 人 153/−74 与 137/−67。
- **测试与文档**：`tests/polish-v767.test.mjs` 随块重写为 v7.6.8 的 5 条（公式块、15 个媒体块 44 组变量逐档验算、底边锚点不变、关键视口实算、版本与 sw）；版本断言全仓同步 v7.6.8。合计 96 个测试文件 / 561 条单测；`check.mjs` 421 项与单测全绿。

## v7.6.7（2026-12-31）· 全场景手牌—已下注药丸间距统一 ~9.2px

v7.6.6 把 375×667 / 390×844 竖屏本人间距调到与他家同节奏后，用户追加「你顺便把所有情况下的都统一一下」。本版在样式表末尾新增一套全场景统一规则，`sw.js` 缓存名升到 `zjh-v7.6.7`（清掉 v7.6.6 已上线缓存）。

- **逐档校准 height + margin-top，底边锚点一律不变**：间距公式 `height − --bet-bottom − 药丸高 − 牌宽×1.4`，每个档位只改 `height` 并反向改 `margin-top`（`height + margin-top` 保持原值），手牌与牌型标签一起上移，名牌 / 已下注药丸 / 按钮 / 座位中点不动。
- **竖屏手机（≤640 宽 × 竖屏）三档宽 × 两档高**：宽 381–640 默认 `126/-66` 与 `120/-63`（9.2px）、矮屏 ≤700 高 `125/-68` 与 `119/-65`（9.2px）；宽 341–380 默认 `119.8/-59.8` 与 `113.8/-56.8`、矮屏 `120/-63` 与 `114/-60`（9.2 / 9.4px）；宽 ≤340 默认 `117.8/-57.8` 与 `111.8/-54.8`、矮屏 `118/-61` 与 `112/-58`（9.2 / 9.4px）。7-8 人桌同步 `110/-58`、`110/-58.5`、`108/-56`、`108/-56.5`、`102.8/-53.8`、他家通用 `104.8/-55.8`（9.2px）。
- **横屏手机（`orientation:landscape` 且 ≤520 高）**：5-6 人本人 `111/-59`、他家 `98.6/-54.6`（9.2px，原来本人 2.2px、他家 −1.4px 重叠）；7-8 人 `<1024` 宽 `106/-60` 与 `88/-52`（原来 −4.8 / −6.8px 重叠）；≥1024 宽 7-8 人沿用桌面锚点 `122/-47` 与 `106/-40`、≥1600 宽 `125/-46` 与 `109/-39`（9.2px，修掉原先 37–42px 的空档）。窄横屏窗（宽 522–640、高 ≥521）5-6 人 `144.8/-71.8` 与 `137.4/-68.4`、7-8 人 `143.8/-70.8` 与 `135.4/-66.4`（9.2px，7-8 人锚点回到桌面基准 73/69）。
- **平板竖屏与桌面四档**：平板竖屏（641–900 竖屏）本人 `160.2/-82.2`、他家 `144.4/-78.4`；窄桌面 641–1023 `151.8/-78.8` 与 `144.4/-75.4`；1024–1279 `152.8/-79.8` 与 `145.4/-76.4`；1280–1599 `175.6/-89.6` 与 `163.4/-84.4`；≥1600 `186/-95` 与 `171/-88`。7-8 人桌面 1024–1599 `150/-75` 与 `134/-68`、≥1600 `158.6/-79.6` 与 `142.6/-72.6`（全部 9.2px，原桌面多为 1.8–5.6px、平板他家 −3.2px 重叠）。
- **测试与文档**：新增 `tests/polish-v767.test.mjs` 4 条（竖屏各档、横屏/窄横屏/平板/桌面四档与 7-8 人、底边锚点、版本与 sw），全网格（48 组有效视口簇 + 边界取样）实算间距均为 9.2–9.4px；版本断言全仓同步 v7.6.7。合计 96 个文件 / 560 条单测；`check.mjs` 421 项与单测全绿。

## v7.6.6（2026-12-31）· 竖屏本人手牌—药丸间距与全桌同节奏

用户反馈「我手牌和已下注药丸又挤上了」，追加一句「跟他人一样不行吗」；本版把本人座位 `.seat.me` 在竖屏手机端的间距调到与其他座位完全一致，`sw.js` 缓存名升到 `zjh-v7.6.6`（同时清掉 v7.6.5 的旧缓存）。

- **本人 `.seat.me` 向上长高 6px、底边不动**：v7.6.5 把 v7.6.4 对本人座位的加高撤回后，本人手牌—药丸只剩 3.4px（375×667）／3.2px（390×844），而他家是 9.4px／9.2px。本版在样式表末尾（v7.6.5 他家规则之后）补齐同口径规则：竖屏 `height:126px; margin-top:-66px`（原 120/-60），矮屏 ≤700px 高 `height:120px; margin-top:-63px`（原 114/-57）；7-8 人桌 `.table[data-seats="7"/"8"] .seat.me` 同步 +6px（`110/-58` 与 `109/-57.5`）。`height + margin-top` 锚点不变（60 / 57），名牌、已下注药丸、按钮位置一律不动。
- **实测节奏一致**：375×667 本人 ≈9.4px（与他家 9.4px 相等）、390×844 本人 ≈9.2px（与他家 9.2px 相等）；`.seat:not(.me)` 规则保持 v7.6.5 原样未动；不再用 `.cards` top 位移。
- **测试与文档**：新增 `tests/polish-v766.test.mjs` 3 条（规则与底边锚点、全桌间距算术、版本与 sw 同步）；`tests/craft-v764.test.mjs`、`tests/polish-v765.test.mjs` 的间距断言改为 v7.6.6 口径；版本断言全仓同步 v7.6.6。合计 95 个文件 / 556 条单测；`check.mjs` 421 项与单测全绿。

## v7.6.5（2026-12-31）· 亮牌移位 + 竖屏他家呼吸间距 + 结算条专业重设计

按用户的亮牌移位想法与追加的「结算条顶级专业标准重设计」，本版做三件事（另含竖屏他人手牌间距）；`sw.js` 缓存名升到 `zjh-v7.6.5`。

- **亮牌钮移到手牌「看牌」原位（同位置、同形状、同质感）**：移除结算条里的 `#rs-show` 按钮与监听，`.result-strip` 只留补码 / 查看结算 / 下一局，原槽位真正留给连胜与偷池。本人座位（`.seat.me`）在结算且 `viewCanShowHand(view)` 为真时生成 `.reveal-tag` 真按钮：与 `.look-tag` 同坐标（手牌上方居中 `left:50%; top:3px; transform:translateX(-50%)`）、同 11px/900 字重、同香槟金细边与墨绿半透明底、同内边距 / 圆角 / 阴影；点击走原 `doShowHand()`（联机与单机口径不变），`pointerdown` 弹音、`stopPropagation` 不误触桌面，`:active` 95% 微缩，`::after inset:-14px -12px` 透明热区扩到 ≥44px，减弱动效下静止。亮牌后 `winnerShown` 为真或进入下一局（`phase` 回到 playing）时 `viewCanShowHand` 为假，按钮不再生成；结算弹窗的 `#modal-show` 保留并继续走同一 `viewCanShowHand`，`scripts/check.mjs` 的亮牌入口断言同步为 2 处新形态。
- **竖屏手牌—药丸间距**：撤销 v7.6.4 对本人 `.seat.me` 的加高规则（`126/-66`、`122/-65`、`120/-63` 删除），本人手牌与已下注药丸回到原间距（375×667 3.4px、390×844 3.2px）；只给其他座位 `.seat:not(.me)`「向上长高 6px、底边名牌/药丸不动」——竖屏 `height:120px; margin-top:-63px`（原 114/-57）、矮屏 `height:114px; margin-top:-60px`（原 108/-54）、7-8 人 `height:104px; margin-top:-55px`（原 98/-49）。实测他人手牌—药丸间距 375×667 3.4→9.4px、390×844 3.2→9.2px，底边与名牌 / 药丸 / 牌型标签关系不变，手牌上移后仍在桌面内。
- **结算条专业重设计（三区单行）**：左区 = 克制的局数圆角标签 `.rs-round`（`第 N 局`）+ `resultNetHTML()` 净额（`+140` 香槟金 / `−50` 暖珊瑚 / `±0` 奶白，`tabular-nums`、18px/800，桌面保留 `· 余 X` 低对比余筹、≤640 继续隐藏）；中区 = 连胜 / 偷池发丝徽章（半透明低噪底 + 极细边，垂直居中），只在赢得时出现；右区 = `.rs-btns{ margin-left:auto }`，主 CTA `#rs-next` 香槟金渐变、44px 高、按压缩放 `.97`，客人态自动把 `#rs-view` 升为主按钮（`strip.is-guest`），查看结算 / 补码为幽灵副按钮。表面：墨绿渐变毛玻璃（`backdrop-filter: blur(12px) saturate(1.25)`，-webkit 同步）+ 香槟金 1px 细线 + 顶部内高光 + 环境阴影，`rs-in` 淡入轻上移入场（用 `translate` 属性，不干扰 `has-rebuy` 绝对定位的 `translateX(-50%)`，减弱动效关闭）。窄屏 ≤640 / ≤380 / ≤340 三档递进收紧：375/390 在「3 位局号 + 4 位净额 + 双位数两枚徽章 + 查看结算 + 下一局」极端组合下仍单行不裁切，360 同极端不裁切，320 隐藏徽章图标后仍放得下；补码窄屏特殊态保持同一张完整毛玻璃卡片两行（上结果、下操作）。
- 测试：新增 `tests/polish-v765.test.mjs` 7 条（含 `resultNetHTML` vm 真跑、reveal-tag 与 look-tag 同形断言、结算条重设计样式与三档窄屏）；`tests/craft-v764.test.mjs` 手牌间距测试改为 v7.6.5 口径；旧结算条文案与切片锚点断言同步新结构；版本断言全仓同步 v7.6.5。合计 94 个文件 / 553 条单测；`check.mjs` 421 项与单测全绿。

## v7.6.4（2026-12-31）· 大道至简精修：恢复连胜/偷池、版本号与刷新更新合一、手牌呼吸感

在 v7.6.3 的减法基础上按用户反馈做三处精修，不加花哨装饰；`sw.js` 缓存名升到 `zjh-v7.6.4`。

- **结算条 / 结算页恢复连胜与偷池标签**：把手机端结算条腾出的位置真正用起来——恢复 `resultStripBadges()`、`Game.stats.steals/blindSteals` 计池逻辑与结算条 `.rs-streak`（🔥 N 连胜，≥2）/ `.rs-steal`（偷池 ×N），结算页恢复「偷池 ×N」徽章（`result-streak result-steal`，与连胜胶囊以细竖线分隔）。头像角 `.streak-badge` 保持移除（不挡筹码数字）、手机 `≤640px` 的 `.rs-remain` 保持 `display:none`（桌面仍显示余筹）、庄家「庄」徽章维持原尺寸（手机档 14×14 / 9px）。手机端小胶囊收紧为 10.5px / 5px 内边距、火焰图标 12px（≤360px 再收一档），375px 宽单行放得下不挤按钮。
- **底部版本号 × 刷新更新合一**：首页由底部 `#app-version` 一枚极简按钮承担检查与更新提示，不再和浮动更新条叠两层——`body:has(#screen-home.active) .sw-update{ display:none !important; }`；浮动条（改文案「发现新版 · 点此更新」）只在大厅 / 牌桌等首页外场景出现，联机对局中仍不打断。按钮状态：安静态 `v7.6.4` → 检查中微环 `正在检查…` → 好消息 `已是最新 v7.6.4 ✓`（2s 后柔和回位）→ 发现新版黄金呼吸点 `发现新版 vX.Y.Z · 正在更新…` → 接管中 `正在换新…`；后台静默装好新 SW 时直接亮起 `发现新版 [vX.Y.Z] · 点此更新`，点一下即走 `applyUpdate()` → `SKIP_WAITING` → `controllerchange` 刷新；断网/失败显示「网络开小差了，点我重试」（2.8s 回位、可重点，锁释放）。旧 toast 打扰去掉，改成按钮原位反馈；保留 `id="app-version"` / `aria-label="检查更新"` / `::after` ≥44px 透明热区 / 连点锁 / 清 `zjh-` 旧缓存兜底。样式守静：`tabular-nums`、不换行、无边框脂盒、香槟金悬停与 `:active` 0.97 微缩、状态点/微环（`av-spin` / `av-breathe`）在 `prefers-reduced-motion` 下静止。
- **手机端手牌与「已下注」药丸拉开呼吸间距**：手机竖屏 `.seat.me` 向上长高 6px（高 120→126、margin-top −60→−66），矮屏（竖屏 ≤700px）长高 8px（114→122 / −57→−65），≤340px 收为 120 / −63；底边（名牌与药丸）锚点不动，手牌与牌型标签一起上移→ 375×667 间距 3.4→11.4px、360×640 3.4→11.4px、390×844 6→12px、375×812 9.4→15.4px、320×568 5.4→11.4px，不碰底池与行动栏。
- 测试：新增 `tests/craft-v764.test.mjs` 5 条（`resultStripBadges` vm 真跑、结算页偷池徽章、手机小标签收紧、手牌间距、版本同步）；`tests/version-check-v762.test.mjs` 扩到 17 条覆盖新文案/状态类/首页浮动条隐藏/后台 update-ready/关闭提示回位；`tests/minimal-v763.test.mjs` 与 `tests/six-polish-v760.test.mjs` 按「恢复标签、头像胶囊仍移除」更新；版本断言全仓同步 v7.6.4。合计 93 个文件 / 546 条单测；`check.mjs` 421 项与单测全绿。

## v7.6.3（2026-12-31）· 大道至简：精简微胶囊、结算条与庄家徽章

按「大道至简」做三项减法，不新增任何元素；`sw.js` 缓存名升到 `zjh-v7.6.3`，老玩家点「刷新更新」即换新页。

- **移除连胜 / 偷池微胶囊**：头像角「连胜×N」微型胶囊在手机上会压到名牌筹码数字，整体撑掉（含渲染逻辑与 `.streak-badge` CSS）；同属 PR #113 的结算条 `🔥 N 连胜` / `偷池 ×N` 小胶囊与结算页「偷池 ×N」一并移除，配套的 `stats.steals` / `blindSteals` 死代码清掉。连胜火焰、顶部连胜战绩与结算页既有的「连胜」胶囊保留原样。（v7.6.4 已恢复结算条 / 结算页标签，头像角胶囊仍移除。）
- **手机端结算条隐藏剩余筹码**：`.result-strip .rs-remain`（「 · 余 X」）在 `max-width:640px` 下恢复 `display:none`（撑掉 v7.4.26 的 `display:inline` 覆盖），手机结算条只留局数、净额、按钮，不再挤占空间；桌面端仍显示余筹。
- **庄家「庄」徽章恢复原尺寸**：回退 PR #113 的放大——手机档名牌徽章回到 14×14 / 9px（top/left -5px），其余档位一并恢复原值（13/8px、16/10px），不再压昵称与状态点。
- 测试：新增 `tests/minimal-v763.test.mjs` 4 条；`tests/six-polish-v760.test.mjs` 的微胶囊/庄徽章断言按移除与恢复更新；结算条余筹相关断言同步为手机隐藏；版本相关断言同步 v7.6.3。合计 92 个文件 / 539 条单测；`check.mjs` 421 项与单测全绿。

## v7.6.2（2026-12-31）· 点击版本号检查更新 + 缓存刷新

PR #116 修了「选择邀请文案」弹层文字溢出，但没升版号，`sw.js` 的 `VERSION` 仍是 `v7.6.1`——老玩家打开还是缓存里的旧页，点浏览器刷新也只是重载旧缓存，看着像「刷新没更新」。本版升到 `v7.6.2`，缓存名换成 `zjh-v7.6.2`（接管时旧缓存随 `activate` 清掉），并给首页底部版本号加上「点击检查更新」。

- **首页版本号可点检查更新**：底部 `v7.6.2` 从 `<p>` 换成同外观的透明 `<button>`（`.app-version` 选择器原样保留，`aria-label="检查更新"`、`title="点击检查更新"`，`::after` 热区外扩到 ≥44px，悬停/按压/焦点可见与减弱动效齐全，平时不占新高度）。点一下：
  - 已有 waiting 的新 SW → 直接走原来的 `SKIP_WAITING` → `controllerchange` 刷新（与顶部「刷新更新」共用 `applyUpdate`，联机对局中不强制刷新，交给更新条局后再刷）。
  - 正在安装 → 提示「发现新版本，正在下载…」，装完提示「正在更新到新版本…」并接管。
  - 否则拉 `./sw.js?t=…`（`cache:'no-store'`，5 秒超时）比对 `const VERSION`：远端更大 → 「发现新版本 vX.Y.Z，正在更新…」并 `reg.update()`；若 `reg.update()` 没拉起新 SW，清掉 `zjh-` 旧缓存后刷新兜底；同版或本地已领先 → 「当前已是最新版（v7.6.2）✓」；断网/解析失败 → 「检查失败，请检查网络后重试」，不崩不卡。
  - 连点有 `checking` 锁；本地单文件（`file://`）或不支持 SW → 「当前已是最新版（v7.6.2）」。
- **缓存刷新**：`sw.js` 的 `VERSION` 升到 `v7.6.2`（缓存名 `zjh-v7.6.2`），v7.6.1 缓存里那份旧 `index.html`（含 PR #116 之前的选文案弹层样式）在接管时一并清掉。
- 测试：新增 `tests/version-check-v762.test.mjs` 15 条（纯函数版本解析/比较/文案 + 按钮可访问性与样式 + vm 沙盒真跑同版 / 发现新版 / 已有 waiting / 载入即 waiting / 网络失败 / 解析失败 / 连点锁 / file:// / 清缓存兜底 + 三处同版），合计 91 个文件 / 535 条单测；`check.mjs` 421 项与单测全绿，版本相关单测断言随升版同步为 v7.6.2。

## v7.6.1（2026-12-31）· 六项打磨定版 + 文档重写 + 邀请文案升级

PR #113 六项打磨合入，PR #114 重写 README / ROADMAP / 测试索引，并以 `scripts/bump-version.mjs` 升版 `v7.6.0 → v7.6.1`（index.html 版本标签与 `APP_VERSION`、sw.js `VERSION` 缓存名 `zjh-v7.6.1` 同步，老玩家点「刷新更新」即清旧缓存换新）。

- **看牌补时间**：真人轮到自己看牌时，若剩余不足 12 秒则补到 12 秒（上限为当前回合时长，20 秒档不破 20、更不破 30 秒红线；每手仅一次）；单机与联机房主端共用同一口径。
- **记录抽屉底边留白渐隐**：`.log-panel` 底部内边距 10→18px 并加末 14px 渐隐遮罩，滚动时最后一行不再被底边拦腰截断。
- **单机 AI 接话**：单机发聊天、快捷短语或扔道具后，被扔的 AI 或随机一位在局 AI 按五位性格（阿稳 / 大炮 / 闷神 / 小狐 / 豪哥）在 0.8–1.8 秒后接一句短话（72% 概率、3.2 秒冷却、每手最多 4 次、同时只挂一条）；联机仍走原 `aiSocialReply`。
- **偷池亮牌**：单机 AI 全弃偷池后，大牌（豹子 / 顺金，cat≥5）80%、普通牌 38% 概率在 0.9–1.8 秒后亮牌并写日志「XX 亮出了自己的牌（牌型）」；不亮则保持「未亮牌」。联机不触发，弃牌者手牌不泄露。
- **连胜 / 偷池小标签**：`Game.stats` 新增 `steals`（全弃偷池）与 `blindSteals`（闷牌偷池）；连胜 ≥2 时赢家头像角挂 `连胜×N` 微型胶囊（仅结算阶段，下一局摘掉）、结算条出 `🔥 N 连胜`、结算页追加 `偷池 ×N`（≥1）。
- **庄家徽章放大**：桌内 `.dealer-badge` 14×14 / 9px → 17×17 / 10.5px，其余档位同步提到 17–18px / 10.5–11px，不压昵称与状态点。
- **邀请文案升级 + 选文案弹层**：`INVITE_LINES` 扩至 19 条，保留最强老文案、清掉「备好/等你/差你一个」重复句，新增「刚才有人说自己从来不诈唬，你来鉴定一下？」「别怕，2-3-5 也能砍豹子」「不注册不下载，点开就是影帝片场」「想玩就入座，想吃瓜也能观战」，每条统一 `房号 {code}，底注 {ante} 👉 {url}`；开房页复制主按钮保持一键直拷（随机或记住上次所选），右侧加 48px `▾` 按钮打开毛玻璃 sheet「选择邀请文案」：列表显示去掉链接的实时预览、顶部「🎲 随机来一条」、点任意一条即刻复制并收起，Esc/点遮罩/下拉可关。
- 文档重写（PR #114）：README 重排为「直接开局 / 这桌有什么好玩 / 规则速览 / 给开发者」，ROADMAP 与 tests/README 同步（90 个文件 / 519 条单测）；版本相关单测断言随升版同步为 v7.6.1。
- 测试：新增 `tests/six-polish-v760.test.mjs` 10 条与 `tests/invite-picker-v761.test.mjs` 5 条，合计 90 个文件 / 519 条单测；`check.mjs` 421 项与单测全绿。

## v7.6.0（2026-12-30）· 定版

v7.5.0–v7.5.47 共 48 个小版本收官定版，内容同 v7.5.47，版本号定版为 v7.6.0。分三段：

- **锦上添花（v7.5.0–v7.5.27）**：AI 难度重校（8000 局/档模拟，困难略强于正常）与互动人格化（五性格、只看公开事件不泄露牌力、输大钱后谨慎一局）；音效分层、发牌声像绕桌、决胜一次缓慢压暗不闪不吵、看牌三张依次慢翻声画同步；常用语快捷气泡、道具命中头像抖、惦记感（每日一局/本周净胜/今日已战印章）、新手引导一次卡；底池实物筹码逐枚相加恒等于底池、结算牌型与牌桌药丸同色、未亮牌赢家手牌全处隐藏、皇冠只在判定落定后净胜 ≥50 倍底注时出现一局。
- **查漏补缺（v7.5.28，全面审计 39 条全修：必修 12 + 建议 20 + 可删 7）**：喜钱未亮牌不收不记牌型且计入净额全口径、决胜数据层脱敏帧与未看牌不下发；语音临时身份不带令牌、观战默认禁言房主可开、白名单接入、踢人/离开/转观战同步注销语音；总结算账恒平、快照回滚无幻影亏损；320px 溢出、触控 ≥44px、删轮询、联机 AI 难度可调；剥注释与 66 个死 CSS 类瘦身 1.26MB→0.94MB，删战报图与冗余入口（今日已战印章、音景后按用户喜好恢复）。
- **真机打磨（v7.5.29–v7.5.47）**：三抽屉字体间距透明度统一、无分隔线无关闭钮下拉关闭不闪；子页与开房页贴底无空白、8 座胶囊一屏全显点哪座落哪座、增删座位增量更新不闪、右上角关闭不解散仅底部解散/离开；结算按钮不遮选项、牌型药丸居中、净额同字号去千分位大额不挤、列表手牌居中不撑高；已亮牌胶囊只在牌桌、同槽即时轮换不抢互动；看牌翻牌改时间轴续播（重绘不吞动画，25 轮验证）、发牌静默窗声画不抢拍；扔道具去方形按压框与待扔提示；菜单主题/牌背/音效/音景点按切换双入口同步；邀请文案扩至 18 条随机抽。质量门：421 项检查 + 504 条单测全绿，src 分片与 index.html 逐字节一致。

## v7.5.38（2026-12-30）· 锦上添花 + 全面审计收官

- **锦上添花（v7.5.0–v7.5.27）**：AI 难度重校、音效分层、决胜一次缓慢压暗不吵、看牌三张依次慢翻音画同步、常用语、道具命中头像抖、惦记感（每日一局/本周净胜/今日已战印章）、新手引导、底池实物筹码逐枚相加恒等于底池、结算牌型与牌桌药丸同色、AI 思考与互动人格化且不泄露牌力。
- **全面审计 39 条全修（v7.5.28）**：喜钱未亮牌不收不泄露、语音身份与观战权限、总结算账恒平、决胜数据层脱敏、320 溢出与触控、删轮询；剥注释与死代码瘦身 1.26MB→0.94MB，删战报图等冗余（印章、音景后按喜好恢复）。
- **细节收官（v7.5.29–v7.5.38）**：三抽屉字体间距透明度统一、子页与开房页贴底无空白、8 座胶囊一屏全显点哪座落哪座、菜单主题/牌背点按切换、音景双入口、加注文案只报自己价格、已亮牌同槽轮换、金额去千分位大额不挤。

## v7.4.36（2026-12-28）· 抽屉毛玻璃流畅修复

- 用户真机反馈质感提升了、但抽屉 sheet 毛玻璃掉帧。元凶是双层 backdrop（遮罩 blur 3px + 面板 blur 18px）叠在滑动动画上逐帧重算。修复保透绿、砍开销：遮罩撤模糊只压暗一档，面板 blur 18→8px、不透明度 86/90→90/93 补可读性，滑动动画期间 backdrop 归零、落定前才升到 8px，关闭时先撤模糊再滑出——动的时候不算模糊，停稳了才有毛玻璃。

## v7.4.35（2026-12-28）· 质感十条

- 用户批准的十条，标准是不加新元素、不占新空间，只改光、影与材料：呢面中心暖光四周收暗的吊灯感；名牌胶囊顶部玻璃高光；按钮按下沉 1px；头像 1px 金圈（段位框与状态框照旧优先）；结算背景压暗一档、牌桌退后结果向前；筹码边缘细齿纹只露外圈；牌背菱格暗纹加深一档；底池数字上亮下暗金属金渐变；抽屉 sheet 毛玻璃透出牌桌；toast 入场弹性过冲 1.02 即收。全部零几何改动，减弱动效关按钮沉降与 toast 弹性。

## v7.4.34（2026-12-28）· UI 锦上添花十条

- 用户批准的十条，标准是不加新元素、不占新空间，只改已有东西怎么出现、怎么消失：发牌错峰 60→80ms 一张一张发；看牌透视收紧、三张错峰 70ms 依次掀开；赢局赢家牌更亮、其余手牌压暗；弃牌整手压暗轻倾斜像扣下推开；轮到谁名牌极淡呼吸光；底池数字上滚回弹收一档；比牌输家判定后缓缓沉降、座位确认翻开拉长到 820ms（判定前双方同速，不泄露胜负）；首页三牌依次落下微微扇开；自己筹码落池 10ms 轻震（尊重震动开关）；结算金签微光扫过一次不循环。全部零几何改动，减弱动效整段关闭。

## v7.4.33（2026-12-28）· 实物感克制版

- 只加三处触感，不加木纹/皮革/筹码堆，不动任何几何：牌面内联 SVG 噪点纸纹叠回象牙纸面（非编织条纹，守撤底纹口径），牌面/牌背双层影（贴桌接触影+向右下落影）像真牌落在呢面上；下注/收池飞筹阴影加重——升空扩散变淡、落地收紧变深，筹码釉面内高光全程保留；桌心底池垫一层极淡呢面光晕，档位辉光留一档底光，池子再小桌心也不发死。

## v7.4.32（2026-12-27）· 站起后再入座提示精简

- 站起转观战后再申请入座，本人视角提示收成短句：转观战只提示「已转观战」（此前「已转观战，筹码 X 保留，再入座恢复」，且还会收到全桌第三人称重复广播，现本人排除在该广播外）；点申请只提示「已申请」（此前「已申请入座，等房主批准」）；成功仍只提示「已入座」，局中批准排队只提示「下一局入座」。

## v7.4.31（2026-12-27）· 入座提示精简

- 申请入座成功后的提示过于复杂，现大道至简：本人只提示「已入座」一句（此前分「已入座，下一局开始发牌」/「已入座，等房主开始」）；局中批准排队只提示「下一局入座」（此前「房主已批准，下一局自动入座」）；全桌同口径「X 已入座」/「X 下一局入座」，不再缀发牌说明。本人不收第三人称重复的口径不变。

## v7.4.30（2026-12-27）· 局中站起排队/换到空位保留

- 玩家局中不能当场站起转观战：客人局中点「站起转观战」只登记申请，本局照常打完（此前会自动弃牌），局末自动转观战、下一局不发牌；菜单文案切「取消转观战」可撤销，局间点则立即转。提示只认房主回执一条。
- 房主局中同样只登记：本局打完自动进转让流程，转让成功回座后自动转观战，不必再点一次；取消/拒绝/无接任者清标记，申请作废可局间重试。
- 回房胶囊不可见但可点修复：关闭收起动画 `fill:forwards` 把 opacity/height 钉死在 0，上次关过、这次观战离开回首页再显示就看不见。现动画结束即取消、显示前清理残留动画与 closing 类。
- 「换到空位」评估后保留：与真人互换不同，它是单方轮转到末尾空位、改变上下家顺序，不需对方同意（避开上家、调整顺序的唯一单方手段），与换座动画不重复。仅补拦截：已在最后一个座位时去空位是恒等轮转，提示不用换，不再空转一遍动画。

## v7.4.29（2026-12-27）· 观战禁用投掷/弃牌可被投

- 观战玩家发送飞吻等投掷表情曾显示像房主发送：根因是观战者无座位，旧版道具以 seat=-1 从屏幕下方中央飞出，正落在房主座位上。现观战禁用投掷——互动盘隐藏并禁用分隔线与三枚道具（表情/短语浮泡保留），本端武装/扔出双守卫，房主权威层丢弃观战连接的 PROP（旧版客户端也不中转），客人端忽略旧房主中转的 seat=-1 道具。
- 已弃牌玩家可被投掷：投掷选人资格由「在局且未弃牌」放宽为「本局在座参与（inHand）」，弃牌座位照常亮起可点；未参与本局的座位仍不可选。

## v7.4.28（2026-12-27）· 房主站起转观战只提示一条

- 菜单按钮文案由「转观战」改为「站起转观战」，动作含义更直白。
- 房主点「站起转观战」此前先弹「房主转观战需先转让房主」，随后转让流程又弹局中/等待确认/无接任者提示或转让弹窗，一次操作出现两条信息。现不再预弹 toast，原因并入转让流程：局中、等待确认、无在线接任者各只弹一条合并提示，可转让时只打开带原因说明的转让弹窗。

## v7.4.27（2026-12-27）· 客人换座/局中申请入座/更新不打断联机

- 客人可请求与房主或其他真人换座：换座批准流本已支持客人发起，但客人端无 Game.E、选座态不重渲染，座位不亮、点不了——改按 view 重渲染，点座位即发出请求，对方弹窗同意/拒绝（15 秒超时取消），空位/AI 照旧自由换。
- 牌局中可申请入座：此前局中申请被拒、须等局间。现局中即可申请，房主批准后排队，本局结束自动入座、下一局发牌；满员判定含已批准待入座者防超卖。
- 入座成功提示修正：本人提示说清何时发牌（「已入座，下一局开始发牌」/「已入座，等房主开始」），全桌提示不再发给本人重复第三人称。
- 联机不稳定排查：新版 SW 只停 waiting、不自动刷新，真风险是更新条局中弹出、点刷新断掉房主房间/客人连接。现联机牌桌中暂缓亮更新条，离开牌桌后再提示，局中点更新也不刷新。
- 回到房间胶囊顶级重设计：三方案截图自选极简活点——撤金色图标徽与重复文案，活点示房间还活着、房号金字、实心金「回去」主行动，× 幽灵 44 热区，与首页主档同宽同高同圆角。
- 手机结算手牌居中不撑高：撤 v7.4.26 两行网格（行高约 84px），回单行定宽手牌列居中，行高收回约 52px。

## v7.4.26（2026-12-27）· 手机三项与联机退出/观战规矩

- 手机端与桌面同口径：结算条补「余 X」余筹；结算名单手牌居中（手机改两行网格，手牌整行居中、名字不截断）；顶部比牌/判定胶囊按文字自适应宽。
- 联机主动退出：客人退出时发 leave 请求（兼容追加，协议 PROTO 仍 v7.2.0，旧房主安全忽略），房主局中标记待移出、本局结束自动移出、下一局不发牌；局间/等候立即移出。掉线不算退出，保留重连回座；回房取消待移出。此前离开座位下一局仍发牌、只能房主踢，不合理。
- 观战互动全桌可见：观战表情/短语除进聊天记录外，顶部居中浮泡呈现，不必打开右上角互动面板；观战加入/离开提示广播全桌（此前加入只有房主看到、离开无提示）。
- 房主只能局间踢人：局中点踢人提示「局中不能踢人，打完这局再踢」。
- 自己退出不再误报「房主暂时掉线」：主动离开先置 leaving 守卫，连接关闭事件不再触发掉线重连文案。
- 入座需房主同意：新客人加入先申请，房主弹窗批准才入座，拒绝/30 秒超时明确提示客人；观战免批准，重连免批准。
- 回到房间胶囊稳定出现并重设计：入座成功即保存回房卡（此前只在主动离开时存，误关/杀页面就没有），金色图标徽+房号+「回去」胶囊；加入房间自动保存上次房号，下次打开自动填入。

## v7.4.25（2026-12-27）· 桌面六条

- 结算页玩家列表手牌与顶部赢家手牌对齐居中（桌面）：旧行名字列 1fr、身份签 auto，赢家行手牌中心被身份签挤偏、与顶部中心差约 70px。桌面改定宽列（名字/身份签双 1fr 平分余宽，弹窗有无滚动条中心不漂），手牌列 111px、牌隙 6px 与顶部三牌同宽同隙同中心。
- 结算条桌面补「余 X」余筹：条宽 620px、原文案约 110px、按钮约 160px，中段空约 320px。补的是下一步决策要用的新信息，不复制顶部赢家信息（顶部常驻、底部不重复的口径不变）；手机不加。
- 打字互动气泡桌面 15 字一行：旧限宽 10em 使 15 字折成 10+5 两行，桌面放宽到 15.5em 一行读完，落位避让不变。
- 互动面板短语钮文字上下居中：旧桌面 padding 把行盒塞进钮高，文字上空 8px、下空 1px；改 flex 居中，桌面高 28px 与表情钮同高同线。
- 顶部比牌/判定药丸按文字自适应宽：旧 flex:1 与两侧间隔平分余宽，短文案也被拉到 400–540px；改 fit-content，两侧间隔独占余宽保持居中，长文案仍封顶换行。
- 桌面 7–8 人三件套收紧：实测手牌—已下药丸 11.2px、药丸—名牌 8px（≤6 人为 3.8/5px），座位舱收 6px（1600 档收 8px）至约 7.2/6px，仍比 ≤6 人宽松、呼吸感不丢；手机/iPad 不动。

## v7.4.24（2026-12-27）· 牌型与动作合并胶囊

- 自己看牌后牌型不显示修复：v7.4.22 常驻最近动作与牌型胶囊同槽轮换，动作常驻后牌型被长期挤掉。先量空间：390×844 八人手牌顶到桌心底边 72.9px，上下双槽能放；320×568 八人仅 28.9px，只容一枚约 21px 胶囊，双槽必压底池。故选占空间最小方案——合并成一枚胶囊「同花 · 跟注 40」，沿用原槽位与原高度、只横向变宽，零新增高度；无牌型时动作气泡照常，互动/已亮牌短暂占槽后合并胶囊回来。

## v7.4.23（2026-12-27）· 点更新不变修复

- 根因：GitHub Pages 给 index.html 设 HTTP 缓存 max-age=600，发版后 10 分钟内新 SW 安装时用 addAll 默认取法，把 HTTP 缓存里的旧版 index 装进新版缓存——点「刷新更新」后仍是旧版、且不再提示更新（本地模拟 Pages 缓存头完整复现：zjh-v7.4.22 缓存内是 v7.4.21 页面）。PR #91 删掉后台回源自愈后此问题暴露。
- 修复：SW 安装逐个以 cache:'reload' 绕过 HTTP 缓存取 shell 再入缓存；页面注册 SW 加 updateViaCache:'none'，更新检查不吃 HTTP 缓存。已卡在旧版的用户等本版部署后会出现更新条，点一次即切到新版。

## v7.4.22（2026-12-27）· 单机/联机菜单图标统一

- 单机与联机牌桌菜单相同选项图标统一：两模式共用同一菜单 DOM，模式切换只切行显隐；每行以 data-icon 锁定图标映射（总结算账本、主题调色盘、音效喇叭、震动振动波、语音麦克风、结束旗帜、离开门等），不再各模式一套。图标槽恒 20px，窄高/宽扁图标做光学尺寸微调，左缘与标签起点观感一致。注：此前观感不一致源于腾讯云入口仍停旧版图标，双渠道同步到同版后彻底一致。
- 下注气泡改常驻：此前 3 秒自动消失、且自己看牌后自己的气泡被抑制，没及时看就不知道上家下了多少。现全桌（含自己）常驻显示每人最近一次动作（跟注/加注/闷/看/弃+金额），到该玩家下一次行动换新或本局结束；与牌型胶囊/互动气泡同槽轮换不叠加，互动短暂盖过、消失后下注气泡回来。

## v7.4.21（2026-12-27）· 菜单末行双分隔线修复

- 牌桌右上角菜单最后一行下方两条分隔线修复：DOM 末行「离开牌桌」在单机/房主下隐藏，旧 `:last-child` 只命中隐藏行，可见末行「结束本场」的下分隔线与面板底边贴成双线。菜单分隔线改挂后续可见行顶部，首个可见行无顶线、行间仍一条、可见末行下方只剩面板边框；客人/观战隐藏「结束本场」时同理。

## v7.4.20（2026-12-27）· 战绩同步/阶梯适度加挑战/换座手牌零缩放

- 战绩不同步根因：生涯此前只记单机、联机局不累加，且首页战绩在本场有局时切本场口径与生涯混排。改全模式记账（观战不记、每局只记一次），首页战绩恒读生涯，局末即刷新称号与段位边框。
- 称号阶梯适度加挑战：0/2/6/15/35/80 胜（新手上路/初露锋芒/渐入佳境/牌桌老手/金花高手/金花王者），段位边框同步铜6/银15/金35/黑金80；胜场数据保留、按新阶梯判定。
- 换座手牌放大修复：整座克隆挂到 body 后脱离 .table[data-seats] 上下文，7–8 人小牌规则失效。克隆时逐牌冻结计算宽与重叠距，飞行全程尺寸恒定零缩放。

## v7.4.19（2026-12-27）· 称号统一生涯口径

- 首页昵称下方称号此前误用本场胜场、与我的战绩生涯称号不一致；统一改读生涯胜场，两处恒同。称号阶梯与段位边框门槛保持原样（账号数据存浏览器缓存，不加复杂挑战）。

## v7.4.18（2026-12-27）· 手机手牌与已下药丸零挤压

- 手机手牌微放大后与下方已下注药丸挤压修复：390 实测自己重叠 0.8px、他人间距只剩 1.2px，座位舱加高（他人 +4、自己 +6、7–8 人同口径）把手牌—药丸间距还回 ≥4.4px，药丸—胶囊间距不变；320 矮屏同步药丸上移。创建页分隔线按用户更新不加。

## v7.4.17（2026-12-27）· 更多设置去黑底框/联机面板同单机/手牌比例

- 更多设置选项黑色底纹底框去掉：fold-head 显式去按钮默认外观（透明底、无边无影），只留直线分隔；单机对局行与下面间隙统一（撤 wrap 上下内边距，四行间隙同为 1px 分隔线）。
- 联机右上角记录/聊天面板大小与单机一致：高度基准改单机菜单行集实高，联机多出的菜单行不再把面板撑高（房主曾 401px vs 单机 246px）。
- 手牌与名牌胶囊比例：桌面手牌组约胶囊宽 1.2 倍合适不动；手机此前 2–6 人他人约 0.99、自己约 0.82、7–8 人约 0.87/0.65 偏小，牌宽微放大一档+扇面展开，手牌组宽回到胶囊宽附近或略超。

## v7.4.16（2026-12-27）· 首页头像去光圈/编辑胶囊收窄

- 首页头像周围光圈去掉：撤金边与 3px 暗环，只留内高光与柔影；牌桌等其余头像不动。
- 编辑胶囊收窄：左右内边距 16→12px（宽约 61→53px），高仍 44px 触控达标，与左侧头像更对称；名片整宽仍与单机按钮同宽同中心，编辑页面不动。

## v7.4.15（2026-12-27）· 联机提示条治理

- 结算页座位调整去掉（换座入口保留菜单）；人数不足补 AI 入口保留。
- 联机提示条：换座只留横幅一条（旧版横幅+toast 重叠）；同类合并键扩到换座/观战/踢人/转让全类；展开堆叠 4 秒自动收起续计时，不再常驻不消失。

## v7.4.14（2026-12-26）· 更多设置四行对齐

- 更多设置单机对局此前经面板 wrap 搬入、多吃一层左右内边距，整行与其余三行（我的战绩/偏好设置/玩法速览）错位；撤 wrap 左右内边距、四行标题行内边距统一（桌面 16/手机 13）、展开区同口径补回，左边缘/行高/右箭头严丝合缝。

## v7.4.13（2026-12-26）· 结算条只报局数与我的净额/谁胜统一顶部

- 底部结算条只显示「第 N 局 · 你 ±净额」（本人赢家也报我的净胜；观战/未入局只报局数），撤 v7.4.12 余筹，赢家名/牌型/平分家数不再进结算条。
- 谁胜、比牌谁胜统一显示在牌桌顶部常驻药丸至下一局开始：决胜比牌走判定药丸，弃牌独赢/封顶摊牌/平分新增同口径顶部呈现（牌型只取本端可见口径，闷牌未亮不泄），迟到决胜也补顶部。

## v7.4.12（2026-12-26）· 右上互动面板收窄/结算条补余筹/结算页底部只留发牌承诺

- 右上角记录/聊天面板宽度收窄：手机 320→288px、iPad/小桌面 360→320px、大桌面 380→340px，右侧留白呼吸感回来。
- 底部结算条内容稍增：顶部决胜药丸常驻时补「余 X」我的余筹（顶部不报、不重复），条为第 N 局 · 余筹 · 我的净额。
- 结算页最下方只保留发牌承诺一句：删本场进度行，底部信息只剩发牌承诺验算一行。

## v7.4.11（2026-12-26）· 创建页下滑关闭/不自动弹输入法/药丸图标同款

- 创建房间页此前漏挂 sheet 下滑拖拽，顶部小横线下滑关不掉；补挂与加入/更多同口径，×/点遮罩/下滑三路共用退场动画。
- 打开编辑头像、加入房间不再自动弹系统输入法（撤销 v7.4.0 自动聚焦），点输入框/房号格再聚焦。
- 已下注药丸小图标换成结算页底池总额数字前同款 coin 线性图标。
- 更多设置重设计：顶层合并精简为单机对局 / 我的战绩（对局历史并入）/ 偏好设置（声音与反馈、外观分组）/ 玩法速览四行，命名简单合理，行高统一呼吸感。

## v7.4.10（2026-12-26）· 结算顶部根治/右上角面板间隙统一

- 结算页顶部仍被遮根因：手机端遮罩底部 88px 预留没进弹窗限高公式，高弹窗居中溢出顶进灵动岛区；限高改按遮罩内容盒实扣，小屏 #modal-mask 内边距同值覆盖，顶部完整落在安全区下方。
- 右上角记录/聊天面板与菜单面板共用 --top-panel-top（安全区+54px），距顶部边缘间隙恒等。

## v7.4.9（2026-12-26）· 删比牌跳过提示

- 删「轻点桌面跳过」提示文案及元素/样式/计数，轻点桌面跳过比牌呈现的功能保留。

## v7.4.8（2026-12-26）· 结算条去重

- 顶部决胜判定药丸常驻后，结算条删与顶部重复的赢家名/牌型/赢家净胜，只留第 N 局、我的净额（本人非赢家时）、平分家数与按钮；无顶部药丸的局（弃牌独赢等）保留全文，信息不丢。
- 决胜药丸落点时同步刷新已先出现的结算条，重复信息当场收掉。

## v7.4.7（2026-12-26）· 已亮牌三字同槽轮换

- 已亮牌提示文案精简至三个字「已亮牌」，与牌型显示胶囊共用一个槽位不同时显示：占槽期间牌型胶囊暂退（重渲染/气泡过期不提前淡回），到期淡回。
- 全桌倒计时环统一口径：自己闷牌/看牌与其他玩家同粗细（3px）同色同轨道，简洁明显，自己座位无专属差异。
- 占槽居中：水平对齐手牌中心、垂直对齐胶囊槽，不再走侧移回退，修复弹出不居中。

## v7.4.6（2026-12-26）· 决胜提示常驻/结算页避刘海

- 决胜比牌后牌桌顶部判定药丸常驻至下一局开始，不再落定即撤；新局首帧清除。
- 主屏幕 standalone 全弹窗顶部加安全区内距、高度扣上下安全区，结算页顶部不再被刘海/灵动岛挡。

## v7.4.5（2026-12-26）· 闷牌倒计时环同等明显/比牌提示去重

- 闷牌状态名牌胶囊倒计时环不明显根因：2px 淡香槟金环贴自己金线边框，满格与边框融成一片、轨道几乎不可见，看牌耗时后才显形。环带 3px、inset -4px 拉开距离、深色轨道、进度色提亮、辉光加强，闷牌/看牌同等明显。
- 点比牌后弹出费用条与操作区中央提示重复，整条删除，只留中央一行且费用并入中央提示。

## v7.4.4（2026-12-26）· 主屏幕 standalone 上下边缘根治

- 用户实测添加到主屏幕后首页上边缘截断、牌桌下边缘过大且颜色截断：根因 black-translucent + viewport-fit=cover 内容铺满含灵动岛/Home 指示条区，但首页顶部只有固定 10-12px 没加 safe-area-inset-top；操作坞底部 7px + 全额 inset-bottom 叠出 41px 空带，坞底色 --panel2 与屏底 --bg-bottom 不同色、屏渐变 72% 收平成异色硬带
- 安全区收成 --sat/--sab/--sal/--sar 四变量统一驱动：首页/等候顶部 inset+12px、底部 inset+14px，顶栏 inset+7px，操作坞底部 8px+inset×0.55（34px 指示条区收束到 26.7px，按钮仍在指示条上方）；屏渐变 100% 收束、坞背景末端收束到 --bg-bottom，上下边缘与状态栏/Home 区同色连续；手机竖屏桌宽公式扣上下安全区
- 新增 `tests/standalone-v744.test.mjs` 5 条 + check 新增一条；模拟 standalone 安全区（390/430 刘海档，inset 59/34）探针 8/8：三牌顶 117/161px 在岛下方、版本号在指示条上方、顶栏内距 66px、坞底内距 26.7px；质量门 421 项检查 + 360 条单测，`PROTO_VERSION` 保持 `v7.2.0`

## v7.4.3（2026-12-26）· 主屏幕图标透明底

- 用户定「我想要透明的」：全图标改全透明底（RGBA、四角 alpha=0），apple-touch 180 不再是不透明深绿底；maskable 同样透明底（规范允许透明，系统裁切区外由系统填充）。注：iOS 主屏幕对透明底可能自行填色，文件本身 alpha 全透明
- 再真换新文件名 `icon-180-v3.png` / `icon-192-v3.png` / `icon-512-v3.png` / `icon-maskable-512-v3.png`（iOS 按 URL 缓存图标，同名换内容删掉重加仍取旧深绿底图），-v2 旧文件删除；index.html apple-touch-icon、manifest icons、sw.js SHELL 缓存清单、`tools/make-icons.py` 全引用新名
- `tests/icon-v741.test.mjs` 改 `tests/icon-v743.test.mjs` 4 条（真解码 PNG：RGBA 全透明底四角 alpha=0、各尺寸包围盒偏移 ≤0.5px、-v3 新名引用守恒、-v2 文件与引用清零；顺带修 v7.4.2 推送漏掉的测试改名），check 的 apple-touch 指向一条同步新名；质量门 420 项检查 + 355 条单测，`PROTO_VERSION` 保持 `v7.2.0`
- 用户侧：发版后删掉旧主屏幕图标重新「添加到主屏幕」，全新文件名必得透明底新图

## v7.4.2（2026-12-26）· 主屏幕图标根治：真换新文件名

- Safari 主屏幕图标还没好（用户实测：v7.4.1 带 ?v=741 版本参数删掉重加仍偏左，「请你根治」）：?v= 查询参数被 iOS 图标缓存无视，图形本身 v7.2.6 已居中（包围盒中心偏移 0.00px）
- 根治：全图标真换新文件名 `icon-180-v2.png`（apple-touch 专用 180×180、不透明深绿底 #051a0f 与 theme-color 同色）/ `icon-192-v2.png` / `icon-512-v2.png` / `icon-maskable-512-v2.png`，旧名文件删除；index.html apple-touch-icon、manifest icons、sw.js SHELL 缓存清单、`tools/make-icons.py` 全引用新名
- `tests/icon-v741.test.mjs` 改 `tests/icon-v742.test.mjs` 4 条（真解码 PNG 量各尺寸包围盒偏移 ≤0.5px、-v2 新名引用守恒、旧名文件与引用清零），check 的 apple-touch 指向一条同步新名；质量门 420 项检查 + 355 条单测，`PROTO_VERSION` 保持 `v7.2.0`
- 用户侧：发版后删掉旧主屏幕图标重新「添加到主屏幕」，全新文件名 iOS 无旧缓存可取，必得居中新图（深绿底即新图标志）

## v7.4.1（2026-12-26）· 主屏幕图标破 iOS 缓存

- Safari 主屏幕图标仍偏左（用户实测：删掉重加仍偏左）：图形 v7.2.6 已居中——像素量测 icon-180/192/512 包围盒中心偏移均为 0.00px、质心横偏 -0.06/-0.09/-0.24px——真因是 iOS 按 URL 缓存主屏幕图标，同文件名换内容删掉重加仍取旧左偏图；且 apple-touch-icon 此前指向 icon-192.png
- 图标文件保持原名 `icon-180.png`（apple-touch 专用 180×180、不透明深绿底 #051a0f 与 theme-color 同色，iOS 透明底会填黑）/ `icon-192.png` / `icon-512.png` / `icon-maskable-512.png`，引用统一带版本查询参数 `?v=741` 破缓存；index.html apple-touch-icon、manifest icons、sw.js SHELL 缓存清单同步，`tools/make-icons.py` 派生原名文件
- 新增 `tests/icon-v741.test.mjs` 4 条（真解码 PNG 量各尺寸包围盒偏移 ≤0.5px、?v=741 引用守恒），check 新增 apple-touch ?v=741 指向一条；质量门 420 项检查 + 355 条单测，`PROTO_VERSION` 保持 `v7.2.0`
- 用户侧：发版后删掉旧主屏幕图标重新「添加到主屏幕」，带 ?v=741 的新 URL 强制取居中新图（深绿底即新图标志）

## v7.4.0（2026-12-26）· 大道至简细节收官

- 互动面板恢复原样大小（用户定：太大）：撤销 454 同高放大，内容自适应高；右上角记录/聊天面板以菜单面板高度为基准——每次打开按当刻菜单实高对齐（旧版 panelH 只增不减，菜单行数变化后对不齐）
- 结算座位调整抽屉增删后不合上（用户定：点增加/删除抽屉立马合上不合理）：重渲染记住展开态原样恢复；顶部结算文案偶不显示根因是弹窗滚动位置残留——新开回顶、刷新保位，眉题/标题不再被滚出屏外
- 换座两步清晰可辨（用户定：高级但看不清动作，应分两步）：第一步只有互换两人沿椭圆弧互换（旁人不动），停 150ms 看清换完，第二步全员沿固定椭圆路线就近最短弧平滑轮转我落底部；两步各一条五次 smootherstep，衔接无闪烁，不涉及我只有第一步
- 首页提示条避开三张牌（用户定）：首页 toast 落底部悬浮，不再压三牌/标题海报区；编辑昵称键盘弹起首页不上移——100svh 稳定高度 + preventScroll 聚焦，高度够用不让位
- 加入页大道至简（用户定）：点开同步聚焦自动弹键盘（手势链内 focus，iOS 才弹）；打开清旧错误红框不再常驻提示请输入四位房号；填满最后一位失焦收键盘、无光标/选中高亮；输错房号等提示 toast 与行内错误只留行内一个
- 新增 `tests/polish-v740.test.mjs` 9 条；质量门 419 项检查 + 351 条单测，`PROTO_VERSION` 保持 `v7.2.0`；截图 `zhajinhua-design-review/v740/`

## v7.3.9（2026-12-26）· 跳过提示亮牌槽位 + 打字限 15 字

- 比牌跳过提示移亮牌提示条槽位（用户定：别人跟我比牌时「轻点桌面跳过」遮挡我的已下注药丸，可以放到亮牌提示条的槽位）：旧桌内 `bottom:12%`（手机 9%）正压自己药丸——改 fixed + `positionNearHandToast` 按自己手牌实测锚定，与「已亮牌」提示同槽同口径，桌面/390/360/320 几何断言与药丸零重叠
- 打字互动限 15 字（用户定：文字超过一定数量发出去会显示在手牌下方而不是固定的手牌上方）：输入框 maxlength/占位/aria、发送截断 `CHAT_MAX`、房主入站校验 `isChatText`、客人接收截断四层同收至 15 字（旧版客人超长一律房主丢弃、旧房主长文客人端截断，协议版不变）；打字气泡 `topOnly` 只在手牌上方候选里横移/下贴找位，永不翻到下方/侧面
- 发送钮删小飞机图标（用户定：大道至简）：纯文字「发送」
- 新增 `tests/polish-v739.test.mjs` 5 条，旧断言同步新口径；质量门 418 项检查 + 342 条单测，`PROTO_VERSION` 保持 `v7.2.0`；截图 `zhajinhua-design-review/v739/`

## v7.3.8（2026-12-26）· 换座顶级重设计 + 大道至简三条 + 结算顶部

- 换座动画顶级重设计（用户定：还是有所欠缺）：轨迹改椭圆弧（归一化极坐标最短弧、半径插值，全员沿桌沿刚性轮转间距恒定、永不穿桌心，先过互换槽再轮转落底两步语义不变）；曲线改五次 smootherstep（起止速度加速度同为零，无顿挫）；时长按最大角行程（620ms 起、每度 3ms、封顶 1600ms，旧桌面远座 2.6s 拖沓）；互换两人径向一外一内让行 8px 过槽不撞；WAAPI 合成层驱动（72 帧采样，主线程忙也不掉帧），尺寸恒定零缩放，落位 140ms 真交叉淡化
- 我的战绩果断简化（用户定：有点复杂）：只留净胜筹码主数字 + 对局/胜率/称号三格，牌型分布/最大底池/最高连胜/进度条/重复汇总行全删，数据照常累计
- 加入页删房间密码（用户追加）：密码展开链与输入框删除，旧密码房底层校验与回房卡密码保留
- 创建页改抽屉统一（用户追加）：点创建房间先开与加入/更多设置同形态底部抽屉，房间设置展开呈现，点抽屉内创建才建房
- 更多设置按钮呼吸感（用户追加）：分段钮高 40、间距 8、行距 14，与其它选项同档
- 结算页顶部文案排版重设计（用户追加）：眉题「第N局 · 结算」+ 主标题「你赢下这一局」+ 赢家牌 + 牌型金签，层级分明不再挤一行
- 面板高度统一（用户追加）：以菜单面板高度为基准，互动盘与记录/聊天面板同高，内容纵向均布
- 删（你）后缀（用户追加）：等候名单与结算明细不再缀「（你）」，长昵称不截断（读屏 aria 保留）
- 玩法速览简化（用户追加）：六行整齐排版（牌型/下注/比牌/补码/喜钱/结算），一句话一条
- 新增 `tests/swap-stats-v738.test.mjs` 8 条，旧断言同步新口径；质量门 417 项检查 + 337 条单测，`PROTO_VERSION` 保持 `v7.2.0`；截图 `zhajinhua-design-review/v738/`

## v7.3.7（2026-12-26）· 大道至简四条 + 互动面板恢复 + 结算页重设计

- 版本更新条重设计（用户定：首页有遮挡、按专业顶级标准）：旧条顶部居中与 toast 同槽互压、压首页三牌。改底部悬浮胶囊（安全区上方、主题毛玻璃金线、滑入动画、可关闭且本次会话关掉不再亮、关闭钮 44px 热区）；牌局中落顶栏下方、toast 自动下移让位，两条永不重叠、不压操作区
- 更多设置分隔线只留直线（用户定：圆角分隔线与直线重复不好看）：fold-head 圆角内缩（14px+margin）与分组 border-top 直线叠成双线——圆角/内缩/自身底线全撤，只留一条贯通直线
- 首页删新手三步 + 海报再放大（用户定）：新手三步整块删除；三牌 76→88px（手机 68→78）、标题 5.4→6rem（手机 4.4→4.9），矮屏档同步放大一档、矮横屏不放大保一屏
- 创建删密码与常用房号（用户定：不常用直接去掉、大道至简）：房间设置只剩底注/封顶/带入/喜钱/决胜双倍，新房无密码、房号一律随机，摘要与等候参数行不再缀「无密码」；旧版恢复/转让带入的密码校验与加入密码输入保留兼容，旧密码房不崩
- 互动面板恢复原样并优化（用户追加）：撤销 v7.3.6 严丝合缝遮操作区+结算条口径与 syncInteractTray 对齐逻辑，恢复贴坞底居中悬浮托盘（宽 620、内容自适应高、表情换行居中）；优化主题毛玻璃金线、圆角 18、内距间距统一、桌面表情/短语收一档一排排完；不挤牌桌、不压自己名牌（桌面/390 几何真跑）
- 结算页重设计（用户追加：很多空间浪费）：头部标题与牌型并行、底池条收薄、明细行收高（手机单行、320 两行）、名字列不空置；座位调整整列 AI 行收成一行折叠 + AI 芯片（点开展开移除/加 AI，行为不变）——8 人桌面/390 一屏见「下一局」、零溢出，顶牌与明细牌同 33px 不变；总结算同步收紧
- 自己倒计时环同等明显（用户追加）：撤自己金线让位弱化，自己与他人同边框同辉光，当前回合靠既有光环闪动突出
- 新增 `tests/polish-v737.test.mjs` 7 条，旧断言同步新口径；质量门 416 项检查 + 329 条单测，`PROTO_VERSION` 保持 `v7.2.0`；截图 `zhajinhua-design-review/v737/`（探针 43 项全过）

## v7.3.6（2026-12-26）· 气泡贴手牌 / 换座零缩放单轨迹 / 胶囊倒计时环 / 降噪

- 气泡贴手牌（用户定：其他玩家文字气泡离手牌太远）：根因是落位打分量纲失衡——气泡与邻座名牌擦边 1-3px 的面积罚分上千，把气泡横移 83-118px。改侵入深度平方罚分、候选加密、距离按像素计价、gap 8→4、安全边 3→1px、气泡高取实高；桌面/390/360/320 × 2-8 人逐座真跑 gap 约 -4~5px、横移 ≤5px、零遮挡零出屏
- 加注圆角对称（用户定：左侧圆角右侧直角）：根因 :first/:last-child 按 DOM 算、末档隐藏时可见末钮不是末子。改 JS 按可见钮打首末类；1/2/3 钮 × 四视口四边偏差 0、缝 0
- 换座平滑克制安静零缩放（用户定：不够平滑克制、掉帧式闪烁、手牌名牌不要收缩）：删中途尺寸插值 scale 恒 1；两步位置混合的导数叠加峰值 1.4px/ms 是闪烁主源，改 p0→互换槽→落位单轨迹弧长参数化整程一条正弦缓动（先互换过槽再轮转落底、最短弧不变），时长按轨迹系数 2.1、去错峰、微弧 2px、交叉淡化 240ms、虚拟时钟上限 25ms、克隆去毛玻璃、淡化抗重渲染；桌面/390 逐帧尺寸恒定、峰值 ≤1.06px/ms、总亮度恒定、落位后 10 帧零跳变
- 互动气泡零闪烁（用户定：发送表情文字会闪烁）：根因 placed 入场动画 !important 压过 no-anim、每次重渲染重播透明度 0→1；同槽轮换取消 140ms 延迟空窗。重渲染逐帧透明度恒 1、位置零跳
- 比牌零位移（用户定：点比牌他人手牌上跳）：根因可选座整座 translateY(-5px)；改只亮名牌，四视口点击前后手牌零位移
- 通知条降噪（用户定：很乱很吵）：同类合并（加入/离开/重连/换座/语音/网络）、总量上限 5→3、同屏只露 2 条、时长 2600→2200ms 封顶 3200、去弹簧缩放弱阴影；顶部居中不变
- 结算条去黑底（用户定：始终黑色底纹是否好看）：改三主题协调渐变+金色柔光+金线，绿/蓝/红逐主题截图核对
- 互动面板严丝合缝（用户定：遮住下方操作区和结算条）：外框实测对齐提示行+操作按钮+结算条可见并集，打开/结算条在场/缩放重渲染自动重贴；四视口四边偏差 0、零挤桌不压自己名牌
- 菜单图标查重（用户定：转观战与牌桌主题图标一样）：主题改调色盘、震动改振动波、踢出改人形×、结束本场改旗帜、离开改门，全菜单 12 项互不重复，check/单测防重复
- 倒计时环绕名牌胶囊（用户批准）：头像光环去掉，2px 细环贴胶囊外沿走进度（金→橙→红、最后 10 秒呼吸）；自己回合金线边框让位不叠两圈，他人回合旧 2px 外圈同步撤；桌面/手机他人与自己两态几何零位移截图核对
- 结算顶部手牌同尺寸（用户定：手机结算页上方手牌太小、跟下面一样大才协调）：顶部赢家牌统一 33px 与下方明细牌严格同宽高，390/360/320 几何断言不溢出
- 新增 `tests/polish-v736.test.mjs` 13 条，旧断言同步新口径；质量门 416 项检查 + 321 条单测，`PROTO_VERSION` 保持 `v7.2.0`；截图 `zhajinhua-design-review/v736/`（探针 84 项全过）

## v7.3.5（2026-12-26）· 全面响应式收官 + 质感

- 全面响应式（用户定：完美适配手机竖屏、iPad 横屏和竖屏、电脑横屏、各种人数、所有可能性，元素间距协调统一、不浪费空间同时保持呼吸感、简洁优雅高级；慢慢仔细来不要着急）：11 视口（手机竖 320/360/390/430、iPad 竖 768/820 横 1024/1180、电脑 1280/1440/1920）× 2-8 人 × 首页/等候/牌局/菜单/互动/加注/聊天/结算逐格几何真跑（座位三件套单元零重叠零溢出、对称、桌体占比），代表格截图矩阵 `zhajinhua-design-review/v735/`。矩阵发现此前缺档并补齐：iPad 横屏 901-1279 牌桌封顶 920 两侧空置 → 按高度预算放宽 1.62 宽高比（1024 档桌宽 873→943、1180 档 920→1027）；iPad 竖屏首页列 380→440、桌心 250→300、底池放大一档与 40px 手牌同量级；大手机首页列 380→402 与海报标题对齐；大桌面首页列/等候列放宽。统一间距体系 `--sp-*`（4/8/12/16/24）驱动桌外留白，各档只换档位不换体系；座位坐标/图层/620 等宽口径不动。320 档气泡曾盖「单注」二字：底池障碍内容列放宽（.36→.28）+ 单注行实测矩形入障碍集
- 质感（用户追加：清晰度、细腻质感、数字底纹消失、精美绝伦）：毡面/牌桌/首页/牌面的 45° 编织底纹全部撤除，数字与文字只落在干净的径向光影渐变上，高分屏无摩尔纹噪点；细腻感由多层柔光/内阴影/金线承担，牌背菱格为图案本体保留；文字抗锯齿全开，图标牌面全矢量与 CSS 渐变任意 DPR 锐利。DPR3 放大截图核对底池/名牌/牌面数字干净锐利（zoom-*-dpr3）
- 新增 `tests/responsive-v735.test.mjs` 7 条；质量门 415 项检查 + 308 条单测，`PROTO_VERSION` 保持 `v7.2.0`

## v7.3.4（2026-12-26）· 图层秩序 / 换座丝滑 / 整体单元布局 / 加注删取消

- 图层秩序（用户定：菜单面板应该在最上层，筹码飞入飞回覆盖到菜单上面）：根因是飞筹 z170/道具 z175 是 body 层 fixed，而菜单被封在顶栏 z40 层叠上下文里。统一分层：动画层 z34-36（飞筹/粒子/金尘/道具/金辉/换座克隆）< 操作坞 z55（含互动盘/加注）< 顶栏 z60（含菜单）< 语音 z80 < 记录面板 z90 < 弹窗 z150+ < toast z200 < 横屏遮罩 z400；菜单打开时飞筹/粒子/道具/克隆压菜单中心截图核对均在菜单之下
- 换座更克制平滑丝滑零闪烁（用户定：动作更克制平滑、现在还有闪烁）：时长按实际飞行距离定（峰值速度恒定口径，桌面远座互换不再单帧跳 80px+）、两步重叠 60ms 正弦混合衔接（旧版第一步速度归零停一拍再出发的顿挫消除）、错峰 10→6ms、微弧 12→5px、真实时钟替虚拟时钟追赶、落位末 180ms 真交叉淡化（真座透明度与克隆互补同步、总亮度恒定，替 v7.3.3 真座先全显克隆再淡出的双影）；桌面 1280/手机 390 逐帧含完成帧+后 10 帧零跳变
- 2-8 人整体单元布局（用户定：手牌+已下药丸+名牌当作一个整体布局，任何人数都按三件套，且不能失去美观和对称）：竖屏坐标按三件套包围盒+气泡槽重排（8 人侧排 46/下排 75 行距均分、7 人上排 15.5/侧排 43.5/下排 72.5、≤6 人侧座外移、自己统一 y84），左右镜像对称（坐标与 320 贴边内收均等量）；≤6 人 360/320 档单元收一档，320 档 7-8 人单元高 82；气泡落位障碍改邻座整单元+底池内容列、3px 安全边、候选加密。390/360/320 × 2-8 人逐人数几何真跑：单元零重叠、气泡零遮挡、镜像对称误差 ≤1px，390 逐人数截图核对
- 加注删取消按钮（用户定：点空白处就是关闭）：删「取消」钮与监听，三档位零缝铺满整个操作区严丝合缝，点空白/Esc/再点加注关闭保留，几何+行为探针核对
- 新增 `tests/polish-v734.test.mjs` 7 条，旧断言（错峰/时长/淡化/坐标/版本号）同步新口径；质量门 414 项检查 + 301 条单测，`PROTO_VERSION` 保持 `v7.2.0`；截图 `zhajinhua-design-review/v734/`

## v7.3.3（2026-12-26）· 换座落位 / 加注严丝合缝 / 气泡零遮挡 / 首页边缘

- 换座完成瞬间闪烁（用户定：换完之后还是有一瞬间闪烁）：根因是克隆带旧座位尺寸类（.me 牌面/名牌尺寸与目标座不同），旧版逐个摘克隆+显真座、牌面字形同帧跳变且各飞行错峰落位参差。改全员同一时钟跑到终点等齐，末 110ms 真座位先显形、克隆在其上交叉淡出，摘除时同位同貌；桌面 1280/手机 390 逐帧采样含完成帧+后 10 帧零跳变
- 加注胶囊严丝合缝（用户定：没有严丝合缝覆盖整个操作区）：内钮 gap 6px 缝里透出坞底色是主因，改零缝平铺（首末钮 14px 圆角、中间方角、1px 内描边分隔不占宽），外框改取按钮并集分数像素边界直算；桌面 1280/手机 390/360 几何断言外框与并集四边偏差 0、内钮缝隙 0
- 八人气泡遮挡（用户定：互动表情文字被上面玩家名牌遮住一点，间距可再缩小）：手牌/药丸/名牌间隙再收（舱高 100/104→97/101、320 档 92/98→90/96），8 人坐标纵向再拉开给气泡槽让位（上排 17.5/侧排 48.5/下排 73.5），气泡落位改障碍感知（上方重叠先同侧横移/下贴微调、找不到才翻侧，自己名牌入障碍集），带气泡座位抬层；另修 placed 定位被 pos 位置类平移/入场动画压过把 320 气泡顶出屏左。390/360/320 八人逐座发气泡几何零遮挡零出屏
- 首页上下边缘颜色截断（用户定请修复）：theme-color/manifest 旧 #0d5c38 亮绿与深色背景顶色之间一条硬带，改与 --bg-top 同值（绿 #051a0f/蓝 #061626/红 #1d080a，manifest background 同步 --bg-bottom）；首页背景上下渐隐到纯色、氛围光层上下 mask 渐隐，顶行/底行像素与主题色同值连续
- 新增 `tests/polish-v733.test.mjs` 6 条，旧断言（气泡障碍/加注缝隙/theme-color/8 人坐标）同步新口径；质量门 414 项检查 + 294 条单测，`PROTO_VERSION` 保持 `v7.2.0`；截图 `zhajinhua-design-review/v733/`

## v7.3.2（2026-12-26）· 竖屏 8 人呼吸 / 换座克制 / 互动面板悬浮

- 竖屏 8 人继续改进（用户定：零遮挡有进步但还有改进空间）：7-8 人座位舱高 96/100→100/104px（320 档 88/94→92/98），手牌-药丸-名牌间隙 3→约 5px，8 人坐标纵向拉开、上排内座外移（x 16.5/83.5），320 桌心收窄 94px、两侧名牌内移不压桌心不贴边；390/360/320 八人几何真跑零遮挡零溢出、最小间隙 5px
- 换座动画克制零闪烁（用户定：动画对了但没有克制和零闪烁）：两步时长 480+≤700→300+≤560ms、错峰 25→10ms，绕桌心大弧改弦线平滑移动+12px 微弧，缓动 cubic（峰值速度 3×均速显跳）改正弦（1.57×），虚拟时钟上限 17→34ms 掉帧不拖长；桌面 1280/手机 390 逐帧采样覆盖恒等、透明度恒定、总时长 ≤950ms、速度 <4px/ms 无跳变
- 互动面板悬浮不挤桌（用户定：点开互动面板会把牌桌挤上移）：删 v7.3.0 牌桌上移 58px，面板改贴操作坞底悬浮覆盖操作区 + 半透明毛玻璃，自己名牌完整露出；几何断言打开前后牌桌 boundingBox 零位移
- 新增 `tests/polish-v732.test.mjs` 5 条；质量门 414 项检查 + 288 条单测，`PROTO_VERSION` 保持 `v7.2.0`；截图 `zhajinhua-design-review/v732/`

## v7.3.1（2026-12-26）· 手机竖屏定版 + 首页海报感

- 手机禁用横屏（用户定：手机直接禁用横屏，因为不现实）：复活横屏遮罩「请竖屏游玩」+ 旋转图标，判定口径 = landscape + 高 ≤520px + 宽 ≤1024px + 粗指针（触屏），桌面窄窗（细指针）与平板横屏（高 >520px）不误伤，转回竖屏自动消失；`manifest.webmanifest` orientation 本就是 `portrait`（PWA 装机锁竖屏），核对无误
- 手机竖屏 8 人遮挡（用户定：手牌/已下筹码药丸/名牌胶囊间距过大）：7-8 人座位舱高他人 104→96px、自己 112→100px，三者间隙由 6.8+8 / 8+8px 收紧到 3.8+3 / 4+3px（刚好不挤）；名牌收一档、两侧座位外移（x 15→13.5）、桌心托盘收窄（132/112px），名牌不压底池；320 档再收一档（舱 88/94、牌 25/28、名牌 30 高、桌心 100 宽、间隙 3+3px）。390/360/320 八人（5 字昵称+12.3万+药丸全显）几何真跑：座位舱/手牌/药丸/名牌/底池可见元素两两零重叠、零溢出；≤6 人不动
- 换座动画从简零闪烁（用户定：怎么近怎么转，不用非得逆时针）：两步逻辑保留（先互换、再全员轮转我落底部），两步都走最短弧（角差归一 (-π,π]，可顺可逆按角距近者），第二步时长按实际格数 effK=min(k,n-k)；旧「恒逆时针」口径删除。桌面 1280/手机 390 逐帧采样（换到对侧近座/远座/旁人互换）：覆盖恒 8 无空白无重影、透明度/滤镜恒定、无跳变、结束无残留，第二步方向按近者（k=6 顺转约 +94°、k=2 逆转约 -94°）
- 首页海报感（用户定：三张牌和「炸金花」占比略小）：三牌与标题分档放大——桌面牌宽 48→66px（1280×800）/标题 60.8→73.6px，手机 390 牌宽 48→68px/标题 53.6→70.4px，360/320 牌宽 36→50px/标题 40.8→54.4px，间距收紧留白；按钮区尺寸行距不动，桌面+390/360/320 按钮与版本号均一屏内、无横向溢出
- 新增 `tests/portrait-poster-v731.test.mjs` 6 条，旧断言「逆时针」口径同步为最短弧；质量门 414 项检查 + 283 条单测，`PROTO_VERSION` 保持 `v7.2.0`；截图 `zhajinhua-design-review/v731/`

## v7.3.0（2026-12-26）· 审计清单一版收完

- 2026-12-26 夜审计 9 条按建议方案一版收完（用户批准）：①横屏首页压缩标题区（logo/标题/行距收一档），主入口一屏内 + 纵向可滚动兜底，首开身份表单展开也滚得到底；②横屏 7–8 人「单注·圈数」移顶栏房号旁、桌心只留底池（筹码堆同隐），座位坐标纵向拉开+座位舱/手牌/名牌收一档，844×390 八人座位舱零重叠、底池不被自己手牌遮；③热区透明外扩到 44px 视觉不变（toast × 22→44、等候移除 × 26→44、结算条钮 40→44，顶栏/互动/表情/短语/页签口径明示）；④320 档 7–8 人两侧座位内收 6px、名牌向桌心收，庄家徽完整不裁；⑤互动托盘打开牌桌整体上移 58px，自己名牌完整露出，收起平滑回位；⑥结算弹窗打开时结算条收起（保坞高），关弹窗自动回来；⑦聊天空状态文案收短、面板按内容收缩（390 宽高 87.5px）；⑧README 三处漂移修正（名牌胶囊去旧版本号、动态图标删已删的发送纸飞机、热区口径写实）；⑨菜单「换座位」改双向箭头、「结束本场」改出口门图标，未用旗帜图标删除
- 几何真跑探针 18/18（横屏 844×390 首页两态/八人、手机 390 托盘/聊天/菜单/结算、320 八人、桌面 1280 回归），截图 `zhajinhua-design-review/v730/`
- 新增 `tests/audit-v730.test.mjs` 9 条；质量门 413 项检查 + 277 条单测，`PROTO_VERSION` 保持 `v7.2.0`

## v7.2.9（2026-12-26）· 换座两步逻辑

- 换座动画按用户定版两步重做（v7.2.7 全员轮转幅度夸张）：第一步我与目标玩家整座互换（换空位：我移到空位、中间玩家顺势填格，480ms 最短弧）；第二步全部玩家整座依次平滑逆时针旋转，直到我落到最下方、其余依次落位（错峰 25ms、时长 340+k×80 封顶 700ms）。这正是锚点视角的真实过程：第一步后每人屏幕槽位 disp1 = 新座相对旧锚点，第二步全员 disp 同减 k（k = 我第一步 disp1）即最终槽位。换座不涉及我时 k=0、只有第一步、旁人完全不动。两步同一 rAF 时钟连续求值衔接无跳变，零闪烁口径保留（克隆冻结/落位摘当前座/虚拟时钟），减弱动效直接落位。桌面 1280/手机 390 逐帧采样（互换/换空位/旁人互换，含飞行中途重渲染）：覆盖恒等无空白无重影、透明度/滤镜恒定、旁人互换 ghost 恒 2
- 新增 `tests/swap-simple-v729.test.mjs` 5 条；质量门 412 项检查 + 268 条单测，`PROTO_VERSION` 保持 `v7.2.0`

## v7.2.8（2026-12-26）· 加注胶囊刚好覆盖操作区四按钮

- 加注胶囊贴合（用户实测：点击加注弹出的胶囊略大，应该刚好覆盖操作区四个按钮即可，内中具体加注按钮自适应宽度铺满）：旧版胶囊定宽 620px、高 56px+内边距，而四按钮实际并集桌面约 546×44、手机同高，被外扩一圈。改由 `syncRaiseCapsule` 按操作区按钮布局盒并集实测定位——胶囊同宽同高同位刚好覆盖（3 钮时覆盖三钮并集、窗口/视口缩放时开着重对齐）；量测用 offset 布局盒不用视觉盒，避开加注钮按压回弹 transform 导致的量小一圈。胶囊零内边距、边框改内阴影描边不占布局，三档+取消内钮 flex 等宽铺满、间距与操作按钮同为 6px、热区恒 44px；入场动画去掉旧的 translateX(-50%)（定位已是实测 left，旧动画会横跳），减弱动效不播。桌面 1280/手机 390/360/320 几何实测胶囊与四按钮区 boundingBox 对齐、内钮铺满无空隙。追加（用户：除了点最右侧取消，点空白处也能关闭）：胶囊打开时点胶囊外任意处关闭、Esc 同关闭，点档位正常加注、点加注钮走 toggle 不误关
- 新增 `tests/raise-capsule-v728.test.mjs` 5 条；质量门 411 项检查 + 263 条单测，`PROTO_VERSION` 保持 `v7.2.0`

## v7.2.7（2026-12-26）· 换座全员依次逆时针旋转 + 首页胶囊实际放大

- 换座全员轮转（用户实测：每个玩家都要依次平滑逆时针旋转移动，而不是只动两家、其他的闪烁直接变化）：根因是座位屏幕位置按视角锚点排（disp = seatIdx - anchor），换座涉及本人时锚点变化，未换座者屏幕位置其实也整体轮转了一格，旧版只给他们小幅探身、落位瞬间跳到新位置。改按屏幕位移判定：位置变了的（换座两家 + 锚点轮转波及的其余玩家）整座沿桌边弧线逆时针旋转到新位置；位置没变的（本人恒在底部、换座与本人无关时的旁观座位）整座逆时针滑一格再平滑回位参与轮转波浪。没有一家原地闪烁直变；换空位同理全员轮转，逐帧采样覆盖恒等、位移连续
- 首页胶囊实际放大（用户实测编辑头像胶囊明显比单机对局按钮小一点）：v7.2.5 光学补偿不够，胶囊实际高度主档 +4px（桌面 60 / 手机 58，单机 56/54），宽度与单机完全一致，内元素（头像/编辑胶囊/回房卡 ×）42→44px，行距呼吸不变
- 新增 `tests/swap-rotate-all-v727.test.mjs` 4 条；质量门 410 项检查 + 258 条单测，`PROTO_VERSION` 保持 `v7.2.0`

## v7.2.6（2026-12-25）· 换座平滑依次旋转零闪烁 + App 图标居中

- 换座轮转闪烁根因逐个修（用户实测：动画还是不完美，要平滑依次旋转、不要闪烁）：① 克隆体金色光晕滤镜起飞瞬间整座发光、落位瞬间消失——去滤镜，克隆与原座同貌起飞；② 克隆重插入 DOM 重播 deal-in/turn-in/win-bounce 等入场动画——克隆子树动画/过渡全冻结、剥瞬时动画类与重复 id；③ WAAPI 10 段线性关键帧段界速度跳变——改 rAF 统一时钟逐帧连续函数求值（easeInOutCubic），全员同一时长、错峰均匀 45ms、时长随最长弧长（峰值速度恒定口径，长弧不鞭打）；④ 飞行中途重渲染换掉座位元素，落位只摘旧元素 swap-hidden、新座位继续隐藏到下一轮渲染（空白闪）——落位摘当前 DOM 座位并移出隐藏集合，后续重渲染不把已落位座再隐藏；⑤ 掉帧时按真实时间跳格——虚拟时钟单帧最多推进 17ms，掉帧略放慢不瞬移；⑥ 减弱动效旧版目标隐藏+克隆淡入先空一拍——改直接落位。上一轮未完又来一轮先瞬间清理不叠层。桌面 1280/手机 390 逐帧采样（互换+换空位，含飞行中途重渲染）：可见座+克隆覆盖恒等人数（无空白无重影）、透明度/滤镜全程恒定、缩放相邻帧差 ≤0.0016、依次错峰出发、结束无残留
- App 图标居中（用户追加：图标好像没有居中）：量测属实——红桃图形包围盒中心偏左，512 母版偏移 (-25.5,-0.5)px、192 偏移 (-10.5,-1)、maskable (-20,-1)、favicon (-3.5,+2)。按 alpha 包围盒居中修正母版（右移 25px），重新派生 192/180/maskable（76% 安全边）与 64px favicon 并同步 index.html；修正后各尺寸包围盒中心与画布中心偏差 ≤0.5px。`tools/make-icons.py` 重写为居中+派生脚本（旧脚本生成的是另一套绿底白牌画面、与现行红桃图标不一致），`icon.svg` 同步为居中红桃源图。首页标题三牌量测桌面/手机中心与标题/视口中心完全重合，无需改

## v7.2.5（2026-12-25）· 房间打磨二：移除 AI 全路径 / 整座轮转 / 菜单去分组线 / 首页胶囊光学补偿

- 移除 AI 只剩自己卡住深挖全路径（用户实测还没完全修复好）：此前漏掉的主路径是赢家 AI 在末座被移除——移除只挪 winner/dealer/turn 且 winner===被移除座位不处理，winner 越界后结算弹窗/结算条静默吞掉、座位调整行还是旧的。修：移除走与换座同一 `remapEngineIndices` 全量重映射（myIdx/potResults/commits 一并），赢家本人被移除置 winner=-1，结算条/弹窗走「本局结束」兜底照常呈现、座位行即时刷新，客人端同步兜底。连带修四条：① 点「下一局」进人数不足弹窗→回座位调整→关弹窗后结算条不回来（resultStripHand 已被清），改结算期关弹窗恒回条；② 自己筹码不够底注时「补 AI 并开局」仍人数不足死循环，出路动态给「补码并补 AI 开局」；③ 座位已满补 AI 静默无效，按钮禁用明示；④ 单机人数不足补 AI 此前限房主静默无效，单机同样可补、出路文案改「回结算页」。AI 补码次数用完不再计入可入局人数。等候区/补 AI 后再移除/结束本场重开逐条真跑无卡死
- 换座整座轮转（用户：只动名牌不动手牌，不够形象、看起来乱）：整座克隆（手牌+已下药丸+名牌+牌型签，气泡/关注签摘掉）绕桌心逆时针依次轮转，目标座整座隐藏防重影，终点缩放对齐目标座尺寸平滑落位；节奏收敛整齐——全员同一时长 880ms（此前换座者 950/未换座者 640 各走各的）、错峰 80→40ms、微放大上限 0.09→0.04，未换座者整座小幅探身同拍参与；换空位整座同播，全桌同看，减弱动效淡入降级
- 菜单去分组分割线（用户：排序很好，但每行已有分割线）：删三条 gm-sep 与其 CSS，排序与危险项标红不变
- 首页胶囊光学补偿（用户实测编辑头像胶囊看着比单机对局矮一点）：几何实测两者完全等宽等高（桌面 380×56、手机 390 档 362×54、360 档 332×54、320 档 292×54），显矮是视觉因素——胶囊深色半透明+弱边框融进背景，金按钮实心+强辉光显大。不动几何：胶囊边框提亮、底色提一档、外影加深，内元素（头像/编辑胶囊/回房卡 ×）40→42px 撑满高度，看起来与单机按钮同档
- 新增 `tests/room-polish-v725.test.mjs` 6 条；质量门 408 项检查 + 249 条单测，`PROTO_VERSION` 保持 `v7.2.0`

## v7.2.4（2026-12-25）· 房间打磨六条

- 7-8 人空间重分配（用户实测手牌/已下药丸/名牌间隙过小甚至挤压、名牌胶囊内空间过大）：根因是 v7.2.3 给 7/8 人名牌定宽 152/180px 盖过 max-content 贴合撑出内空，座位舱高与药丸位置又没留够纵向槽（桌面手牌下沿与药丸上沿重叠约 7px）。名牌回 max-content 贴合、内边距/头像/字号收一档（桌面宽约 99px、手机约 84px），座位舱加高、手牌收一档，省出的空间给三者间隙：桌面手牌-药丸 11.2px、药丸-名牌 8px，手机 6.8px/8px；桌面 1280 7/8 人 + 手机 390/360 8 人几何实测可见零重叠、零溢出，≤6 人不动
- 修人数不足卡死（用户实测：结算后移除 AI 至只剩自己，点开局提示人数不足后卡住）：根因是先关结算弹窗再判人数，失败只剩一句 toast、座位调整入口全没。改先判可入局人数再关弹窗；不足时出路弹窗「补 AI 并开局 / 回座位调整 / 结束本场」，座位调整区只剩一人时标题明示；真跑移除 AI 至 1 人→弹窗→补 AI 开局成功
- 换座动画重设计（用户：不够形象生动，要所有玩家逆时针依次轮转，换到空位几乎没感觉）：全员名牌绕桌心沿桌边弧线逆时针轮转，从换座者起依次错峰 80ms 出发（950ms），未换座者逆时针探身参与波浪；换到空位中间玩家各顺移一座同样沿弧依次轮转；全桌同看，减弱动效淡入降级
- 删除暂离托管（用户：没人用）：菜单入口/「托」徽章/房主代打逻辑全删；`PROTO_VERSION` 保持 v7.2.0，旧端发 away/back 请求房主直接忽略不报错
- 牌桌右上角菜单合理排序：房间动作（换座位/申请入座/转观战/查看总结算）→ 偏好设置（牌桌主题/音效/震动/语音）→ 房主管理（转让房主/踢出玩家）→ 危险区（结束本场/离开牌桌）分隔线隔离、危险项标红垫底
- 删除创建房间/等候页换座位（用户追加：设计不合理）：等候页入口与选座交互全删，房主校验等候区换座请求直接拒绝；牌局局间换座保留
- 新增 `tests/room-polish-v724.test.mjs` 6 条；质量门 407 项检查 + 243 条单测

## v7.2.3（2026-12-25）· 换座动画 + 7-8 人牌桌去挤 + 精选动效三件

- 用户希望换座位和换到空位有个形象的动画：房主执行换座前广播座位映射（旧座→新座），各端先在旧画面抓名牌位置，新状态渲染后名牌克隆体沿弧线飞向新座（约 620ms 缓动、中点抬升微放大、金色光晕克制点缀）——真人互换两牌对飞分走上下两道不相撞，换 AI 座对调，换到空位滑向新座、其余座位顺移一并滑；等候区座位条同样飞行，全桌（含观战）同看
- 纯呈现不阻塞操作：克隆体 `pointer-events:none`、布局零挤压、落位精确；飞行期间原名牌隐藏防重影（重渲染亦隐藏），结束与兜底定时双清理；系统减弱动效时降级为新座原地淡入
- 用户追加：人数超过 6 人时电脑/手机牌桌都挤。7-8 人座位沿椭圆拉开（桌面/手机/横屏坐标）、座位舱/手牌/名牌收一档（桌面舱 176×158→140×130、牌 58→46、名牌 188→152；手机舱 100×100→94×96、牌 32→30），两侧纵向错层、桌心底池不被遮，≤6 人不动。几何实测桌面 1280/1440 + 手机 390/360 的 7/8 人座位舱/名牌/可见元素两两重叠全 0、零横向溢出
- 用户选定揉精选三件（手法源自 X @halfxai 动效库清单，零依赖手写同款、不装库）：① 赢局撒花——只有自己赢局结算时克制金屑自自己座位散开约 1.2s（28 粒），顺金/豹子更盛（56 粒、约 1.45s），粒子层在操作坞之下且落点钳在坞顶之上不遮结算条，`pointer-events:none`，按局号去重，减弱动效不播；② 流光边框——轮到自己行动时跟注主按钮一道克制金色流光沿边框滑过、操作坞顶线微光，别人回合完全静止；③ 果冻按压——主要按钮按下微压 squash（横纵不等比），松开弹簧过冲回弹，只动 transform 不影响布局/热区，减弱动效整段关闭
- 新增 `tests/seat-swap-anim-v723.test.mjs` 7 条 + `tests/motion-trio-v723.test.mjs` 5 条；质量门 406 项检查 + 237 条单测，`PROTO_VERSION` 保持 `v7.2.0`（新增 `swap-anim` 事件为既有 ROOM_EVT 新 kind，旧版客人忽略未知 kind 不混桌口径不变）

## v7.2.2（2026-12-25）· 首页大按钮统一 + 呼吸感

- 用户实测：恢复房间大按钮与上方按钮间隙过小、希望首页大按钮（包括编辑头像的胶囊）大小统一、要有呼吸感。根因定位：恢复面板只有 `margin-bottom` 没有 `margin-top`，与单机对局 0 间距贴死；回房卡 66px 高与主按钮 56/54px 不齐；创建/加入/更多设置三按钮仅 42px；各行间距 10/12/14/16 混杂
- 一套令牌管全部首页大按钮：同列宽 380（名片/单机/回房卡/恢复面板/提示行/三按钮/新手三步同宽同左右缘、居中对称）；主档高 56px（手机 54px，头像名片胶囊/单机对局/回到房间卡等高）；次档高 48px（创建/加入/更多设置、恢复房间/丢弃等高且恢复/丢弃等宽）；内胶囊高 40px（编辑胶囊/头像/回房卡 × 同高）；行距 16px（手机 14px，每行之间与三按钮列距同值，留足呼吸不贴紧）；圆角统一 18px
- 回房卡/恢复面板出现时淡入上浮；点 × 关闭先平滑收起（240ms，下方内容随之上移）再清除入口，减弱动效直接清除，不硬跳
- 桌面 1280 + 手机 390/360/320 三态（回房卡/恢复面板/无卡）几何实测：各档宽高/行距逐项全等、零横向溢出；恢复面板态矮屏需滚动（改前亦然，面板说明文字长）
- 新增 `tests/home-buttons-v722.test.mjs` 5 条（令牌口径/主档等宽等高/内胶囊同高/次档与行距/平滑收起与协议不变）；质量门 405 项检查 + 225 条单测，`PROTO_VERSION` 保持 `v7.2.0`

## v7.2.1（2026-12-25）· 换座三修（回房卡可关闭/选座取消/承诺验算异常）

- 首页回房卡片明确可关闭：显眼 × 关闭钮（40px），点关即清入口不再出现；修 `.room-card` 的 `display:flex` 盖过 `hidden` 导致关掉仍常驻首页的根因（`[hidden]` 强制 `display:none`）
- 首页创建房间/加入房间/更多设置三按钮等宽等高（网格三等分拉伸，桌面+手机宽高全等）
- 选座态点空白处/Esc 取消选座（手机点按+桌面点击，座位/菜单/横幅不误取消）；换座规则不变：空位/AI 自由换、真人请求同意
- 修换座后报红字「发牌承诺验算异常」：`commits/commitSalts` 是按座位下标键的对象而非数组，换座下标重映射的 `permute` 只处理数组、对象被原样跳过，承诺仍挂旧座位。现对象同样迁移，`anchor`/喜钱/恩怨/派彩下标一并重映射；真人互换/换空位/房主换 AI 座/连续换座多局验算全过
- 新增 `tests/seat-swap-v721.test.mjs` 5 条（重映射真跑 + 关闭/取消接线）；双上下文真跑 14 项全过；质量门 404 项检查 + 220 条单测，`PROTO_VERSION` 保持 `v7.2.0`

## v7.2.0（2026-12-25）· 联机功能包（换座/托管/观战互转/踢人/回房入口）

- 牌局右上角菜单加常用设置：牌桌主题（轮换经典绿/午夜蓝/绛红）、震动开关，与更多设置同源 Prefs、状态双向同步；音效行原有。菜单限高滚动，不遮桌
- 换座位（仅局间/等候区，局中禁用并提示）：菜单点「换座位」进入选座态点目标座位——空位与 AI 座自由换（菜单再点「换到空位」去空位），真人座发请求、对方弹窗同意/拒绝、15 秒超时自动拒绝；房主权威执行并修正 dealer/winner/turn/比牌/承诺/结算下标，全桌 toast 同步，客人座位号随 ROOM_EVT/STATE 纠正。房主也可换座（不再恒居首位，等候名单房主标按 id 判定）
- 离开房间首页保留入口：客人主动离开存回房卡片（房号/房主/人数，3 小时有效）且不轮换身份 token，首页「回到房间 XXXX」一键重连回原座（观战离开回观战席）；卡片可手动关闭，房间已解散时点击自动清除入口；被踢/散场不留卡
- 暂离托管：菜单点「暂离托管」，座位挂「托」徽章全桌可见，房主端 AI 保守代打（不加注/不比牌/不补码借码，跟得起跟、跟不起弃）；点「回来接管」或本人任意行动即接管清托管
- 观战申请入座：观战者局间菜单申请，房主弹窗批准/拒绝；批准后入座带初始筹码（转观战者按保留筹码恢复），满员/局中申请明确拒绝
- 入座转观战（与观战入座对称）：局间立即转、局中先弃牌本局结束生效；座位释放可被他人入座，筹码/总买入/补码次数保留、再入座恢复；房主转观战需先转让房主（自动打开转让选择并提示）
- 房主踢人：菜单「踢出玩家」选人确认（在座真人+观战者，等候区座位条 × 亦可）；局中先弃牌、局末移除座位；被踢者提示后回首页且不留回房卡，按稳定 token 本房封禁、换连接也不能再入
- 协议升版 `PROTO_VERSION v6.9.5 → v7.2.0`：新增 ROOM_REQ（客人→房主）/ROOM_EVT（房主→客人），房主按连接 peer id 认座校验，伪造他人换座/托管/转观战一律无效，踢人只有房主本地入口；旧版客人握手即被拒并提示刷新（既有 version 路径），不混桌
- 新增 `tests/room-features-v720.test.mjs` 6 条（换座合法性/托管封顶/卡片有效期真跑 + 协议登记/房主权威/七功能接线）；三浏览器上下文真跑全流程（换座同意拒绝、观战入座、转观战筹码保留恢复、离开回房、托管代打接管、局中禁换、踢人封禁）全过；质量门 403 项检查 + 215 条单测

## v7.1.7（2026-12-25）· 房主转让后客人面板被同步收起修复

- 用户真机联机实测：房主转让后原房主变客人，点开互动面板/右上角菜单马上自动收起，来不及点表情。根因：客人每秒收到房主 STATE 同步都会 `showScreen('screen-game')`，而 `showScreen` 同屏时仍无条件收起互动盘与顶栏菜单（房主端不走这条同步路径，所以当房主时一切正常；任何客人端都有此问题，转让只是第一次以客人身份玩）。修复：同屏 `showScreen` 整段无操作，真切屏才收起临时浮层
- 同类审计：记录/聊天面板此前真切屏也不收起，现与互动盘/菜单同口径真切屏收起；三个入口 `aria-expanded` 真切屏一并复位（此前菜单被同步关掉时 aria 残留展开态）；聊天输入内容在同步期间不丢，结算/总结算在 ended 阶段不被 STATE 关闭
- 新增 `tests/host-transfer-v717.test.mjs` 3 条（同屏同步不收面板/真切屏收起复位/STATE 路径与协议不变）；质量门 402 项检查 + 209 条单测，`PROTO_VERSION` 保持 `v6.9.5`（无协议变更）

## v7.1.6（2026-12-25）· 首页两行 / 底池常显 / 药丸静态图标

- 首页改回原来两行形式（用户定）：头像编辑胶囊一行、单机对局按钮一行，两者等宽（同 380 上限）等高（桌面 56px、手机 54px）、上下左右对称，间距 12/10px；次行三按钮同宽对齐，5 字昵称完整显示；新用户表单展开时表单同宽、主按钮在其下一行
- 决胜/普通结算后底池不变小且常显（用户定：取消 v7.1.5 淡出消失）：筹码飞完后底池标签+数字+筹码列保持原尺寸原位显示最终底池，数字金光收束动画定格（微缩放 1→1.025→1 + 金辉缓升缓落 0.95s），结算期间一直可见、下一局开始再重置；减弱动效关动画
- 已下药丸图标改静态极简筹码（用户定：简单好看、不要变化的）：一枚深红筹码面 + 金色虚线齿边 + 内金环 + 中心金菱，与整体金/深色语言一致，全金额同款同尺寸（手机 14px/桌面 16px/横屏 13px），删除随金额变色叠片与 pop
- 其余 v7.1.5 改动全部保留（同槽轮换、620 等宽、手机结算条全文、投掷提示顶部 toast、胶囊左右间隙对称）
- 新增 `tests/revert-polish-v716.test.mjs` 6 条（首页两行等宽等高/名片完整/底池常显/金光收束/静态图标/v7.1.5 保留），旧口径断言同步；质量门 401 项检查 + 206 条单测，`PROTO_VERSION` 保持 `v6.9.5`

## v7.1.5（2026-12-25）· 同槽轮换 / 首页同行 / 等宽纠正 / 结算条全文 / 底池不缩小

- 牌型胶囊与互动气泡同槽轮换（用户提议，桌面同口径）：发送表情/短语/打字互动时牌型胶囊淡出下沉暂时退出槽位，气泡延迟 140ms 淡入占槽，两元素不同时可见；3 秒气泡先淡出、胶囊再淡回，槽位中心恒定不跳位；连续发送胶囊保持退出不闪现，未看牌无胶囊时气泡照常占槽。390/360/320 看牌/未看牌帧采样：同槽中心偏差 ≤0.2px、双可见帧 0、连续发送胶囊 opacity 恒 0、过期胶囊完整淡回
- 首页头像编辑胶囊与单机对局按钮同一行：等宽两列、等高、左右对称（桌面各 297×56、手机 390 各 177×58、320 各 142×56）；称号只留本身（去「当前称号 ·」前缀），窄屏昵称/称号分档收字号，5 字昵称三档完整显示不截断；新用户表单展开时回落单列
- 两个大胶囊等宽纠正方向（用户澄清）：以原互动托盘宽 620px 为准，桌面结算条由 780 收窄到 620 与托盘同宽同左缘（实测同 x=330、w=620），手机同口径同宽同左缘
- 手机结算条与桌面同内容：净胜 · 牌型 · 第 N 局 · 你 ±净额全显示，文字可换行、小字自适应（390 一行 12.5px、360 两行、320 两行 10px），绝不截断/省略号，条高 56px 不变
- 决胜/普通结算后底池不变小（用户问「有必要变小吗」）：取消 settled 砍字号，底池保持原尺寸原位，筹码飞完后标签+数字+筹码列同尺寸平滑淡出、下一局恢复；帧采样字号/高度恒定（54.4px/62px）、opacity 单调淡出无跳变
- 投掷选人提示统一走顶部 toast 堆叠（用户追加：原 dock 落点贴牌桌中部 26%–30%，手机端短暂遮底池）：飞吻/鸡蛋/小花点选提示与普通 toast 同位置同样式，`toast-dock` 落点删除，投掷弧线动画本体保留
- 名牌胶囊左右间隙对称（用户追加：左侧头像几乎贴边、右侧状态角标间隙合适）：左内边距补齐到与右侧相等（手机 2→6 与右 6 对齐、桌面 3→8 与右 8 对齐、大屏 3→9 与右 9 对齐），头像与左边缘、角标与右边缘光学间隙一致；胶囊贴合宽封顶同步放宽左增量（手机 118→122、桌面 138→143/147→152/154→159/163→169、矮屏 115→119、横屏 120→124），昵称/筹码不截断，宽度预算真算同步
- 已下药丸小图标换底池同款立体筹码叠片（用户追加：不喜欢原极简金环图标）：复用底池 `.chip` 面额配色（10蓝/20绿/50红/100黑/500紫）与虚线边，叠片数随已下金额长（<50 单片、50–199 两叠、≥200 三叠），档位变化 pop 一下平滑过渡（按座位记档、座位重建负 delay 续播不重播不抖），叠高封顶不超药丸高，居中/间距/数字不截断不变
- 新增 `tests/bubble-swap-v715.test.mjs` 10 条（轮换淡出淡入/时序与连续发送/首页同行/620 等宽/结算条全文/底池不变小/投掷提示顶部堆叠/胶囊左右间隙对称/药丸筹码档位/pop 不重播）；质量门 401 项检查 + 201 条单测，`PROTO_VERSION` 保持 `v6.9.5`

## v7.1.4（2026-12-25）· 手机端气泡槽位与数字口径

- 自己气泡位置统一：内置短语/打字发送/表情三类同槽（手牌上方、底边距手牌上沿 8px）。打字气泡跑位根因是键盘弹起时布局压缩、气泡在压缩几何里落位锁定，发送后回焦又重开键盘；改为发送先收盘+输入框失焦再落气泡，视口/键盘几何变化时解除锁定重落位，手机打字气泡放宽到 68vw 最多两行不再折成高塔离开槽位
- 看牌后牌型胶囊出现时发互动不再遮底池：气泡锚点只认手牌上沿、与牌型胶囊同槽（气泡盖住胶囊 3 秒、过期胶囊自现），不再叠到胶囊上方；390/360/320 看牌/未看牌两态 × 表情/短语/打字实测气泡与底池、手牌零重叠（320 档气泡与牌型胶囊同槽位、位置不高于胶囊本身）
- 牌桌上方 AI 玩家互动表情挤压错位修复：根因是挂牌型胶囊时气泡被顶到胶囊上方贴桌沿、且表情气泡尺寸随字形行盒浮动；同槽锚定后顶部三座+侧座气泡与手牌间距恒 8px、中心对齐，表情气泡定尺寸（min-width 38px、高 28px、居中不收缩）
- 删除发送小飞机动效（发送钮恢复静态图标，其余动态图标保留）
- 数字口径按用户定：名牌胶囊筹码与已下药丸去掉逐位滚动、改静态 tabular 数字直接更新，无位列裁切无抖动；底池保留滚动并去抖去截断——条带过渡去弹簧过冲、去掉整块 pulse 缩放叠加、位列行盒 1.18→1.24em（JS 位移同乘）、容器居中生长，帧采样宽度单调 0 反转、中心漂移 0.01px、高度恒定、条带位移 0 反转
- 手机手牌—已下药丸—名牌胶囊间距收紧：座位舱高 116→110（自己 120→114、7/8 人 104→100）、药丸高 20→19，药丸仍居间距正中，间距由 4–6px 收到约 2–3px 零重叠；390/360/320 六人+八人满员几何实测间距全正、胶囊不出屏。桌面不动
- 手机端逐屏自查（390/360/320 首页/牌桌/互动托盘/结算/更多设置/玩法速览子页）：无横向溢出（结算粒子飞出屏外为动效本体），托盘表情/短语钮热区已有伪元素外扩至 44px，未发现需改的真问题
- 新增 `tests/mobile-v714.test.mjs` 7 条（同槽锚定/收盘失焦与重落位/表情定尺寸/小飞机已删/静态与滚动分流/底池去过冲/间距几何真算）；质量门 400 项检查 + 191 条单测，`PROTO_VERSION` 保持 `v6.9.5`

## v7.1.3（2026-12-25）· 用户实测四条对齐

- 互动托盘与结算条两个大胶囊等宽、左右边缘对齐：桌面同为 780px（托盘原 620px），手机同为屏宽减坞内边距（390 宽实测同 370px、左缘同 10px），内部表情/短语/输入行不挤压
- 查看总结算/结束本场页「复制战绩」与右侧按钮大小高度一致：根因是复制钮借用邀请卡样式带 margin-top，在按钮行里被顶下去一截。总结算行内去掉外边距，两钮同高 48px、同圆角、等分宽（桌面/手机实测同高同顶边）
- 名牌胶囊筹码数字有时高度不一致——根因：v7.1.1 起筹码与昵称同字号、共用按昵称字数收放的倍率（1 字 ×1.22 … 5 字 ×0.95），短名座位筹码数字比长名座位大一圈。筹码行与昵称倍率解耦、恒定基准字号全桌同高（桌面 15.4px/手机 12.6px，六座位实测字号行高全等），昵称仍按字数收放，胶囊贴合宽预算同步重算最坏情况不截断
- 手牌下方已下筹码药丸数字被稍微截断——根因：数字滚动位列高 1em 加 overflow hidden，字形上下沿超出 1em 行盒被裁。位列行盒放宽到 1.18em（条带每格与 JS 位移同步），负外边距收回布局占高，药丸/胶囊/底池几何不变，1–5 位数字完整显示（桌面/手机实测位列上下各留 3.6/3.2px）
- 新增 `tests/align-v713.test.mjs` 4 条（等宽口径/等高口径/筹码同高与宽度预算真跑/位列行盒与位移一致）；质量门 399 项检查 + 184 条单测，`PROTO_VERSION` 保持 `v6.9.5`

## v7.1.2（2026-12-25）· 用户实测十三条细节

- 补码按钮文案精简整齐：「补码（还剩3次） 2000」改「补码 2000 · 剩3次」，标签与金额同基线、数字 tabular 不再大小错落
- 更多设置各选项改弹窗式打开（居中子页弹窗，与创建/加入 sheet 同语言），不再向下展开挤版；导航逐级返回——对局历史点空白/×/Esc 回更多设置菜单，历史详情关闭回历史列表，牌型图鉴关闭回玩法速览子页，不再一关到底回首页（下层保持打开、只关最上层）
- 首页头像编辑胶囊与单机对局按钮收一档（头像 44→38px、主按钮高 56→50px 且与名片/次按钮同宽 380px 对齐），主行动靠留白突出
- 更多设置菜单 hover 底纹内缩+圆角（14px），与容器圆角同语言，不再方形贴边
- 玩法速览「牌型图鉴」按钮居中显示并与上边缘留呼吸间隙
- 牌桌主题整页氛围跟随：顶栏/操作坞/弹窗/菜单/面板/名片/牌桌外围底色随主题变量走，浏览器 theme-color 同步，换午夜蓝/绛红整页一起变，不再只有毡面变、页面还是绿
- 抽屉小横线下滑收起统一：核查为加入房间 sheet 此前未绑定拖拽手势（只有更多设置绑了），现两 sheet 同绑，鼠标+触摸下滑跟手收起
- 首页副标题「光随人走 · 三张定乾坤」换「三张牌，一桌江湖」
- 复制战绩按钮加复制邀请文案同款效果（图标变对勾+文案变「已复制 ✓」约 1.6 秒恢复，不弹 toast）
- 复制战绩文案重设计：带日期时间、名字对齐、只留局数/底注与各家净盈亏，一句「账已对平，江湖再见 🍵」点缀
- 结算页本局净盈亏去重复：删上方「本局净盈亏（你）」汇总行，只留明细表右列各家净额（自己行金边+净额放大突出，与各家对齐成表），上方只留底池总额
- 底池结算丝滑：修决胜比牌后底池先闪一下、筹码飞入后突然变小——根因是判定金光亮度 .7→1.45 跳变、结算态同帧砍小底池字号、筹码列 display:none 瞬间塌高。金光降档缓升（峰值 1.16），飞筹全程钉住底池非结算尺寸，最后一枚落地后字号/筹码列/单注行连续过渡收起；普通结算同口径，帧采样底池尺寸无跳变
- toast 堆叠点右侧 × 关闭无反应修复：根因是条身 pointerdown 对整条 setPointerCapture，click 被重定向到条身、× 收不到（桌面鼠标单条/折叠/展开三态全失效），点 × 改为不进拖拽；顺带修手机点按条身展开被合成 mouseleave 立刻收起（hover 展开只绑真鼠标设备）。真实点击实测：桌面/手机单条、折叠、展开三态点 × 均只关该条，横滑关闭仍可用
- 新增 `tests/details-v712.test.mjs` 8 条（战绩文案真跑/逐级返回接线/首页与 hover/主题变量与拖拽绑定/数字气泡防抖/结算条与提示去重复含净盈亏只留一处/底池结算丝滑/toast 关闭钮不进拖拽捕获）；质量门 398 项检查 + 180 条单测，`PROTO_VERSION` 保持 `v6.9.5`。本版先发 GitHub Pages，腾讯云入口暂不同步（用户明说）

## v7.1.1（2026-12-24）· 用户澄清六条：胶囊同字号贴合 / 判定条自适应 / 自己牌不翻回

- 名牌胶囊按用户澄清重排：昵称与筹码总数**同字号**（同一 `--nm-base × 字数倍率`，1 字 ×1.22 / 2 字 ×1.16 / 3 字 ×1.09 / 4 字 ×1.02 / 5 字 ×0.95 / 旧 6 字 ×0.78，颜色与字重分层级），字号随昵称字数自适应、筹码行随同档；胶囊宽度改为按内容贴合（`max-content`：头像+文字列+状态徽章紧凑排布不留空隙），短昵称胶囊明显更窄（手机正常局 2 字名 93px、3 字 101px，旧等宽 116px），高度全桌统一（手机 35px）垂直居中；最坏情况（5 字+筹码 12.3万+徽章、旧 6 字）各档封顶真算不截断（手机封顶 118px），贴边内移同步收一档不出屏。手机 8 人满员相邻胶囊最小间距 8.7→9px、6 人正常局 6.3→6.5px
- 手机顶栏居中判定药丸有时显示不全：文案精简去「底池 N」段只报净额（底池桌心已显示），判定期间房号签让位腾槽位，字号按文案字形宽与槽位宽自适应估算 + 实测兜底逐档收小（下限 9px）。最坏文案「五字昵称啊 豹子A 胜 四字玩家 · 净 +54321」390/360/320 宽实测全文可见不截断不出屏（字号 11.3/10.7/9px）
- 手机手牌上方牌型胶囊调小一档（13.5→12.5px、横屏 12.5→11.5px，内边距同步，实测约 52×23→48×20px）；桌面保持 14/15px 不变
- 已下注药丸在手牌与胶囊间距内居中：垂直居间距中线（手机偏差 ≤0.7px、桌面 ≤0.6px，上下间隙均正不压边），水平居手牌中心与胶囊中心的中点（侧座胶囊为防出屏向桌心内移，两中心本身相差约 10px，药丸取中点偏差各约 5px）；小筹码图标改极简高级版——深红底、金色外环+半透明内环+中心点，去繁复齿纹，16px 清晰
- 结算条去掉底池筹码数（手机与桌面同一文案一并去，底池桌心已显示不重复）：「笑面虎 净胜 +78765」，平分同理只报平分家数，条更紧凑
- 比牌后自己手牌不再翻回：本人在对决中已亮明的牌（已看牌参战、闷牌败方、决胜比牌亮明）落定后保持亮开到结算，不再翻成牌背再翻出；从未亮开的闷牌赢家（非决胜比牌胜/靠弃牌独赢）照旧扣着等点「亮牌」，不免费看牌；牌型标签与牌面同口径同步。单机注入五情形真跑断言（决胜闷赢/闷败/看牌赢保持亮开+标签，闷赢遮蔽/弃牌独赢保持牌背无标签）
- 新增 `tests/ui-refine-v711.test.mjs` 5 条（同字号阶梯与 CSS 一致/贴合宽度预算真算/判定条自适应与去底池/牌型胶囊与极简图标/不翻回逻辑真跑）；质量门 394 项检查 + 172 条单测，`PROTO_VERSION` 保持 `v6.9.5`。本版先发 GitHub Pages，腾讯云入口待同步

## v7.1.0（2026-12-24）· 定版：呼吸感 / 零遮挡 / 零挤压

- 用户睡前定版要求三条基本原则贯穿全版：呼吸感、零遮挡、零挤压。手机牌桌减负：名牌胶囊再放小一档（手机 128→116、桌面 150/162/172/182→142/154/164/172、矮屏 122→114、横屏 128→118，头像/内边距/状态徽章同步收），全桌等宽同高不变；昵称字体按字数自动收放（1 字 ×1.30 / 2 字 ×1.22 / 3 字 ×1.12 / 4 字 ×1.02 / 5 字 ×0.95 / 旧 6 字 ×0.78，相对各档基准字号），短名放大、长名收小、视觉重量均衡，昵称行定高使不同字号胶囊等高不跳版；最坏情况（5 字+筹码 12.3万+徽章、旧 6 字）各档文字列预算真算不截断。手机 8 人满员相邻胶囊最小间距实测 8.7px、6 人正常局 6.3px，胶囊与手牌/邻座零重叠（座位坐标同步微调：上排外移、顶座上移、下排邻座外移上提）
- 修下方三个玩家的互动气泡不在手牌上方弹出：根因是 v7.0.5 气泡避让打分把邻座名牌/底池障碍权重 ×2，下方座位上方候选因障碍重叠被翻到侧面/下方。改锚定口径：默认永远锚手牌上方居中，上方空间够（不溢视口）就选上方、障碍不再翻走气泡；只有上方真溢出视口（顶部座位）才 flip 到下/左/右，横向 shift 钳进视口、箭头回指锚点。全座位逐个注入气泡实测：下方三座全部 side=top、横向对齐偏差 ≤0.2px、气泡底边在手牌上沿之上、零出屏（桌面 1600/1280、手机 390×844/700、横屏 844×390）
- 全面 UI 细节打磨：顶栏菜单与聊天面板互斥不再叠开；行动（跟注/加注/弃牌/比牌/看牌）即收起聊天面板/互动托盘/顶栏菜单，浮层不遮桌；toast 关闭钮热区伪元素外扩（22→38px，顶栏图标/表情/短语钮此前已外扩 44px 实测确认）；横屏座位舱收高（自己 118→104、他人 96→88）+ 手牌收一档（32/26px），自己胶囊不再被操作坞裁切、底池数字不再被自己手牌盖住；桌面自己座位上移半档，胶囊与操作坞零重叠；动态元素（toast/托盘/聊天/菜单/加注档位/比牌条）出现消失全量复测牌桌 boundingBox 位移 Δ 全 0
- 新增 `tests/ui-polish-v710.test.mjs` 5 条（下方三座气泡锚上方真跑/顶部 flip 与贴边钳位/字号阶梯单调与 CSS 一致/解析各档胶囊宽真算最坏预算/面板互斥与热区接线）；质量门 391 项检查 + 167 条单测，`PROTO_VERSION` 保持 `v6.9.5`。本版先发 GitHub Pages，腾讯云入口待同步

## v7.0.9（2026-12-24）· 昵称上限 5 字 / 名牌胶囊收窄

- 按用户想法把昵称设置限制由 6 个字调整为 5 个字：身份区输入 maxlength、提示文案与保存校验同步（改名后须 ≤5 字）；AI 昵称与随机昵称池核对全在 5 字内
- 名牌胶囊按「5 字昵称+筹码 12.3万+状态徽章」最坏情况重算各档收窄约一字宽：手机 140→128、桌面 164/176/188/198→150/162/172/182、矮屏 132→122、横屏 140→128，全桌等宽同高不变；手机 8 人满员同布局对照旧宽，相邻胶囊最小间距 17→32px
- 旧 6 字昵称兼容：本地已存照常保留不自动改名，编辑时提示「最多 5 个字（旧昵称可保留，改名后按 5 字）」；胶囊内旧 6 字挂 .nm6 字号微缩完整显示不截断；房主接收端协议上限仍 16 字不收紧，旧版客人 6 字昵称入座不被拒，`PROTO_VERSION` 保持 `v6.9.5`
- 新增 `tests/nickname5-v709.test.mjs` 4 条（输入上限与保存校验真跑/旧 6 字兼容/解析各档胶囊宽真算最坏预算/AI 与随机池 ≤5 字）；质量门 388 项检查 + 162 条单测

## v7.0.8（2026-12-24）· 比牌提示条零位移 / 同类动态条审计

- 修用户实测「中途点击比牌按钮，出现的比牌提示条把牌桌挤得上移」：根因是 v7.0.1 桌面比牌费用条进操作坞文档流，武装出现时撑高坞 36.44px，牌桌高同步缩小 36.44px、下沿上移（无头实测桌面 1600/1280 与横屏 844×390 均 dh=-36.44）。改悬浮覆盖操作坞首行中央的回合提示区（同一信息区替换呈现，文案合并为「点对手头像比牌 · 看牌价/闷牌价 X · 平牌（闷牌发起方胜）」），不进文档流、坞高恒定；与「互动」钮、秒数药丸、名牌、手牌、操作按钮实测零重叠。手机条本就悬浮零位移，改 max-content 单行（旧被 left:50% 钳到半屏宽被迫两行），窄于 360px 才换行
- 同类审计：互动托盘、加注行、toast、判定药丸本就悬浮/顶栏内，四档实测位移 0；观战视角条（文档流，桌面挤桌高 64px、手机挤移 51px）改悬浮占观战时空置的操作行槽位，56px 单行横滚、结算条呈现时让位隐藏；手机结算补码条（两行 80px 替换 56px 操作行，牌桌上移 12px）改悬浮向上覆盖提示行，容器透明穿透、文案自带药丸底、按钮行自带底座，互动/秒数仍可见可点，操作行槽位保留占位
- 验证：真点击比牌武装/解除，桌面 1600×900、1280×720、手机 390×844、横屏 844×390 四档牌桌 boundingBox 位移逐像素 Δ 全 0（dx/dy/dw/dh），同类六条审计 Δ 全 0；前后对照截图存设计评审 v708 目录
- 新增 `tests/compare-strip-v708.test.mjs` 4 条；质量门 387 项检查 + 158 条单测，`PROTO_VERSION` 保持 `v6.9.5`

## v7.0.7（2026-12-24）· 用户定版名牌胶囊 / 已下注药丸回间距 / 牌型胶囊放大

- 按用户亲自定的设计重排：已下注数回到手牌与胶囊之间的间距居中放小药丸，前面加手绘迷你扑克筹码图标（红金底、白色边缘齿纹、内圈金色中心，16–18px 清晰），数字逐位滚动保留；已下为 0 不显示，间距预留恒定、座位定高不跳版。药丸落点按各档实测间距居中（桌面/手机/矮屏/横屏、7–8 人满员均与手牌下沿和胶囊上沿零重叠；手机满员座位舱加高承接间距）
- 胶囊三区布局：左侧头像（庄家徽保留左上角）、中间第一行昵称第二行筹码总数（不加图标）两行左对齐、右侧状态徽章（闷/看/弃/离/观）上下居中；全桌等宽同高（含自己，金线边框区分、不挂「（你）」后缀），宽度按最坏情况（6 字昵称+筹码 12.3万+徽章）一次算清永不截断，头像/间隙收一档给徽章腾位，手机胶囊不压邻座
- 顺带修横屏矮屏他人手牌被桌面档牌宽盖过（48px）压住胶囊的问题：收回 30px，间距真实存在
- 手牌上方牌型显示胶囊放大约 +17%（字号 12→14px、桌面大屏 15px、手机 13.5px，内边距同步），分档配色保留；仍锚手牌上沿上方不压牌面，行动气泡让位同步扩大，与已下注药丸异侧不冲突
- 新增 `tests/plate-design-v707.test.mjs` 5 条（药丸标记/三区布局/解析各档胶囊宽真算最坏预算/横屏收档/牌型胶囊放大）；质量门 385 项检查 + 154 条单测，`PROTO_VERSION` 保持 `v6.9.5`

## v7.0.6（2026-12-24）· toast 顶部居中 / 等候网格禁横滚 / 名牌胶囊重设计

- toast 落点全场景统一顶部居中（推翻 v7.0.5 桌面右下角：创建/加入页提示条出现在浏览器右下角不合理，sonner 右下角默认不适合本应用）：桌面落顶栏中央空区（条高收紧约 34px，折叠露边按实际条高算只露 5px，堆叠底边与顶部座位手牌零重叠，六档视口实测）、手机落顶栏下方空区；桌面 hover 展开改横向铺开不向下压顶部座位，手机点按展开向下限高滚动；比牌判定药丸同占顶栏中央时 toast 自动下移避让。「已亮牌」near-hand 条与投掷选人 dock 条仍不进堆叠、原锚定落点不变
- 修创建房间页添加 AI 补位后出现左右滚动条：根因是 AI 座位移除钮热区外扩（::after inset:-9px）伸出座位条右缘，右列座位条贴网格右缘时撑出 1px 横向溢出，overflow-y:auto 使 overflow-x 计算为 auto。座位网格明示 overflow-x:hidden、列宽 minmax(0,1fr) 防内容撑列、座位条 overflow:hidden 裁溢出；纵向滚动条细化 4px 并 scrollbar-gutter:stable 预留槽位，座位增减不跳版。空房/半满/满员桌面+手机实测 scrollWidth=clientWidth
- 名牌胶囊从零重新设计（不沿用旧偏好）：状态角标（闷/看/弃/离/观）从胶囊右端整列移到头像右下角叠加小徽章、庄家徽在头像左上角，两徽章都不占横向空间，筹码永不被角标挤截断；全桌等宽固定（手机 144 / 桌面 168–198 按档，自己同宽），自己不再挂「（你）」后缀（底部中央座位+金线边框即身份，读屏 aria 仍报）；筹码行去金币图标，剩余筹码左对齐亮金、已下注右对齐降档米白两端分栏，已下为 0 整段不渲染、定宽不跳版；头像放大为视觉锚点，昵称主、数字次、徽章点缀，金色只给当前行动者与自己细金线。最坏情况（6 字昵称+筹码 12.3万+已下 98765+庄+各状态）桌面/手机实测不截断、贴边座位不出屏
- 新增 `tests/plate-toast-v706.test.mjs` 4 条（顶部居中接线/禁横滚/徽章叠加/解析各档胶囊宽真算最坏预算）；质量门 384 项检查 + 149 条单测，`PROTO_VERSION` 保持 `v6.9.5`

## v7.0.5（2026-12-24）· 组件手法融入：数字滚动 / toast 堆叠 / 气泡避让 / 四格打磨

- 灵感来源阿零 @awe0_io 整理的组件库清单（number-flow / sonner / floating-ui / input-otp）：库本身是 React 生态不引入（单文件零依赖、双击能玩是红线），四种交互手法全部手写实现同等质感
- 数字逐位滚动（number-flow）：底池大数字、名牌剩余筹码、已下注数变化时每位独立列上下翻滚，增向上/减向下含进位借位续滚，列宽固定等宽不跳宽，位数增减新位长出/旧位收起，「万」缩写数字列滚动、静态字淡入；只在数值真变化时动，连续变化合并到最新目标不排队，减弱动效直接落定，读屏报最终值。旧底池整数字计数动画退役
- toast 堆叠（sonner）：普通提示改堆叠——新条滑入在前、旧条缩放下沉露边压缩（最多露 3 条），各自独立计时，桌面 hover/手机点按展开全部并暂停计时，可点 × 或横滑关闭单条，同文案重复只刷新计时提到最前不刷屏；落点桌面右下角空毡区（操作坞上方、展开向上生长，窄桌面展开限高滚动；顶栏下居中会压顶部座位手牌）、手机牌桌上方空区居中，均零遮挡座位/手牌/名牌/底池/操作坞。「已亮牌」near-hand 条与投掷选人 dock 条不进堆叠，保持原锚定落点
- 气泡避让（floating-ui）：行动/聊天/表情气泡以手牌（挂牌型标签时以标签顶）为锚，flip 四侧候选 + shift 钳进视口，障碍计入邻座名牌与底池重叠打分，箭头随偏移回指锚点；贴边/顶部座位气泡不再出屏或盖邻座名牌，旧 CSS 平移规则保留为兜底
- 四格房号打磨（input-otp）：焦点格金环呼吸光晕、已填格实心感、错误（房号不存在/密码错等）整组抖动+红边后恢复、粘贴/自动填入逐格弹入错峰、填满四格加入按钮呼吸高亮；减弱动效关抖动与呼吸
- 动态图标（灵感来源动态图标库清单）：复制邀请文案成功时复制图标形变为对勾描绘（与「已复制 ✓」同步、1.6 秒恢复）、顶栏菜单汉堡三线变形为 ×、音效开关声波弧线逐层扩散/收起且静音斜线画出、聊天发送纸飞机窜出飘走；平时静止、状态变化动一次，减弱动效全关（对方输入中无现成协议通道，未做）
- 新增 `tests/component-polish-v705.test.mjs` 13 条（位拆分/条带位置/堆叠布局/气泡四边避让/四格状态真跑纯函数 + 接线断言）；质量门 382 项检查 + 145 条单测，`PROTO_VERSION` 保持 `v6.9.5`

## v7.0.4（2026-12-24）· 已下注融入名牌 / 状态角标放大 / 手机补位行随座位下移

- 本局已下注筹码数不再单独挂在手牌下方药丸，并入头像胶囊筹码行：「◎1990 · 已下 20」剩余亮金、已下段降档米白，一眼分清还剩多少/已投多少；已下为 0 整段不显示不占位，大额与剩余筹码同一缩写口径，读屏「本局已下 X」保留；状态行浮层随药丸退役，座位定高不变
- 名牌右侧状态角标（闷/看/弃/离/观）由 18px 放大到桌面 23px、手机 22px，字号同步升档，形状编码保留
- 修手机创建房间页「添加 AI 补位」行不随座位下移：根因是等候卡内滚动 + 开始区 sticky 吸底浮层，矮屏座位一多补位行被推到吸底区下整行被盖（桌面视口高装得下故正常）；等候卡改纵向 flex、座位网格独占中间滚动区、开始区回归卡底文档流，渲染后网格滚到底，补位行随座位增加完整下移、始终整行可见可点，满 8 人整行消失
- 操作区干净化：看牌后跟注按钮去掉「×2」后缀，只写「跟注 + 实付金额」（金额已是翻倍后实付，闷牌提示行已有「看牌后 ×2」口径，读屏/title 保留翻倍语义）；比牌按钮去掉文字前图标，操作区全纯文字，未用图标符号一并删除
- 新增 `tests/plate-bet-v704.test.mjs` 5 条；质量门 376 项检查 + 132 条单测，`PROTO_VERSION` 保持 `v6.9.5`

## v7.0.3（2026-12-24）· 复制邀请文案直达剪贴板，去系统分享页

- 创建房间页按钮改「复制邀请文案」（复制图标）：不再弹浏览器系统分享页，点击直接把一句有趣邀请文案 + 房号/底注 + 邀请链接复制到剪贴板，自己粘贴到微信等；6 句文案随机轮换，有密码房只提示「密码问我」、密码本身绝不进文案，file:// 本地文件降级复制房号文案同风格
- 复制成功按钮内变「已复制 ✓」约 1.6 秒恢复不变；剪贴板走 Clipboard API → textarea 兜底，仍失败才提示手动告诉朋友房号
- 新增 `tests/invite-copy-v703.test.mjs` 4 条（文案含房号/链接、6 句轮换、密码分支、file 降级、无 share 调用断言）；质量门 373 项检查 + 127 条单测，`PROTO_VERSION` 保持 `v6.9.5`

## v7.0.2（2026-12-24）· 创建/加入房间页重设计：邀请卡 / 座位网格 / 四格房号

- 创建房间页以「邀请卡」为核心：标题行之外删掉副题与重复说明，房号改四位分格瓷砖大字（等宽、细金边、微光泽），卡内一行房间参数（底注 · 封顶 · 带入 · 密码状态），「复制邀请链接」升全宽金色主按钮带分享图标，复制成功按钮内变「已复制 ✓」约 1.6 秒恢复、不再弹 toast（系统分享优先、file:// 退回房号文案不变）；状态行呼吸绿点居中。客人/观战的必要提示收成卡下一行小字，身份标题与可用操作不变
- 座位区改两列紧凑座位条网格（头像 + 昵称 + 身份小字，AI 座位右上 × 单独移除），6 个空座位不再逐行「虚位以待」，收成一行「空位 N · 添加 AI 补位」（房主点整行加一个 AI，客人只读汇总，满员整行消失）；「开始对局」全宽金色主按钮吸底常驻（满 8 人手机一屏看全、超出可滚），已就座人数小字在按钮上方，转让/解散降为文字链一行，底部四按钮等权被裁的问题消除
- 加入房间页房号改四格 OTP 输入：逐格自动跳格、退格回退删前格、粘贴 4 位（含邀请文案整段）自动分填、邀请链接自动填入四格，数字键盘 + one-time-code 自动填充；「加入房间」全宽金色主按钮四格填满才可点，密码收成「房间有密码？」一行可展开，观战降文字链「只看牌？观战本桌」，说明墙删除；满员/密码错/找不到房间/连接超时除 toast 外在 sheet 内按钮上方就近呈现一行错误（密码错自动展开密码区并聚焦），改房号即清除
- 两页统一标题栏、卡片圆角边框间距与主按钮规格（全宽 · 52px · 16px 圆角）；动效克制（瓷砖逐格弹入、座位淡入、呼吸状态点、sheet 滑入沿用），尊重减弱动效；热区 ≥44px，键盘弹起 sheet 可滚不遮输入。不改规则/金额/协议/网络逻辑，`PROTO_VERSION` 保持 `v6.9.5`
- 新增 `tests/room-ui-v702.test.mjs` 7 条（四格输入状态机真跑：键入跳格/粘贴分填/退格回退、空座位收起、复制成功态、两页结构断言）；质量门 372 项检查 + 123 条单测

## v7.0.1（2026-12-24）· 房间页精简 / 设置页风格 / 桌面比牌提示不遮挡

- 创建房间页精简：去掉刚进入时弹出的「房间已创建」提示条（正压在房号上方遮挡信息，页面标题/房号/状态行已说清状态）；去掉与「复制邀请链接」功能重复的「复制房号」按钮，只留邀请链接（系统分享优先、file:// 退回房号文案不变），房号仍大字可读
- 创建/加入房间页改「更多设置」同形态：标题栏 + 右上圆形关闭钮 + 卡片分组，风格统一。加入页是真底部 sheet（点遮罩/×/Esc 关闭，已填房号密码保留，邀请链接自动填入直接打开 sheet，入座成功自动收起，满员提示在 sheet 内呈现）；创建页（等候区）是同风格卡片页，× 即离开/解散房间，客人/观战标题随身份切换，座位/开始/转让/加 AI 功能不丢
- 桌面比牌选人提示条不再遮桌面信息：原浮在操作坞上沿正压自己名牌，桌面（≥641px）改入操作坞文档流居中呈现；手机落点原本零遮挡，保持浮动不变
- `PROTO_VERSION` 保持 `v6.9.5`（纯呈现层）

## v7.0.0（2026-12-24）· 定版：字号升档 / 恶意客人测试 / 文档收口

- 牌桌可读性升档（户外/长辈）：昵称、名牌筹码、桌心单注行、座位下注药丸整体升一档并提对比度——昵称手机 12→13px、桌面 14→15px、≥1280 15→16px、≥1600 16→17px（全员统一字号不变），筹码同步升档去透明度，单注行 11→12.5px（手机 12px）且透明度 .60→.88 加 700 字重，对比度约 5.0→9.4:1；名牌钳宽按 6 字昵称+「（你）」最坏情况同步放宽，桌面与手机 390 完整显示、无截断无重叠
- 恶意客人场景测试（新增 `tests/malicious-guest.test.mjs` 15 条，真跑房主入站校验层 + 引擎）：冒充座位、非回合/已弃牌/观战/未入座行动、伪造加注金额（负/零/非阶梯/非整数/NaN/字符串/跳档）与比牌目标、冒充房主专属消息、重放与结算后迟到行动、聊天/道具/语音伪造 seat 重写、超长昵称与聊天、密码爆破冷却、满员拒绝、转让回复伪造、超大载荷/深层嵌套/原型污染——全部被拒且状态不变，未发现真实漏洞，合法消息照常生效
- 文档定版：README 功能清单补齐今日新功能与双渠道、质量门更新为 365 项检查 + 112 条单测；ROADMAP 已完成项勾掉、真机待验保留；里程碑标签只留关键版本、不再发 GitHub Release
- 今日里程碑回顾（v6.9.8 → v7.0.0）：评审修复六项（check 假绿、未看牌不入 DOM、结算口径）→ 邀请链接/桌面宽屏/版本号一键同步 → 牌桌设计十项 → 昵称统一字号不截断/已亮牌贴手牌/需跟金额 → 字号升档 + 恶意客人测试定版
- `PROTO_VERSION` 保持 `v6.9.5`：线协议未变，展示版本升 v7.0.0 不踢老页面玩家

## v6 及以前（里程碑摘要，2026-12-06 – 12-24）

逐版明细已精简为里程碑；完整历史在 git 记录里。

- **v6.10.x**：邀请链接（`?room=` 自动填房号）、桌面宽屏两档放大、版本号一键同步脚本；牌桌信息秩序十项、昵称完整显示
- **v6.9.x**：评审修复与稳健性加固；手机+平板适配专项；比牌翻牌音画同步
- **v6.8.x**：手牌直比定型（箭头画向对手、逐张翻开）；比牌费=跟注价、首圈禁比、决胜双倍开关
- **v6.5–v6.7**：单注口径、败方亮牌；瑕疵全修两轮；界面瘦身去繁就简
- **v6.0–v6.4**：夜宴牌室定版、首页焕新、三档设置定版（每项只给三个选择）、决胜开牌双倍
- **v5.5–v5.9**：房主转让、加注机制、AI 平衡调参（12 万局模拟）与结构性强化；东方夜宴视觉层、段位边框、时段氛围
- **v5.1–v5.4**：去全下/边池改补码制 + 全场总结算（净盈亏守恒）；真机反馈多轮修复，判定条与结算口径定型
- **v5.0.0**：牌桌本体（满屏毡面、皮革围边、底池单锚点）；闷牌决胜隐私、牌面角标同轴
- **v4.0.x**：比牌重做、大道至简、平局平分、轻量 PWA（可装主屏幕、离线缓存）
- **v3.x**：架构重构、AI 难度三档、发牌随机性验证、防作弊加固、真单文件离线（PeerJS 内联）
- **v2.0**：界面收纳 + 视觉升级
- **v1.x**：首发上线；P2P 联机（房主当裁判）
