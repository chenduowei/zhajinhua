// v7.3.5 全面响应式收官（2026-12-26 用户定：完美适配手机竖屏/iPad 横竖屏/
// 电脑横屏/各种人数/所有可能性，间距协调统一、不浪费空间同时保持呼吸感；
// 追加：清晰度/细腻质感/数字底纹消失/精美绝伦）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离：以现行间距体系标识符为锚（--sp-* 定义处起）
const block = html.slice(html.indexOf(':root{ --sp-1:4px'));

test('统一间距体系 --sp-* 驱动桌外留白', () => {
  assert.match(block, /--sp-1:4px; --sp-2:8px; --sp-3:12px; --sp-4:16px; --sp-5:24px;/);
  assert.match(block, /\.table-wrap\{ padding:var\(--sp-4\) var\(--sp-3\) var\(--sp-3\); \}/);
});

test('大手机首页列宽与海报标题对齐 402', () => {
  assert.match(block, /@media \(min-width:415px\) and \(max-width:640px\)\{\s*#screen-home\{ --home-col:402px; \}/);
});

test('iPad 竖屏：首页列440/桌心300/底池2.7rem/记录320', () => {
  assert.match(block, /@media \(min-width:641px\) and \(max-width:900px\) and \(orientation:portrait\)/);
  assert.match(block, /#screen-home\{ --home-col:440px; --home-gap:18px; \}/);
  assert.match(block, /\.table-center\{ width:min\(42%,300px\);/);
  assert.match(block, /\.pot-amount\{ font-size:2\.7rem; \}/);
  assert.match(block, /\.log-panel\{ width:min\(320px,calc\(100vw - 24px\)\); \}/);
});

test('iPad 横屏901-1279：牌桌1.62宽高比按高度预算放宽不浪费空间', () => {
  assert.match(block, /@media \(min-width:901px\) and \(max-width:1279px\) and \(orientation:landscape\)/);
  assert.match(block, /\.table\{ width:min\(94vw,calc\(\(100dvh - 186px\) \* 1\.62\)\); aspect-ratio:1\.62\/1; \}/);
  assert.match(block, /\.pot-amount\{ font-size:2\.9rem; \}/);
});

test('大桌面≥1600 首页列440/等候680', () => {
  assert.match(block, /@media \(min-width:1600px\)\{\s*#screen-home\{ --home-col:440px; \}/);
  assert.match(block, /\.lobby-wrap\{ width:min\(680px,100%\); \}/);
});

test('数字底纹消失：毡面/桌体/首页/牌面编织纹撤除只留干净渐变', () => {
  // 质感层以现行字体平滑标识符为锚
  const tex = block.slice(block.indexOf('html{ -webkit-font-smoothing:antialiased;'));
  assert.ok(!tex.includes('repeating-linear-gradient'), '质感层不得再引入编织底纹');
  assert.match(tex, /\.table-wrap\{ background:none; \}/);
  assert.match(tex, /-webkit-font-smoothing:antialiased;/);
  assert.match(tex, /\.pot-amount, \.seat \.plate \.chips, \.roll-num \{\s*font-variant-numeric:tabular-nums; background:none; \}/);
});

test('气泡障碍：底池内容列放宽+单注行实测入障碍（320不盖单注）', () => {
  // v7.8.13：底池障碍从「中间 44% 窄条」放宽为整块 .table-center 并标 pot:true 硬禁区
  assert.match(html, /obstacles\.push\(\{ left:r\.left, right:r\.right,\s*\n\s*top:r\.top-1, bottom:r\.bottom\+1, pot:true \}\);/);
  assert.match(html, /const stakeEl = document\.querySelector\('\.stake-line'\);/);
});
