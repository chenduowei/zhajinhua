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

test('两步逻辑：disp1 槽位 + 全员最短弧转 k 格我落底部', () => {
  // 两步现标识符：step1Dur/step2Dur/holdMs（注释已剥离）
  assert.match(fn, /const step1Dur =[\s\S]*?const step2Dur =[\s\S]*?const holdMs = \(step1Dur && step2Dur\) \? 150 : 0;/);
  assert.match(cap, /const anchor = Game\.view \? viewAnchor\(Game\.view\)/);
  assert.match(fn, /const disp1Of = it => \(\(it\.to - anchor\) % n \+ n\) % n;/);
  assert.match(fn, /const k = meItem \? disp1Of\(meItem\) : 0;/);
  assert.match(fn, /const unwrap = \(a, ref\)/); // 第二步最短弧
  assert.match(fn, /while\(a-ref < -Math\.PI\) a \+= Math\.PI\*2;/);
  assert.ok(!fn.includes('while(a2 >= a1)')); // 不再恒逆时针
});

test('不涉及我时只有第一步，旁人不动', () => {
  assert.match(fn, /if\(!moved1 && !k\)\{ Game\.swapAnimTargets\.delete\(it\.to\); return; \}/);
});

test('两步时长克制：互换封顶 900 + 轮转封顶 950 + 不错峰', () => {
  assert.match(fn, /const step1Dur =/); assert.match(fn, /const step2Dur =/);
  assert.match(fn, /disp1Of\(meItem\)/);
  assert.match(fn, /step2Dur/);
  assert.match(fn, /const step1Dur = maxLeg1 > 1 \? Math\.round\(Math\.min\(900, Math\.max\(480, 420 \+ maxLeg1\*2\.6\)\)\) : 0;/);
  assert.match(fn, /const step2Dur = maxLeg2 > 1 \? Math\.round\(Math\.min\(950, Math\.max\(480, 420 \+ maxLeg2\*3\.2\)\)\) : 0;/);
  assert.ok(!/delay\s*:/.test(fn), '换座动画不应有错峰 delay'); // 不错峰
  assert.match(fn, /\{ duration:moveDur, easing:'linear', fill:'forwards' \}/);
  assert.ok(!fn.includes('stepAng'));
});

test('零闪烁口径保留：克隆冻结、落位摘当前座、虚拟时钟', () => {
  assert.match(html, /\.swap-ghost, \.swap-ghost \*\{ animation:none !important; transition:none !important; \}/);
  assert.match(fn, /\[f\.target, swapPlateEl\(f\.it\.to\)\]/);
  assert.match(fn, /ghost\.animate\(frames/);
  assert.match(fn, /if\(reducedMotion\(\)\) return;/);
});

test('版本与协议：APP v7.6.10，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.10'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
