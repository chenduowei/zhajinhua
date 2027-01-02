// v7.7.0 跨年四项锦上添花：
//   1) 分级微震（看牌/跟注轻点、加注 16ms、比牌赢双脉冲、道具命中轻拍；静音不震 / 无 API 静默跳过）
//   2) 底池蓄势呼吸（大额加注 / 比牌揭晓前 1 秒；减弱动效关闭；平时安静）
//   3) 单机 AI 瞬时人设表情（比牌赢 / 道具砸中；冷却与不叠文字回复）
//   4) 本地高光战绩（单局最高 / 豹子 / 最长连胜，复用 zjh-career 离线持久化）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

function declaration(marker) {
  const start = html.indexOf(marker);
  assert.notEqual(start, -1, `源码缺少声明：${marker}`);
  const open = html.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1);
  }
  assert.fail(`声明未闭合：${marker}`);
}

/* ---------- 1) 分级微震 ---------- */

function loadHaptics(opt = {}) {
  const calls = [];
  const nav = opt.noApi ? {} : { vibrate: (p) => { calls.push(p); return true; } };
  const ctx = vm.createContext({
    navigator: nav,
    document: { hidden: !!opt.hidden },
    AudioFX: { enabled: opt.muted ? false : true },
    Game: { view: opt.view || { stake: 10, ante: 10 } },
  });
  vm.runInContext(declaration('const Haptics = {') + '\nglobalThis.H = Haptics;', ctx);
  return { H: ctx.H, calls };
}

test('Haptics 分级图案：看牌 9 / 跟注 10 / 加注 16 单次，比牌赢 [14,40,18]，道具命中 [10,30,8]', () => {
  const { H } = loadHaptics();
  assert.equal(H.patterns.peek, 9, '看牌：轻点一下 9ms');
  assert.equal(H.patterns.call, 10, '跟注：轻点一下 10ms');
  assert.equal(H.patterns.raise, 16, '加注：干脆一记 16ms');
  assert.deepEqual(Array.from(H.patterns.compareWin), [14, 40, 18], '比牌赢：柔和双脉冲');
  assert.deepEqual(Array.from(H.patterns.propHit), [10, 30, 8], '道具命中：轻拍');
  for (const k of ['peek', 'call', 'raise']) assert.ok(H.patterns[k] >= 8 && H.patterns[k] <= 16, `${k} 保持很轻`);
  assert.equal(H.patterns.tap, 10, '原有 tap 不变');
});

test('Haptics.play / forAction：按动作分级触发；静音 / 无 API / 后台 / 关震动都不震', () => {
  const t = loadHaptics();
  t.H.play('peek'); t.H.play('call'); t.H.play('raise'); t.H.play('propHit');
  assert.deepEqual(t.calls.map((x) => (Array.isArray(x) ? Array.from(x) : x)), [9, 10, 16, [10, 30, 8]]);
  t.H.forAction({ type: 'call' });
  assert.equal(t.calls.at(-1), 10, '跟注走 call');
  t.H.forAction({ type: 'raise', amount: 40 });
  assert.equal(t.calls.at(-1), 16, '加注走 raise（不被金额抬成 heavy）');
  t.H.forAction({ type: 'fold' });
  assert.equal(t.calls.at(-1), 10, '弃牌仍走原金额分档');
  const before = t.calls.length;
  t.H.enabled = false; t.H.play('raise');
  assert.equal(t.calls.length, before, '震动开关关闭不震');

  const muted = loadHaptics({ muted: true });
  muted.H.play('peek'); muted.H.play('raise'); muted.H.play('propHit');
  assert.deepEqual(muted.calls, [], '静音（AudioFX.enabled=false）时一律不震');

  const noApi = loadHaptics({ noApi: true });
  assert.equal(noApi.H.supported, false, '桌面 / iOS Safari 无 Vibration API：supported=false');
  noApi.H.play('raise');
  assert.deepEqual(noApi.calls, [], '无 API 时静默跳过、不抛错');

  const hidden = loadHaptics({ hidden: true });
  hidden.H.play('peek');
  assert.deepEqual(hidden.calls, [], '页面在后台不震');
});

