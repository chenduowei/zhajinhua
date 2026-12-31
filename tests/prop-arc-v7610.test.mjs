// v7.6.10 互动扔道具抛物线升级 → v7.6.11 大道至简回精（用户「感觉有点复杂和刻意了，没有力度，我的想法是在原来的基础上稍微放慢速度即可，这样应该就能看清路线了」「好的就这样」）
//   1) 纯函数（vm 抽出来真跑）：头像中心锚点（.avatar-wrap → .plate → 座位 top+26）、
//      二次贝塞尔控制点与拱顶（短抛最小拱高 58、控制点 cy 保底 28 不出屏顶）、曲线上取点
//   2) flyProp vm 真跑：只建道具本体 1 个节点；15 个采样关键帧、920ms（× animScale()）、
//      缓动 cubic-bezier(.22,.65,.28,1)、缩放 0.95→1.15→0.94、顺投掷方向旋转 320°；
//      虚线弧 / 拖尾 / 落点细环 / 微粒全部 0 节点；DOM 自清、落点回调不重不漏
//   3) 减弱动效（animScale() <= 0 / prefers-reduced-motion）：不建任何节点与动画，直达 land()
//   4) 样式：.prop-arc/.prop-trail/.prop-ring/.prop-particle 规则在 index.html 与 sw 里归零；
//      .prop-fly 仍 z-index 36；.seat.prop-hit .plate 仍关毛玻璃（v7.5.45 不回退）
//   5) 版本 v7.6.11 与 sw.js 同步
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

const PURE_START = '/* v7.6.11 道具抛物线（单测从这里整段抽取纯函数，锚点标记勿删） */';
const PURE_END = '/* v7.6.11 抛物线纯函数结束 */';
const pureBegin = html.indexOf(PURE_START);
const pureEnd = html.indexOf(PURE_END, pureBegin);
assert.ok(pureBegin > 0 && pureEnd > pureBegin, 'index.html 缺 v7.6.11 抛物线纯函数块');

function pureFns() {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(pureBegin, pureEnd), ctx);
  return vm.runInContext('({ propAnchorCenter, propArcCtrl, propArcPoint })', ctx);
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

test('flyProp 极简动效：只建 1 个道具节点 + 15 帧二次贝塞尔 + 920ms + 缓动 + 缩放 0.95→1.15→0.94 + 顺方向旋转', () => {
  const app = loadFly(1);
  app.flyProp(0, 1, 'egg');
  assert.equal(app.appended.length, 1, '只插入道具本体 1 个节点（无虚线弧 / 拖尾 / 细环 / 微粒）');
  const prop = app.appended[0];
  assert.equal(prop.className, 'prop-fly');
  assert.equal(prop.textContent, '🥚');
  assert.equal(prop.style.left, (115 - 14) + 'px', '起点取头像中心 x − 14');
  assert.equal(prop.style.top, (315 - 14) + 'px', '起点取头像中心 y − 14');
  const fly = app.anims.find((a) => a.target === prop);
  assert.ok(fly, '道具本体发起 WAAPI 动画');
  assert.equal(app.anims.length, 1, '只有道具本体这一个动画');
  assert.equal(fly.opts.duration, 920, '时长 800 → 920ms（稍放慢看清弧线）');
  assert.equal(fly.opts.easing, 'cubic-bezier(.22,.65,.28,1)', '起手利落、落点干脆的缓动');
  assert.equal(fly.frames.length, 15, '15 个采样关键帧（14–16 之间）');
  assert.equal(fly.frames[0].offset, 0);
  assert.equal(fly.frames[14].offset, 1);
  assert.match(fly.frames[0].transform, /translate\(0\.0px, 0\.0px\) rotate\(0\.0deg\) scale\(0\.950\)/, '起点 scale .95');
  const mid = fly.frames[7];
  assert.equal(mid.offset, 0.5, '第 8 帧正好是 t=0.5 拱顶');
  assert.match(mid.transform, /scale\(1\.150\)/, '中段拱顶 scale 1.15');
  assert.match(mid.transform, /rotate\(160\.0deg\)/, 'dx>=0 顺时针：半程 160°');
  assert.match(fly.frames[14].transform, /scale\(0\.940\)$/, '落点 scale .94');
  assert.match(fly.frames[14].transform, /rotate\(320\.0deg\)/, '整程旋转 320°');
  const yMin = Math.min(...fly.frames.map((f) => parseFloat(f.transform.match(/,\s*(-?[\d.]+)px\)/)[1])));
  assert.ok(Math.abs(yMin + 84) < 0.2, `同排 300px 抛掷拱顶 −84px（0.28×300），实得 ${yMin}`);
  // 中间帧全部落在二次贝塞尔曲线上（以第 3 帧 t=3/14 验算）
  const t3 = 3 / 14;
  const ex = 300 * t3; // 控制点 cx 在 x 中点，x 线性，位移相对起点递增
  const ey = (1 - t3) * (1 - t3) * 315 + 2 * (1 - t3) * t3 * 147 + t3 * t3 * 315 - 315;
  assert.match(fly.frames[3].transform, new RegExp(`translate\\(${ex.toFixed(1)}px, ${ey.toFixed(1)}px\\)`), '第 3 帧在贝塞尔曲线上');
  // 反向投掷（从 1 → 0）得到负向旋转
  const app2 = loadFly(1);
  app2.flyProp(1, 0, 'flower');
  const prop2 = app2.appended.find((e) => e.className === 'prop-fly');
  const fly2 = app2.anims.find((a) => a.target === prop2);
  assert.match(fly2.frames[7].transform, /rotate\(-160\.0deg\)/, 'dx<0 逆时针旋转');
  // 加速系数：animScale 0.5 → 460ms
  const app3 = loadFly(0.5);
  app3.flyProp(0, 1, 'kiss');
  assert.equal(app3.anims[0].opts.duration, 460, '时长 × animScale()');
});

