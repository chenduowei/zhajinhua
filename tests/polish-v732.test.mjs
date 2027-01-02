// v7.3.2 三条打磨（2026-12-26 用户实测）：
// 1 竖屏 8 人呼吸再分配 2 换座克制零闪烁 3 互动面板悬浮不挤桌。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离：锚点改现 CSS 规则（7/8 人舱高层），block 仍为该层起的尾段
const block = html.slice(html.indexOf('height:100px; margin-top:-50px; --bet-bottom:37px; }\n'
  + '        .table[data-seats="7"] .seat.me,.table[data-seats="8"] .seat.me{\n'
  + '          height:104px; margin-top:-52px; --bet-bottom:38px; }}'));
const fn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));

test('竖屏 7-8 人间隙约 5px：舱高 100/104、320 档 92/98', () => {
  assert.match(block, /height:100px; margin-top:-50px; --bet-bottom:37px/);
  assert.match(block, /height:104px; margin-top:-52px; --bet-bottom:38px/);
  assert.match(block, /height:92px; margin-top:-46px; --bet-bottom:35px/);
  assert.match(html, /8:\[\[50,84\.5\],\[13,75\],\[13,46\],\[16\.5,17\.5\],\[50,11\.5\],\[83\.5,17\.5\],\[87,46\],\[87,75\]\]/);
});
test('换座克制：降速时长、零错峰、正弦缓动（v7.8.12 单段单一时长）', () => {
  assert.match(fn, /const moveDur = maxDeg > 1 \? Math\.round\(Math\.min\(950, Math\.max\(480, 420 \+ maxDeg\*3\.2\)\)\) : 1;/);
  assert.match(fn, /const pol = r =>/); // 椭圆极坐标
  assert.match(fn, /Math\.cos\(a\)\*r\*Rx/);
  assert.doesNotMatch(fn, /delay/); // 不错峰：全员同 moveDur、无 delay
  assert.match(fn, /smoother/);
});
test('换座弦线微弧：单段最短弧沿椭圆、路径短峰值速度低（v7.8.12）', () => {
  assert.match(fn, /const pol = r =>/); // 椭圆弧
  assert.match(fn, /const wrapDelta = d =>/); // 最短弧（旧两步径向让行已删）
  assert.match(fn, /const a = f\.p0\.a \+ f\.delta\*t;/);
  assert.match(fn, /const r = f\.p0\.r \+ \(f\.p2\.r-f\.p0\.r\)\*t;/);
});
test('互动面板悬浮不挤桌：牌桌 transform none、贴坞底毛玻璃', () => {
  assert.match(block, /#screen-game:has\(#interact-tray:not\(\[hidden\]\)\) \.table-wrap\{ transform:none; \}/);
  assert.match(block, /backdrop-filter:blur\(10px\)/);
  assert.doesNotMatch(block, /translateY\(-58px\)/);
});
test('320 桌心收窄且名牌不压桌心、不贴边裁切', () => {
  assert.match(block, /width:min\(32%,94px\)/);
  assert.match(block, /\.table\[data-seats="7"\] \.seat\.pos-edge-l,\.table\[data-seats="8"\] \.seat\.pos-edge-l\{ --edge-dx:8px; --pill-dx:8px; \}/);
  assert.match(block, /\.table\[data-seats="7"\] \.seat\.pos-edge-r,\.table\[data-seats="8"\] \.seat\.pos-edge-r\{ --edge-dx:-8px; --pill-dx:-8px; \}/);
});
