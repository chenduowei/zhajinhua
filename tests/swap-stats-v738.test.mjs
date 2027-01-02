// v7.3.8 换座顶级重设计 + 战绩简化 + 创建抽屉/加入删密码/设置呼吸感/结算顶部重设计
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));
const body = html.slice(html.indexOf('</style>'));

test('v7.8.13 换座椭圆弧轨迹：归一化极坐标 + 单段最短弧 + 180° 统一顺时针', () => {
  assert.match(fn, /const pol = r => \{ const u=\(r\.left\+r\.width\/2-C\.x\)\/Rx, v=\(r\.top\+r\.height\/2-C\.y\)\/Ry;/);
  assert.match(fn, /const cx = C\.x \+ Math\.cos\(a\)\*r\*Rx/);
  assert.match(fn, /const cy = C\.y \+ Math\.sin\(a\)\*r\*Ry/);
  assert.match(fn, /const wrapDelta = d => \{/);
  assert.match(fn, /if\(Math\.abs\(Math\.abs\(d\) - Math\.PI\) < 1e-6\) return Math\.PI;/);
  assert.match(fn, /const delta = wrapDelta\(p2\.a - p0\.a\);/);
  assert.match(fn, /if\(Math\.hypot\(p2\.cx-p0\.cx, p2\.cy-p0\.cy\) < 1\.5\) return;/); // 槽位没动的新座直接可见
});
test('v7.8.13 换座曲线与时长：smootherstep 五次、按最大角行程封顶 950ms、不错峰、零缩放', () => {
  assert.match(fn, /const smoother = t => t\*t\*t\*\(t\*\(t\*6-15\)\+10\)/);
  assert.match(fn, /Math\.min\(950, Math\.max\(480, 420 \+ maxDeg\*3\.2\)\)/);
  assert.ok(!/delay\s*:/.test(fn), '换座动画不应有错峰 delay');
  assert.match(fn, /\{ duration:moveDur, easing:'linear', fill:'forwards' \}/);
  assert.doesNotMatch(fn, /scale\(/); // 尺寸恒定零缩放
});
test('v7.8.13 换座 WAAPI 合成层驱动 + 140ms 真交叉淡化零闪烁 + 克隆体不裁胶囊', () => {
  assert.match(fn, /ghost\.animate\(frames/);
  assert.match(fn, /const fadeMs = 140,/);
  assert.match(fn, /--swap-reveal/);
  assert.match(html, /backface-visibility:hidden; contain:layout style/);
  assert.ok(!/\.swap-ghost\{[^}]*contain:layout paint/.test(html), 'paint containment 会裁掉溢出的名牌胶囊（v7.8.13 根因）');
});
test('战绩果断简化：一主数字+对局/胜率/称号三格，无分布无重复行', () => {
  // 战绩简化现形态：一主数字 stat-hero + 三格 stats-grid（注释已剥离）
  assert.match(html, /<div class="stat-hero"><b class="\$\{net>0\?'pos':\(net<0\?'neg':''\)\}">/);
  assert.doesNotMatch(body, /id="career-box"|id="home-stats"/);
  assert.match(html, /净胜筹码<\/span><\/div><div class="stats-grid">/);
});
test('创建抽屉统一、加入删密码 UI、设置按钮呼吸感', () => {
  assert.match(body, /id="create-mask"/);
  assert.match(body, /id="btn-create-go"/);
  assert.doesNotMatch(body, /id="inp-join-pwd"|id="join-pwd-toggle"/);
  assert.match(html, /#more-mask \.seg button, #create-mask \.seg button\{\s*min-height:40px/);
  assert.doesNotMatch(html, /joinPwd/); // 加入密码 UI 与底层均已删，守现形态
});
test('结算顶部文案排版：眉题+主标题+赢家牌+牌型金签', () => {
  assert.match(body, /class="result-head"/);
  assert.match(body, /id="modal-eyebrow"/);
  assert.match(html, /你赢下这一局/);
  assert.match(html, /第 \$\{view\.handId\} 局 · 结算/);
});
test('面板高度：记录面板以菜单实高为基准、互动盘恢复原样（v7.4.0）', () => {
  assert.match(html, /function syncPanelHeights\(\)/);
  assert.doesNotMatch(html, /tray\.style\.height = h/); // v7.4.0 互动盘恢复原样
  assert.match(html, /lp\.style\.height = h \+ 'px'/);
});
test('版本与协议：APP v7.8.13，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.13'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
