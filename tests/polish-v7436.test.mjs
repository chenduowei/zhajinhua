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
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)\{ \.modal\.sheet, \.sheet-mask\.open\{ animation:none !important; \} \}/);
});

test('版本 v7.4.36 / 协议 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.36'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
  assert.match(sw, /const VERSION = 'v7\.4\.36'/);
});
