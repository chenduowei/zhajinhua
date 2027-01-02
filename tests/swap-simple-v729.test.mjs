// v7.2.9 换座两步逻辑（用户定版）。
// 第一步我与目标玩家互换（换空位我移到空位、中间顺势填格）；
// 第二步全部玩家依次平滑轮转，直到我落到最下方（v7.3.1 改最短弧，怎么近怎么转）。
// 锚点视角真实过程：第一步槽位 disp1 = 新座相对旧锚点，
// 第二步全员 disp 同减 k（k=我第一步 disp1）即最终槽位。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));
const cap = html.slice(html.indexOf('function captureSwapAnim'), html.indexOf('function playSwapAnim'));

test('v7.8.12 单段逻辑：逻辑换座先完成，全员沿椭圆最短弧旋到新槽位', () => {
  assert.match(cap, /const anchor = Game\.view \? viewAnchor\(Game\.view\)/);
  assert.match(fn, /const wrapDelta = d => \{/);
  assert.match(fn, /if\(Math\.abs\(Math\.abs\(d\) - Math\.PI\) < 1e-6\) return Math\.PI;/);
  assert.match(fn, /const delta = wrapDelta\(p2\.a - p0\.a\);/);
  assert.match(fn, /const a = f\.p0\.a \+ f\.delta\*t;/);
  assert.ok(!fn.includes('disp1Of')); // 旧两步 disp1 槽位已删
  assert.ok(!fn.includes('while(a2 >= a1)'));
  assert.ok(!fn.includes('while(a-ref < -Math.PI)'));
});

test('槽位没动的玩家不插克隆：新座直接可见零闪烁（最上↔最下时我与对家不动）', () => {
  assert.match(fn, /if\(Math\.hypot\(p2\.cx-p0\.cx, p2\.cy-p0\.cy\) < 1\.5\) return;/);
  assert.match(fn, /Game\.swapAnimTargets = new Set\(flights\.map\(f=>f\.it\.to\)\);/);
  assert.match(fn, /if\(!flights\.length\)\{ Game\.swapAnimTargets = null; Game\.swapAnimUntil = 0; return; \}/);
});

test('单段时长克制：480–950ms 随最大角行程、不错峰', () => {
  assert.match(fn, /const maxDeg = Math\.max\(\.\.\.flights\.map\(f=>Math\.abs\(deg\(f\.delta\)\)\)\);/);
  assert.match(fn, /const moveDur = maxDeg > 1 \? Math\.round\(Math\.min\(950, Math\.max\(480, 420 \+ maxDeg\*3\.2\)\)\) : 1;/);
  assert.ok(!/delay\s*:/.test(fn), '换座动画不应有错峰 delay'); // 不错峰
  assert.match(fn, /\{ duration:moveDur, easing:'linear', fill:'forwards' \}/);
  assert.ok(!fn.includes('stepAng'));
  assert.ok(!fn.includes('step1Dur') && !fn.includes('step2Dur') && !fn.includes('holdMs'));
});

test('零闪烁口径保留：克隆冻结、落位摘当前座、虚拟时钟', () => {
  assert.match(html, /\.swap-ghost, \.swap-ghost \*\{ animation:none !important; transition:none !important; \}/);
  assert.match(fn, /\[f\.target, swapPlateEl\(f\.it\.to\)\]/);
  assert.match(fn, /ghost\.animate\(frames/);
  assert.match(fn, /if\(reducedMotion\(\)\) return;/);
});

test('版本与协议：APP v7.8.12，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.12'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
