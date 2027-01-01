#!/usr/bin/env node
// 炸金花 · AI 性格与下注策略蒙特卡洛模拟校准（零依赖，Node 20+）
// 用法：node scripts/sim-ai.mjs [--hands 10000] [--seeds 5] [--seed 20270101] [--diff normal] [--json]
//
// 做法：从 index.html 抽出真实的引擎 + AI 决策源码（与 tests/ai-structural.test.mjs 同法），
// 在 node:vm 沙盒里用「可复现的种子随机数」替换 Math.random 与 crypto.getRandomValues，
// 让五位人设（阿稳 / 大炮 / 闷神 / 小狐 / 豪哥）同桌真打 N 手（默认 5 个独立种子 × 10000 手 = 50,000 手；
// 默认设置同单机：底注 10 / 封顶 10 圈 / 带入 2000 / 喜钱开 / 决胜不加倍；难度默认 normal），逐人统计：
//   参局手数、胜率、净 EV/手、闷牌出手率、看牌率、弃牌率、加注率、主动比牌率、比牌胜率、补码率、缺钱补码倾向、缺赛手数
// 不修改任何游戏规则或金额逻辑——本脚本只测量；参数校准在 src/06-engine-ai.html 的 PERSONAS 里做，再跑一遍对比。
// 输出表：BEFORE / AFTER 用同一 --seed 即可逐手复现对比。
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export const PERSONA_ORDER = ['steady', 'cannon', 'blind', 'fox', 'rich'];
export const DIFFS = ['easy', 'normal', 'hard'];

// 与单机默认一致：底注 10 / 封顶 10 圈 / 带入 2000 / 喜钱开 / 决胜双倍关
export const DEFAULT_SETTINGS = { ante: 10, maxRounds: 10, buyIn: 2000, joyMoney: true, duelDouble: false };

// ---------- 从 index.html 抽取真实源码（与 tests 同法） ----------
function declaration(source, marker) {
  const start = source.indexOf(marker);
  if (start === -1) throw new Error(`源码缺少声明：${marker}`);
  const open = source.indexOf('{', start);
  if (open === -1) throw new Error(`声明缺少函数体：${marker}`);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`声明未闭合：${marker}`);
}

const ENGINE_FNS = [
  'function normSettings(s)', 'function engLog(E, msg)', 'function createEngine(defs, settings)',
  'function alivePlayers(E)', 'function costOf(E, p)', 'function compareCostOf(E, p, t)', 'function stakeLevels(ante)',
  'function raiseTargets(stake, ante, seen, pot)', 'function raiseTargetOk(stake, target, ante, seen, chips)', 'function payInto(E, p, amt)',
  'function rebuyChips(E, idx, units)', 'function settleShowdown(E, prefix)',
  'function startHand(E)', 'function endHand(E, winnerIdx, label)', 'function voidInProgressHand(E)',
  'function canShowHand(E, seat)', 'function nextTurn(E)', 'function applyAction(E, actorIdx, act)',
  'function resolveShowdownWinner(players)', 'function pickWinnersAmong(players, idxs)',
  'function compareHands(a, b)', 'function evalHand(cards)', 'function handStrength(cards)',
  'function aiDecide(E, idx, diff)', 'function aiDecideCore(E, idx, p, per, diff)',
  'function aiWantsRebuy(E, p, per)', 'function pickRaiseTarget(E, p, per, diff)',
  'function mcEquity(E, p, trials)',
  'function aiPotOdds(E, p)', 'function aiRangeEquity(q, seenOpp, blindOpp, diff)',
  'function aiDefenseP(diff, per, potRatio)', 'function aiOpponentModel(E, diff)', 'function shuffleDeck(deck)', 'function randBelow(n)',
  'function sha256Hex(str)', 'function cardCommit(salt, cards)', 'function handNetOf(p)',
  'function rebuyGuard(E, p, kind)',
];

