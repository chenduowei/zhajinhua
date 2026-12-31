// v7.6.10 互动扔道具抛物线升级（克制版，用户「按卡片里的克制版方案升级互动扔道具抛物线」）
//   1) 纯函数（vm 抽出来真跑）：头像中心锚点（.avatar-wrap → .plate → 座位 top+26）、
//      二次贝塞尔控制点与拱顶（短抛最小拱高 58、控制点 cy 保底 28 不出屏顶）、曲线上取点
//   2) flyProp vm 真跑：16 个采样关键帧、800ms、0.9→1.2→0.96 缩放、顺投掷方向旋转、
//      SVG 虚线抛物线 / 5 颗拖尾光点 / 落点细环 + 6 颗同色微粒、DOM 自清、落点回调不重不漏
//   3) 减弱动效（animScale() <= 0 / prefers-reduced-motion）：不建任何特效，直达 land()
//   4) 样式：.prop-arc/.prop-trail/.prop-ring/.prop-particle 在道具层 36 之下（z-index 35）、
//      不挡点击；.seat.prop-hit .plate 仍关毛玻璃（v7.5.45 不回退）
//   5) 版本 v7.6.10 与 sw.js 同步
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

const PURE_START = '/* v7.6.10 道具抛物线（单测从这里整段抽取纯函数，锚点标记勿删） */';
const PURE_END = '/* v7.6.10 抛物线纯函数结束 */';
const pureBegin = html.indexOf(PURE_START);
const pureEnd = html.indexOf(PURE_END, pureBegin);
assert.ok(pureBegin > 0 && pureEnd > pureBegin, 'index.html 缺 v7.6.10 抛物线纯函数块');

function pureFns() {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(pureBegin, pureEnd), ctx);
  return vm.runInContext('({ propAnchorCenter, propArcCtrl, propArcPoint, PROP_FX_COLORS })', ctx);
}

const rect = (left, top, width, height) => ({ left, top, width, height });

test('头像中心锚点：优先 .avatar-wrap 中心，退到 .plate 中心，再退座位顶部 26px，座位为空返回 null', () => {
  const { propAnchorCenter } = pureFns();
  const av = { getBoundingClientRect: () => rect(100, 300, 30, 30) };
  const plate = { getBoundingClientRect: () => rect(90, 320, 110, 44) };
  const seatRect = rect(80, 290, 130, 120);
  const seatAv = { querySelector: (q) => (q === '.avatar-wrap' ? av : q === '.plate' ? plate : null), getBoundingClientRect: () => seatRect };
  const eq = (got, x, y) => { assert.equal(got.x, x); assert.equal(got.y, y); };
  eq(propAnchorCenter(seatAv), 115, 315); // 头像中心 100+15 / 300+15
  const seatPlate = { querySelector: (q) => (q === '.plate' ? plate : null), getBoundingClientRect: () => seatRect };
  eq(propAnchorCenter(seatPlate), 145, 342); // 无头像时退名牌中心 90+55 / 320+22
  const seatBare = { querySelector: () => null, getBoundingClientRect: () => seatRect };
  eq(propAnchorCenter(seatBare), 145, 316); // 再退旧口径 top + 26
  assert.equal(propAnchorCenter(null), null, '无来源座位（观战/空位）返回 null 由调用方兜底');
});

test('二次贝塞尔控制点：拱顶最小 58px 且随距离放大，高位座位控制点 cy 保底 28px 不出屏顶', () => {
  const { propArcCtrl, propArcPoint } = pureFns();
  // 短抛（同排水平 100px）：拱顶 58
  const short = propArcCtrl(200, 400, 300, 400);
  assert.equal(short.cx, 250, 'cx 取 start/target 中点');
  assert.ok(short.cy < 400, '控制点在弦上方');
  const apexY = propArcPoint(200, 400, short.cx, short.cy, 300, 400, 0.5).y;
  assert.ok(Math.abs((400 - apexY) - 58) < 1e-6, `短抛拱顶应为 58，实得 ${400 - apexY}`);
  // 长抛（对角 ~500px）：拱顶 0.28×距离 > 58
  const long = propArcCtrl(0, 800, 300, 400);
  const dist = Math.hypot(300, -400); // 500
  const longApex = propArcPoint(0, 800, long.cx, long.cy, 300, 400, 0.5).y;
  const chordMidY = (800 + 400) / 2;
  assert.ok(Math.abs((chordMidY - longApex) - dist * 0.28) < 1e-6, '长抛拱顶 = 0.28 × 距离');
  assert.ok(dist * 0.28 > 58);
  // 顶边座位：cy 钳到 28，不出屏顶
  const top = propArcCtrl(100, 40, 300, 40);
  assert.equal(top.cy, 28, '控制点 cy 保底 28px');
  assert.ok(propArcPoint(100, 40, top.cx, top.cy, 300, 40, 0.5).y > 28, '曲线上所有点仍在屏内');
  assert.equal(propArcCtrl(0, 80, 0, 80).cy, 28, '贴顶垂直短抛同样钳住（80 − 116 < 28）');
  assert.equal(propArcCtrl(0, 200, 0, 200).cy, 84, '离顶够远则按 2×拱高正常抬起（200 − 116）');
});

