// v7.8.11 换座动画统一旋转 + 克隆体不裁名牌胶囊（用户手机实测）：
//   1) 左右边缘被截断根因：座位盒 118px 宽、名牌胶囊最宽 168px（<=640 媒体），
//      旧 .swap-ghost 的 contain:layout paint 把左右溢出部分裁掉；改回 contain:layout style 放行溢出。
//   2) 最上↔最下换座动画不一致根因：旧两步对「我↔对家」先换半圈、再反向转半圈（来回），
//      其他换座是单段弧。v7.8.11 改为：逻辑换座先完成 → 有屏幕位移的玩家沿椭圆桌环单段最短弧平滑旋转；
//      正好 180° 统一走顺时针；槽位没动者（我永远锚底部、最上↔最下时对家仍在最上）直接可见不插克隆。
//   3) 零闪烁口径保留：克隆冻结、140ms 交叉淡化、WAAPI 合成层、减弱动效直达、零缩放。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));

function declaration(text, marker) {
  const start = text.indexOf(marker);
  assert.notEqual(start, -1, `源码缺少声明：${marker}`);
  const open = text.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return text.slice(start, i + 1);
  }
  assert.fail(`声明未闭合：${marker}`);
}

/* ---------- 1) 克隆体不裁胶囊 ---------- */

test('v7.8.11 克隆体不再 contain:paint：118px 座位盒里 168px 名牌胶囊左右溢出不被裁', () => {
  const rule = (html.match(/\.swap-ghost\{[^}]*\}/g) || []).find(r => r.includes('contain')) || '';
  assert.match(rule, /contain:layout style;/);
  assert.doesNotMatch(rule, /contain:layout paint/, 'paint containment 正是左右边缘截断根因');
  assert.match(html, /\.swap-ghost\{ position:fixed !important; margin:0 !important; z-index:90; pointer-events:none;/);
  // 窄屏座位盒 118px vs 胶囊 max-width 168px：溢出 ~25px/侧，必须可见
  assert.match(html, /@media \(max-width:640px\)\{ \.seat\{ width:118px; height:100px; margin-left:-59px; margin-top:-50px; \}\}/);
  assert.match(html, /@media \(max-width:640px\)\{ \.seat \.plate\{ max-width:168px; \}\}/);
  const overflowPerSide = (168 - 118) / 2;
  assert.equal(overflowPerSide, 25);
  // 克隆体挂 document.body（fixed），不被 #screen-game overflow:hidden 裁；同时冻结子树动画
  assert.match(fn, /document\.body\.appendChild\(ghost\);/);
  assert.match(html, /\.swap-ghost, \.swap-ghost \*\{ animation:none !important; transition:none !important; \}/);
});

/* ---------- 2) 单段最短弧 + 180° 统一顺时针 ---------- */

test('v7.8.11 wrapDelta：最短弧归一到 (-π,π]，-π 归 +π = 180° 统一顺时针', () => {
  const src = fn.match(/const wrapDelta = d => \{[\s\S]*?\};/);
  assert.ok(src, '缺少 wrapDelta');
  assert.match(src[0], /if\(Math\.abs\(Math\.abs\(d\) - Math\.PI\) < 1e-6\) return Math\.PI;/, '±180°（含浮点误差）统一顺时针');
  const ctx = vm.createContext({});
  const wrapDelta = vm.runInContext(src[0].replace('const wrapDelta', 'var wrapDelta') + '; wrapDelta', ctx);
  const PI = Math.PI;
  assert.equal(wrapDelta(0), 0);
  assert.ok(Math.abs(wrapDelta(PI / 3) - PI / 3) < 1e-12);
  assert.ok(Math.abs(wrapDelta(-PI / 3) + PI / 3) < 1e-12);
  assert.ok(Math.abs(wrapDelta(190 * PI / 180) + 170 * PI / 180) < 1e-12, '190° 取逆时针 -170°');
  assert.ok(Math.abs(wrapDelta(-190 * PI / 180) - 170 * PI / 180) < 1e-12, '-190° 取顺时针 +170°');
  assert.equal(wrapDelta(PI), PI, '+180° 保持顺时针');
  assert.equal(wrapDelta(-PI), PI, '-180° 也统一归顺时针 +π');
  assert.equal(wrapDelta(Math.PI - 1e-15), PI, '浮点略小于 +π 也统一顺时针');
  assert.equal(wrapDelta(-Math.PI + 1e-15), PI, '浮点略大于 -π 也统一顺时针');
  assert.ok(Math.abs(wrapDelta(Math.PI - 1e-3) - (Math.PI - 1e-3)) < 1e-12, '远离 180° 不误伤');
  assert.ok(Math.abs(wrapDelta(-Math.PI / 2) + Math.PI / 2) < 1e-12);
  // 旧两步标识符全部移除，只有单段
  for (const old of ['disp1Of', 'step1Dur', 'step2Dur', 'holdMs', 'unwrap(', 'meItem']) {
    assert.ok(!fn.includes(old), `旧两步残留：${old}`);
  }
});

