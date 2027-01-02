// v7.8.12 同槽位轮换统一「平滑收起 → 弹出」动效（用户要求顶级细节）：
//   已亮牌胶囊 ↔ 牌型胶囊、互动表情 ↔ 互动文字 等所有同槽轮换共用一对关键帧：
//   slot-tuck-out（160ms cubic-bezier(.4,0,1,1)：scale 1→.88、translateY 0→3px、opacity 1→0）
//   slot-pop-in（240ms cubic-bezier(.22,1.15,.36,1)：.84/4px → 1.03/-1px → 1/0，opacity 0→1）
//   退出先走、错开 ~10ms 再进入（150ms + 10ms），两段文字不同时重叠；transform-origin:center bottom；
//   只动独立 translate/scale/opacity，不碰 .bubble.placed 的 transform:none !important；
//   prefers-reduced-motion 整段关闭动画即时切换；旧 bubble-pop 平淡出已删。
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

/* ---------- 1) 共享关键帧与样式 ---------- */

test('v7.8.12 一对共享关键帧：slot-tuck-out（160ms 收起）与 slot-pop-in（240ms 弹簧弹出）', () => {
  const tuck = html.match(/@keyframes slot-tuck-out\{[\s\S]*?\n      \}/);
  assert.ok(tuck, '缺 @keyframes slot-tuck-out');
  assert.match(tuck[0], /from\{ opacity:1; translate:0 0; scale:1; \}/);
  assert.match(tuck[0], /to\{ opacity:0; translate:0 3px; scale:\.88; \}/);
  const pop = html.match(/@keyframes slot-pop-in\{[\s\S]*?\n      \}/);
  assert.ok(pop, '缺 @keyframes slot-pop-in');
  assert.match(pop[0], /0%\{ opacity:0; translate:0 4px; scale:\.84; \}/);
  assert.match(pop[0], /55%\{ opacity:1; translate:0 -1px; scale:1\.03; \}/);
  assert.match(pop[0], /100%\{ opacity:1; translate:0 0; scale:1; \}/);
  // 关键帧只用独立 translate/scale，不写 transform（.placed 的 transform:none !important 才不被破坏）
  assert.doesNotMatch(tuck[0] + pop[0], /transform/);
  assert.ok(!html.includes('@keyframes bubble-pop'), '旧平淡出 bubble-pop 已删');
  assert.ok(!html.includes('animation:bubble-pop'), '不再使用 bubble-pop');
});

