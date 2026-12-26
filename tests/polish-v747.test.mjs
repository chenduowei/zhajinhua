// v7.4.7：已亮牌三字与牌型胶囊共用槽位不同时显示、居中占槽
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('已亮牌文案精简三字，两处调用同口径', () => {
  assert.equal((html.match(/toast\('已亮牌', 2600, true\)/g) || []).length, 2);
  assert.doesNotMatch(html, /toast\('已亮牌[，,]/);
});
test('同槽轮换：占槽时牌型胶囊暂退，重渲染与气泡过期不提前淡回', () => {
  assert.match(html, /Game\.shownSlotUntil = Date\.now\(\) \+ \(ms \|\| 2600\)/);
  assert.match(html, /\(isMeSeat && Game\.shownSlotUntil > Date\.now\(\)\)\) \? ' swapped-out'/);
  assert.match(html, /if\(lab && !\(Game\.shownSlotUntil > Date\.now\(\)\)\) lab\.classList\.remove\('swapped-out'\)/);
  assert.match(html, /if\(l2 && !\(Game\.bubbles && Game\.bubbles\[Game\.myIdx\]\)\) l2\.classList\.remove\('swapped-out'\)/);
});
test('居中占槽：水平对齐手牌中心、垂直对齐胶囊槽，不走侧移回退', () => {
  assert.match(html, /function positionNearHandToast\(t, inSlot\)/);
  assert.match(html, /const cx = r\.left \+ r\.width \/ 2;/);
  assert.match(html, /a\.top \+ \(a\.height - t\.offsetHeight\) \/ 2/);
  assert.match(html, /positionNearHandToast\(t, true\)/);
});
test('版本与协议：APP v7.4.17，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.17'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
test('全桌倒计时环统一：自己闷牌/看牌/他人同粗细同色同轨道无专属差异', () => {
  const block = html.slice(html.indexOf('v7.4.7 全桌倒计时环统一口径'));
  assert.match(block, /\.seat \.plate\.turn-ring,\.seat\.me \.plate\.turn-ring\{/);
  assert.match(block, /\.seat \.plate\.turn-ring::after,\.seat\.me \.plate\.turn-ring::after\{[^}]*inset:-4px; padding:3px;/);
  assert.match(block, /var\(--ring-c,#ffd76a\)/);
  assert.match(block, /rgba\(0,0,0,\.48\) 0\)/);
  // 颜色只走 ringColor 同一函数，与 seen/闷牌无关
  assert.match(html, /--ring-c:\$\{ringColor\(view\.turnLeft\)\}/);
  assert.doesNotMatch(html, /seen[^\n]{0,40}ringColor|ringColor[^\n]{0,40}seen/);
});
