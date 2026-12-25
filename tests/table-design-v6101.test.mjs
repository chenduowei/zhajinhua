import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const block = html.match(/\/\* @table-design-begin \*\/([\s\S]*?)\/\* @table-design-end \*\//)[1];
const { handLabelTier, fmtPlateChips, actBubbleState } = new Function(
  block + '; return { handLabelTier, fmtPlateChips, actBubbleState };'
)();

test('牌型标签按牌力三档：散牌灰褐/对子顺子暗金/金花顺金豹子红金', () => {
  assert.equal(handLabelTier('散牌 A'), 'hl-low');
  assert.equal(handLabelTier('对子 K'), 'hl-mid');
  assert.equal(handLabelTier('顺子 9'), 'hl-mid');
  assert.equal(handLabelTier('金花 Q'), 'hl-high');
  assert.equal(handLabelTier('顺金 K'), 'hl-high');
  assert.equal(handLabelTier('豹子 8'), 'hl-high');
  assert.equal(handLabelTier('235'), 'hl-high');
});

test('名牌筹码：十万以下原样，十万起万缩写防撑宽', () => {
  assert.equal(fmtPlateChips(0), '0');
  assert.equal(fmtPlateChips(99999), '99999');
  assert.equal(fmtPlateChips(100000), '10万');
  assert.equal(fmtPlateChips(123456), '12.3万');
  assert.equal(fmtPlateChips(1230000), '123万');
});

test('行动气泡只显示约 3 秒：新动作 fresh，同键不续期，过期不显示', () => {
  const a = actBubbleState(null, 'h1|0|跟注|10', 1000);
  assert.equal(a.fresh, true);
  assert.equal(a.show, true);
  assert.equal(a.until, 4000);
  const b = actBubbleState(a, 'h1|0|跟注|10', 2500);
  assert.equal(b.fresh, false);
  assert.equal(b.show, true);
  assert.equal(b.until, 4000);
  const c = actBubbleState(a, 'h1|0|跟注|10', 4500);
  assert.equal(c.show, false);
  const d = actBubbleState(a, 'h1|0|加注|20', 4500);
  assert.equal(d.fresh, true);
  assert.equal(d.until, 7500);
});

test('托盘在操作坞上方、状态角标进名牌、昵称不截断（定位断言）', () => {
  assert.match(html, /\.interact-tray\{ bottom:calc\(100% \+ 8px\)/);
  assert.match(html, /fmtPlateChips\(dispChips\)\)\}<\/span><\/span>\$\{stateDot\}/); // v7.0.7 徽章胶囊右侧 // v7.0.6 状态角标叠加头像
  assert.match(html, /\.seat \.plate \.nm,\.seat\.me \.plate \.nm\{ max-width:none; overflow:visible; text-overflow:clip; \}/); // v6.10.2 昵称永不截断
  assert.match(html, /\.seat\.me \.cards \.pcard \+ \.pcard\{ margin-left:-8px; \}/);
});
