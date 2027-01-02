// v7.4.35：质感十条——不加元素不占空间，只改光、影与材料
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('1 呢面吊灯感：桌心暖光 + 四周收暗，三主题共用 felt 变量', () => {
  assert.match(html, /radial-gradient\(ellipse 74% 60% at 50% 40%, rgba\(255,246,206,\.085\)/);
  assert.match(html, /radial-gradient\(ellipse at 50% 46%, rgba\(0,0,0,0\) 50%, rgba\(0,0,0,\.13\) 78%, rgba\(0,0,0,\.25\) 100%\)/);
  assert.match(html, /radial-gradient\(ellipse at 50% 42%, var\(--felt-center\) 0%, var\(--felt\) 45%, var\(--felt-deep\) 78%, var\(--felt-edge\) 100%\)/);
});

test('2 名牌玻璃高光 + 4 头像 1px 金圈（段位/状态框不被覆盖）', () => {
  assert.match(html, /\.seat \.plate\{\s+background:\s+linear-gradient\(180deg, rgba\(255,252,240,\.13\)/);
  assert.match(html, /inset 0 1px 0 rgba\(255,252,240,\.16\)/);
  assert.match(html, /\.avatar\{\s+border:1px solid rgba\(227,188,94,\.72\);/);
  assert.match(html, /\.avatar\.frame-gold\{ border-color:#f0d078;/);
  assert.match(html, /\.seat\.winner \.plate\{/); // 现形态赢家高光在名牌/手牌，头像只留段位框
  assert.match(html, /\.seat\.winner \.cards\{ filter:brightness\(1\.07\) saturate\(1\.05\); \}/);
});

test('3 按钮按下沉 1px：主按钮/操作钮/加注钮/图标钮，禁用不沉', () => {
  assert.match(html, /\.btn:not\(:disabled\):active\{ transform:translateY\(1px\) scale\(\.97,\.945\); \}/);
  assert.match(html, /\.act-btn:not\(:disabled\):active\{ transform:translateY\(1px\) scale\(\.955,\.92\); \}/);
  assert.match(html, /\.raise-chip:not\(:disabled\):active\{ transform:translateY\(1px\) scale\(\.93,\.90\); \}/);
  assert.match(html, /\.icon-btn:active,\.seg button:active\{ transform:translateY\(1px\) scale\(\.95\); \}/);
});

test('5 结算背景压暗一档：只压本局结算遮罩', () => {
  assert.match(html, /#modal-mask\{\s+background:\s+radial-gradient\(ellipse 90% 72% at 50% 42%, rgba\(0,0,0,\.42\) 0%, rgba\(0,0,0,\.68\) 72%\)/);
});

test('6 筹码边缘细齿纹：锥形齿纹只露外圈，加注钮不参与', () => {
  assert.match(html, /\.chip:not\(\.raise-chip\)::before\{/);
  assert.match(html, /background:repeating-conic-gradient\(from 0deg,/);
  assert.match(html, /mask:radial-gradient\(circle, rgba\(0,0,0,0\) 0 63%, #000 66% 100%\);/);
});

test('7 牌背菱格暗纹加深 + 8 底池数字金属金渐变', () => {
  assert.match(html, /M11 0 22 11 11 22 0 11Z/);
  assert.match(html, /background-size:calc\(var\(--w\)\*\.22\) calc\(var\(--w\)\*\.22\), auto, auto;/);
  assert.match(html, /\.pot-amount \.roll-strip > span,\.pot-amount \.roll-static\{/);
  assert.match(html, /background:linear-gradient\(180deg,#fff6d8 0%,#f6e3ae 30%,#e3bc5e 58%,#b98a2e 82%,#8a6414 100%\);/);
  assert.match(html, /-webkit-background-clip:text; background-clip:text;/);
});

test('9 抽屉 sheet 毛玻璃：面板半透明 + 背景模糊透出牌桌', () => {
  assert.match(html, /\.sheet-mask \.modal\.sheet\{/);
  assert.match(html, /color-mix\(in srgb, var\(--panel\) 90%, transparent\)/);
  assert.match(html, /backdrop-filter:blur\(8px\) saturate\(1\.15\);/);
});

test('10 toast 入场弹性过冲 1.02 + 减弱动效关闭 + 版本 v7.8.12 / 协议 v7.2.0', () => {
  assert.match(html, /\.toast-item\{ animation:toast-elastic-in \.34s cubic-bezier\(\.22,1\.32,\.36,1\) backwards; \}/);
  assert.match(html, /68%\{ opacity:1; transform:translateY\(0\) scale\(1\.02\); \}/);
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)\{\s+\.toast-item\{ animation:none !important; \}/);
  assert.match(html, /const APP_VERSION = 'v7\.8\.12'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
  assert.match(sw, /const VERSION = 'v7\.8\.12'/);
});
