// v7.3.4 三条打磨（2026-12-26 用户实测）：
// 1 图层秩序菜单最上层 2 换座更克制平滑真交叉 3 2-8人整体单元布局+镜像对称。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离：锚点改现 CSS 规则（图层秩序层）
const block = html.slice(html.indexOf('.fly-chip{ z-index:35; }'));
const swapFn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));

test('图层秩序：动画层 z34-36 < 操作坞55 < 顶栏60 < 记录90 < 弹窗150', () => {
  assert.match(block, /\.fly-chip\{ z-index:35; \}/);
  assert.match(block, /\.particle,\.gold-dust,\.gold-float\{ z-index:34; \}/);
  assert.match(block, /\.gold-flash\{ z-index:34; \}/);
  assert.match(block, /\.prop-fly\{ z-index:36; \}/);
  assert.match(block, /\.swap-ghost\{ z-index:36; \}/);
  assert.match(block, /\.actionbar\{ z-index:55; \}/);
  assert.match(block, /\.topbar\{ z-index:60; \}/);
});

test('换座克制：单轨迹弧长参数化、零错峰、微弧2、整程一条缓动（v7.3.6）', () => {
  assert.doesNotMatch(swapFn, /delay/); // 不错峰（原注释）
  assert.match(swapFn, /const pol = r =>/); // 椭圆弧（原注释）
  assert.match(swapFn, /step2Dur/);
  assert.match(swapFn, /const lift = moved1 && k/); // 径向让行（原注释）
  assert.doesNotMatch(swapFn, /midSc|endSc/); // 无缩放混合（原「两步位置正弦混合」已删形态）
});

test('换座落位真交叉：240ms 真座透明度与克隆互补、总亮度恒定（v7.3.6）', () => {
  assert.match(swapFn, /const fadeMs = 140,/);
  assert.match(swapFn, /f\.ghost\.style\.opacity = \(1-e\)\.toFixed\(3\);/);
  assert.match(swapFn, /f\.target\.style\.setProperty\('--swap-reveal', e\.toFixed\(3\)\)/);
  assert.match(block, /\.seat\.swap-reveal > \*\{ opacity:var\(--swap-reveal,1\) !important;/);
  assert.match(swapFn, /translate3d\(/);
});

test('2-8人整体单元坐标：左右镜像对称（SLOT_POS_M 与桌面 SLOT_POS）', () => {
  for (const name of ['SLOT_POS_M', 'SLOT_POS']) {
    const start = html.indexOf(`const ${name} = {`);
    const seg = html.slice(start, html.indexOf('};', start));
    for (let n = 2; n <= 8; n++) {
      const line = seg.split('\n').find(l => new RegExp(`^\\s*${n}:\\[\\[`).test(l));
      assert.ok(line, `${name} ${n}人坐标存在`);
      const pts = [...line.matchAll(/\[([\d.]+),([\d.]+)\]/g)].map(x => [+x[1], +x[2]]);
      assert.equal(pts.length, n, `${name} ${n}人点数`);
      assert.equal(pts[0][0], 50, `${name} ${n}人自己居中`);
      for (let i = 1; i < n; i++) {
        const j = n - i;
        if (j <= i) break;
        assert.equal(pts[i][0] + pts[j][0], 100, `${name} ${n}人 x镜像 ${i}/${j}`);
        assert.equal(pts[i][1], pts[j][1], `${name} ${n}人 y齐平 ${i}/${j}`);
      }
      if (n % 2 === 0 && n > 2) assert.equal(pts[n / 2][0], 50, `${name} ${n}人对侧居中`);
    }
  }
});

test('7-8人单元行距：8人侧排46/下排75、7人侧排43.5/下排72.5、320单元高82', () => {
  assert.match(html, /8:\[\[50,84\.5\],\[13,75\],\[13,46\],\[16\.5,17\.5\],\[50,11\.5\],\[83\.5,17\.5\],\[87,46\],\[87,75\]\]/);
  assert.match(html, /7:\[\[50,84\],\[13\.5,72.5\],\[13\.5,43\.5\],\[27,15\.5\],\[73,15\.5\],\[86\.5,43\.5\],\[86\.5,72.5\]\]/);
  assert.match(block, /height:82px; margin-top:-41px; --bet-bottom:30px/);
  assert.match(block, /height:88px; margin-top:-44px; --bet-bottom:31px/);
});

test('加注删取消钮：档位铺满，点空白/Esc 关闭保留', () => {
  assert.doesNotMatch(html, /id="raise-cancel"/);
  assert.doesNotMatch(html, /\$\('#raise-cancel'\)/);
  assert.match(html, /function closeRaisePanel\(\)/);
  assert.match(html, /if\(e\.key === 'Escape'\) closeRaisePanel\(\);/);
  assert.match(html, /e\.target\.closest\('#raise-row'\)/);
});

test('版本与协议：APP v7.6.10，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.10'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