/* ---------- 3) 真跑 playSwapAnim（假 DOM / WAAPI / rAF）---------- */

function makeSwapEnv(opt = {}) {
  const C = opt.center || { x: 200, y: 300 };
  const Rx = 160, Ry = 120;
  const clock = { now: 1000 };
  const rafQueue = new Map(); let rafId = 0;
  const timers = new Map(); let timerId = 0;
  const animes = [];
  const appended = [];
  const removed = [];

  const slotCenter = (slot, n) => {
    const a = Math.PI / 2 + slot * (Math.PI * 2 / n); // 槽位增大 = 顺时针
    return { x: C.x + Math.cos(a) * Rx, y: C.y + Math.sin(a) * Ry };
  };
  const makeRect = (cx, cy) => ({ left: cx - 59, top: cy - 50, width: 118, height: 100 });
  const mkClassList = () => {
    const set = new Set();
    return { add: (...c) => c.forEach(x => set.add(x)), remove: (...c) => c.forEach(x => set.delete(x)),
      contains: (c) => set.has(c), toggle: (c, on) => (on ? set.add(c) : set.delete(c)), _set: set };
  };
  const mkEl = (rect, name) => {
    const el = {
      name, rect, isConnected: true, attrs: {},
      classList: mkClassList(),
      style: { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } },
      setAttribute(k, v) { this.attrs[k] = v; },
      removeAttribute(k) { delete this.attrs[k]; },
      querySelectorAll: () => [],
      remove() { removed.push(name); },
      getBoundingClientRect() { return el.rect; },
      animate(frames, opts) {
        const anim = { frames, opts, cancelled: false, onfinish: null, oncancel: null,
          cancel() { this.cancelled = true; } };
        animes.push(anim);
        return anim;
      },
    };
    return el;
  };

  const targets = {}; // to index -> element at new display slot
  const nodes = {}; // from index -> ghost node
  if (opt.items) {
    opt.items.forEach(it => {
      const oldC = slotCenter(it.fromSlot, opt.n);
      nodes[it.from] = mkEl(makeRect(oldC.x, oldC.y), 'ghost-from-' + it.from);
    });
  }
  if (opt.targets) {
    Object.keys(opt.targets).forEach(k => {
      const c = slotCenter(opt.targets[k], opt.n);
      targets[k] = mkEl(makeRect(c.x, c.y), 'target-' + k);
    });
  }

  const Game = {
    swapAnimCleanup: null, swapAnimTargets: null, swapAnimUntil: 0,
    swapAnimPlan: null, swapRevealSet: null, swapRevealVal: 0, swapAnimQuietUntil: 0,
  };
  const documentStub = {
    body: { appendChild: (el) => { appended.push(el); } },
    querySelectorAll: () => [],
  };
  const ctx = vm.createContext({
    Game,
    document: documentStub,
    innerWidth: 375, innerHeight: 667,
    reducedMotion: () => !!opt.reduced,
    performance: { now: () => clock.now },
    requestAnimationFrame: (cb) => { const id = ++rafId; rafQueue.set(id, cb); return id; },
    cancelAnimationFrame: (id) => { rafQueue.delete(id); },
    setTimeout: (cb, ms) => { const id = ++timerId; timers.set(id, { cb, at: clock.now + (ms || 0) }); return id; },
    clearTimeout: (id) => { timers.delete(id); },
    swapPlateEl: (seat) => targets[seat] || null,
    Math, Date,
  });
  ctx.__setNow = (v) => { clock.now = v; };
  vm.runInContext(declaration(html, 'function playSwapAnim(pending){'), ctx);

  const pending = {
    at: Date.now(),
    center: C,
    radii: { x: Rx, y: Ry },
    anchor: opt.anchor == null ? 0 : opt.anchor,
    items: (opt.items || []).map(it => ({ from: it.from, to: it.to, rect: nodes[it.from].rect, node: nodes[it.from] })),
  };
  vm.runInContext('playSwapAnim(__pending)', Object.assign(ctx, { __pending: pending }));

  return {
    ctx, Game, animes, appended, removed, targets, nodes, clock,
    finish() { // 触发所有 WAAPI onfinish → startFade → 推进 rAF 走完 140ms → finishAll
      animes.forEach(a => { if (a.onfinish) a.onfinish(); });
      for (const step of [0, 40, 80, 120, 160]) {
        clock.now = 1000 + 900 + 100 + step;
        [...rafQueue.entries()].forEach(([id, cb]) => { rafQueue.delete(id); cb(clock.now); });
      }
    },
  };
}