// 可复现 PRNG（mulberry32）：Sim 里同时喂给 Math.random 与 crypto.getRandomValues
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildSandbox(html, seed) {
  const rng = mulberry32(seed);
  // 跨 realm 的 TypedArray：按字节填随机数，Uint8Array(16) 与 Uint32Array(1) 都够用
  const cryptoStub = {
    getRandomValues(buf) {
      const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
      for (let i = 0; i < bytes.length; i++) bytes[i] = (rng() * 256) | 0;
      return buf;
    },
  };
  const context = vm.createContext({ crypto: cryptoStub, __rng: rng });
  const core = (() => {
    const b = html.indexOf('function evalHand(cards){');
    const e = html.indexOf('function sha256Hex(str){', b);
    if (b === -1 || e === -1) throw new Error('找不到引擎核心段（evalHand … sha256Hex）');
    return html.slice(b, e);
  })();
  vm.runInContext('Math.random = __rng;\n' + core + '\n' +
    `const ENGINE_PHASE = { IDLE:'idle', PLAYING:'playing', ENDED:'ended' };\n` +
    `const TURN_SECONDS = 30; const turnSecondsFor = E => (E.players.filter(q=>q.inHand&&!q.folded).length===2 || E.stake>=E.settings.ante*8) ? 30 : 20;\n` +
    `let handSeq = 0;\n` +
    `const AVATAR_COLORS = ['#a','#b','#c','#d','#e','#f'];\n` +
    `const ANTE_MIN = 1, ANTE_MAX = 100, BUYIN_MIN = 100, BUYIN_MAX = 10000, BUYIN_OPTIONS = [500,1000,2000];\n` +
    `const DEFAULT_SETTINGS = { ante:10, maxRounds:10, buyIn:2000, joyMoney:true, duelDouble:false };\n` +
    declaration(html, 'const PERSONAS = {') + ';\n' +
    ENGINE_FNS.map((m) => declaration(html, m)).join('\n') + '\n' +
    `globalThis.api = { createEngine, startHand, applyAction, aiDecide, costOf, compareCostOf, handNetOf, evalHand, PERSONAS };`,
    context);
  return context.api;
}

function newStats() {
  return {
    dealt: 0, wins: 0, net: 0,
    blindHands: 0, lookedHands: 0, foldHands: 0, raiseHands: 0, raises: 0,
    raiseStakeSum: 0,
    compareHands: 0, compares: 0, compareWins: 0, actions: 0,
    rebuys: 0, borrows: 0, shortDecisions: 0, rebuyOnShort: 0, missedHands: 0, busts: 0,
  };
}

// 跑一整局（直到 phase 不是 playing）：返回本手记录
function playHand(api, E, diff, rec) {
  const sb = E._sb;
  const handErrors = [];
  // startHand 里 AI 筹码不足底注会自动补码（rebuyChips）
  const before = E.players.map((p) => p.rebuyCount || 0);
  if (!api.startHand(E)) return { started: false, errors: handErrors };
  E.players.forEach((p, i) => {
    const k = p.persona;
    if (!k) return;
    const gained = (p.rebuyCount || 0) - before[i];
    if (gained > 0) { rec.rebuys[k] = (rec.rebuys[k] || 0) + gained; }
    if (p.inHand) rec.dealt.add(k);
    else rec.missed.add(k);
  });
  let guard = 0;
  while (E.phase === 'playing' && guard++ < 2000) {
    const idx = E.turn, p = E.players[idx];
    const k = p.persona;
    const need = api.costOf(E, p);
    const wasSeen = p.seen;
    const short = p.chips < need;
    const act = api.aiDecide(E, idx, diff);
    if (short) rec.short[k] = (rec.short[k] || 0) + 1;
    if (short && (act.type === 'rebuy' || act.type === 'borrow')) rec.rebuyOnShort[k] = (rec.rebuyOnShort[k] || 0) + 1;
    if (act.type === 'rebuy') rec.rebuys[k] = (rec.rebuys[k] || 0) + 1;
    if (act.type === 'borrow') rec.borrows[k] = (rec.borrows[k] || 0) + 1;
    if (act.type !== 'look' && act.type !== 'rebuy' && act.type !== 'borrow') {
      rec.actions[k] = (rec.actions[k] || 0) + 1;
      if (!wasSeen) rec.actedBlind.add(k);
    }
    if (act.type === 'look') rec.looked.add(k);
    if (act.type === 'fold') rec.folded.add(k);
    if (act.type === 'raise') { rec.raised.add(k); rec.raises[k] = (rec.raises[k] || 0) + 1; rec.raiseStake[k] = (rec.raiseStake[k] || 0) + (act.amount || 0); }
    const err = api.applyAction(E, idx, act);
    if (err) {
      handErrors.push(`${act.type}: ${err}`);
      const e2 = api.applyAction(E, idx, { type: 'fold' });
      if (e2) handErrors.push(`fallback fold: ${e2}`);
    }
    if (act.type === 'compare') {
      const target = E.players[act.target];
      rec.compared.add(k);
      rec.compares[k] = (rec.compares[k] || 0) + 1;
      // 比牌输家 outByCompare=true，赢家不标
      if (target && target.outByCompare) rec.compareWins[k] = (rec.compareWins[k] || 0) + 1;
    }
  }
  if (E.phase === 'playing') handErrors.push('hand did not end within 2000 steps');
  return { started: true, errors: handErrors };
}

