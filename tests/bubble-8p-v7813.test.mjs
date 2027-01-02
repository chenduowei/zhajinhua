// v7.8.13 8 人桌互动气泡跑在底池上 + 略显拥挤（用户实测）：
//   375×667 8 人桌（SLOT_POS_M[8]）中线位（左/右第 2 座）手牌上沿 y=234 与上邻名牌底边 y=208
//   只隔 25px（障碍含 1px 安全边共 23px 净空隙），小于原表情气泡 28px + gap 4：
//   bubblePlace 找不到零重叠候选 → bestClear 选中「侧翻」side-right/side-left，落在 x 101..139 /
//   236..274 —— 正压底池（.table-center x132..244）左右上沿；旧底池障碍只取中间 44% 宽，
//   侧翻候选不算重叠，于是气泡「跑在底池上方位置」。
//   修复：① .table-center 整块入障碍并标 pot:true，零重叠不存在时也只在「不压底池」候选里选位；
//         ② 7-8 人桌窄屏专属收紧（表情 28→20 高、文字/动作 10px、聊天限宽 30vw），气泡重新能稳站
//         自己手牌上方（零重叠），不再侧翻，视觉也不再拥挤。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function bubblePlaceFn() {
  const b = html.indexOf('function bubblePlace(anchor, size, viewport, obstacles, opts)');
  const e = html.indexOf('function nameFontScale(len)', b);
  assert.ok(b > 0 && e > b, '缺少 bubblePlace 源码块');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(b, e), ctx);
  return vm.runInContext('bubblePlace', ctx);
}

const overlapArea = (x, y, w, h, r) =>
  Math.max(0, Math.min(x + w, r.right) - Math.max(x, r.left)) *
  Math.max(0, Math.min(y + h, r.bottom) - Math.max(y, r.top));

test('v7.8.13 复现根因：8 人桌中线位（375×667）表情气泡旧尺寸 38×28 被上邻名牌挡住时，不再侧翻压到底池', () => {
  const bubblePlace = bubblePlaceFn();
  // 375×667 真实浏览器实测几何（v7.8.12 线上页 8 人桌）
  const anchor = { left: 17, right: 98, top: 234, bottom: 278, width: 81, height: 44 }; // 左中线座手牌
  const size = { width: 38, height: 28 }; // 旧表情气泡（v7.8.12）
  const obstacles = [
    { left: 37, right: 122, top: 175, bottom: 209 },                 // 上邻（左上座）名牌，底边 208 + 1
    { left: 145, right: 230, top: 148, bottom: 182 },                // 顶部中座名牌
    { left: 277, right: 359, top: 233, bottom: 279 },                // 右中线座手牌
    { left: 283, right: 333, top: 203, bottom: 230 },                // 右中线座牌型胶囊
    { left: 26, right: 109, top: 303, bottom: 335 },                 // 自己的名牌（在下方）
    { left: 132, right: 244, top: 226, bottom: 355, pot: true },     // 底池整块（v7.8.13 起 pot 硬禁区）
  ];
  const vp = { width: 375, height: 667 };
  const pos = bubblePlace(anchor, size, vp, obstacles);

  // 新口径：气泡留在自己手牌正上方（居中，窄间隙下宁可轻擦名牌）
  assert.equal(pos.side, 'top', '8 人桌中线位表情气泡必须留在自己手牌上方，不得侧翻');
  const cx = anchor.left + anchor.width / 2;
  assert.ok(Math.abs(pos.x + size.width / 2 - cx) < 0.01, `气泡中心应正对自己手牌中心，实际偏移 ${(pos.x + size.width / 2 - cx).toFixed(2)}`);
  assert.ok(pos.x + size.width <= anchor.right && pos.x >= anchor.left, '气泡水平仍落在自己手牌范围内');
  assert.equal(pos.y + size.height, anchor.top - 4, '气泡底边贴着自己手牌上沿 4px');

  // 底线：绝不压底池（旧实现侧翻到 x≈101..139 会压住底池 x132..244）
  const pot = { left: 132, right: 244, top: 226, bottom: 355 };
  assert.equal(overlapArea(pos.x, pos.y, size.width, size.height, pot), 0, '气泡不得压到底池区域');

  // 复算旧根因：同一几何下侧翻位确实压池
  assert.ok(overlapArea(101, 242, 38, 28, pot) > 0, '旧侧翻位 side-right 会压入底池左沿（根因可复现）');
});

