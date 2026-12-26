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
  assert.match(html, /v7\.2\.9 换座两步逻辑/);
  assert.match(cap, /const anchor = Game\.view \? viewAnchor\(Game\.view\)/);
  assert.match(fn, /const disp1Of = it => \(\(it\.to - anchor\) % n \+ n\) % n;/);
  assert.match(fn, /const k = meItem \? disp1Of\(meItem\) : 0;/);
  assert.match(fn, /while\(a2-a1 > Math\.PI\) a2 -= Math\.PI\*2;/); // 第二步最短弧
  assert.match(fn, /while\(a2-a1 < -Math\.PI\) a2 \+= Math\.PI\*2;/);
  assert.ok(!fn.includes('while(a2 >= a1)')); // 不再恒逆时针
});

test('不涉及我时只有第一步，旁人不动', () => {
  assert.match(fn, /if\(!moved1 && !k\)\{ Game\.swapAnimTargets\.delete\(it\.to\); return; \}/);
});

test('两步时长克制：互换 480 + 轮转封顶 700 + 小错峰', () => {
  assert.match(fn, /const dur1 = 480;/);
  assert.match(fn, /const effK = k \? Math\.min\(k, n-k\) : 0;/);
  assert.match(fn, /const dur2 = k \? Math\.min\(700, 340 \+ effK\*80\) : 0;/);
  assert.match(fn, /delay2: disp1Of\(it\)\*stagger/);
  assert.ok(!fn.includes('stepAng') && !fn.includes('lift'));
});

test('零闪烁口径保留：克隆冻结、落位摘当前座、虚拟时钟', () => {
  assert.match(html, /\.swap-ghost, \.swap-ghost \*\{ animation:none !important; transition:none !important; \}/);
  assert.match(fn, /\[f\.target, swapPlateEl\(f\.it\.to\)\]/);
  assert.match(fn, /Math\.min\(17, Math\.max\(0, now-lastNow\)\)/);
  assert.match(fn, /if\(reducedMotion\(\)\) return;/);
});

test('版本与协议：APP v7.3.1，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.3\.1'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
