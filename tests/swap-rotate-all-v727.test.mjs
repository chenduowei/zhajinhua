// v7.2.7 换座全员依次逆时针旋转 + 首页胶囊实际放大。
// 用户实测：每个玩家都要依次平滑逆时针旋转移动，而不是只动两家、
// 其他的闪烁直接变化；编辑头像胶囊明显比单机对局按钮小一点。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));

test('全员真实位移：按屏幕位移判定移动，锚点轮转波及者同样逆时针旋转', () => {
  assert.match(html, /v7\.2\.7 换座全员依次逆时针旋转/);
  // 不再按座位号是否变化判定（旧版未换座者探身后落位直跳=闪烁）
  assert.match(fn, /const mover = Math\.hypot\(tx - sx, ty - sy\) > 4;/);
  assert.ok(!fn.includes('const mover = it.from !== it.to;'));
  assert.ok(!fn.includes('lift*0.08')); // 小幅探身已删
  assert.match(fn, /while\(a1 >= a0\) a1 -= Math\.PI\*2;/); // 恒逆时针
});

test('原地座位逆时针滑一格再回：真实位移参与轮转波浪', () => {
  assert.match(fn, /const stepAng = Math\.PI\*2 \/ Math\.max\(2, pending\.items\.length\);/);
  assert.match(fn, /const a = f\.a0 - lift\*stepAng\*0\.9;/);
  // 滑一格弧长计入时长口径，全员同一时长依次错峰
  assert.match(fn, /stepAng\*0\.9\*f\.r0/);
  assert.match(fn, /i\*45/);
});

test('首页胶囊实际放大：高主档+4px、宽与单机一致、内元素 44', () => {
  assert.match(html, /--home-id-h:calc\(var\(--home-main-h\) \+ 4px\);/);
  assert.match(html, /--home-inner-h:44px;/);
  const card = html.slice(html.lastIndexOf('#screen-home .home-main-row .id-card{'));
  const cardBlock = card.slice(0, card.indexOf('#screen-home .home-main-row .id-card .avatar{'));
  assert.match(cardBlock, /height:var\(--home-id-h\); min-height:var\(--home-id-h\);/);
  assert.match(html, /#screen-home \.home-main-row \.btn-start\{\s*height:var\(--home-main-h\);/);
});

test('版本与协议：APP v7.2.7，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.2\.7'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
