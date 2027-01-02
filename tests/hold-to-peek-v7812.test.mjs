// v7.8.12 长按看牌（Chen 选定）：「短长按 280ms 看牌（加微震 + 轻点一下提示「长按看牌」）」：
//   - .look-tag 文案 点击看牌 → 长按看牌；卡片 aria-label 同步「长按或按回车看牌」；
//   - pointerdown 起 280ms 计时 + 按住轻压牌与胶囊金线 280ms 进度；
//     到点 doAction({type:'look'})（其内 Haptics.play('peek')）并摘掉按压态；
//   - pointerup 未满 280ms：不翻牌，限频轻提示 toast('长按看牌',1500,true)；
//     已到点后松手不再提示/不再翻牌；
//   - pointerleave / pointercancel / pointermove>10px 取消；右键忽略；
//   - contextmenu 仍阻止；长按后补发 click 被吞（preventDefault+stopPropagation）；键盘 Enter/Space 与行动栏看牌不动；
//   - 减弱动效：CSS 关压牌 transform 与进度动画，松手不弹。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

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

function harness() {
  let now = 100000;
  let tid = 0;
  const timers = new Map();
  const lookCalls = [];
  const toasts = [];
  const src = [
    'const LOOK_HOLD_MS = 280;',
    'const LOOK_HINT_MIN_GAP = 2200;',
    'let _lastLookHintAt = 0;',
    declaration(html, 'function bindLookPress(el){'),
  ].join('\n');
  const ctx = vm.createContext({
    Math,
    Date: { now: () => now },
    setTimeout: (fn, ms) => { const id = ++tid; timers.set(id, { fn, ms, at: now + ms }); return id; },
    clearTimeout: (id) => timers.delete(id),
    doAction: (act) => lookCalls.push(act),
    toast: (...args) => toasts.push(args),
  });
  vm.runInContext(src, ctx);
  const handlers = {};
  const set = new Set();
  const el = {
    classList: { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) },
    addEventListener: (type, fn) => { (handlers[type] ||= []).push(fn); },
    has: (c) => set.has(c),
  };
  const fire = (type, ev = {}) => {
    ev.preventDefault ||= () => { ev._prevented = true; };
    ev.stopPropagation ||= () => { ev._stopped = true; };
    (handlers[type] || []).forEach(fn => fn(ev));
    return ev;
  };
  const advance = (ms) => {
    now += ms;
    let due = [...timers.entries()].filter(([, t]) => t.at <= now).sort((a, b) => a[1].at - b[1].at);
    for (const [id, t] of due) { timers.delete(id); t.fn(); }
  };
  ctx.bindLookPress(el);
  return { ctx, el, fire, advance, timers, lookCalls, toasts, set, now: () => now, setNow: (v) => { now = v; } };
}

test('v7.8.12 按住 280ms 到点翻牌（doAction look 一次），松手不再提示/不再翻牌；按压缩放态随起落摘挂', () => {
  const h = harness();
  const down = h.fire('pointerdown', { pointerType: 'touch', pointerId: 1, clientX: 100, clientY: 200 });
  assert.ok(down._prevented, 'pointerdown 阻止默认长按菜单/选中');
  assert.ok(h.el.has('hold-peek-pressing'), '按住压牌态挂上');
  assert.equal([...h.timers.values()][0].ms, 280, '计时 280ms');
  h.advance(279);
  assert.equal(h.lookCalls.length, 0, '未满 280ms 不翻牌');
  h.advance(1);
  assert.equal(h.lookCalls.length, 1);
  assert.equal(h.lookCalls[0].type, 'look');
  assert.ok(!h.el.has('hold-peek-pressing'), '到点摘掉压牌态');
  // 到点后松手：不提示、不重复翻牌
  h.fire('pointerup', { pointerId: 1, clientX: 100, clientY: 200 });
  assert.equal(h.lookCalls.length, 1);
  assert.equal(h.toasts.length, 0);
  // 长按后补发 click 被吞（不冒泡不默认）
  const clk = h.fire('click', {});
  assert.ok(clk._prevented && clk._stopped, '看牌态 .cards 吞掉补发 click');
});

