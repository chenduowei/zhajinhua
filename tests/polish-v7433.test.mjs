// v7.4.33：实物感克制版——只加三处触感，不加木纹/皮革/筹码堆，不动几何
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('牌面纸纹+落影：SVG 噪点纸纹叠象牙纸面，接触影+右下落影', () => {
  assert.match(html, /\.pcard \.face\{\s+background:/);
  assert.match(html, /feTurbulence type='fractalNoise'/);
  assert.match(html, /background-size:120px 120px, auto;/);
  assert.match(html, /\.pcard \.face\{\s+background:[\s\S]*?box-shadow:0 1px 2px rgba\(0,0,0,\.38\), 2px 7px 16px rgba\(0,0,0,\.36\)/);
  assert.match(html, /\.pcard \.back\{\s+box-shadow:0 1px 2px rgba\(0,0,0,\.40\), 2px 7px 16px rgba\(0,0,0,\.38\)/);
  // 赢家金光仍在（特异性更高，不被落影盖掉）
  assert.match(html, /\.pcard\.win-glow \.face\{ box-shadow:0 0 0 2px var\(--gold-bright\)/);
});

test('飞筹重量感阴影：下注/收池共用 flyOneChip 一路升空扩散、落地收紧变深，釉面内高光全程保留', () => {
  const apex = html.match(/boxShadow:'0 22px 26px rgba\(0,0,0,\.16\)/g) || [];
  const land = html.match(/boxShadow:'0 1px 3px rgba\(0,0,0,\.56\)/g) || [];
  assert.equal(apex.length, 1);
  assert.equal(land.length, 1);
  assert.match(html, /function flyOneChip\(seatEl, potEl, spec, i, count\)/);
  assert.match(html, /inset 0 2px 3px rgba\(255,255,255,\.35\), inset 0 -4px 7px rgba\(0,0,0,\.34\)/);
});

test('桌心底池极淡呢面光晕：常驻柔光垫底，档位辉光留一档底光', () => {
  assert.match(html, /\.table-center::before\{\s+content:""; display:block; position:absolute; inset:-20% -14%;/);
  assert.match(html, /radial-gradient\(ellipse at 50% 50%, rgba\(255,240,200,\.10\) 0%/);
  assert.match(html, /\.table-center::after\{ opacity:calc\(\.16 \+ var\(--pot-glow,0\)\*\.84\); \}/);
});

test('版本 v7.8.11 / 协议 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.11'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
  assert.match(sw, /const VERSION = 'v7\.8\.11'/);
});
