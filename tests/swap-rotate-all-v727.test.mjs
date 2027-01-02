// v7.2.7 换座全员依次逆时针旋转 + 首页胶囊实际放大。
// 用户实测：每个玩家都要依次平滑逆时针旋转移动，而不是只动两家、
// 其他的闪烁直接变化；编辑头像胶囊明显比单机对局按钮小一点。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));

test('全员真实位移：按屏幕位移判定移动，槽位没动者新座直接可见（v7.8.12 单段最短弧）', () => {
  assert.match(fn, /if\(Math\.hypot\(p2\.cx-p0\.cx, p2\.cy-p0\.cy\) < 1\.5\) return;/);
  assert.match(fn, /const delta = wrapDelta\(p2\.a - p0\.a\);/);
  // 不再按座位号是否变化判定
  assert.ok(!fn.includes('const mover = it.from !== it.to;'));
  assert.ok(!fn.includes('lift*0.08')); // 小幅探身已删
  assert.match(fn, /const wrapDelta = d => \{/);
  assert.match(fn, /if\(Math\.abs\(Math\.abs\(d\) - Math\.PI\) < 1e-6\) return Math\.PI;/);
});

test('v7.2.9 全员统一时长不错峰：单段 moveDur 按最大角行程', () => {
  assert.ok(!fn.includes('stepAng'));
  assert.match(fn, /const maxDeg = Math\.max\(\.\.\.flights\.map\(f=>Math\.abs\(deg\(f\.delta\)\)\)\);/);
  assert.match(fn, /const moveDur = maxDeg > 1/);
  assert.ok(!/delay\s*:/.test(fn), '换座动画不应有错峰 delay'); // 不错峰
  assert.match(fn, /\{ duration:moveDur, easing:'linear', fill:'forwards' \}/);
});

test('首页胶囊实际放大：高主档+4px、宽与单机一致、内元素 44', () => {
  assert.match(html, /--home-id-h:calc\(var\(--home-main-h\) \+ 4px\);/);
  assert.match(html, /--home-inner-h:44px;/);
  const card = html.slice(html.lastIndexOf('#screen-home .home-main-row .id-card{'));
  const cardBlock = card.slice(0, card.indexOf('#screen-home .home-main-row .id-card .avatar{'));
  assert.match(cardBlock, /height:var\(--home-id-h\); min-height:var\(--home-id-h\);/);
  assert.match(html, /#screen-home \.home-main-row \.btn-start\{\s*height:var\(--home-main-h\);/);
});

test('版本与协议：APP v7.8.12，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.12'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