test('v7.8.12 轻点（<280ms）不翻牌，只限频轻提示「长按看牌」；超过间隔后再点会再提示', () => {
  const h = harness();
  h.fire('pointerdown', { pointerType: 'touch', pointerId: 2, clientX: 50, clientY: 60 });
  h.advance(120);
  h.fire('pointerup', { pointerId: 2, clientX: 50, clientY: 60 });
  assert.equal(h.lookCalls.length, 0, '轻点不翻牌');
  assert.deepEqual(h.toasts, [['长按看牌', 1500, true]]);
  assert.ok(!h.el.has('hold-peek-pressing'), '松手摘掉压牌态');
  // 限频期内再轻点：不再弹 toast
  h.advance(300);
  h.fire('pointerdown', { pointerType: 'touch', pointerId: 3, clientX: 50, clientY: 60 });
  h.advance(80);
  h.fire('pointerup', { pointerId: 3, clientX: 50, clientY: 60 });
  assert.equal(h.toasts.length, 1, '限频内不重复提示');
  // 超过 2200ms 后再轻点：再提示一次
  h.advance(2300);
  h.fire('pointerdown', { pointerType: 'touch', pointerId: 4, clientX: 50, clientY: 60 });
  h.advance(60);
  h.fire('pointerup', { pointerId: 4, clientX: 50, clientY: 60 });
  assert.equal(h.toasts.length, 2, '间隔后可再提示');
  assert.equal(h.lookCalls.length, 0);
});

test('v7.8.12 取消路径：pointerleave / pointercancel / 移动 >10px 取消不翻牌；≤10px 抖动仍有效；右键忽略', () => {
  for (const ev of ['pointerleave', 'pointercancel']) {
    const h = harness();
    h.fire('pointerdown', { pointerType: 'touch', pointerId: 1, clientX: 10, clientY: 10 });
    h.fire(ev, { pointerId: 1 });
    assert.ok(!h.el.has('hold-peek-pressing'), ev + ' 摘压牌态');
    h.advance(400);
    assert.equal(h.lookCalls.length, 0, ev + ' 计时已清不翻牌');
    assert.equal(h.toasts.length, 0, ev + ' 不算轻点提示');
  }
  {
    const h = harness();
    h.fire('pointerdown', { pointerType: 'touch', pointerId: 1, clientX: 100, clientY: 100 });
    h.fire('pointermove', { pointerId: 1, clientX: 111, clientY: 100 }); // 11px > 10
    assert.ok(!h.el.has('hold-peek-pressing'));
    h.advance(400);
    assert.equal(h.lookCalls.length, 0, '移出 10px 取消');
  }
  {
    const h = harness();
    h.fire('pointerdown', { pointerType: 'touch', pointerId: 1, clientX: 100, clientY: 100 });
    h.fire('pointermove', { pointerId: 1, clientX: 107, clientY: 107 }); // ~9.9px ≤ 10
    assert.ok(h.el.has('hold-peek-pressing'), '10px 内抖动不取消');
    h.advance(280);
    assert.equal(h.lookCalls.length, 1, '仍到点翻牌');
  }
  {
    const h = harness();
    h.fire('pointerdown', { pointerType: 'mouse', button: 2, clientX: 10, clientY: 10 });
    assert.ok(!h.el.has('hold-peek-pressing'), '鼠标右键不触发');
    h.advance(400);
    assert.equal(h.lookCalls.length, 0);
  }
  {
    const h = harness();
    const ctxm = h.fire('contextmenu', {});
    assert.ok(ctxm._prevented, 'contextmenu 仍被阻止');
  }
});

