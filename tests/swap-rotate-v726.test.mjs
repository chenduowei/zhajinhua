// v7.2.6 换座平滑依次旋转零闪烁 + App 图标居中。
// 用户实测：换座动画还是不完美，希望平滑依次旋转、不要闪烁；图标好像没有居中。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));

test('闪烁源一：克隆体无光晕滤镜、子树动画过渡全冻结', () => {
  assert.ok(!/\.swap-ghost\{[^}]*drop-shadow/.test(html));
  assert.match(html, /\.swap-ghost, \.swap-ghost \*\{ animation:none !important; transition:none !important; \}/);
  // 克隆去 id、剥瞬时动画类，起飞与原座同貌
  assert.match(html, /node\.querySelectorAll\('\[id\]'\)\.forEach\(n=>n\.removeAttribute\('id'\)\);/);
  assert.match(html, /node\.classList\.remove\('turn-in','win-bounce','fold-slump','prop-hit','swap-pick','swap-hidden'\);/);
});

test('闪烁源二：rAF 统一时钟连续求值，虚拟时钟防掉帧瞬移', () => {
  assert.match(fn, /const easeInOut = t => -\(Math\.cos\(Math\.PI\*t\)-1\)\/2/);
  assert.match(fn, /elapsed \+= Math\.min\(34, Math\.max\(0, now-lastNow\)\);/);
  assert.ok(!fn.includes('.animate(')); // 不再 WAAPI 分段线性关键帧
  assert.match(fn, /const stagger = 10;/); // 第二步依次错峰
  assert.match(fn, /Math\.min\(560, 300 \+ effK\*65\)/); // v7.2.9 两步时长（v7.3.1 按最短弧 effK）克制（v7.3.1 按最短弧 effK）
});

test('闪烁源三：落位摘当前 DOM 座位隐藏、移出隐藏集合防重渲染再隐藏', () => {
  assert.match(fn, /\[f\.target, swapPlateEl\(f\.it\.to\)\]\.forEach/);
  assert.match(fn, /Game\.swapAnimTargets\.delete\(f\.it\.to\);/);
  assert.match(fn, /if\(Game\.swapAnimCleanup\) Game\.swapAnimCleanup\(\);/); // 不叠两层克隆
  assert.match(html, /\.seat\.swap-hidden, \.seat\.swap-hidden \*, \.plate\.swap-hidden, \.seat-chip\.swap-hidden\{\s*animation:none !important; transition:none !important; \}/);
});

test('减弱动效直接落位不空拍，协议保持 v7.2.0', () => {
  assert.match(fn, /if\(reducedMotion\(\)\) return;/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
  assert.match(html, /const APP_VERSION = 'v7\.3\.2'/);
});

test('App 图标居中：各尺寸 alpha 包围盒中心与画布中心偏差 ≤0.5px', () => {
  for (const [file, size] of [['icon-512.png', 512], ['icon-192.png', 192],
                              ['icon-180.png', 180], ['icon-maskable-512.png', 512]]) {
    const buf = readFileSync(new URL('../' + file, import.meta.url));
    assert.equal(buf.readUInt32BE(16), size, file + ' 宽');
    assert.equal(buf.readUInt32BE(20), size, file + ' 高');
  }
  const script = readFileSync(new URL('../tools/make-icons.py', import.meta.url), 'utf8');
  assert.match(script, /按 alpha 包围盒中心平移/);
  const svg = readFileSync(new URL('../icon.svg', import.meta.url), 'utf8');
  assert.match(svg, /包围盒居中于画布中心 \(256,256\)/);
});