test('v7.8.12 全同槽位共用：气泡 / 牌型胶囊 / 已亮牌胶囊 进出场都接同一对关键帧与同一缓动', () => {
  for (const sel of ['.seat .bubble.placed', '.toast.toast-near-hand.show']) {
    const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(html, new RegExp(`${esc}\\{[^}]*animation:slot-pop-in \\.24s cubic-bezier\\(\\.22,1\\.15,\\.36,1\\) both`), sel + ' 用 slot-pop-in .24s 弹簧');
  }
  assert.match(html, /\.seat-hand-label\.slot-pop\{ animation:slot-pop-in \.24s cubic-bezier\(\.22,1\.15,\.36,1\) both !important; \}/);
  assert.match(html, /\.seat \.bubble\.placed\.slot-tuck\{ animation:slot-tuck-out \.16s cubic-bezier\(\.4,0,1,1\) both !important; \}/);
  assert.match(html, /\.seat-hand-label\.slot-tuck\{ animation:slot-tuck-out \.16s cubic-bezier\(\.4,0,1,1\) both !important; \}/);
  assert.match(html, /\.toast\.toast-near-hand\.slot-tuck\{animation:slot-tuck-out \.16s cubic-bezier\(\.4,0,1,1\) both\}/);
  for (const sel of ['.seat-hand-label', '.seat .bubble', '.toast.toast-near-hand']) {
    // 贴手牌上方生长：底部中心为原点
    assert.ok(html.includes(`${sel}`), sel + ' 存在');
  }
  assert.match(html, /\.seat-hand-label, \.seat \.bubble, \.toast\.toast-near-hand\{ transform-origin:center bottom; \}/);
  // 已亮牌胶囊不再用旧的上下滑动 transition
  assert.match(html, /\.toast\.toast-near-hand\{top:auto;bottom:auto;transition:none;transform-origin:center bottom;/);
  assert.match(html, /\.toast\.toast-near-hand\.show\{transform:translateX\(-50%\);/);
});

test('v7.8.12 减少动效：整段关掉动画/过渡，slot-tuck 直接隐藏、slot-pop 直接显示（即时切换无弹跳）', () => {
  const rm = html.slice(html.indexOf('@media (prefers-reduced-motion: reduce){\n        .seat-hand-label'), html.indexOf('.room-card[hidden]'));
  assert.ok(rm.length > 50, '缺减少动效块');
  assert.match(rm, /\.seat-hand-label, \.seat \.bubble\.placed, \.seat \.bubble\.swap-in, \.toast\.toast-near-hand\.show\{ animation:none !important; transition:none !important; \}/);
  assert.match(rm, /\.seat-hand-label\.slot-tuck, \.seat \.bubble\.slot-tuck, \.toast\.toast-near-hand\.slot-tuck\{ animation:none !important; opacity:0 !important; \}/);
  // JS 也不加动画类/不延迟
  assert.match(html, /function slotTuck\(el\)\{\s*\n\s*if\(!el \|\| reducedMotion\(\)\) return;/);
  assert.match(html, /function slotPop\(el\)\{\s*\n\s*if\(!el \|\| reducedMotion\(\)\) return;/);
  assert.match(html, /entry\._tuckT = setTimeout\(build, reducedMotion\(\) \? 0 : 150\);/);
});

/* ---------- 2) slotTuck / slotPop / tuckSlotLabel 行为 ---------- */

function slotHelpers(reduced) {
  const src = ['function slotTuck(el){', 'function slotPop(el){', 'function tuckSlotLabel(lab){']
    .map(m => declaration(html, m)).join('\n');
  const timers = new Map(); let tid = 0; let reflows = 0;
  const ctx = vm.createContext({
    reducedMotion: () => reduced,
    clearTimeout: (id) => timers.delete(id),
    setTimeout: (fn, ms) => { const id = ++tid; timers.set(id, { fn, ms }); return id; },
  });
  vm.runInContext(src, ctx);
  const mkEl = (classes = []) => {
    const set = new Set(classes);
    const el = {
      classList: { add: (...c) => c.forEach(x => set.add(x)), remove: (...c) => c.forEach(x => set.delete(x)), contains: (c) => set.has(c) },
      _set: set,
      get offsetWidth() { reflows++; return 100; },
    };
    return el;
  };
  return { ctx, timers, mkEl, get reflows() { return reflows; } };
}

test('v7.8.12 slotTuck / slotPop 真跑：切类前强制回流，slot-pop 320ms 自摘；减少动效直接跳过', () => {
  const h = slotHelpers(false);
  const el = h.mkEl(['slot-pop']);
  h.ctx.slotTuck(el);
  assert.ok(el._set.has('slot-tuck'));
  assert.ok(!el._set.has('slot-pop'), '进入类先清掉');
  assert.ok(h.reflows >= 1, '切类前须读 offsetWidth 重启动画');
  h.ctx.slotPop(el);
  assert.ok(el._set.has('slot-pop') && !el._set.has('slot-tuck'));
  const t = [...h.timers.values()][0];
  assert.equal(t.ms, 320);
  t.fn();
  assert.ok(!el._set.has('slot-pop'), '320ms 后自动摘掉，不残留填充');

  const r = slotHelpers(true);
  const el2 = r.mkEl();
  r.ctx.slotTuck(el2); r.ctx.slotPop(el2);
  assert.equal(el2._set.size, 0, '减少动效时不加任何动画类');
  assert.equal(r.timers.size, 0);
});

test('v7.8.12 tuckSlotLabel：已 swapped-out 的不重复 tuck（重渲染不闪回可见）', () => {
  const h = slotHelpers(false);
  const lab = h.mkEl();
  h.ctx.tuckSlotLabel(lab);
  assert.ok(lab._set.has('swapped-out') && lab._set.has('slot-tuck'));
  lab._set.delete('slot-tuck'); // 动画结束后只剩 hidden 态
  h.ctx.tuckSlotLabel(lab);
  assert.ok(!lab._set.has('slot-tuck'), '已隐藏的胶囊不再播 tuck-out');
  h.ctx.tuckSlotLabel(null); // 空守卫
});

/* ---------- 3) attachBubble 先后时序（旧气泡收起 → ~10ms 后新气泡弹出） ---------- */

function runAttachBubble(opt = {}) {
  const src = ['function attachBubble(seatIdx, entry){', 'function tuckSlotLabel(lab){']
    .map(m => declaration(html, m)).join('\n');
  const timers = new Map(); let tid = 0;
  const placed = [];
  const oldBubble = opt.old ? { _set: new Set(), classList: null } : null;
  if (oldBubble) { oldBubble.classList = { add: (...c) => c.forEach(x => oldBubble._set.add(x)), remove: () => {}, contains: (c) => oldBubble._set.has(c) }; oldBubble.remove = () => { oldBubble._removed = true; }; }
  const label = { _set: new Set(), classList: { add: (...c) => c.forEach(x => label._set.add(x)), remove: () => {}, contains: (c) => label._set.has(c) } };
  let appended = [];
  const seatEl = {
    isConnected: true,
    querySelector: (sel) => {
      if (sel === '.seat-hand-label') return label;
      if (sel.startsWith('.bubble[data-bid="')) return null;
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel === '.bubble') return oldBubble && !oldBubble._removed ? [oldBubble] : appended;
      return [];
    },
    appendChild: (el) => { appended.push(el); },
  };
  const Game = { bubbles: opt.gameBubbles || null };
  const ctx = vm.createContext({
    Game, Math, Date,
    document: {
      querySelector: (sel) => sel.startsWith('.seat[data-seat="') ? seatEl : null,
      createElement: () => {
        const set = new Set();
        return { dataset: {}, style: {}, _set: set, set className(v) { v.split(/\s+/).forEach(x => x && set.add(x)); }, get className() { return [...set].join(' '); } };
      },
    },
    reducedMotion: () => !!opt.reduced,
    clearTimeout: (id) => timers.delete(id),
    setTimeout: (fn, ms) => { const id = ++tid; timers.set(id, { fn, ms }); return id; },
    placeBubble: (bub) => { placed.push(bub); bub._set.add('placed'); },
    slotTuck: (el) => { if (opt.reduced) return; el._set.delete('slot-pop'); el._set.add('slot-tuck'); },
  });
  vm.runInContext(src, ctx);
  const entry = { id: 7, cls: 'chat', text: '你好呀', animated: !!opt.old, swapIn: !opt.old };
  ctx.Game.bubbles = { 3: entry };
  vm.runInContext('attachBubble(3, __entry)', Object.assign(ctx, { __entry: entry }));
  return { ctx, entry, timers, placed, appended, label, oldBubble, seatEl };
}

test('v7.8.12 attachBubble：同槽有旧气泡时先 tuck-out，150ms 后才插入新气泡并 pop-in；牌型胶囊同时收起', () => {
  const r = runAttachBubble({ old: true });
  assert.ok(r.oldBubble._set.has('fading') && r.oldBubble._set.has('slot-tuck'), '旧气泡先收起');
  assert.ok(r.label._set.has('swapped-out') && r.label._set.has('slot-tuck'), '牌型胶囊收起');
  assert.equal(r.appended.length, 0, '新气泡不同时插入（不重叠文字）');
  const timer = [...r.timers.values()][0];
  assert.equal(timer.ms, 150, '160ms 收起 → 错开 ~10ms 弹出');
  timer.fn();
  assert.equal(r.appended.length, 1, '150ms 后新气泡弹出');
  assert.ok(r.appended[0]._set.has('bubble') && r.appended[0]._set.has('chat') && r.appended[0]._set.has('placed'));
  assert.equal(r.placed.length, 1, '新气泡仍走 placeBubble 精确落位');
  assert.equal(r.placed[0].textContent, '你好呀');
});

test('v7.8.12 attachBubble：期间被更新气泡接管则放弃本次插入；无旧气泡立即弹出；减少动效不延迟', () => {
  const r1 = runAttachBubble({ old: true });
  r1.ctx.Game.bubbles[3] = { id: 8, cls: 'emoji', text: '😂' }; // 更新气泡接管
  [...r1.timers.values()][0].fn();
  assert.equal(r1.appended.length, 0, '过期请求不插队');

  const r2 = runAttachBubble({ old: false });
  assert.equal(r2.appended.length, 1, '首条/重渲染无旧气泡立即插入');
  assert.equal(r2.timers.size, 0);

  const r3 = runAttachBubble({ old: true, reduced: true });
  const t3 = [...r3.timers.values()][0];
  assert.equal(t3.ms, 0, '减少动效 0ms 直达');
  t3.fn();
  assert.equal(r3.appended.length, 1);
  assert.ok(!r3.label._set.has('slot-tuck'), '减少动效不加动画类');
});

/* ---------- 4) 已亮牌胶囊 / 气泡到期 / 牌型胶囊回场接线 ---------- */

test('v7.8.12 已亮牌胶囊出入场：show 触发 pop-in、到期先 160ms slot-tuck 收再交还槽位；牌型胶囊弹回', () => {
  const toastFn = html.slice(html.indexOf('      const t = $(\'#toast\'); t.textContent = msg;'), html.indexOf('    (function(){\n      const box = $(\'#toast-stack\')'));
  assert.match(toastFn, /t\.classList\.remove\('slot-tuck','slot-pop'\);/);
  assert.match(toastFn, /if\(lab\) lab\.classList\.add\('swapped-out'\);\s*\n\s*if\(lab && !labOut\) slotTuck\(lab\);/);
  assert.match(toastFn, /t\.classList\.add\('show'\);/);
  assert.match(toastFn, /t\.classList\.add\('slot-tuck'\);/);
  assert.match(toastFn, /toastTimer = setTimeout\(hide, reducedMotion\(\) \? 0 : 160\);/);
  assert.match(toastFn, /Game\._slotPopBack = Game\.myIdx;/);
  // 清场也清掉动画类
  assert.match(html, /nt\.classList\.remove\('show','toast-near-hand','slot-tuck','slot-pop'\);/);

  const exp = html.slice(html.indexOf('entry.fading = true;'), html.indexOf('function attachBubble'));
  assert.match(exp, /if\(el\) el\.classList\.add\('fading'\);\s*\n\s*if\(el\) el\.classList\.add\('slot-tuck'\);/);
  assert.match(exp, /\}, 180\);/);
  assert.match(exp, /Game\._slotPopBack = seatIdx;/);
  // 牌型胶囊回场：renderGame 尾部恢复，挂 slot-pop 轻弹
  const renderTail = html.slice(html.indexOf('restoreBubbles();'), html.indexOf('restoreBubbles();') + 200);
  assert.match(renderTail, /restoreSlotPops\(\);/);
  const restore = declaration(html, 'function restoreSlotPops(){');
  assert.match(restore, /if\(lab && !lab\.classList\.contains\('swapped-out'\)\) slotPop\(lab\);/);
  assert.match(restore, /Game\._slotPopBack = null;/);
  // 冒泡过期后重渲染时不会丢动画：_slotPopBack 在 renderGame 之前设置
  assert.match(exp, /Game\._slotPopBack = seatIdx;[\s\S]*?renderGame\(Game\.view\)/);
  assert.match(toastFn, /Game\._slotPopBack = Game\.myIdx;[\s\S]*?renderGame\(Game\.view\)/);
});