test('v7.8.12 文案/接线：.look-tag「长按看牌」、aria-label 长按、280ms 常量、微震只在 doAction peek、键盘 Enter/Space 与亮牌链路保留', () => {
  assert.match(html, /<span class="look-tag" aria-hidden="true">长按看牌<\/span>/);
  assert.ok(!html.includes('>点击看牌<'), '旧「点击看牌」文案已换');
  assert.match(html, /myCardsEl\.setAttribute\('aria-label','你的手牌，未看牌。长按或按回车看牌，看牌后下注翻倍'\);/);
  assert.match(html, /const LOOK_HOLD_MS = 280;/);
  assert.match(html, /const LOOK_HINT_MIN_GAP = 2200;/);
  assert.match(html, /toast\('长按看牌', 1500, true\);/);
  // 微震走 doAction 的 peek（bindLookPress 内不直接 Haptics.play，避免重复）
  assert.match(html, /if\(act && act\.type==='look'\) Haptics\.play\('peek'\);/);
  const lp = declaration(html, 'function bindLookPress(el){');
  assert.doesNotMatch(lp, /Haptics\.play/);
  assert.match(lp, /doAction\(\{ type:'look' \}\);/);
  assert.match(lp, /if\(e\.pointerType === 'mouse' && e\.button !== 0\) return;/);
  assert.match(lp, /if\(Math\.hypot\(\(e\.clientX\|\|0\)-sx, \(e\.clientY\|\|0\)-sy\) > 10\) cancel\(\);/);
  assert.match(lp, /el\.addEventListener\('contextmenu', e=>e\.preventDefault\(\)\);/);
  // 键盘与亮牌链路原样保留
  assert.match(html, /myCardsEl\.addEventListener\('keydown', e=>\{ if\(e\.key==='Enter' \|\| e\.key===' '\)\{ e\.preventDefault\(\); doAction\(\{ type:'look' \}\)\; \} \}\);/);
  assert.match(html, /if\(view\.turn===seatIdx\)\{\s*\n\s*bindLookPress\(myCardsEl\);/);
  assert.match(html, /function bindRevealCards\(el\)\{/);
});

test('v7.8.12 进度/压牌样式：280ms 金线走满 + 三张牌微错峰轻压；减弱动效关压牌与动画（不弹）', () => {
  assert.match(html, /\.seat\.me \.cards\.hold-peek-pressing \.pcard\{ transform:translateY\(2px\) scale\(\.985\); filter:brightness\(1\.07\); \}/);
  assert.match(html, /\.seat\.me \.cards\.hold-peek-pressing \.pcard:nth-child\(2\)\{ transition-delay:15ms; \}/);
  assert.match(html, /\.seat\.me \.cards\.hold-peek-pressing \.pcard:nth-child\(3\)\{ transition-delay:30ms; \}/);
  assert.match(html, /\.seat\.me \.cards\.hold-peek-pressing \.look-tag::after\{[\s\S]*?animation:look-hold-fill 280ms linear forwards;/);
  assert.match(html, /@keyframes look-hold-fill\{ from\{ transform:scaleX\(0\); \} to\{ transform:scaleX\(1\); \} \}/);
  assert.match(html, /\.seat\.me \.cards\.tappable \.look-tag\{ overflow:hidden; \}/);
  const rm = html.slice(html.indexOf('@media (prefers-reduced-motion: reduce){\n        .reveal-tag{ transition:none; }'), html.indexOf('@media (prefers-reduced-motion: reduce){\n        .flip-inner.my-flip'));
  assert.match(rm, /\.seat\.me \.cards\.hold-peek-pressing \.pcard\{ transform:none; \}/, '减弱动效不压牌不弹');
  assert.match(rm, /\.seat\.me \.cards\.hold-peek-pressing \.look-tag::after\{ animation:none; transform:scaleX\(1\); \}/, '减弱动效无进度动画');
  // 减弱动效下计时不变（仍 280ms 真实可看牌）
  const lp = declaration(html, 'function bindLookPress(el){');
  assert.doesNotMatch(lp, /reducedMotion/, '响度/动效偏好不改变 280ms 长按时长');
});
