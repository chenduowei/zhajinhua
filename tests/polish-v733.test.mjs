// v7.3.3 四条打磨（2026-12-26 用户实测）：
// 1 换座完成交叉淡化 2 加注零缝平铺 3 八人气泡零遮挡 4 首页边缘连续。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离：锚点改现 CSS 规则（加注零缝层）
const block = html.slice(html.indexOf('.raise-row{ gap:0; background:rgba(6,18,11,.96); }'));
const swapFn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));

test('换座完成零闪烁：全员等齐、末 240ms 真交叉淡化（v7.3.6）', () => {
  assert.match(swapFn, /const fadeMs = 140,/);
  assert.match(swapFn, /f\.ghost\.style\.opacity = \(1-e\)\.toFixed\(3\);/);
  assert.match(swapFn, /--swap-reveal/);
  assert.doesNotMatch(swapFn, /finishOne/);
});

test('加注严丝合缝：外框取按钮并集分数边界、内钮零缝平铺', () => {
  const fn = html.slice(html.indexOf('function syncRaiseCapsule'), html.indexOf('function toggleRaisePanel'));
  assert.match(fn, /rr\.style\.width = \(last\.right - first\.left\) \+ 'px';/);
  assert.match(fn, /rr\.style\.height = \(last\.bottom - first\.top\) \+ 'px';/);
  assert.match(block, /\.raise-row\{ gap:0;/);
  assert.match(block, /\.raise-row > :first-child\{ border-radius:14px 0 0 14px; \}/);
  assert.match(block, /\.raise-row > :last-child\{ border-radius:0 14px 14px 0; \}/);
});

test('八人气泡零遮挡：间隙收紧、坐标纵向拉开、带气泡座位抬层', () => {
  assert.match(block, /height:97px; margin-top:-48\.5px; --bet-bottom:35px/);
  assert.match(html, /height:82px; margin-top:-41px; --bet-bottom:30px/); // v7.3.4 320单元再收
  assert.match(html, /8:\[\[50,84\.5\],\[13,75\],\[13,46\],\[16\.5,17\.5\],\[50,11\.5\],\[83\.5,17\.5\],\[87,46\],\[87,75\]\]/); // v7.3.4 整体单元行距
  assert.match(block, /\.seat:has\(\.bubble\)\{ z-index:20; \}/);
  assert.match(block, /animation:slot-pop-in \.24s cubic-bezier\(\.22,1\.15,\.36,1\) both !important/);
});

test('气泡落位障碍感知：上方重叠时同侧微调/翻侧，不硬压名牌', () => {
  const b = html.indexOf('function bubblePlace(anchor, size, viewport, obstacles, opts)');
  const e = html.indexOf('function nameFontScale(len)', b);
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(html.slice(b, e), ctx);
  const { bubblePlace } = vm.runInContext('({ bubblePlace })', ctx);
  // 无障碍恒锚上方居中（v7.1.0 口径不变）
  const top = bubblePlace({ left: 180, right: 220, top: 300, bottom: 340, width: 40, height: 40 },
    { width: 100, height: 30 }, { width: 390, height: 844 }, []);
  assert.equal(top.side, 'top'); assert.equal(top.x, 150); assert.equal(top.y, 266); // v7.3.6 gap 4
  // 上方整片被名牌占满 -> 不再选重叠的 top 居中位
  const obs = [{ left: 120, right: 280, top: 250, bottom: 295 },
               { left: 150, right: 250, top: 352, bottom: 384 }]; // 自己名牌在下方
  const pos = bubblePlace({ left: 180, right: 220, top: 300, bottom: 340, width: 40, height: 40 },
    { width: 100, height: 30 }, { width: 390, height: 844 }, obs);
  const ov = obs.reduce((s, r) => s + Math.max(0, Math.min(pos.x + 100, r.right) - Math.max(pos.x, r.left))
    * Math.max(0, Math.min(pos.y + 30, r.bottom) - Math.max(pos.y, r.top)), 0);
  assert.equal(ov, 0);
});

test('首页上下边缘连续：theme-color 与背景顶色同值、氛围层渐隐', () => {
  assert.match(html, /<meta name="theme-color" content="#051a0f" \/>/);
  assert.match(html, /\{ green:'#051a0f', blue:'#061626', red:'#1d080a' \}/);
  assert.match(block, /#screen-home::before,#screen-home::after\{/);
  assert.match(block, /mask-image:linear-gradient\(180deg,transparent 0%,#000 14%,#000 86%,transparent 100%\)/);
  const manifest = fs.readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8');
  assert.match(manifest, /"theme_color": "#051a0f"/);
  assert.match(manifest, /"background_color": "#03130b"/);
});

test('版本与协议：APP v7.8.13，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.13'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