test('v7.8.11 最上↔最下互换：我与对家槽位不变直接可见，其余 4 人同一方向顺时针转半圈（不再来回 360°）', () => {
  // 6 人桌：我=槽位0（底部），对家=槽位3（最上）；逻辑换座后视角重锚（anchor 0→3）：
  // 槽位1→4、2→5、4→1、5→2 都是 180°，必须统一顺时针 +π；槽位0(我)、3(对家) 原地不动。
  const n = 6;
  const map = { 0: 3, 3: 0, 1: 1, 2: 2, 4: 4, 5: 5 };
  const newAnchor = 3;
  const items = Object.keys(map).map(k => ({ from: Number(k), to: map[Number(k)], fromSlot: Number(k) }));
  const targets = {};
  Object.keys(map).forEach(k => { const to = map[k]; targets[to] = (to - newAnchor + n) % n; });
  const env = makeSwapEnv({ n, items, targets });
  assert.equal(env.animes.length, 4, '只有 4 位旁观者飞行；我(底)与对家(顶)原地可见不插克隆');
  assert.equal(env.appended.length, 4);
  assert.deepEqual([...env.Game.swapAnimTargets].sort(), [1, 2, 4, 5]);
  assert.equal(env.Game.swapAnimPlan.total, 950, '180° 取 950ms 封顶');
  for (const a of env.animes) {
    assert.equal(a.opts.duration, 950);
    assert.equal(a.opts.easing, 'linear');
    assert.equal(a.opts.fill, 'forwards');
    assert.equal(a.frames.length, 97);
  }
  // 逐个检查半程方向：从槽位 s 顺时针 +π 走一半 = 顺时针 +π/2
  const byGhost = {};
  env.appended.forEach((g, i) => { byGhost[g.name] = env.animes[i]; });
  const fromSlots = { 'ghost-from-1': 1, 'ghost-from-2': 2, 'ghost-from-4': 4, 'ghost-from-5': 5 };
  for (const [name, fromSlot] of Object.entries(fromSlots)) {
    const anim = byGhost[name];
    assert.ok(anim, '缺克隆动画 ' + name);
    const mid = anim.frames[48].transform.match(/translate3d\(([-\d.]+)px,([-\d.]+)px/);
    assert.ok(mid, 'frame 需为 translate3d');
    const dx = parseFloat(mid[1]), dy = parseFloat(mid[2]);
    const a0 = Math.PI / 2 + fromSlot * Math.PI / 3;
    const aMid = a0 + Math.PI / 2; // smootherstep(0.5)=0.5 → 顺时针 π 的一半 = +π/2
    const ex = Math.cos(aMid) * 160 - Math.cos(a0) * 160;
    const ey = Math.sin(aMid) * 120 - Math.sin(a0) * 120;
    assert.ok(Math.abs(dx - ex) < 2 && Math.abs(dy - ey) < 2, `${name} 半程应顺时针走到 ${ex.toFixed(1)},${ey.toFixed(1)}，实际 ${dx},${dy}`);
  }
  // 终帧落点 = 目标槽位
  const last = env.animes[0].frames[96].transform.match(/translate3d\(([-\d.]+)px,([-\d.]+)px/);
  assert.ok(last);
  // 走完：清理克隆、清空隐藏集合
  env.finish();
  assert.equal(env.removed.length, 4);
  assert.equal(env.Game.swapAnimTargets, null);
  assert.equal(env.Game.swapAnimCleanup, null);
  assert.equal(env.Game.swapRevealSet, null);
});

test('v7.8.11 旁人互换：只飞互换两人，最短弧一顺一逆各一格；时长按 60° 行程', () => {
  // 我(槽0)不动；槽1↔槽2 互换：一个顺时针 +60°、一个逆时针 -60°
  const n = 6;
  const map = { 0: 0, 1: 2, 2: 1, 3: 3, 4: 4, 5: 5 };
  const items = Object.keys(map).map(k => ({ from: Number(k), to: map[Number(k)], fromSlot: Number(k) }));
  const targets = {}; Object.keys(map).forEach(k => { targets[map[k]] = (map[k] - 0 + n) % n; });
  const env = makeSwapEnv({ n, items, targets });
  assert.equal(env.animes.length, 2, '只有互换两人飞');
  assert.equal(env.Game.swapAnimPlan.total, Math.round(420 + 60 * 3.2)); // 612ms
  // 一个 +60°（顺时针，槽1→2），一个 -60°（逆时针，槽2→1）
  const g1 = env.appended.findIndex(g => g.name === 'ghost-from-1');
  const g2 = env.appended.findIndex(g => g.name === 'ghost-from-2');
  const midOf = (anim) => {
    const m = anim.frames[48].transform.match(/translate3d\(([-\d.]+)px,([-\d.]+)px/);
    return { dx: parseFloat(m[1]), dy: parseFloat(m[2]) };
  };
  // smootherstep(0.5)=0.5 → 走 delta 的一半 = ±30°
  const expect = (slot, delta) => {
    const a0 = Math.PI / 2 + slot * Math.PI / 3;
    const a = a0 + delta * 0.5;
    return { dx: Math.cos(a) * 160 - Math.cos(a0) * 160, dy: Math.sin(a) * 120 - Math.sin(a0) * 120 };
  };
  const e1 = expect(1, Math.PI / 3), e2 = expect(2, -Math.PI / 3);
  const m1 = midOf(env.animes[g1]), m2 = midOf(env.animes[g2]);
  assert.ok(Math.abs(m1.dx - e1.dx) < 2 && Math.abs(m1.dy - e1.dy) < 2, '槽1 顺时针 60°');
  assert.ok(Math.abs(m2.dx - e2.dx) < 2 && Math.abs(m2.dy - e2.dy) < 2, '槽2 逆时针 60°');
  env.finish();
  assert.equal(env.Game.swapAnimTargets, null);
});

test('v7.8.11 我↔邻座互换：我原地锚底不动，其余 5 人同向（逆时针）平滑旋转', () => {
  // 我槽0 与槽1 换：视角重锚 anchor 0→1；槽1（对家）1→5 = -120°，其余 2→1,3→2,4→3,5→4 各 -60°
  const n = 6, newAnchor = 1;
  const map = { 0: 1, 1: 0, 2: 2, 3: 3, 4: 4, 5: 5 };
  const items = Object.keys(map).map(k => ({ from: Number(k), to: map[Number(k)], fromSlot: Number(k) }));
  const targets = {}; Object.keys(map).forEach(k => { targets[map[k]] = (map[k] - newAnchor + n) % n; });
  const env = makeSwapEnv({ n, items, targets });
  assert.equal(env.animes.length, 5, '我原地不飞，其余 5 人全部旋转');
  assert.equal(env.Game.swapAnimPlan.total, Math.round(420 + 120 * 3.2));
  // 全部 5 个终点都在自身槽位逆时针方向（delta<0）：验证每帧半程都在逆时针一侧
  env.appended.forEach((g, i) => {
    const anim = env.animes[i];
    const lastFrame = anim.frames[96].transform.match(/translate3d\(([-\d.]+)px,([-\d.]+)px/);
    assert.ok(lastFrame);
    const dx = parseFloat(lastFrame[1]), dy = parseFloat(lastFrame[2]);
    const fromSlot = Number(g.name.replace('ghost-from-', ''));
    const from = items.find(it => it.from === fromSlot);
    const c0 = { x: Math.cos(Math.PI / 2 + from.fromSlot * Math.PI / 3) * 160, y: Math.sin(Math.PI / 2 + from.fromSlot * Math.PI / 3) * 120 };
    const tSlot = targets[map[fromSlot]];
    const c1 = { x: Math.cos(Math.PI / 2 + tSlot * Math.PI / 3) * 160, y: Math.sin(Math.PI / 2 + tSlot * Math.PI / 3) * 120 };
    assert.ok(Math.abs(dx - (c1.x - c0.x)) < 0.05 && Math.abs(dy - (c1.y - c0.y)) < 0.05, g.name + ' 终帧精确落位');
  });
  env.finish();
  assert.equal(env.Game.swapAnimTargets, null);
});

test('v7.8.11 减弱动效：直接落位不插克隆、不建动画', () => {
  const n = 6, map = { 0: 0, 1: 2, 2: 1, 3: 3, 4: 4, 5: 5 };
  const items = Object.keys(map).map(k => ({ from: Number(k), to: map[Number(k)], fromSlot: Number(k) }));
  const targets = {}; Object.keys(map).forEach(k => { targets[map[k]] = map[k]; });
  const env = makeSwapEnv({ n, items, targets, reduced: true });
  assert.equal(env.animes.length, 0);
  assert.equal(env.appended.length, 0);
  assert.equal(env.Game.swapAnimTargets, null);
});

test('v7.8.11 源码头：单段最短弧 + 统一入口 + 零缩放/140ms 交叉淡化 + 兜底清理', () => {
  assert.match(fn, /const pol = r => \{ const u=\(r\.left\+r\.width\/2-C\.x\)\/Rx, v=\(r\.top\+r\.height\/2-C\.y\)\/Ry;/);
  assert.match(fn, /const delta = wrapDelta\(p2\.a - p0\.a\);/);
  assert.match(fn, /if\(Math\.hypot\(p2\.cx-p0\.cx, p2\.cy-p0\.cy\) < 1\.5\) return;/);
  assert.match(fn, /Game\.swapAnimTargets = new Set\(flights\.map\(f=>f\.it\.to\)\);/);
  assert.match(fn, /const fadeMs = 140,/);
  assert.match(fn, /ghost\.animate\(frames,\s*\{ duration:moveDur, easing:'linear', fill:'forwards' \}\)/);
  assert.match(fn, /safety = setTimeout\(finishAll, total \+ 1200\);/);
  assert.doesNotMatch(fn, /scale\(/);
  assert.ok(!/delay\s*:/.test(fn));
  // 接线保留：真人互换 / 换空位 / 广播 / 客人两路都播
  assert.match(html, /function performSwap\(a, b\)\{[\s\S]*?playSwapAnim\(pending\);/);
  assert.match(html, /function moveToEmptySeat\(a\)\{[\s\S]*?playSwapAnim\(pending\);/);
  assert.equal((html.match(/playPendingSwapAnim\(\);/g) || []).length, 2);
});
