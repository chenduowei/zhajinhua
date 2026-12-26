// v6.9.7 比牌翻牌音画同步 · 纯逻辑/静态单测
//   1) DUEL_FLIP_MID_MS 与 CSS 过渡（.56s + cubic-bezier(.3,.7,.3,1.2)）的 90° 中点一致
//   2) 全时序档：末张（最多 6 张）翻牌中点严格早于判定拍（不与 cmpVerdict 撞车）
//   3) 比牌期间自己手牌 .my-flip 与 .seat-flip 同速 .56s；平时看牌仍是 .95s；减弱动效仍 none
//   4) 翻牌音改由 duelAt(mid) 延迟到 90° 落点，判定拍后/跳过不补响
//   5) 座位/自己手牌逐张翻状态走 duel.flipped（初始不翻，duelFlip 翻一张亮一张）
//   6) 起翻前强制 reflow（第 1 张不跳帧）；版本 v6.9.7 且 PROTO_VERSION 仍为 v6.9.5
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

function fnSource(name){
  const start = html.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, '缺少函数 ' + name);
  const open = html.indexOf('{', start);
  let depth = 0;
  for(let i=open;i<html.length;i++){
    if(html[i] === '{') depth++;
    else if(html[i] === '}' && --depth === 0) return html.slice(start, i+1);
  }
  assert.fail('函数未闭合：' + name);
}

// cubic-bezier(p1x,p1y,p2x,p2y)：给定时间进度 x，求输出进度 y
function bezierY(p1x, p1y, p2x, p2y, xq){
  const pt = t => [
    3*(1-t)*(1-t)*t*p1x + 3*(1-t)*t*t*p2x + t*t*t,
    3*(1-t)*(1-t)*t*p1y + 3*(1-t)*t*t*p2y + t*t*t
  ];
  let lo = 0, hi = 1;
  for(let k=0;k<80;k++){
    const mid = (lo+hi)/2;
    if(pt(mid)[0] < xq) lo = mid; else hi = mid;
  }
  return pt((lo+hi)/2)[1];
}
// 输出进度到达 yq 时的时间进度 x
function bezierXAtY(p1x, p1y, p2x, p2y, yq){
  let lo = 0, hi = 1;
  for(let k=0;k<80;k++){
    const mid = (lo+hi)/2;
    if(bezierY(p1x, p1y, p2x, p2y, mid) < yq) lo = mid; else hi = mid;
  }
  return (lo+hi)/2;
}

test('v6.9.7 翻牌音落点 = 牌面转过 90° 的那一拍（.56s 过渡 × 缓动曲线中点 ≈ 108ms）', () => {
  const ease = html.match(/--ease-flip:cubic-bezier\(([^)]+)\)/);
  assert.ok(ease, '缺少 --ease-flip 缓动曲线');
  const [p1x, p1y, p2x, p2y] = ease[1].split(',').map(Number);
  const dur = html.match(/\.flip-inner\.seat-flip\{transition-duration:(\.?\d*\.?\d+)s\}/);
  assert.ok(dur, '缺少 .seat-flip 过渡时长');
  const durMs = Number(dur[1]) * 1000;
  assert.equal(durMs, 560, '座位翻牌过渡应为 560ms');
  const midMs = bezierXAtY(p1x, p1y, p2x, p2y, 0.5) * durMs; // 牌面转过 90°（rotateY 180° 的一半）
  const m = html.match(/const DUEL_FLIP_MID_MS = (\d+);/);
  assert.ok(m, '缺少 DUEL_FLIP_MID_MS 常量');
  const val = Number(m[1]);
  assert.ok(Math.abs(val - midMs) <= 1, `DUEL_FLIP_MID_MS=${val} 应等于 90° 中点 ${midMs.toFixed(1)}ms`);
  assert.ok(val >= 100 && val <= 115, '落点应在 108ms 附近，不是 0ms（起翻即响）');
});

test('v6.9.7 各时序档末张（6 张）翻牌中点严格早于 verdict，不与判定音撞车', () => {
  const mid = Number(html.match(/const DUEL_FLIP_MID_MS = (\d+);/)[1]);
  const src = fnSource('duelProfile');
  const ctxRed = vm.createContext({ reducedMotion: () => true });
  vm.runInContext(src, ctxRed);
  const red = ctxRed.duelProfile(true, true);
  assert.equal(red.mode, 'reduced');
  assert.ok(red.flipStart + 5*red.stagger + 0 < red.verdict, '减弱动效档（mid=0）末张也应早于判定拍');
  const ctx = vm.createContext({ reducedMotion: () => false });
  vm.runInContext(src, ctx);
  const rows = [];
  for(const party of [true, false]) for(const fin of [true, false]){
    const p = ctx.duelProfile(party, fin);
    const lastStart = p.flipStart + 5*p.stagger;   // 队列最多 6 张（双方各 3 张）
    const soundAt = lastStart + mid;
    assert.ok(soundAt < p.verdict, `${p.mode}/${fin?'final':'normal'} 末张重音 ${soundAt}ms 撞上判定 ${p.verdict}ms`);
    assert.ok(p.verdict - soundAt >= 200, `${p.mode} 重音与判定拍余量过小`);
    rows.push({ profile: p.mode + (fin ? '/final' : '/normal'), flipStart: p.flipStart, stagger: p.stagger,
      lastStart, soundAt, verdict: p.verdict, margin: p.verdict - soundAt });
  }
  // 最紧的一档（cond/final）也要留出明确余量
  const minMargin = Math.min(...rows.map(r => r.margin));
  assert.ok(minMargin >= 280, '最紧档余量 ' + minMargin + 'ms 过小');
});

