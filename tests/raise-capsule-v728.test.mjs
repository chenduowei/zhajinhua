// v7.2.8 加注胶囊刚好覆盖操作区四按钮。
// 用户实测：点击加注弹出的胶囊略大，应该刚好覆盖操作区四个按钮即可，
// 并且其中的具体加注按钮应该根据胶囊自适应宽度铺满。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离：CSS 以胶囊现行规则为锚，函数段以 syncRaiseCapsule→renderActions 为界
const css = html.slice(html.indexOf('.raise-row{\n        padding:0; gap:6px;'), html.indexOf('</style>'));
const fn = html.slice(html.indexOf('function syncRaiseCapsule'), html.indexOf('function renderActions(view)'));

test('胶囊刚好覆盖四按钮：按按钮并集实测定位，同宽同高同位不外扩', () => {
  assert.match(fn, /const btns = \$\$\('#action-btns \.act-btn'\)\.filter\(b=>b\.offsetParent !== null\);/);
  assert.match(fn, /rr\.style\.width = \(last\.right - first\.left\) \+ 'px';/); // v7.3.3 并集分数边界直算
  // 首钮视觉盒定位、计算宽分数值求和：避开加注钮回弹 transform 与 offsetWidth 取整撑宽 1px
  assert.match(fn, /const first = btns\[0\]\.getBoundingClientRect\(\);/);
  assert.ok(!fn.includes('.offsetWidth'));
  // 打开前先同步、缩放时开着重对齐
  assert.match(fn, /if\(!rr\.classList\.contains\('open'\)\) syncRaiseCapsule\(\);/);
  assert.match(html, /window\.addEventListener\('resize', \(\)=>\{ const rr = \$\('#raise-row'\); if\(rr && rr\.classList\.contains\('open'\)\) syncRaiseCapsule\(\); \}\);/);
});

test('内钮自适应等宽铺满：零内边距、零缝平铺（v7.3.3）、热区 44', () => {
  assert.match(css, /\.raise-row\{ gap:0; background:rgba\(6,18,11,\.96\); \}/); // v7.3.3 零缝
  // 现行形态：取消钮已删，胶囊只剩三档 raise-chip（data-jump 0/1/2）
  assert.doesNotMatch(html, /raise-cancel/);
  assert.equal((html.match(/class="raise-chip chip [^"]*" data-jump=/g) || []).length, 3);
  assert.match(css, /\.raise-row \.raise-chip \{\s*flex:1 1 0; width:auto; max-width:none; min-width:0;\s*height:100%; min-height:44px;\s*\}/);
  // 旧定宽 620/档位上限 150 不再作用于胶囊内钮（末块覆盖）
  assert.ok(css.indexOf('max-width:none') > css.indexOf('.raise-row{'));
});

test('入场动画不再带 translateX(-50%)：定位已是实测 left，旧动画会横跳', () => {
  assert.match(css, /\.raise-row\.open\{\s*display:grid; grid-auto-flow:column; grid-auto-columns:minmax\(0,1fr\);\s*animation:raise-capsule-in \.22s var\(--ease-spring\) both;\s*\}/);
  const kf = css.slice(css.indexOf('@keyframes raise-capsule-in'));
  assert.ok(!kf.slice(0, kf.indexOf('}')).includes('translateX(-50%)'));
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\{\s*\.raise-row\.open\{ animation:none !important; \}/);
});

test('点空白处/Esc 关闭：胶囊外 pointerdown 与 Escape 收起，档位与加注钮不误关', () => {
  assert.match(html, /function closeRaisePanel\(\)\{ const rr = \$\('#raise-row'\); if\(rr\) rr\.classList\.remove\('open'\); \}/);
  assert.match(html, /e\.target\.closest\('#raise-row'\) \|\| e\.target\.closest\('\.act-btn\.raise'\)/);
  assert.match(html, /if\(e\.key === 'Escape'\) closeRaisePanel\(\);/);
});

test('版本与协议：APP v7.6.11，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.11'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