export function runSimulation(opts = {}) {
  const html = opts.html ?? readFileSync(join(root, 'index.html'), 'utf8');
  const hands = opts.hands ?? 10000;
  const seeds = opts.seeds ?? 5;
  const seed = (opts.seed ?? 20270101) >>> 0;
  const diff = opts.diff ?? 'normal';
  if (!DIFFS.includes(diff)) throw new Error(`未知难度：${diff}（可选 ${DIFFS.join('/')}）`);
  const settings = { ...DEFAULT_SETTINGS, ...(opts.settings || {}) };

  const stats = Object.fromEntries(PERSONA_ORDER.map((k) => [k, newStats()]));
  const routes = { fold: 0, compare: 0, showdown: 0 };
  const errors = [];
  let totalHands = 0;
  const personaNames = {};

  for (let si = 0; si < seeds; si++) {
    const api = buildSandbox(html, (seed + Math.imul(si, 7919)) >>> 0);
    for (const k of PERSONA_ORDER) personaNames[k] = api.PERSONAS[k].name;
    const E = api.createEngine(
      PERSONA_ORDER.map((k) => ({ id: 'sim-' + k, name: api.PERSONAS[k].name, isAI: true, persona: k, chips: settings.buyIn, totalBuyIn: settings.buyIn, rebuyCount: 0, debt: 0, borrowed: false })),
      settings);
    // 筹码守恒口径：局间「筹码之和 − 总买入之和」不变（补码/借筹同时加进两者，下注与喜钱只在玩家间转移）
    const checkConservation = () => E.players.reduce((s, p) => s + p.chips - p.totalBuyIn, 0);
    for (let h = 0; h < hands; h++) {
      // 破产重整：筹码付不起底注、3 次补码也已用完（借筹只救局中急）→ 视作该牌友重新开一场带入（筹码/补码次数/借筹记录归零，累计统计保留）
      for (const p of E.players) {
        if (p.chips < settings.ante && (p.rebuyCount || 0) >= 3) {
          stats[p.persona].busts++;
          p.chips = settings.buyIn; p.totalBuyIn = settings.buyIn; p.rebuyCount = 0; p.borrowed = false; p.debt = 0;
        }
      }
      const chipsBefore = checkConservation();
      const rec = { dealt: new Set(), missed: new Set(), actedBlind: new Set(), looked: new Set(), folded: new Set(), raised: new Set(), compared: new Set(), rebuys: {}, borrows: {}, raises: {}, raiseStake: {}, compares: {}, compareWins: {}, short: {}, rebuyOnShort: {}, actions: {} };
      const r = playHand(api, E, diff, rec);
      if (!r.started) { errors.push(`第 ${h + 1} 手开局失败（场上不足 2 人付得起底注）`); break; }
      totalHands++;
      if (r.errors.length) errors.push(...r.errors);
      // 筹码守恒：一手结束（含补码、借筹、喜钱转移）后全桌「筹码 − 总买入」不变
      if (checkConservation() !== chipsBefore) errors.push(`筹码不守恒：${chipsBefore} → ${checkConservation()}`);
      // 赢家集合（平分时 potResults.winners 有多人）
      let winners = [E.winner];
      if (E.potResults && E.potResults.length) {
        const ws = [];
        E.potResults.forEach((pr) => (pr.winners || [pr.winner]).forEach((w) => { if (!ws.includes(w)) ws.push(w); }));
        if (ws.length) winners = ws;
      }
      const label = E.winLabel || '';
      if (label.includes('封顶开牌')) routes.showdown++;
      else if (label.includes('比牌')) routes.compare++;
      else routes.fold++;
      for (const k of PERSONA_ORDER) {
        const st = stats[k];
        const pi = E.players.findIndex((q) => q.persona === k);
        const p = E.players[pi];
        if (rec.dealt.has(k)) {
          st.dealt++;
          st.net += api.handNetOf(p);
          if (winners.includes(pi)) st.wins++;
          if (rec.actedBlind.has(k)) st.blindHands++;
          if (rec.looked.has(k) || p.seen) st.lookedHands++;
          if (rec.folded.has(k)) st.foldHands++;
          if (rec.raised.has(k)) st.raiseHands++;
          if (rec.compared.has(k)) st.compareHands++;
        }
        if (rec.missed.has(k)) { st.missedHands++; errors.push(`${k} 有一手未参局`); }
        st.raises += rec.raises[k] || 0;
        st.raiseStakeSum += rec.raiseStake[k] || 0;
        st.compares += rec.compares[k] || 0;
        st.compareWins += rec.compareWins[k] || 0;
        st.rebuys += rec.rebuys[k] || 0;
        st.borrows += rec.borrows[k] || 0;
        st.shortDecisions += rec.short[k] || 0;
        st.rebuyOnShort += rec.rebuyOnShort[k] || 0;
        st.actions += rec.actions[k] || 0;
      }
    }
  }

  const metrics = PERSONA_ORDER.map((k) => {
    const s = stats[k];
    const d = Math.max(1, s.dealt);
    return {
      key: k, name: personaNames[k],
      dealt: s.dealt, wins: s.wins,
      winRate: s.wins / d,
      ev: s.net / d,
      net: s.net,
      blindRate: s.blindHands / d,
      lookRate: s.lookedHands / d,
      foldRate: s.foldHands / d,
      raiseRate: s.raiseHands / d,
      raisesPerHand: s.raises / d,
      avgRaiseTo: s.raises ? s.raiseStakeSum / s.raises : 0,
      aggRate: s.actions ? (s.raises + s.compares) / s.actions : 0,
      compareRate: s.compareHands / d,
      compares: s.compares,
      compareWins: s.compareWins,
      comparesPerHand: s.compares / d,
      compareWinRate: s.compares ? s.compareWins / s.compares : 0,
      rebuyPer100: (s.rebuys / d) * 100,
      borrowPer100: (s.borrows / d) * 100,
      shortPer100: (s.shortDecisions / d) * 100,
      rebuyOnShortRate: s.shortDecisions ? s.rebuyOnShort / s.shortDecisions : 0,
      missedHands: s.missedHands,
      bustsPer100: (s.busts / d) * 100,
      actionsPerHand: s.actions / d,
      raw: s,
    };
  });
  return { hands: totalHands, seeds, seed, diff, settings, routes, metrics, errors };
}

