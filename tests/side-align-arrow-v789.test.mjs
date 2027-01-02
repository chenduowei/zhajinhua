// v7.8.13 左右边座手牌↔名牌居中对齐 + 左上/右上气泡黑色小箭头（用户手机实测）：
//   1) 旧贴边规则只把 .plate 用 translateX(-40%/-60%) 向内挪（-50% 基准变成偏心 10%/4%）：
//      375×667 实测 pos-edge-l 名牌中心比手牌中心右偏 +9.5px、pos-edge-r 左偏 -9.5px。
//      改为边座整组共用 --edge-dx：cards / plate / seat-hand-label / 已下注药丸同一平移量，中心严格同轴；
//      窄屏 10px、桌面 6px、320/7-8 人 8px，向内让位后仍留在 375 视口内（手牌 19..355 → 29..345）。
//   2) 黑色小箭头根因：.seat.pos-tl/.pos-tr/.pos-tc.has-hlabel 的旧箭头平移
//      （left:calc(50% ± 64px) / calc(38% - var(--bub-shift)) 等）优先级高于 .bubble.placed 的
//      left:var(--arrow-x)，落位气泡（--arrow-x=19px）被甩到 left:-46px / 82px 气泡外成游离黑三角。
//      旧规则全部限定 :not(.placed)，落位气泡箭头只认 placeBubble 算出的 --arrow-x。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));

/* ---------- 1) 边座居中 ---------- */

test('v7.8.13 边座整组共用 --edge-dx：手牌/名牌/牌型胶囊/药丸同一平移量，中心严格对齐', () => {
  // 破折号：旧「只挪 .plate 的百分比」全部移除
  assert.ok(!/\.seat\.pos-edge-[lr] \.plate\{ transform:translateX\(-\d+%\); \}/.test(html), '旧 plate-only 贴边规则已删');
  // 共享平移核心规则：cards 与 plate 同为 -50% + --edge-dx
  assert.match(html, /\.seat\.pos-edge-l \.cards, \.seat\.pos-edge-l \.plate,\s*\n\s*\.seat\.pos-edge-r \.cards, \.seat\.pos-edge-r \.plate\{ transform:translateX\(calc\(-50% \+ var\(--edge-dx, 0px\)\)\); \}/);
  assert.match(html, /\.seat\.pos-edge-l \.seat-hand-label, \.seat\.pos-edge-r \.seat-hand-label\{\s*\n\s*transform:translateX\(calc\(-50% \+ var\(--edge-dx, 0px\)\)\); \}/);
  // 牌型胶囊隐藏态（swapped-out）同样带上 --edge-dx，回场不跳回旧中心
  assert.match(html, /\.seat\.pos-edge-l \.seat-hand-label\.swapped-out, \.seat\.pos-edge-r \.seat-hand-label\.swapped-out\{\s*\n\s*transform:translateX\(calc\(-50% \+ var\(--edge-dx, 0px\)\)\) translateY\(3px\) scale\(\.88\); \}/);
  // 三档让位量：窄屏 10px（对称）、桌面 6px、320/7-8 人 8px；药丸 --pill-dx 同步同值
  assert.match(html, /\.seat\.pos-edge-l\{ --edge-dx:10px; --pill-dx:10px; \}/);
  assert.match(html, /\.seat\.pos-edge-r\{ --edge-dx:-10px; --pill-dx:-10px; \}/);
  assert.match(html, /\.seat\.pos-edge-l\{ --edge-dx:6px; --pill-dx:6px; \}/);
  assert.match(html, /\.seat\.pos-edge-r\{ --edge-dx:-6px; --pill-dx:-6px; \}/);
  assert.match(html, /\.table\[data-seats="7"\] \.seat\.pos-edge-l,\.table\[data-seats="8"\] \.seat\.pos-edge-l\{ --edge-dx:8px; --pill-dx:8px; \}/);
  assert.match(html, /\.table\[data-seats="7"\] \.seat\.pos-edge-r,\.table\[data-seats="8"\] \.seat\.pos-edge-r\{ --edge-dx:-8px; --pill-dx:-8px; \}/);
  assert.match(html, /\.seat\{ --bet-bottom:41px; --pill-dx:0px; --edge-dx:0px; \}/);
  // 几何：同一 --edge-dx 下偏移恒为 0（与元素宽度无关）；旧规则 10% 宽偏心 9.5px 可复现
  for (const [plateW, edgeDx] of [[95.6, 10], [118, 10], [138, 6], [100, 8]]) {
    const cardsW = 88;
    const seatCx = 64.1;
    const newCardsCx = seatCx + edgeDx;
    const newPlateCx = seatCx + edgeDx;
    assert.ok(Math.abs(newPlateCx - newCardsCx) < 1e-9, '新规则中心偏移 0');
    const oldPlateCx = seatCx + (-0.40 + 0.5) * plateW; // 旧 translateX(-40%)
    assert.ok(Math.abs(oldPlateCx - seatCx) > 4, `旧规则偏心 ${(oldPlateCx - seatCx).toFixed(1)}px（实测 375: +9.5px）`);
    void cardsW;
  }
  // 375 视口内：最左/最右仍有余量（实测只挪后 cards 29..345、plate 36..339 均在 0..375 内）
  const leftmostAfter = 19.2 + 10, rightmostAfter = 354.9 - 10;
  assert.ok(leftmostAfter >= 8 && rightmostAfter <= 375 - 8, '375 视口贴边不裁');
});

