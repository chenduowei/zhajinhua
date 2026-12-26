// v7.3.2 三条打磨（2026-12-26 用户实测）：
// 1 竖屏 8 人呼吸再分配 2 换座克制零闪烁 3 互动面板悬浮不挤桌。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const block = html.slice(html.indexOf('v7.3.2 三条打磨'));
const fn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));

test('竖屏 7-8 人间隙约 5px：舱高 100/104、320 档 92/98', () => {
  assert.match(block, /height:100px; margin-top:-50px; --bet-bottom:37px/);
  assert.match(block, /height:104px; margin-top:-52px; --bet-bottom:38px/);
  assert.match(block, /height:92px; margin-top:-46px; --bet-bottom:35px/);
  assert.match(html, /8:\[\[50,84\.5\],\[13,75\],\[13,46\],\[16\.5,17\.5\],\[50,11\.5\],\[83\.5,17\.5\],\[87,46\],\[87,75\]\]/);
});
test('换座克制：降速时长、零错峰、正弦缓动（v7.3.6）', () => {
  assert.match(fn, /const moveDur = Math\.round\(Math\.min\(3200, Math\.max\(900, maxPath\*2\.1\)\)\);/);
  assert.match(fn, /单轨迹：p0→p1/);
  assert.match(fn, /const stagger = 0;/);
  assert.match(fn, /Math\.cos\(Math\.PI\*t\)/);
});
test('换座弦线微弧：路径短、峰值速度低', () => {
  assert.match(fn, /单轨迹：p0→p1/);
  assert.match(fn, /Math\.min\(2, f\.pathLen\*\.01\)/);
});
test('互动面板悬浮不挤桌：牌桌 transform none、贴坞底毛玻璃', () => {
  assert.match(block, /#screen-game:has\(#interact-tray:not\(\[hidden\]\)\) \.table-wrap\{ transform:none; \}/);
  assert.match(block, /backdrop-filter:blur\(10px\)/);
  assert.doesNotMatch(block, /translateY\(-58px\)/);
});
test('320 桌心收窄且名牌不压桌心、不贴边裁切', () => {
  assert.match(block, /width:min\(32%,94px\)/);
  assert.match(block, /pos-edge-l \.plate[\s\S]*?translateX\(-44%\)/);
  assert.match(block, /pos-edge-r \.plate[\s\S]*?translateX\(-52%\)/);
});