const pct = (x) => (x * 100).toFixed(1) + '%';
const num = (x, d = 1) => (x >= 0 ? ' ' : '') + x.toFixed(d);

export function formatTable(res) {
  const L = [];
  L.push(`炸金花 · AI 人设模拟（${res.hands.toLocaleString('en-US')} 手 · 难度 ${res.diff} · 种子 ${res.seed}${res.seeds > 1 ? ' × ' + res.seeds : ''} · 底注 ${res.settings.ante} / 封顶 ${res.settings.maxRounds} 圈 / 带入 ${res.settings.buyIn}）`);
  L.push('');
  const head = ['人设', '参局', '胜率', '净EV/手', '闷牌出手', '看牌', '弃牌', '加注局', '均加注', '比牌局', '比牌胜率', '激进度', '补码倾向', '补码/百手', '重整/百手'];
  const rows = res.metrics.map((m) => [
    `${m.name}(${m.key})`,
    String(m.dealt),
    pct(m.winRate),
    num(m.ev, 1),
    pct(m.blindRate),
    pct(m.lookRate),
    pct(m.foldRate),
    pct(m.raiseRate),
    m.avgRaiseTo ? m.avgRaiseTo.toFixed(0) : '—',
    pct(m.compareRate),
    m.compares ? pct(m.compareWinRate) : '—',
    pct(m.aggRate),
    m.shortPer100 > 0 ? pct(m.rebuyOnShortRate) : '—',
    m.rebuyPer100.toFixed(1),
    m.bustsPer100.toFixed(2),
  ]);
  const dw = (s) => { let w = 0; for (const ch of String(s)) w += ch.codePointAt(0) >= 0x2e80 ? 2 : 1; return w; };
  const pad = (s, w) => String(s) + ' '.repeat(Math.max(0, w - dw(s)));
  const widths = head.map((h, i) => Math.max(dw(h), ...rows.map((r) => dw(r[i]))));
  const line = (cells) => '  ' + cells.map((c, i) => (i === cells.length - 1 ? c : pad(c, widths[i]))).join('  ');
  L.push(line(head));
  L.push('  ' + widths.map((w) => '─'.repeat(w)).join('  '));
  rows.forEach((r) => L.push(line(r)));
  L.push('');
  const rt = res.routes, tot = Math.max(1, rt.fold + rt.compare + rt.showdown);
  L.push(`  收局方式：他人弃牌 ${pct(rt.fold / tot)} · 比牌出局 ${pct(rt.compare / tot)} · 封顶开牌 ${pct(rt.showdown / tot)}`);
  L.push('  口径：胜率=分到至少一份底池的局/参局；净EV/手=(底池所得−下注+喜钱)/参局；闷牌出手=参局中至少有一次未看牌就出手（跟/加/比/弃）；');
  L.push('        加注局=参局中至少加注一次的局；均加注=每次加注把单注抬到的档位均值（筹码，底注 10）；激进度=(加注次数+比牌次数)/出手次数；');
  L.push('        比牌胜率=自己主动比牌且赢下/自己主动比牌次数；补码倾向=缺钱时选补码或借筹/缺钱决策次数；补码/百手=（主动补码+借筹+开局自动补码）/参局×100；');
  L.push('        重整/百手=输光 3 次补码后又付不起底注、重新带入的场数/参局×100（带入 2000 = 200 个底注）。');
  if (res.errors.length) {
    L.push('');
    L.push(`  ⚠ 模拟异常 ${res.errors.length} 条：` + [...new Set(res.errors)].slice(0, 5).join('；'));
  }
  return L.join('\n');
}

