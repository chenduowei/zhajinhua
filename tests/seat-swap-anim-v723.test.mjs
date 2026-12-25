// v7.2.3 换座动画：名牌 FLIP 弧线飞行，全桌同看，减弱动效淡入降级。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('换座前广播座位映射，客人先抓旧位置再播', () => {
  assert.match(html, /function announceSwapAnim\(map\)\{[\s\S]*?relayToAll\(\{ t:MSG\.ROOM_EVT, kind:'swap-anim', map \}, null\);[\s\S]*?return captureSwapAnim\(map\);/);
  assert.match(html, /if\(msg\.kind==='swap-anim'\)\{[\s\S]*?Game\.pendingSwapAnim = captureSwapAnim\(msg\.map\);/);
  // 客人新状态渲染后才播放（STATE 与 LOBBY 两路）
  assert.equal((html.match(/playPendingSwapAnim\(\);/g) || []).length, 2);
});

test('真人互换与换空位都走动画（performSwap / moveToEmptySeat）', () => {
  assert.match(html, /function performSwap\(a, b\)\{[\s\S]*?const pending = announceSwapAnim\(map\);[\s\S]*?roomSyncAfter\(\);\s*playSwapAnim\(pending\);/);
  assert.match(html, /function moveToEmptySeat\(a\)\{[\s\S]*?map\[i\] = i===a \? list\.length-1 : \(i>a \? i-1 : i\)[\s\S]*?playSwapAnim\(pending\);/);
});

test('弧线飞行（v7.2.6 平滑轮转）：时长随弧长、依次错峰、克隆体无光晕不挡操作', () => {
  assert.match(html, /720 \+ maxArc\*0\.5/);
  assert.match(html, /while\(a1 >= a0\) a1 -= Math\.PI\*2;.*恒逆时针走/);
  assert.match(html, /i\*45/); // 依次错峰出发（v7.2.6 均匀 45ms）
  assert.match(html, /原地座位整座逆时针滑一格再平滑回位/); // v7.2.7 未换座者真实位移
  assert.ok(!/\.swap-ghost\{[^}]*drop-shadow/.test(html)); // v7.2.6 去光晕滤镜防闪烁
});

test('飞行期间目标整座隐藏防重影，结束与兜底都清理', () => {
  assert.match(html, /\.seat\.swap-hidden > \*, \.plate\.swap-hidden, \.seat-chip\.swap-hidden\{ opacity:0 !important; \}/);
  assert.match(html, /Game\.swapAnimTargets\.has\(seatIdx\)/); // 重渲染不露重影
  assert.match(html, /safety = setTimeout\(finishAll, dur \+ maxDelay \+ 1500\);/); // 切后台兜底清理
});

test('减弱动效直接落位，协议保持 v7.2.0', () => {
  assert.match(html, /if\(reducedMotion\(\)\) return;/);
  assert.ok(!html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim')).includes('.animate(')); // v7.2.6 直接落位不淡入空拍
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});

test('7-8 人去挤：坐标沿椭圆拉开（桌面/手机/横屏）', () => {
  assert.match(html, /8:\[\[50,86\],\[9\.5,70\],\[8\.5,43\],\[21,17\],\[50,12\],\[79,17\],\[91\.5,43\],\[90\.5,70\]\]/);
  assert.match(html, /8:\[\[50,84\],\[15,72\],\[15,46\],\[20,22\],\[50,13\],\[80,22\],\[85,46\],\[85,72\]\]/);
  assert.match(html, /7:\[\[50,84\],\[15\.5,69\],\[15,43\],\[28,18\.5\],\[72,18\.5\],\[85,43\],\[84\.5,69\]\]/);
});

test('7-8 人去挤：座位舱/手牌/名牌收一档，≤6 人不动', () => {
  assert.match(html, /@media \(min-width:1024px\)\{\s*\.table\[data-seats="7"\] \.seat,\.table\[data-seats="8"\] \.seat\{\s*width:140px; height:130px;/);
  assert.match(html, /\.table\[data-seats="8"\] \.seat \.pcard\{ --w:46px; \}/);
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\)\{\s*\.table\[data-seats="7"\] \.seat,\.table\[data-seats="8"\] \.seat\{\s*width:94px; height:96px;/);
  assert.match(html, /\.table\[data-seats="8"\] \.seat\.me \.pcard\{ --w:34px; \}/);
});