test('曲线上取点：t=0 / t=1 精确落在起终点，t=0.5 在中点正上方', () => {
  const { propArcCtrl, propArcPoint } = pureFns();
  const s = [120, 500], t = [360, 320];
  const c = propArcCtrl(...s, ...t);
  const p0 = propArcPoint(...s, c.cx, c.cy, ...t, 0);
  const p1 = propArcPoint(...s, c.cx, c.cy, ...t, 1);
  assert.ok(Math.abs(p0.x - 120) < 1e-9 && Math.abs(p0.y - 500) < 1e-9);
  assert.ok(Math.abs(p1.x - 360) < 1e-9 && Math.abs(p1.y - 320) < 1e-9);
  const mid = propArcPoint(...s, c.cx, c.cy, ...t, 0.5);
  assert.ok(Math.abs(mid.x - 240) < 1e-9, '水平对称落在中点');
  assert.ok(Math.abs(mid.y - ((500 + 320) / 2 + c.cy) / 2) < 1e-9, 't=0.5 高度 = (sy + 2cy + ty)/4');
});

// ---- vm 真跑 flyProp：桩 DOM ----
function loadFly(scale = 1) {
  const anims = [];
  const appended = [];
  const log = { bubbles: [], hits: [], classes: [] };
  function mkEl(tag) {
    const el = {
      tag, style: {}, className: '', textContent: '', children: [], attrs: {}, removed: false,
      classList: (() => { const s = new Set(); return {
        add: (c) => { s.add(c); log.classes.push([tag, 'add', c]); },
        remove: (c) => s.delete(c), contains: (c) => s.has(c), _s: s }; })(),
      setAttribute(k, v) { el.attrs[k] = String(v); if (k === 'class') el.className = String(v); },
      appendChild(c) { el.children.push(c); return c; },
      remove() { el.removed = true; },
      animate(frames, opts) { const a = { target: el, frames, opts, onfinish: null }; anims.push(a); return a; }
    };
    return el;
  }
  const av0 = { getBoundingClientRect: () => rect(100, 300, 30, 30) };   // 中心 (115, 315)
  const av1 = { getBoundingClientRect: () => rect(400, 300, 30, 30) };   // 中心 (415, 315)
  function mkSeat(av) {
    return {
      offsetWidth: 100, classList: (() => { const s = new Set(); return {
        add: (c) => log.classes.push(['seat', 'add', c]), remove: () => {}, contains: (c) => s.has(c) }; })(),
      querySelector: (q) => (q === '.avatar-wrap' ? av : null),
      getBoundingClientRect: () => rect(0, 0, 100, 100)
    };
  }
  const seats = { 0: mkSeat(av0), 1: mkSeat(av1) };
  const timers = [];
  const ctx = {
    document: {
      querySelector: (sel) => { const m = sel.match(/data-seat="(\d+)"/); return m ? seats[m[1]] || null : null; },
      createElement: (tag) => mkEl(tag),
      createElementNS: (ns, tag) => mkEl(tag),
      body: { appendChild: (el) => { appended.push(el); } }
    },
    window: { innerWidth: 800, innerHeight: 600 },
    animScale: () => scale,
    showEmojiBubble: (seat, emoji) => log.bubbles.push([seat, emoji]),
    AudioFX: { propHit: (kind, pan) => log.hits.push(kind), seatPan: () => 0 },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    Math, Number, String
  };
  vm.createContext(ctx);
  const propsLine = html.match(/const PROPS = \{[^\n]*\};/)[0];
  const flyEnd = html.indexOf('const AI_SOCIAL = {', pureEnd);
  assert.ok(flyEnd > pureEnd, 'index.html 缺 flyProp 块');
  vm.runInContext(propsLine + '\n' + html.slice(pureBegin, flyEnd), ctx);
  return { ctx, anims, appended, log, timers, flyProp: ctx.flyProp };
}

