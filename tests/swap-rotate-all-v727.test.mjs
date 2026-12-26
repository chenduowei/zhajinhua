// v7.2.7 换座全员依次逆时针旋转 + 首页胶囊实际放大。
// 用户实测：每个玩家都要依次平滑逆时针旋转移动，而不是只动两家、
// 其他的闪烁直接变化；编辑头像胶囊明显比单机对局按钮小一点。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));

test('全员真实位移：按屏幕位移判定移动，锚点轮转波及者同样轮转（v7.3.1 最短弧）', () => {
  assert.match(html, /v7\.2\.9 换座两步逻辑/);
  // 不再按座位号是否变化判定（旧版未换座者探身后落位直跳=闪烁）
  assert.match(fn, /const disp1Of = it =>/);
  assert.ok(!fn.includes('const mover = it.from !== it.to;'));
  assert.ok(!fn.includes('lift*0.08')); // 小幅探身已删
  assert.match(fn, /while\(a2-a1 > Math\.PI\) a2 -= Math\.PI\*2;/); // 第二步最短弧（v7.3.1）
});

test('v7.2.9 两步：不涉及我旁人不动，第二步依次错峰', () => {
  assert.ok(!fn.includes('stepAng'));
  assert.match(fn, /不涉及我：旁人不动/);
  assert.match(fn, /delay2: disp1Of\(it\)\*stagger/);
});

test('首页胶囊实际放大：高主档+4px、宽与单机一致、内元素 44', () => {
  assert.match(html, /--home-id-h:calc\(var\(--home-main-h\) \+ 4px\);/);
  assert.match(html, /--home-inner-h:44px;/);
  const card = html.slice(html.lastIndexOf('#screen-home .home-main-row .id-card{'));
  const cardBlock = card.slice(0, card.indexOf('#screen-home .home-main-row .id-card .avatar{'));
  assert.match(cardBlock, /height:var\(--home-id-h\); min-height:var\(--home-id-h\);/);
  assert.match(html, /#screen-home \.home-main-row \.btn-start\{\s*height:var\(--home-main-h\);/);
});

test('版本与协议：APP v7.3.5，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.3\.5'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
