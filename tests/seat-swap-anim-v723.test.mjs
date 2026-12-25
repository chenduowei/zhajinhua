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

test('弧线飞行（v7.2.5 整座轮转）：880ms 沿桌边弧采样、依次错峰、金色光晕克隆体不挡操作', () => {
  assert.match(html, /const dur = reduced \? 200 : 880;/);
  assert.match(html, /while\(a1 >= a0\) a1 -= Math\.PI\*2;.*恒逆时针走/);
  assert.match(html, /i\*40/); // 依次错峰出发（v7.2.5 收敛）
  assert.match(html, /整座逆时针小幅探身再回/); // 未换座者也参与轮转波浪
  assert.match(html, /\.swap-ghost\{ position:fixed !important;[^}]*pointer-events:none;[^}]*drop-shadow\(0 0 14px rgba\(246,227,174,\.55\)\)/);
});

test('飞行期间目标整座隐藏防重影，结束与兜底都清理', () => {
  assert.match(html, /\.seat\.swap-hidden > \*, \.plate\.swap-hidden, \.seat-chip\.swap-hidden\{ opacity:0 !important; \}/);
  assert.match(html, /Game\.swapAnimTargets\.has\(seatIdx\)/); // 重渲染不露重影
  assert.match(html, /setTimeout\(\(\)=>\{ if\(ghost\.isConnected\) finish\(\); \}, dur \+ delay \+ 500\);/);
});

test('减弱动效降级淡入，协议保持 v7.2.0', () => {
  assert.match(html, /const reduced = reducedMotion\(\);/);
  assert.match(html, /anim = ghost\.animate\(\[\{ opacity:0 \}, \{ opacity:1 \}\]/);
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