test('flyProp 正常动效：头像锚点 + 15 帧二次贝塞尔 + 800ms + 缩放 0.9→1.2→0.96 + 顺方向旋转', () => {
  const app = loadFly(1);
  app.flyProp(0, 1, 'egg');
  const arc = app.appended.find((e) => e.className === 'prop-arc');
  assert.ok(arc, '应插入 SVG 轨迹覆盖层 .prop-arc');
  const path = arc.children[0];
  assert.equal(path.attrs.d, 'M 115.0 315.0 Q 265.0 147.0 415.0 315.0', '起点/终点取头像中心 (115,315)→(415,315)；控制点 cy=315−2×84=147');
  assert.equal(path.attrs.stroke, 'rgba(246,227,174,.45)');
  assert.equal(path.attrs['stroke-dasharray'], '4 6');
  assert.equal(path.attrs['stroke-width'], '1.5');
  assert.equal(path.attrs.fill, 'none');
  const trails = app.appended.filter((e) => e.className === 'prop-trail');
  assert.ok(trails.length >= 4 && trails.length <= 5, `拖尾光点 4–5 颗，实得 ${trails.length}`);
  const prop = app.appended.find((e) => e.className === 'prop-fly');
  assert.equal(prop.textContent, '🥚');
  const fly = app.anims.find((a) => a.target === prop);
  assert.equal(fly.opts.duration, 800, '时长 680 → 800ms');
  assert.equal(fly.frames.length, 15, '15 个采样关键帧（14–16 之间）');
  assert.equal(fly.frames[0].offset, 0);
  assert.equal(fly.frames[14].offset, 1);
  assert.match(fly.frames[0].transform, /translate\(0\.0px, 0\.0px\).*scale\(0\.900\)/, '起点 scale .9');
  const mid = fly.frames[7];
  assert.equal(mid.offset, 0.5, '第 8 帧正好是 t=0.5 拱顶');
  assert.match(mid.transform, /scale\(1\.200\)/, '中段拱顶 scale 1.2');
  assert.match(fly.frames[14].transform, /scale\(0\.960\)/, '落点 scale .96');
  const yMin = Math.min(...fly.frames.map((f) => parseFloat(f.transform.match(/,\s*(-?[\d.]+)px\)/)[1])));
  assert.ok(Math.abs(yMin + 84) < 0.2, `同排 300px 抛掷拱顶 −84px（0.28×300），实得 ${yMin}`);
  assert.match(fly.frames[7].transform, /rotate\(160\.0deg\)/, 'dx>=0 顺时针：半程 160°');
  // 反向投掷（从 1 → 0）得到负向旋转
  const app2 = loadFly(1);
  app2.flyProp(1, 0, 'flower');
  const prop2 = app2.appended.find((e) => e.className === 'prop-fly');
  const fly2 = app2.anims.find((a) => a.target === prop2);
  assert.match(fly2.frames[7].transform, /rotate\(-160\.0deg\)/, 'dx<0 逆时针旋转');
});

test('落定：avatar-shake + 气泡 + 音效保持不变，另加细环 + 6 颗同色微粒；全部 onfinish 自清、落点只触发一次', () => {
  const app = loadFly(1);
  app.flyProp(0, 1, 'kiss');
  const prop = app.appended.find((e) => e.className === 'prop-fly');
  const fly = app.anims.find((a) => a.target === prop);
  fly.onfinish();
  assert.equal(prop.removed, true, '道具本体移除');
  assert.ok(app.log.classes.some((c) => c[2] === 'prop-hit'), '保留 .prop-hit 头像抖动');
  assert.deepEqual(app.log.bubbles, [[1, '💋']], '保留气泡');
  assert.deepEqual(app.log.hits, ['kiss'], '保留音效');
  const ring = app.appended.find((e) => e.className === 'prop-ring');
  assert.ok(ring, '落点细环 .prop-ring');
  assert.equal(ring.style.left, (415 - 21) + 'px');
  assert.equal(ring.style.top, (315 - 21) + 'px');
  const ringAnim = app.anims.find((a) => a.target === ring);
  assert.equal(ringAnim.opts.duration, 380);
  assert.match(ringAnim.frames[0].transform, /scale\(\.4\)/);
  assert.match(ringAnim.frames[1].transform, /scale\(1\.65\)/);
  assert.equal(ringAnim.frames[1].opacity, 0);
  const parts = app.appended.filter((e) => e.className === 'prop-particle');
  assert.equal(parts.length, 6, '6 颗微粒');
  const cols = ['#e0566a', '#c93a4f'];
  parts.forEach((p, i) => assert.ok(p.style.cssText.includes(cols[i % 2]), `微粒 ${i} 用飞吻红系配色`));
  parts.forEach((p) => {
    const a = app.anims.find((x) => x.target === p);
    assert.ok(a.opts.duration >= 360 && a.opts.duration <= 440, '微粒 360–440ms');
    assert.equal(a.frames[1].opacity, 0);
  });
  // 所有特效元素 onfinish 后都移除
  app.anims.filter((a) => a.target.className !== 'prop-fly').forEach((a) => a.onfinish && a.onfinish());
  assert.ok(app.appended.every((e) => e.removed), '全部临时节点已从 DOM 清除');
  // 兜底 setTimeout 再触发 finish 不会二次 land
  const bubblesBefore = app.log.bubbles.length;
  fly.onfinish();
  app.timers.forEach((t) => t.fn());
  assert.equal(app.log.bubbles.length, bubblesBefore, 'land 只触发一次');
  // 不同道具用各自色系
  const { PROP_FX_COLORS } = pureFns();
  assert.deepEqual(Object.keys(PROP_FX_COLORS).sort(), ['egg', 'flower', 'kiss'], '覆盖 PROPS 全部 3 种');
  assert.ok(PROP_FX_COLORS.flower[0].startsWith('#f4'), '花是粉色系');
  assert.ok(PROP_FX_COLORS.egg[0].startsWith('#f6'), '鸡蛋是暖米金');
});