test('分级微震接线：看牌走 peek（bindLookPress 不再重复 tap）、动作走 forAction、比牌赢 compareWin、道具命中 propHit', () => {
  assert.match(html, /if\(act && act\.type==='look'\) Haptics\.play\('peek'\);/);
  assert.match(html, /Haptics\.forAction\(act\);/);
  assert.match(html, /if\(iWon\) Haptics\.play\('compareWin'\);/);
  assert.match(html, /if\(typeof Haptics !== 'undefined'\) Haptics\.play\('propHit'\);/);
  const lp = html.slice(html.indexOf('function bindLookPress(el)'), html.indexOf('function hideModal()'));
  assert.doesNotMatch(lp, /Haptics\.play\('tap'\)/, '看牌不再叠一层通用 tap');
  assert.match(lp, /doAction\(\{ type:'look' \}\);/);
  assert.doesNotMatch(html, /Haptics\.forAmount\(act\.type==='raise'/, '旧金额分档调用点已换为 forAction');
});

/* ---------- 2) 底池蓄势呼吸 ---------- */

function loadPot(opt = {}) {
  const set = new Set();
  const el = { classList: { add: (c) => set.add(c), remove: (c) => set.delete(c), has: (c) => set.has(c) }, offsetWidth: 1 };
  const timers = [];
  const ctx = vm.createContext({
    reducedMotion: () => !!opt.reduced,
    document: { querySelector: () => (opt.noEl ? null : el) },
    Game: {},
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: () => {},
  });
  const src = declaration('function isBigRaise(') + '\n' + declaration('function potAnticipateDelay(') + '\n' + declaration('function potAnticipate(');
  vm.runInContext(src + '\nglobalThis.P = { isBigRaise, potAnticipateDelay, potAnticipate };', ctx);
  return { P: ctx.P, el, set, timers };
}

test('蓄势判定纯函数：小加一档不喘，跳档 / 封顶才喘；比牌揭晓前 1 秒', () => {
  const { P } = loadPot();
  assert.equal(P.isBigRaise(10, 20, 10), false, '小加一档（10→20）不喘');
  assert.equal(P.isBigRaise(10, 40, 10), true, '跳到 4 倍底注才喘');
  assert.equal(P.isBigRaise(40, 80, 10), true, '翻倍跳档');
  assert.equal(P.isBigRaise(20, 160, 10), true, '封顶必喘');
  assert.equal(P.isBigRaise(80, 80, 10), false, '同注不重复');
  assert.equal(P.isBigRaise(10, 10, 10), false, '开局底注不喘');
  assert.equal(P.isBigRaise(160, 80, 10), false, '降回不喘');
  assert.equal(P.potAnticipateDelay({ verdict: 1260 }), 260, '判定前 1 秒');
  assert.equal(P.potAnticipateDelay({ verdict: 2450 }), 1450, '决胜判定前 1 秒');
  assert.equal(P.potAnticipateDelay({ verdict: 320 }), 0, '不足 1 秒不提前');
  assert.equal(P.potAnticipateDelay(null), 0);
});

test('potAnticipate：加 class 1 秒后收回；减弱动效不触发', () => {
  const a = loadPot();
  assert.equal(a.P.potAnticipate('raise'), true);
  assert.ok(a.set.has('pot-anticipate'));
  assert.equal(a.timers.length, 1);
  assert.equal(a.timers[0].ms, 1000);
  a.timers[0].fn();
  assert.equal(a.set.has('pot-anticipate'), false, '1 秒后自动收回');

  const r = loadPot({ reduced: true });
  assert.equal(r.P.potAnticipate('compare'), false);
  assert.equal(r.set.has('pot-anticipate'), false, 'prefers-reduced-motion 下不动');
  assert.equal(r.timers.length, 0);

  const noEl = loadPot({ noEl: true });
  assert.equal(noEl.P.potAnticipate('compare'), false, '无底池节点安全返回');
});

test('底池蓄势样式与触发：香槟金轻呼吸、减弱动效关闭、只有加注与比牌两处触发、判定即收', () => {
  assert.match(html, /\.table-center\.pot-anticipate \.pot-amount\{ animation:pot-anticipate 1s var\(--ease-io\) both; \}/);
  assert.match(html, /\.table-center\.pot-anticipate \.pot-chips\{ animation:pot-chips-anticipate 1s var\(--ease-io\) both; \}/);
  assert.match(html, /@keyframes pot-anticipate\{[\s\S]{0,260}rgba\(246,227,174,\.45\)/);
  assert.match(html, /\.table-center\.pot-anticipate \.pot-amount,\.table-center\.pot-anticipate \.pot-chips\{ animation:none !important; \}/);
  assert.match(html, /duelAt\(potAnticipateDelay\(prof\), \(\)=>potAnticipate\('compare'\)\);/);
  assert.match(html, /if\(view\.phase === 'playing' && isBigRaise\(Game\._potAnteStake, view\.stake, view\.ante \|\| 10\)\)\{\s*Game\._potAnteStake = view\.stake; potAnticipate\('raise'\);/);
  assert.equal((html.match(/potAnticipate\('/g) || []).length, 2, '只有加注 / 比牌两处触发，空闲时不乱喘');
  const dv = html.slice(html.indexOf('function duelVerdictShow()'), html.indexOf('function duelPayoff()'));
  assert.match(dv, /tc\.classList\.remove\('pot-anticipate'\)/, '判定揭示即收回蓄势');
  assert.match(html, /\.table-center\.pot-verdict-flash\{ animation:pot-verdict-flash/, '原判定金光保留');
});

/* ---------- 3) 单机 AI 瞬时人设表情 ---------- */

function loadReact(opt = {}) {
  const b = html.indexOf('const AI_REACT_EMOJI');
  const e = html.indexOf('Game._aiReactEmoji = aiReactEmoji;');
  assert.ok(b > 0 && e > b, '缺少 AI_REACT_EMOJI / aiReactEmoji 源码块');
  const src = html.slice(b, e) + '\nGame._aiReactEmoji = aiReactEmoji;';
  const shown = [], timers = [];
  const ctx = vm.createContext({
    Game: opt.Game || {},
    showEmojiBubble: (seat, emoji) => shown.push([seat, emoji]),
    aiSocialPersona: opt.personaOf || (() => null),
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: () => {},
    Date, Math,
  });
  vm.runInContext(src, ctx);
  return { ctx, shown, timers };
}

test('AI_REACT_EMOJI：覆盖全部五位真实 PERSONAS，闷神 😑 / 豪哥 😏 / 小狐 🫣', () => {
  const { ctx } = loadReact();
  const map = vm.runInContext('AI_REACT_EMOJI', ctx);
  const pb = html.indexOf('const PERSONAS = {');
  const pe = html.indexOf('function pickRaiseTarget', pb);
  const personas = [...html.slice(pb, pe).matchAll(/\n\s{6}(\w+):\s*\{ name:'([^']+)'/g)].map((m) => [m[1], m[2]]);
  assert.equal(personas.length, 5, '仓库里共五位 AI 牌友');
  assert.deepEqual(Object.keys(map).sort(), personas.map((p) => p[0]).sort(), '每位人设都有对应表情');
  const byName = Object.fromEntries(personas);
  assert.equal(byName.blind, '闷神'); assert.equal(map.blind, '😑');
  assert.equal(byName.rich, '豪哥'); assert.equal(map.rich, '😏');
  assert.equal(byName.fox, '小狐'); assert.equal(map.fox, '🫣');
  assert.equal(byName.steady, '阿稳'); assert.ok(map.steady);
  assert.equal(byName.cannon, '大炮'); assert.ok(map.cannon);
  assert.equal(new Set(Object.values(map)).size, 5, '五枚表情互不相同');
});

test('aiReactPlan：只认单机 AI 座位；2.6s 冷却；文字回复待发时让位', () => {
  const { ctx } = loadReact();
  const P = ctx;
  const view = { handId: 3, players: [{ isAI: false }, { isAI: true }] };
  assert.deepEqual(JSON.parse(JSON.stringify(P.aiReactPlan({ mode: 'single', view, seat: 1, persona: 'blind', now: 5000, lastAt: 0 }))),
    { seat: 1, emoji: '😑', delay: 520 });
  assert.equal(P.aiReactPlan({ mode: 'host', view, seat: 1, persona: 'blind', now: 5000, lastAt: 0 }), null, '联机不触发');
  assert.equal(P.aiReactPlan({ mode: 'single', view, seat: 0, persona: 'blind', now: 5000, lastAt: 0 }), null, '玩家座位不触发');
  assert.equal(P.aiReactPlan({ mode: 'single', view, seat: 1, persona: 'nope', now: 5000, lastAt: 0 }), null, '未知人设不触发');
  assert.equal(P.aiReactPlan({ mode: 'single', view, seat: 1, persona: 'blind', now: 5000, lastAt: 3000 }), null, '冷却 2.6s 内不刷');
  assert.equal(P.aiReactPlan({ mode: 'single', view, seat: 1, persona: 'blind', now: 7600, lastAt: 5000 }).emoji, '😑', '冷却满 2.6s 恢复');
  assert.equal(P.aiReactPlan({ mode: 'single', view, seat: 1, persona: 'blind', now: 5000, lastAt: 0, chatPending: true, chatSeat: 1 }), null, '该 AI 文字回复待发时让位');
  assert.ok(P.aiReactPlan({ mode: 'single', view, seat: 1, persona: 'blind', now: 5000, lastAt: 0, chatPending: true, chatSeat: 2 }), '别的座位文字待发不影响');
});

test('aiReactEmoji：0.52s 后 showEmojiBubble；冷却生效；文字气泡占槽时不叠', () => {
  const view = { handId: 7, players: [{ isAI: false }, { isAI: true }] };
  const G = { mode: 'single', view, E: { players: [{ isAI: false }, { isAI: true }] }, _aiChatState: { pending: false, seat: 0 }, bubbles: {} };
  const r = loadReact({ Game: G, personaOf: () => 'fox' });
  assert.equal(r.ctx.Game._aiReactEmoji(1), true);
  assert.equal(r.timers.length, 1);
  assert.equal(r.timers[0].ms, 520);
  r.timers[0].fn();
  assert.deepEqual(r.shown, [[1, '🫣']], '用现有 showEmojiBubble 闪一枚人设表情');
  assert.equal(r.ctx.Game._aiReactEmoji(1), false, '冷却内不连刷');

  const view2 = { handId: 8, players: [{ isAI: false }, { isAI: true }] };
  const G2 = { mode: 'single', view: view2, E: { players: [{ isAI: false }, { isAI: true }] }, _aiChatState: { pending: false, seat: 0 }, bubbles: {} };
  const r2 = loadReact({ Game: G2, personaOf: () => 'rich' });
  assert.equal(r2.ctx.Game._aiReactEmoji(1), true);
  G2._aiChatState = { pending: true, seat: 1 };
  r2.timers[0].fn();
  assert.deepEqual(r2.shown, [], '文字回复已排上就跳过表情，不叠气泡');

  const view3 = { handId: 9, players: [{ isAI: false }, { isAI: true }] };
  const G3 = { mode: 'single', view: view3, E: { players: [{ isAI: false }, { isAI: true }] }, _aiChatState: { pending: false, seat: 0 }, bubbles: { 1: { cls: 'chat', until: Date.now() + 2000 } } };
  const r3 = loadReact({ Game: G3, personaOf: () => 'steady' });
  assert.equal(r3.ctx.Game._aiReactEmoji(1), true);
  r3.timers[0].fn();
  assert.deepEqual(r3.shown, [], '该座位正在显示文字气泡时不盖上去');
});

test('单机 AI 表情接线：比牌赢 / 道具命中两处；aiChatReply 记录 seat 供让位', () => {
  assert.match(html, /st\.lastAt = now; st\.count\+\+; st\.pending = true; st\.seat = plan\.seat;/);
  const obs = html.slice(html.indexOf('function aiSocialObserve()'), html.indexOf('function refreshRaiseChips'));
  assert.match(obs, /if\(winSeat === view\.you && aiSocialPersona\(lc\.loser\)\) aiReactEmoji\(lc\.loser\);/);
  assert.match(html, /if\(typeof Game !== 'undefined' && Game\.mode === 'single' && fromSeat === Game\.myIdx && typeof aiReactEmoji === 'function'\) aiReactEmoji\(toSeat\);/);
  assert.match(html, /const AI_REACT_COOLDOWN = 2600, AI_REACT_DELAY = 520;/);
  const ar = html.slice(html.indexOf('function aiReactEmoji(seat)'), html.indexOf('Game._aiReactEmoji = aiReactEmoji;'));
  assert.match(ar, /showEmojiBubble\(seat, plan\.emoji\);/);
  assert.match(ar, /if\(Game\.mode !== 'single'\) return false;/, '仅单机');
});

/* ---------- 4) 本地高光战绩 ---------- */

function loadCareer(initialRaw) {
  const store = {};
  if (initialRaw != null) store['zjh-career'] = initialRaw;
  const ctx = vm.createContext({
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
    },
    reportErr: () => {},
  });
  vm.runInContext(declaration('const Career = {') + '\nglobalThis.Career = Career;', ctx);
  return { Career: ctx.Career, store };
}

test('Career 高光记账：单局最高 / 豹子 / 最长连胜 / 当前连胜，复用 zjh-career 持久化', () => {
  const { Career, store } = loadCareer();
  Career.load();
  assert.deepEqual(JSON.parse(JSON.stringify(Career.data)), { hands: 0, wins: 0, net: 0, maxWin: 0, leopards: 0, streak: 0, bestStreak: 0 });
  Career.record(true, 120, { leopard: true });
  assert.equal(Career.data.maxWin, 120);
  assert.equal(Career.data.leopards, 1);
  assert.equal(Career.data.streak, 1);
  assert.equal(Career.data.bestStreak, 1);
  Career.record(true, 80, { leopard: false });
  assert.equal(Career.data.maxWin, 120, '较小的赢不覆盖单局最高');
  assert.equal(Career.data.bestStreak, 2);
  assert.equal(Career.data.leopards, 1);
  Career.record(true, 360, { leopard: true });
  assert.equal(Career.data.maxWin, 360);
  assert.equal(Career.data.leopards, 2);
  assert.equal(Career.data.bestStreak, 3);
  Career.record(false, -50, { leopard: true });
  assert.equal(Career.data.streak, 0, '输了断当前连胜');
  assert.equal(Career.data.bestStreak, 3, '最长连胜保留');
  assert.equal(Career.data.leopards, 3, '拿到豹子照记（即使被 235 吃）');
  assert.equal(Career.data.maxWin, 360);
  assert.equal(Career.data.net, 510);
  assert.equal(Career.data.hands, 4);
  assert.equal(Career.data.wins, 3);

  const saved = JSON.parse(store['zjh-career']);
  assert.deepEqual(saved, { hands: 4, wins: 3, net: 510, maxWin: 360, leopards: 3, streak: 0, bestStreak: 3 });
  const re = loadCareer(store['zjh-career']);
  re.Career.load();
  assert.deepEqual(JSON.parse(JSON.stringify(re.Career.data)), JSON.parse(JSON.stringify(Career.data)), '重新载入后高光战绩仍在');
});

test('Career 旧存档兼容与脏数据钳位：缺字段按 0 补，旧战绩不丢，坏 JSON 不崩', () => {
  const old = loadCareer(JSON.stringify({ hands: 7, wins: 3, net: 90 }));
  old.Career.load();
  assert.equal(old.Career.data.hands, 7);
  assert.equal(old.Career.data.wins, 3);
  assert.equal(old.Career.data.net, 90);
  assert.equal(old.Career.data.maxWin, 0);
  assert.equal(old.Career.data.leopards, 0);
  assert.equal(old.Career.data.bestStreak, 0);

  const dirty = loadCareer(JSON.stringify({ hands: 2, wins: 99, net: 'x', maxWin: -5, leopards: 1.9e12, streak: -3, bestStreak: 4.7 }));
  dirty.Career.load();
  assert.equal(dirty.Career.data.wins, 2, 'wins 不超过 hands');
  assert.equal(dirty.Career.data.net, 0);
  assert.equal(dirty.Career.data.maxWin, 0, '负值归零');
  assert.equal(dirty.Career.data.leopards, 1e9, '上限钳位');
  assert.equal(dirty.Career.data.streak, 0);
  assert.equal(dirty.Career.data.bestStreak, 4);

  const bad = loadCareer('{oops');
  bad.Career.load();
  assert.equal(bad.Career.data.hands, 0, '坏 JSON 不崩、保持默认');

  const careerBlock = html.slice(html.indexOf('const Career = {'), html.indexOf('const EMOJIS ='));
  assert.doesNotMatch(careerBlock, /fetch\(|XMLHttpRequest|WebSocket/, '纯本地离线，零网络');
});

test('isLeopardHand / careerHighlightsHTML：豹子判定与一格克制的高光行输出', () => {
  const ctx = vm.createContext({ evalHand: (cards) => ({ label: cards[0].r === cards[1].r && cards[1].r === cards[2].r ? '豹子' : '散牌' }) });
  vm.runInContext(declaration('function isLeopardHand(p)') + '\n' + declaration('function careerHighlightsHTML(d)') + '\nglobalThis.f = isLeopardHand; globalThis.h = careerHighlightsHTML;', ctx);
  const f = ctx.f;
  assert.equal(f({ handLabel: '豹子' }), true);
  assert.equal(f({ handLabel: '', cards: [{ r: 5 }, { r: 5 }, { r: 5 }] }), true, '牌型标签未挂时回退看牌面');
  assert.equal(f({ handLabel: '金花', cards: [{ r: 5 }, { r: 6 }, { r: 7 }] }), false);
  assert.equal(f({}), false);
  assert.equal(f(null), false);

  const out = ctx.h({ maxWin: 360, leopards: 2, bestStreak: 3 });
  assert.match(out, /class="career-hl" aria-label="高光战绩"/);
  assert.match(out, /<b>\+360<\/b><span>单局最高<\/span>/);
  assert.match(out, /<b>2<\/b><span>豹子<\/span>/);
  assert.match(out, /<b>3<\/b><span>最长连胜<\/span>/);
  assert.match(ctx.h({ maxWin: 0, leopards: 0, bestStreak: 0 }), /<b>—<\/b><span>单局最高<\/span>/);
});

test('高光战绩只嵌在首页「我的战绩」里的一行（不进牌桌），样式紧凑克制', () => {
  const uhs = html.slice(html.indexOf('function updateHomeStats()'), html.indexOf('const EMOJIS ='));
  assert.match(uhs, /careerHighlightsHTML\(Career\.data\)/);
  assert.match(uhs, /\? `<div class="stat-hero">[\s\S]{0,600}\/div>` \+ careerHighlightsHTML\(Career\.data\)/);
  assert.equal((html.match(/class="career-hl"/g) || []).length, 1, '高光行只在 updateHomeStats 模板里生成一次');
  assert.match(html, /\.career-hl\{ display:grid; grid-template-columns:1fr 1fr 1fr; margin-top:8px;/);
  assert.match(html, /\.career-hl \.chl-item b\{ font-size:var\(--fs-14\); color:var\(--champagne\); font-weight:800; font-variant-numeric:tabular-nums;/);
  assert.match(html, /Career\.record\(iWin, handNet, \{ leopard: isLeopardHand\(me\) \}\);/);
});

/* ---------- 版本 ---------- */

test('v7.8.11 版本与 sw 缓存同步', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.11';/);
  assert.match(html, /class="app-version">v7\.8\.11<\/button>/);
  assert.match(sw, /const VERSION = 'v7\.8\.11';/);
  assert.match(sw, /const CACHE = 'zjh-' \+ VERSION;/);
  assert.match(sw, /v7\.8\.11：/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0';/);
});