export function parseSimArgs(argv) {
  const o = { hands: 10000, seeds: 5, seed: 20270101, diff: 'normal', json: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') o.json = true;
    else if (a === '--help' || a === '-h') o.help = true;
    else if (a === '--hands' || a === '--seeds' || a === '--seed' || a === '--diff') {
      const v = argv[++i];
      if (v == null) throw new Error(`${a} 需要一个值`);
      if (a === '--diff') { o.diff = v; if (!DIFFS.includes(v)) throw new Error(`--diff 只能是 ${DIFFS.join(' / ')}`); }
      else {
        const n = parseInt(v, 10);
        if (!Number.isFinite(n) || n < 1) throw new Error(`${a} 需要正整数`);
        o[a.slice(2)] = n;
      }
    } else throw new Error(`未知参数：${a}`);
  }
  return o;
}

const HELP = `炸金花 · AI 人设蒙特卡洛模拟（零依赖）

用法：node scripts/sim-ai.mjs [选项]

选项：
  --hands <n>     每种子的手数，默认 10000
  --seeds <n>     独立种子个数，默认 5（总手数 = hands × seeds，默认 50,000 手）
  --seed <n>      起始种子，默认 20270101（同种子逐手可复现）
  --diff <d>      难度 easy / normal / hard，默认 normal（单机默认）
  --json          输出机器可读 JSON
  -h, --help      显示本帮助

从 index.html 抽真实引擎与 AI 决策，在 vm 沙盒里用种子随机数让五个人设同桌真打。
只测量，不改任何规则或金额逻辑。`;

async function main() {
  let o;
  try { o = parseSimArgs(process.argv.slice(2)); }
  catch (e) { console.error('✗ ' + e.message); process.exit(2); }
  if (o.help) { console.log(HELP); return; }
  const res = runSimulation({ hands: o.hands, seeds: o.seeds, seed: o.seed, diff: o.diff });
  if (o.json) console.log(JSON.stringify(res, null, 2));
  else console.log(formatTable(res));
  if (res.errors.length) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