test('落定：avatar-shake + 气泡 + 音效保持不变，无任何落点特效节点；onfinish 自清、落点只触发一次', () => {
  const app = loadFly(1);
  app.flyProp(0, 1, 'kiss');
  const prop = app.appended.find((e) => e.className === 'prop-fly');
  const fly = app.anims.find((a) => a.target === prop);
  fly.onfinish();
  assert.equal(prop.removed, true, '道具本体移除');
  assert.ok(app.log.classes.some((c) => c[2] === 'prop-hit'), '保留 .prop-hit 头像抖动');
  assert.deepEqual(app.log.bubbles, [[1, '💋']], '保留气泡');
  assert.deepEqual(app.log.hits, ['kiss'], '保留音效');
  assert.equal(app.appended.length, 1, '落点不再建细环 / 微粒（自始至终只有道具本体 1 个节点）');
  assert.ok(app.appended.every((e) => e.removed), '临时节点已从 DOM 清除');
  // 兜底 setTimeout 再触发 finish 不会二次 land
  const bubblesBefore = app.log.bubbles.length;
  fly.onfinish();
  app.timers.forEach((t) => t.fn());
  assert.equal(app.log.bubbles.length, bubblesBefore, 'land 只触发一次');
  assert.ok(app.timers.some((t) => t.ms === 920 + 700), '兜底清理定时器仍按 dur + 700 兜底');
});

test('减弱动效 / animScale() <= 0：不建飞行节点与动画，直接落点（气泡 + 抖动 + 音效照常）', () => {
  const app = loadFly(0);
  app.flyProp(0, 1, 'flower');
  assert.equal(app.appended.length, 0, '不创建任何飞行/特效节点');
  assert.equal(app.anims.length, 0, '不发起任何 WAAPI 动画');
  assert.deepEqual(app.log.bubbles, [[1, '🌸']], '直达 land()');
  assert.deepEqual(app.log.hits, ['flower']);
  assert.ok(app.log.classes.some((c) => c[2] === 'prop-hit'));
  // 源码守卫 + 样式守卫
  assert.match(html, /if\(cs <= 0\)\{ land\(\); return; \}/, '减弱动效提前返回 land');
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)\{\s+\.seat\.win-bounce,\.seat\.fold-slump,\.seat\.prop-hit,\.gold-flash\.go\{ animation:none !important; \}\}/, '减弱动效只关既有座位动画');
});

test('大道至简：虚线弧 / 拖尾光点 / 落点细环 / 微粒的节点、样式与色表全部归零', () => {
  for (const gone of ['prop-arc', 'prop-trail', 'prop-ring', 'prop-particle', 'spawnPropLandFx', 'PROP_FX_COLORS', 'createElementNS']) {
    assert.ok(!html.includes(gone), `index.html 不应再出现 ${gone}`);
  }
  // 样式守卫：既有道具层秩序与 v7.5.45 毛玻璃规则不回退
  assert.match(html, /\.prop-fly\{ z-index:36; \}/);
  assert.match(html, /\.prop-fly\{\s+position:fixed; z-index:175; pointer-events:none; font-size:27px; line-height:1;/);
  assert.match(html, /\.seat\.prop-pick \.plate,\.seat\.cmp-eligible \.plate,\s+\.seat\.swap-pick \.plate,\.seat\.prop-hit \.plate\{\s+-webkit-backdrop-filter:none; backdrop-filter:none; \}/, 'prop-hit 仍关名牌毛玻璃');
  assert.match(html, /\.seat\.prop-hit \.avatar-wrap\{ animation:avatar-shake \.45s ease both; \}/, '头像抖动保留');
});

test('v7.6.11 版本与 sw 缓存同步', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.11';/);
  assert.match(html, /class="app-version">v7\.6\.11<\/button>/);
  assert.match(sw, /const VERSION = 'v7\.6\.11';/);
  assert.match(sw, /const CACHE = 'zjh-' \+ VERSION;/);
  assert.match(sw, /v7\.6\.11：互动扔道具抛物线升级/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0';/, '协议版本不动');
});