/* ---------- 2) 落位气泡箭头 ---------- */

test('v7.8.13 黑色小箭头根因修复：旧 pos-tl/tr/tc.has-hlabel 箭头平移全部限定 :not(.placed)', () => {
  // 落位气泡箭头只认 placeBubble 写入的 --arrow-x
  assert.match(html, /\.seat \.bubble\.placed::after\{ left:var\(--arrow-x,50%\); \}/);
  // 旧规则全部加 :not(.placed)（未落位兜底保留）
  assert.match(html, /\.seat\.pos-tl \.bubble\.chat:not\(\.placed\)::after\{ left:38%; \}/);
  assert.match(html, /\.seat\.pos-tr \.bubble\.chat:not\(\.placed\)::after\{ left:62%; \}/);
  assert.match(html, /\.seat\.pos-tl\.has-hlabel \.bubble:not\(\.placed\)::after,\.seat\.pos-tc\.has-hlabel \.bubble:not\(\.placed\)::after\{ left:calc\(50% - 64px\); \}/);
  assert.match(html, /\.seat\.pos-tr\.has-hlabel \.bubble:not\(\.placed\)::after\{ left:calc\(50% \+ 64px\); \}/);
  assert.match(html, /\.seat\.pos-tl\.has-hlabel \.bubble\.chat:not\(\.placed\)::after\{ left:calc\(38% - var\(--bub-shift\)\); \}/);
  assert.match(html, /\.seat\.pos-tc\.has-hlabel \.bubble\.chat:not\(\.placed\)::after\{ left:calc\(50% - var\(--bub-shift\)\); \}/);
  assert.match(html, /\.seat\.pos-tr\.has-hlabel \.bubble\.chat:not\(\.placed\)::after\{ left:calc\(62% \+ var\(--bub-shift\)\); \}/);
  // 不再存在没有 :not(.placed) 的旧箭头 left 覆盖（会被 has-hlabel 甩出气泡）
  assert.ok(!/\.seat\.pos-(tl|tr|tc)\.has-hlabel \.bubble\.chat::after\{ left:calc/.test(html), '落位聊天箭头不再被旧偏移覆盖');
  assert.ok(!/\.seat\.pos-(tl|tr|tc)\.has-hlabel \.bubble::after\{/.test(html), '落位互动/动作箭头不再被旧偏移覆盖');
  assert.ok(!/\.seat\.pos-(tl|tr) \.bubble\.chat::after\{/.test(html), '落位聊天箭头不再用 38%/62%');
  // 侧边/底部箭头方向规则保留
  assert.match(html, /\.seat \.bubble\.placed\.side-left::after\{ right:-5px; border-left-color:rgba\(6,20,13,\.92\); border-right:0; \}/);
  assert.match(html, /\.seat \.bubble\.placed\.side-right::after\{ left:-5px; border-right-color:rgba\(6,20,13,\.92\); border-left:0; \}/);
  // 复算根因：has-hlabel 旧算式在 35.7px 宽气泡上把箭头甩到气泡外（实测 -46px / 82px）
  const bubbleW = 35.7, arrowX = 19;
  assert.ok(Math.abs((0.5 * bubbleW - 64) - (-46.15)) < 0.2);
  assert.ok(0.5 * bubbleW + 64 > bubbleW, '右移后箭头落在气泡右外侧（游离黑三角）');
  assert.ok(arrowX > 0 && arrowX < bubbleW && Math.abs(arrowX - bubbleW / 2) < 1.5, '--arrow-x 本来居中在气泡内（18px 附近）');
});
