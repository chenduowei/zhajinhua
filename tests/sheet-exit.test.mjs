// 抽屉退场（v5.0.0）· 纯呈现层 JS 的行为单测
// 从 index.html 抽出 closeMore（连同它依赖的 SHEET_OUT_MS），在 vm 沙盒里用假遮罩跑：
//   1) 正常关闭：先挂 .closing，等 180ms 才移除 .open（面板得以播完下落动画）
//   2) 已关闭 / 退场进行中重复调用：直接返回，不叠加定时器
//   3) 减弱动效：不等待，立即移除 .open 与 .closing
// 这些断言只覆盖「关闭这一段呈现状态」，引擎、协议、结算口径一行不碰。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function declaration(source, marker) {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `源码缺少声明：${marker}`);
  const open = source.indexOf('{', start);
  assert.notEqual(open, -1, `声明缺少函数体：${marker}`);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  assert.fail(`声明未闭合：${marker}`);
}

const closeMoreSource = declaration(html, 'function closeMore()');
const sheetOutMs = /const SHEET_OUT_MS = (\d+);/.exec(html);
assert.ok(sheetOutMs, '源码缺少 SHEET_OUT_MS');

function harness({ reduced = false, open = true } = {}) {
  const classes = new Set(open ? ['open'] : []);
  const mask = {
    classes,
    classList: {
      contains: (c) => classes.has(c),
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
    },
  };
  const timers = [];
  const ctx = vm.createContext({
    SHEET_OUT_MS: Number(sheetOutMs[1]),
    reducedMotion: () => reduced,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    $: (sel) => (sel === '#more-mask' ? mask : null),
  });
  vm.runInContext(`${closeMoreSource}\nglobalThis.closeMore = closeMore;`, ctx);
  return { closeMore: ctx.closeMore, classes, timers };
}

test('正常关闭：先挂 .closing，180ms 后才移除 .open', () => {
  const h = harness();
  h.closeMore();
  assert.ok(h.classes.has('closing'), '关闭瞬间应挂上 .closing（面板开始下落）');
  assert.ok(h.classes.has('open'), '动画期间 .open 必须保留，否则面板立即消失、看不到退场');
  assert.equal(h.timers.length, 1, '应只排一个定时器');
  assert.equal(h.timers[0].ms, 180, '退场时长应为 180ms（与 CSS 一致）');
  h.timers[0].fn();
  assert.ok(!h.classes.has('open'), '定时结束后移除 .open');
  assert.ok(!h.classes.has('closing'), '定时结束后同时撤掉 .closing（下次打开不受影响）');
});

test('重复关闭 / 连点：退场过程中直接返回，不叠加定时器', () => {
  const h = harness();
  h.closeMore();
  h.closeMore();
  h.closeMore();
  assert.equal(h.timers.length, 1, '连点只应排一次定时器');
});

test('已经关闭的抽屉再调关闭：什么都不做', () => {
  const h = harness({ open: false });
  h.closeMore();
  assert.equal(h.timers.length, 0);
  assert.ok(!h.classes.has('closing'));
});

test('系统减弱动效：直接关闭，不等待也不播退场', () => {
  const h = harness({ reduced: true });
  h.closeMore();
  assert.equal(h.timers.length, 0, '减弱动效下不应排定时器');
  assert.ok(!h.classes.has('open'), '应立即移除 .open');
  assert.ok(!h.classes.has('closing'), '不应留下 .closing');
});

test('退场状态只作用于「更多设置」遮罩：源码不碰结算 / 图鉴弹窗', () => {
  assert.ok(!/modal-mask'\)\.classList\.add\('closing'\)/.test(html), '结算弹窗不应接入退场状态');
  assert.ok(!/#rank-mask'\)\.classList\.add\('closing'\)/.test(html), '图鉴弹窗不应接入退场状态');
});
