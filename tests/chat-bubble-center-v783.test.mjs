// v7.8.12 打字互动文字气泡不居中（用户实测「我发现打字发出去互动文字气泡不居中」）：
// 375×667 下 15 字气泡比两侧邻座名牌之间空隙更宽，旧 bubblePlace 在所有候选都躲不开障碍时，
// 仍按「压缩局部重叠」打分，把气泡横移 14%（约 27px）偏向一侧名牌，箭头也随之偏心。
// 修复：避得开（零重叠候选）仍优先避让；避不开时不再为局部重叠牺牲居中，按居中/贴锚的 base 分选位。
import { test } from 'node:test';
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

test('v7.8.12 375×667 实测回归：15 字打字气泡与箭头严格居中于手牌（不再被两侧名牌挤偏 27px）', () => {
  const bubblePlace = bubblePlaceFn();
  // 375×667 真实浏览器实测：自己座位手牌锚点 + 左右两座名牌/下注药丸障碍
  const anchor = { left: 133.9, right: 241.2, width: 107.3, top: 393, bottom: 452, height: 59 };
  const size = { width: 189.5, height: 24 };
  const obstacles = [
    { left: 44, right: 94, top: 350, bottom: 371 },   // 左下座药丸
    { left: 25, right: 122, top: 374, bottom: 410 },  // 左下座名牌
    { left: 281, right: 331, top: 350, bottom: 371 }, // 右下座药丸
    { left: 253, right: 350, top: 374, bottom: 410 }, // 右下座名牌
  ];
  const pos = bubblePlace(anchor, size, { width: 375, height: 667 }, obstacles, { topOnly: true });
  const cx = anchor.left + anchor.width / 2;
  assert.equal(pos.side, 'top');
  assert.ok(Math.abs(pos.x + size.width / 2 - cx) < 0.01, `气泡中心应正对手牌中心，实际偏移 ${pos.x + size.width / 2 - cx}`);
  assert.ok(Math.abs(pos.arrowX - size.width / 2) < 0.01, `箭头应指在手牌中心（=气泡中线），实际 arrowX=${pos.arrowX}`);
  assert.ok(pos.y + size.height <= anchor.top, '气泡底边不越手牌上沿');
  assert.ok(pos.x >= 8 && pos.x + size.width <= 375 - 8, '居中后仍在视口 pad 内');
});

test('v7.8.12 居中优先：空间足够时短气泡 / 不重叠时仍沿用手牌中心', () => {
  const bubblePlace = bubblePlaceFn();
  const anchor = { left: 133.9, right: 241.2, width: 107.3, top: 393, bottom: 452, height: 59 };
  const obstacles = [
    { left: 25, right: 122, top: 374, bottom: 410 },
    { left: 253, right: 350, top: 374, bottom: 410 },
  ];
  const size = { width: 63, height: 24 };
  const pos = bubblePlace(anchor, size, { width: 375, height: 667 }, obstacles, { topOnly: true });
  assert.ok(Math.abs(pos.x + size.width / 2 - (anchor.left + anchor.width / 2)) < 0.01);
  assert.equal(pos.arrowX, size.width / 2);
});

test('v7.8.12 避得开仍全避开：零重叠候选存在时不被居中偏好绑架（沿用 v7.3.3 避让红线）', () => {
  const bubblePlace = bubblePlaceFn();
  const anchor = { left: 180, right: 220, width: 40, top: 300, bottom: 340, height: 40 };
  const size = { width: 100, height: 30 };
  const obs = [
    { left: 120, right: 280, top: 250, bottom: 295 }, // 上方整片名牌
    { left: 150, right: 250, top: 352, bottom: 384 }, // 自己在下方
  ];
  const pos = bubblePlace(anchor, size, { width: 390, height: 844 }, obs);
  const overlap = obs.reduce((sum, r) =>
    sum + Math.max(0, Math.min(pos.x + size.width, r.right) - Math.max(pos.x, r.left))
        * Math.max(0, Math.min(pos.y + size.height, r.bottom) - Math.max(pos.y, r.top)), 0);
  assert.equal(overlap, 0, '有零重叠候选时应完全避开障碍');
});

test('v7.8.12 全被挡的 topOnly：不翻面不横移，仍居中贴在手牌上方', () => {
  const bubblePlace = bubblePlaceFn();
  const anchor = { left: 180, right: 220, width: 40, top: 300, bottom: 340, height: 40 };
  const size = { width: 150, height: 44 };
  const obs = [{ left: 0, right: 390, top: 180, bottom: 296 }];
  const pos = bubblePlace(anchor, size, { width: 390, height: 844 }, obs, { topOnly: true });
  assert.equal(pos.side, 'top');
  assert.ok(Math.abs(pos.x + size.width / 2 - 200) < 0.01);
  assert.ok(pos.y + size.height <= anchor.top);
});

test('v7.8.12 贴边仍钳进视口：居中放不下时允许横向让位并保箭头不出气泡', () => {
  const bubblePlace = bubblePlaceFn();
  const pos = bubblePlace(
    { left: 4, right: 44, width: 40, top: 300, bottom: 340, height: 40 },
    { width: 160, height: 30 }, { width: 390, height: 844 }, [], { topOnly: true });
  assert.ok(pos.x >= 8 && pos.x + 160 <= 390 - 8, '不出屏');
  assert.ok(pos.arrowX >= 14 && pos.arrowX <= 160 - 14, '箭头留在气泡内');
});

test('v7.8.12 样式与接线：打字气泡文字居中、居中优先用 base 分选、窗口变化清 lockedPos 重落位', () => {
  const m = html.match(/\.seat \.bubble\.chat\{[\s\S]*?\}/);
  assert.ok(m, '缺 .seat .bubble.chat 规则');
  assert.match(m[0], /text-align:center;/);
  assert.doesNotMatch(m[0], /text-align:left/);
  assert.match(html, /const best = bestClear \|\| bestBase;/);
  assert.match(html, /if\(anchorPen === 0 && obsPen === 0 && \(!bestClear \|\| base < bestClear\.score\)\) bestClear = \{ \.\.\.pl, score: base \};/);
  assert.match(html, /\{ topOnly: bub\.classList\.contains\('chat'\) \}\)/);
  assert.match(html, /if\(Game\.bubbles\) Object\.values\(Game\.bubbles\)\.forEach\(e=>\{ e\.lockedPos = null; \}\);/);
});