test('v6.9.7 CSS：比牌期间 .my-flip 与 .seat-flip 同速 .56s，平时看牌仍 .95s，减弱动效仍 none', () => {
  assert.match(html, /\.flip-inner\.my-flip\{ transition:transform \.95s cubic-bezier/);
  assert.match(html, /\.flip-inner\.seat-flip\{transition-duration:\.56s\}/);
  assert.match(html, /\.table\.dueling \.flip-inner\.my-flip\{transition:transform \.56s var\(--ease-flip\)\}/);
  assert.match(html, /\.table\.dueling \.flip-inner\.my-flip\.sheen \.face::after\{animation-duration:\.55s;animation-delay:\.1s\}/);
  assert.ok(html.includes('.table.dueling .flip-inner.my-flip{transition:none}'), '减弱动效下比牌手牌过渡必须为 none');
});

test('v6.9.7 duelFlip：翻牌音延迟到 90° 落点，判定拍后/跳过不补响，末张重音只认实际会翻的牌', () => {
  const src = fnSource('duelFlip');
  assert.match(src, /if\(inner\.classList\.contains\('flipped'\)\) return;/, '已亮着的牌不重复翻/响');
  assert.match(src, /duelAt\(mid, \(\)=>\{/, '翻牌音走 duelAt(mid) 延迟');
  assert.match(src, /if\(!duel \|\| duel\.settled \|\| duel\.verdictShown\) return;/, '判定后/落定后不补响');
  assert.match(src, /const heavy = \(k === duel\.lastFlipK\);/);
  assert.match(src, /if\(heavy\) AudioFX\.flipHeavy\(\); else AudioFX\.flipLight\(k\);/);
  const a0 = src.indexOf('duelAt(mid');
  const snd = src.indexOf('AudioFX.flipHeavy');
  assert.ok(a0 > 0 && snd > a0, '翻牌音必须在 duelAt(mid) 回调内，不在起翻 0ms 同步响');
  assert.equal((src.match(/AudioFX\.flip(Light|Heavy)\(/g) || []).length, 2, 'duelFlip 内只应有一处分级播放');
});

test('v6.9.7 逐张翻状态由 duel.flipped 驱动（初始不翻，翻一张亮一张）', () => {
  assert.match(html, /seatFlipHTML\(c, srSeatCardFlipped\(seatIdx, i\)/);
  assert.ok(!/seatFlipHTML\(c, Game\.seatReveal\.flipAnimated/.test(html), '座位手牌不能再渲染即 flipped');
  assert.match(html, /myFlipHTML\(p\.cards,[\s\S]{0,120}srGlow, myDuelFlip\)/);
  const ctx = vm.createContext({ Game: {
    seatReveal: { flipAnimated: true },
    duel: { settled: false, flipped: new Set(), flipQueue: [{seat:1,i:0},{seat:1,i:1},{seat:1,i:2}] }
  }});
  vm.runInContext([fnSource('duelCardFlipped'), fnSource('duelSeatFlippedIdx'), fnSource('srSeatCardFlipped')].join('\n'), ctx);
  assert.equal(ctx.srSeatCardFlipped(1, 0), false, '队列里的牌初始不翻');
  ctx.Game.duel.flipped.add('1:0');
  assert.equal(ctx.srSeatCardFlipped(1, 0), true, 'duelFlip 翻过后才亮');
  assert.equal(ctx.srSeatCardFlipped(1, 1), false, '其余牌仍等自己的节拍');
  assert.equal(ctx.srSeatCardFlipped(2, 0), true, '不在队列里的牌沿用直接亮出');
  ctx.Game.seatReveal.flipAnimated = false;
  assert.equal(ctx.srSeatCardFlipped(1, 0), false, '迟到比牌无队列驱动：保持未翻交给末尾补翻');
  ctx.Game.seatReveal.flipAnimated = true;
  ctx.Game.duel.settled = true;
  assert.equal(ctx.srSeatCardFlipped(1, 1), true, '落定后回退旧口径（直接亮出）');
});

test('v6.9.7 起翻前强制 reflow（第 1 张 k=0 不跳帧）', () => {
  assert.match(html, /sr\.shown = true; sr\.flipAnimated = true;/);
  const a = html.indexOf('void table.offsetWidth;');
  assert.ok(a > 0, '缺少起翻前 reflow');
  const after = html.slice(a, a + 700);
  assert.match(after, /duel\.flipQueue\.map\(f=>\{/);
  assert.match(after, /duel\.lastFlipK = -1;/);
  assert.match(after, /duel\.flipQueue\.forEach\(\(f, k\)=>duelAt\(Math\.round\(k\*prof\.stagger\), \(\)=>duelFlip\(f, k\)\)\);/);
  // reflow 必须在 renderGame(flipStart 渲染) 之后、duelFlip 排程之前
  const r = html.lastIndexOf('if(Game.view) renderGame(Game.view);', a);
  assert.ok(r > 0 && r < a, 'reflow 要排在 flipStart 渲染之后');
});

test('v6.9.7 版本与协议：APP_VERSION v7.4.15，PROTO_VERSION 仍为 v6.9.5（不踢老页面玩家）', () => {
  assert.ok(html.includes("const APP_VERSION = 'v7.4.15';"));
  assert.ok(html.includes("const PROTO_VERSION = 'v7.2.0';"));
  assert.ok(html.includes('class="app-version">v7.4.15<'));
  assert.ok(sw.includes("const VERSION = 'v7.4.15'"));
});