test('v7.8.13 底池硬禁区：零重叠候选不存在时也在不压底池的候选里选位（两侧中线座对称）', () => {
  const bubblePlace = bubblePlaceFn();
  const vp = { width: 375, height: 667 };
  // 右中线座（镜像）真实锚点 + 左邻名牌障碍
  const anchor = { left: 268, right: 347, top: 234, bottom: 275, width: 79, height: 41 };
  const size = { width: 38, height: 28 };
  const pot = { left: 132, right: 244, top: 226, bottom: 355 };
  const obstacles = [
    { left: 146, right: 230, top: 148, bottom: 182 },
    { left: 253, right: 338, top: 175, bottom: 209 },
    { left: 17, right: 98, top: 233, bottom: 279 },
    { left: 267, right: 350, top: 303, bottom: 335 }, // 自己的名牌（在下方）
    { ...pot, pot: true },
  ];
  const pos = bubblePlace(anchor, size, vp, obstacles);
  assert.equal(pos.side, 'top');
  assert.equal(overlapArea(pos.x, pos.y, size.width, size.height, pot), 0, '右侧中线座气泡同样不得压底池');
  const cx = anchor.left + anchor.width / 2;
  assert.ok(Math.abs(pos.x + size.width / 2 - cx) < 0.01, '右侧中线座气泡仍居中对准自己手牌');
});

test('v7.8.13 收紧后：8 人桌中线位表情 32×20 可零重叠站在手牌上方（不再需要擦边或侧翻）', () => {
  const bubblePlace = bubblePlaceFn();
  const anchor = { left: 17, right: 98, top: 234, bottom: 278, width: 81, height: 44 };
  const size = { width: 32, height: 20 }; // v7.8.13 7-8 人桌窄屏表情气泡
  const obstacles = [
    { left: 37, right: 122, top: 175, bottom: 209 },
    { left: 145, right: 230, top: 148, bottom: 182 },
    { left: 26, right: 109, top: 303, bottom: 335 },
    { left: 132, right: 244, top: 226, bottom: 355, pot: true },
  ];
  const pos = bubblePlace(anchor, size, { width: 375, height: 667 }, obstacles);
  assert.equal(pos.side, 'top');
  assert.equal(pos.y + size.height, anchor.top - 4);
  assert.ok(pos.y >= 209, `气泡顶边 ${pos.y} 不应压到上邻名牌（底 209）`);
  assert.ok(Math.abs(pos.x + size.width / 2 - (anchor.left + anchor.width / 2)) < 0.01);
  for (const r of obstacles) {
    assert.equal(overlapArea(pos.x, pos.y, size.width, size.height, r), 0, '收紧后应零重叠避开名牌与底池');
  }
  // 聊天 2 行限宽 30vw（375→112px）后侧座夹在视口 pad 与底池左沿之间，仍不压池
  const longChat = bubblePlace(anchor, { width: 112, height: 34 }, { width: 375, height: 667 },
    obstacles, { topOnly: true });
  assert.equal(longChat.side, 'top');
  assert.ok(longChat.x >= 8 && longChat.x + 112 <= 132, `2 行聊天气泡应落在左 pad 与底池左沿之间，实际 ${longChat.x}..${longChat.x + 112}`);
  assert.equal(overlapArea(longChat.x, longChat.y, 112, 34, { left: 132, right: 244, top: 226, bottom: 355 }), 0);
});