test('减弱动效 / animScale() <= 0：不建轨迹、拖尾、细环与微粒，直接落点（气泡 + 抖动 + 音效照常）', () => {
  const app = loadFly(0);
  app.flyProp(0, 1, 'flower');
  assert.equal(app.appended.length, 0, '不创建任何飞行/特效节点');
  assert.equal(app.anims.length, 0, '不发起任何 WAAPI 动画');
  assert.deepEqual(app.log.bubbles, [[1, '🌸']], '直达 land()');
  assert.deepEqual(app.log.hits, ['flower']);
  assert.ok(app.log.classes.some((c) => c[2] === 'prop-hit'));
  // 源码守卫 + 样式守卫
  assert.match(html, /if\(cs <= 0\)\{ land\(\); return; \}/, '减弱动效提前返回 land');
  assert.match(html, /if\(cs <= 0\) return; \/\* 减弱动效：不画细环与微粒 \*\//, 'land 内同样跳过细环/微粒');
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)\{\s+\.seat\.win-bounce,\.seat\.fold-slump,\.seat\.prop-hit,\.gold-flash\.go\{ animation:none !important; \}\s+\.prop-arc,\.prop-trail,\.prop-ring,\.prop-particle\{ display:none !important; \}\}/, '减弱动效隐藏新特效层');
});

test('样式：新特效层全部 z-index 35（道具 .prop-fly 为 36）且 pointer-events:none；v7.5.45 毛玻璃规则不回退', () => {
  assert.match(html, /\.prop-arc\{ position:fixed; inset:0; width:100%; height:100%; pointer-events:none; z-index:35; overflow:visible; \}/);
  assert.match(html, /\.prop-trail\{ position:fixed; width:6px; height:6px; border-radius:50%; pointer-events:none; z-index:35; opacity:0;/);
  assert.match(html, /\.prop-ring\{ position:fixed; width:42px; height:42px; border-radius:50%; pointer-events:none; z-index:35;/);
  assert.match(html, /\.prop-particle\{ position:fixed; border-radius:50%; pointer-events:none; z-index:35; opacity:0;/);
  assert.match(html, /\.prop-fly\{ z-index:36; \}/);
  assert.match(html, /\.prop-arc,\.prop-trail,\.prop-ring,\.prop-particle\{ z-index:35; \}/);
  assert.match(html, /\.seat\.prop-pick \.plate,\.seat\.cmp-eligible \.plate,\s+\.seat\.swap-pick \.plate,\.seat\.prop-hit \.plate\{\s+-webkit-backdrop-filter:none; backdrop-filter:none; \}/, 'prop-hit 仍关名牌毛玻璃');
  assert.doesNotMatch(html, /\.prop-(fly|arc|trail|ring|particle)[^{]*\{[^}]*(width|height):100vw/, '不引入矩形整屏点击层');
});

test('v7.6.10 版本与 sw 缓存同步', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.10';/);
  assert.match(html, /class="app-version">v7\.6\.10<\/button>/);
  assert.match(sw, /const VERSION = 'v7\.6\.10';/);
  assert.match(sw, /const CACHE = 'zjh-' \+ VERSION;/);
  assert.match(sw, /v7\.6\.10：互动扔道具抛物线升级/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0';/, '协议版本不动');
});
