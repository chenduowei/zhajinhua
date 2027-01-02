// v7.4.36：抽屉毛玻璃流畅修复——保透绿、砍双层大 blur 开销
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('遮罩撤模糊只压暗，面板 blur 8px + 不透明度 90/93 保透绿可读', () => {
  assert.match(html, /\.sheet-mask\{ background:rgba\(2,6,4,\.48\);\s+-webkit-backdrop-filter:none; backdrop-filter:none; \}/);
  assert.match(html, /color-mix\(in srgb, var\(--panel\) 90%, transparent\)/);
  assert.match(html, /color-mix\(in srgb, var\(--panel2\) 93%, transparent\)/);
  assert.match(html, /backdrop-filter:blur\(8px\) saturate\(1\.15\);/);
  assert.doesNotMatch(html, /\.sheet-mask \.modal\.sheet\{[^}]*blur\(18px\)/);
});

test('滑动动画期间 backdrop 归零、落定才升 8px，关闭先撤模糊', () => {
  assert.match(html, /@keyframes sheet-in\{\s+0%\{ opacity:0; transform:translateY\(22%\) scale\(\.985\);/);
  assert.match(html, /65%\{ -webkit-backdrop-filter:blur\(0px\) saturate\(1\); backdrop-filter:blur\(0px\) saturate\(1\); \}/);
  assert.match(html, /@keyframes sheet-out\{/);
  assert.match(html, /40%,100%\{ -webkit-backdrop-filter:blur\(0px\) saturate\(1\); backdrop-filter:blur\(0px\) saturate\(1\); \}/);
  assert.match(html, /\.sheet-mask\.open \.modal\.sheet\{ will-change:transform; \}/);
});

test('减弱动效仍关 sheet 动画（静态 blur 8 不受影响）', () => {
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)\{ \.modal\.sheet, \.sheet-mask\.open\{ animation:none !important; \}\}/);
});

test('版本 v7.8.13 / 协议 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.13'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
  assert.match(sw, /const VERSION = 'v7\.8\.13'/);
});

test('聊天/记录抽屉毛玻璃通透度微调：8px 小半径 + 80/84% 半透明底 + 亮边内高光', () => {
  assert.match(html, /\.log-panel\{\s*background:\s*radial-gradient\(120% 58% at 50% -8%, rgba\(246,227,174,\.15\) 0%, rgba\(246,227,174,0\) 60%\),\s*linear-gradient\(180deg,\s*color-mix\(in srgb, var\(--panel\) 80%, transparent\),\s*color-mix\(in srgb, var\(--panel2\) 84%, transparent\)\);\s*border-color:rgba\(246,227,174,\.34\);\s*-webkit-backdrop-filter:blur\(8px\) saturate\(1\.25\);\s*backdrop-filter:blur\(8px\) saturate\(1\.25\);/);
  assert.match(html, /color-mix\(in srgb, var\(--panel2\) 84%, transparent\)\);[\s\S]{0,300}inset 0 1px 0 rgba\(255,252,240,\.22\)/);
  // v7.4.36 的流畅修复原样保留：sheet 遮罩不模糊、面板模糊仍 8px、滑动归零落定才上
  assert.match(html, /@keyframes sheet-in\{[\s\S]{0,240}backdrop-filter:blur\(0px\) saturate\(1\); [\s\S]{0,240}backdrop-filter:blur\(8px\) saturate\(1\.15\);/);
});