test('v7.8.13 接线：placeBubble 底池整块入障碍并标 pot:true，保留 --arrow-x 与 topOnly 口径', () => {
  assert.match(html, /const potEl = document\.querySelector\('\.table-center'\);\s*\n\s*if\(potEl\)\{ const r = potEl\.getBoundingClientRect\(\);\s*\n\s*if\(r\.width\) obstacles\.push\(\{ left:r\.left, right:r\.right,\s*\n\s*top:r\.top-1, bottom:r\.bottom\+1, pot:true \}\); \}/);
  assert.ok(!/r\.left \+ r\.width\*\.28/.test(html), '旧底池中间 44% 窄障碍已移除');
  assert.match(html, /if\(potPen === 0 && \(!bestPotFree \|\| base < bestPotFree\.score\)\) bestPotFree = \{ \.\.\.pl, score: base \};/);
  assert.match(html, /if\(!bestClear && bestBase && bestBase\.potPen > 0 && bestPotFree\) bestBase = bestPotFree;/);
  assert.match(html, /const best = bestClear \|\| bestBase;/);
  // v7.8.9 箭头对齐与 v7.8.8 同槽动画未被破坏
  assert.match(html, /bub\.style\.setProperty\('--arrow-x', Math\.round\(pos\.arrowX\) \+ 'px'\);/);
  assert.match(html, /bub\.style\.setProperty\('--arrow-y', Math\.round\(pos\.arrowY\) \+ 'px'\);/);
  assert.match(html, /\{ topOnly: bub\.classList\.contains\('chat'\) \}/);
  assert.match(html, /\.seat \.bubble\.placed::after\{ left:var\(--arrow-x,50%\); \}/);
  assert.match(html, /animation:slot-pop-in \.24s cubic-bezier\(\.22,1\.15,\.36,1\) both !important/);
});

test('v7.8.13 样式：只在 7-8 人桌窄屏收紧气泡（表情 20 高 / 文字 10px / 聊天限宽 30vw），5-6 人与桌面不动', () => {
  // 新块只包在 max-width:640px 媒体查询里，选择器只命中 data-seats 7/8
  const b = html.indexOf('/* v7.8.13 7-8 人桌窄屏气泡收紧');
  assert.ok(b > 0, '缺少 v7.8.13 气泡收紧样式块');
  const block = html.slice(b, html.indexOf('</style>', b));
  assert.match(block, /^\/\* v7\.8\.13 7-8 人桌窄屏气泡收紧/);
  assert.match(block, /@media \(max-width:640px\)\{/);
  assert.match(block, /\.table\[data-seats="7"\] \.seat \.bubble,\s*\n\s*\.table\[data-seats="8"\] \.seat \.bubble\{\s*\n\s*font-size:10px; padding:\.07rem \.45rem; max-width:min\(46vw,170px\); \}/);
  assert.match(block, /\.table\[data-seats="7"\] \.seat \.bubble\.emoji,\s*\n\s*\.table\[data-seats="8"\] \.seat \.bubble\.emoji\{\s*\n\s*font-size:15px; min-width:32px; height:20px; padding:0 6px; \}/);
  assert.match(block, /\.table\[data-seats="7"\] \.seat \.bubble\.chat,\s*\n\s*\.table\[data-seats="8"\] \.seat \.bubble\.chat\{\s*\n\s*font-size:10px; line-height:1\.25; padding:\.18rem \.45rem;\s*\n\s*max-width:min\(30vw,150px\); max-height:calc\(2 \* 1\.25em \+ \.36rem\); \}\}/);
  assert.ok(!/\.table\[data-seats="6"\] \.seat \.bubble/.test(block), '5-6 人桌不收紧');
  assert.ok(!/^(\s*\.seat \.bubble|\s*\.table\[data-seats="[78]"\] \.seat \.bubble[^\n]*)\{[^}]*\}/m.test(block.split('@media')[0].replace(/\/\*[\s\S]*?\*\//, '')), '新块外不放开 7-8 人桌专属规则');
  // 原 5-6 人 / 通用表情与聊天基线保持原样
  assert.match(html, /\.seat \.bubble\.emoji\{\s*\n\s*display:grid; place-items:center; flex:none;\s*\n\s*min-width:38px; height:28px; padding:0 8px;/);
  assert.match(html, /\.seat \.bubble\.chat\{\s*\n\s*white-space:normal; word-break:normal; overflow-wrap:anywhere; text-align:center; line-height:1\.35;/);
});
