// v5.1.0 · 补码记账 + 房间总结算（纯逻辑单测）
// 从 index.html 抽引擎与总结算的纯函数，在 vm 沙盒里跑：
//   1) 补码记账：chips / totalBuyIn / rebuyCount 三个字段一起写，观战者不给补
//   2) 钱不够：跟注被引擎明确拒绝、补码后同一回合可继续跟注、局间任何在座玩家都能补
//   3) 单机 AI：钱不够只回「补码」或「弃牌」，补了也付不起时直接弃（不空转）
//   4) 全场守恒：连打多局（含 AI 自动补码）后「剩余筹码之和 == 总买入之和」，净盈亏相加为 0
//   5) 总结算：按净盈亏排序、净盈亏口径 = 筹码 − 总买入、文案带「账已对平」
//   6) 局中收场：进行中的一局作废退注后仍然守恒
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

function markedBlock(begin, end) {
  const b = html.indexOf(begin);
  const e = html.indexOf(end);
  assert.notEqual(b, -1, `源码缺少标记：${begin}`);
  assert.notEqual(e, -1, `源码缺少标记：${end}`);
  return html.slice(html.indexOf('\n', b) + 1, html.lastIndexOf('\n', e));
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
];

function engineHarness() {
  const core = markedBlock('@engine-core-begin', '@engine-core-end');
  const context = vm.createContext({});
  vm.runInContext(
    `${core}\n` +
    `const ENGINE_PHASE = { IDLE:'idle', PLAYING:'playing', ENDED:'ended' };\n` +
    `const TURN_SECONDS = 30; const turnSecondsFor = E => (E.players.filter(q=>q.inHand&&!q.folded).length===2 || E.stake>=E.settings.ante*8) ? 30 : 20;\n` +
    `let handSeq = 0;\n` +
    `const AVATAR_COLORS = ['#a','#b','#c','#d','#e','#f'];\n` +
    `const ANTE_MIN = 1, ANTE_MAX = 100, BUYIN_MIN = 100, BUYIN_MAX = 10000, BUYIN_OPTIONS = [1000,2000];\n` +
    `const DEFAULT_SETTINGS = { ante:10, maxRounds:10, buyIn:2000 };\n` +
    `const PERSONAS = {\n` +
    `  steady: { name:'阿稳', lookP:0.88, lookRound:2, foldLine:0.19, raiseP:0.14, bluffP:0.02, raisePLine:0.50, compareP:0.36, compareLine:0.62, compareRound:3, swing:0, raiseJumps:[1,1,1,2], eqOff:0.05, rebuyP:0.80 },\n` +
    `  cannon: { name:'大炮', lookP:0.62, lookRound:3, foldLine:0.16, raiseP:0.46, bluffP:0.09, raisePLine:0.45, compareP:0.42, compareLine:0.44, compareRound:2, swing:0, raiseJumps:[1,2,2,2], eqOff:0, rebuyP:0.92 },\n` +
    `  blind:  { name:'闷神', lookP:0.14, lookRound:5, foldLine:0.30, raiseP:0.12, bluffP:0.03, blindFoldP:0.45, raisePLine:0.50, compareP:0.10, compareLine:0.58, compareRound:3, swing:0, raiseJumps:[1,1,2,1], eqOff:0.05, rebuyP:0.66 },\n` +
    `  fox:    { name:'小狐', lookP:0.70, lookRound:3, foldLine:0.19, raiseP:0.20, bluffP:0.13, raisePLine:0.50, compareP:0.50, compareLine:0.48, compareRound:2, swing:0.16, raiseJumps:[1,2,2,2], eqOff:0, rebuyP:0.84 },\n` +
    `  rich:   { name:'豪哥', lookP:0.55, lookRound:3, foldLine:0.17, raiseP:0.36, bluffP:0.08, raisePLine:0.48, compareP:0.34, compareLine:0.50, compareRound:2, swing:0, raiseJumps:[1,2,2,2], eqOff:0.01, rebuyP:0.95 },\n` +
    `};\n` +
    ENGINE_FNS.map((m) => declaration(html, m)).join('\n') + '\n' +
    `globalThis.api = { createEngine, startHand, applyAction, aiDecide, rebuyChips, voidInProgressHand, costOf, compareCostOf, normSettings, pickRaiseTarget, settleShowdown, PERSONAS };`,
    context
  );
  return context.api;
}

function summaryHarness() {
  const context = vm.createContext({});
  vm.runInContext(
    `${declaration(html, 'function summaryRows(E)')}\n` +
    `${declaration(html, 'function fmtChips(n)')}\n` +
    `${declaration(html, 'function summaryWhen(ts)')}\n` +
    `${declaration(html, 'function summaryTextFrom(rows, meta)')}\n` +
    `${declaration(html, 'function summaryText(E)')}\n` +
    `globalThis.api = { summaryRows, summaryText, summaryTextFrom, fmtChips };`,
    context
  );
  return context.api;
}

const aiDefs = ['steady', 'cannon', 'blind', 'fox', 'rich']
  .map((persona, i) => ({ id: 'ai' + i, name: 'P' + i, isAI: true, persona }));
const sum = (arr) => arr.reduce((s, x) => s + x, 0);
const chipsSum = (E) => sum(E.players.map((p) => p.chips));
const buyInSum = (E) => sum(E.players.map((p) => p.totalBuyIn));

test('补码记账：chips / totalBuyIn / rebuyCount 一起写，观战者不给补', () => {
  const api = engineHarness();
  const E = api.createEngine([{ id: 'me', name: '我' }, { id: 'b', name: '别人' }], { ante: 10, maxRounds: 10, buyIn: 1000 });
  assert.deepEqual(E.players.map((p) => p.chips), [1000, 1000]);
  assert.deepEqual(E.players.map((p) => p.totalBuyIn), [1000, 1000]);
  assert.deepEqual(E.players.map((p) => p.rebuyCount), [0, 0]);

  const add = api.rebuyChips(E, 0, 1);
  assert.equal(add, 1000, '补一份带入 = buyIn');
  assert.equal(E.players[0].chips, 2000);
  assert.equal(E.players[0].totalBuyIn, 2000, '补码同时记进总买入');
  assert.equal(E.players[0].rebuyCount, 1);

  const two = api.rebuyChips(E, 1, 2);
  assert.equal(two, 2000, '一次补两份');
  assert.equal(E.players[1].rebuyCount, 2);
  assert.equal(E.players[1].totalBuyIn, 3000);

  E.players[1].spectator = true;
  assert.equal(api.rebuyChips(E, 1, 1), 0, '观战者不给补');
  assert.equal(E.players[1].chips, 3000, '观战者筹码不动');
});

test('钱不够：跟注被拒 → 补码 → 同一回合继续跟注', () => {
  const api = engineHarness();
  const E = api.createEngine([{ id: 'me', name: '我' }, { id: 'b', name: '别人' }], { ante: 10, maxRounds: 10, buyIn: 1000 });
  assert.equal(api.startHand(E), true);
  const seat = 0;
  E.turn = seat;
  E.players[seat].chips = 9;
  E.players[seat].totalBuyIn = 1005; // 之前的账：初始 1000 + 已补 5（人为设置一个不平衡的起点，只看这一段行为）

  assert.equal(api.applyAction(E, seat, { type: 'call' }), '筹码不足，请补码或弃牌');
  assert.equal(E.players[seat].chips, 9, '被拒时一分不扣');
  assert.equal(E.turn, seat, '被拒时回合不动');

  assert.equal(api.applyAction(E, seat, { type: 'rebuy' }), null);
  assert.equal(E.players[seat].chips, 1009, '补一份带入后够跟注');
  assert.equal(E.turn, seat, '补码不结束回合');
  assert.equal(E.players[seat].rebuyCount, 1);

  assert.equal(api.applyAction(E, seat, { type: 'call' }), null, '补完照常跟注');
  assert.equal(E.players[seat].totalBet, 20, '跟注按实付记账（底注10+闷牌10）');
});

test('局间补码：任何在座玩家都能补；局中不是自己回合则不能补', () => {
  const api = engineHarness();
  const E = api.createEngine([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }], { ante: 10, maxRounds: 10, buyIn: 1000 });
  assert.equal(api.startHand(E), true);
  const notTurn = [0, 1, 2].find((i) => i !== E.turn && E.players[i].inHand);
  assert.equal(api.applyAction(E, notTurn, { type: 'rebuy' }), '还没轮到你', '局中不是自己回合不能补');
  assert.equal(api.applyAction(E, notTurn, { type: 'call' }), '还没轮到你');

  // 结算期：谁都能补
  E.phase = 'ended'; E.turn = -1;
  E.players.forEach((p) => { p.chips = 10; });
  E.players.forEach((p) => { p.totalBuyIn = 1000; p.rebuyCount = 0; });
  assert.equal(api.applyAction(E, 1, { type: 'rebuy' }), null, '结算期补码放行');
  assert.equal(E.players[1].chips, 1010);
  assert.equal(E.players[1].totalBuyIn, 2000);
});

test('联机补码：房主引擎按座位记账（客人 ACTION 走的就是这条路径）', () => {
  const api = engineHarness();
  const E = api.createEngine([
    { id: 'host', name: '房主' }, { id: 'g1', name: '客人' }, { id: 'g2', name: '旁观' },
  ], { ante: 10, maxRounds: 10, buyIn: 1000 });
  E.players[2].spectator = true;
  assert.equal(api.startHand(E), true);
  // 客人座位（1）轮到时由房主引擎补码：房主用 applyAction(E, seat, {type:'rebuy'}) 记账
  E.turn = 1;
  E.players[1].chips = 0;
  assert.equal(api.applyAction(E, 1, { type: 'rebuy' }), null, '房主替客人补码成功');
  assert.equal(E.players[1].chips, 1000);
  assert.equal(E.players[1].totalBuyIn, 2000);
  assert.equal(E.players[1].rebuyCount, 1);
  // 不是客人回合时，房主引擎同样拒绝（客人伪造抢补被拦）
  E.turn = 0;
  assert.equal(api.applyAction(E, 1, { type: 'rebuy' }), '还没轮到你');
  // 观战者不能补（房主单点拦截）
  assert.equal(api.applyAction(E, 2, { type: 'rebuy' }), '观战中不能补码');
});

test('单机 AI：钱不够只回补码或弃牌；补了也付不起就直接弃（不空转）', () => {
  const api = engineHarness();
  const E = api.createEngine(aiDefs, { ante: 10, maxRounds: 10, buyIn: 500 });
  assert.equal(api.startHand(E), true);
  // 高注 + 已看牌：单注 500 时看牌跟注要 1000，补一份 500 仍不够 → 只能弃
  E.stake = 1000;
  const idx = E.turn;
  E.players[idx].chips = 3;
  E.players[idx].seen = true;
  for (let i = 0; i < 40; i++) {
    const act = api.aiDecide(E, idx, 'normal');
    assert.ok(['rebuy', 'fold'].includes(act.type), `钱不够时不得产生 ${act.type}`);
    assert.equal(act.type, 'fold', '补一份带入也付不起时应弃牌');
  }
  // 普通注额：允许补码继续
  E.stake = 10;
  E.players[idx].chips = 3;
  const acts = new Set();
  for (let i = 0; i < 200; i++) acts.add(api.aiDecide(E, idx, 'normal').type);
  assert.ok(acts.has('rebuy'), '付得起时 AI 会补码');
  assert.ok(!acts.has('call') && !acts.has('raise') && !acts.has('compare'), '钱不够时绝不产生付不起的动作');
});

test('全场守恒：连打 120 局（含 AI 自动补码）后剩余筹码之和 == 总买入之和', () => {
  const api = engineHarness();
  const E = api.createEngine(aiDefs, { ante: 10, maxRounds: 10, buyIn: 1000 });
  let hands = 0, guard = 0;
  while (hands < 120 && guard++ < 200000) {
    if (E.phase !== 'playing' && !api.startHand(E)) break;
    const idx = E.turn;
    if (idx < 0) break;
    const act = api.aiDecide(E, idx, 'normal');
    const err = api.applyAction(E, idx, act);
    if (err) {
      const err2 = api.applyAction(E, idx, { type: 'fold' });
      assert.equal(err2, null, `兜底弃牌被拒：${err2}`);
    }
    if (E.phase === 'ended') hands++;
  }
  assert.ok(hands >= 100, `应打完至少 100 局（实际 ${hands}）`);
  assert.equal(E.handsPlayed, hands, 'handsPlayed 与打完的局数一致');
  assert.equal(chipsSum(E), buyInSum(E), '筹码守恒：剩余之和 == 总买入之和');
  assert.equal(sum(E.players.map((p) => p.chips - p.totalBuyIn)), 0, '全场净盈亏相加为 0');
  assert.ok(E.players.some((p) => p.rebuyCount > 0), 'AI 在筹码不够时确实补过码');
  // 没有任何筹码凭空消失或产生
  assert.ok(E.players.every((p) => p.chips >= 0), '筹码不为负');
});

test('总结算：按净盈亏排序、净盈亏 = 筹码 − 总买入、文案带「账已对平」', () => {
  const api = summaryHarness();
  const E = {
    handsPlayed: 6,
    settings: { ante: 10, maxRounds: 10, buyIn: 1000 },
    players: [
      { name: '阿稳', color: '#a', chips: 2400, totalBuyIn: 1000, rebuyCount: 0, isAI: true },
      { name: '我', color: '#b', chips: 200, totalBuyIn: 2000, rebuyCount: 1, isAI: false },
      { name: '闷神', color: '#c', chips: 3400, totalBuyIn: 3000, rebuyCount: 2, isAI: true },
    ],
  };
  const rows = api.summaryRows(E);
  assert.deepEqual(rows.map((r) => r.name), ['阿稳', '闷神', '我'], '按净盈亏从高到低');
  assert.deepEqual(rows.map((r) => r.net), [1400, 400, -1800], '净盈亏 = 最终筹码 − 总买入');
  assert.equal(rows.reduce((s, r) => s + r.net, 0), 0, '净盈亏之和为 0');
  assert.equal(rows[1].rebuyCount, 2);
  assert.equal(rows[1].totalBuyIn, 3000);

  const text = api.summaryText(E);
  assert.match(text, /🃏 炸金花 · \d+月\d+日 \d{2}:\d{2}/);
  assert.match(text, /共 6 局 · 底注 10/);
  assert.match(text, /账已对平，江湖再见/);
  // v5.4.1 极简版：一人一行只留输赢，无买入/余额
  const lines = text.split('\n');
  assert.equal(lines[2], '————————');
  assert.equal(lines[3], '🥇 阿稳  +1,400');
  assert.equal(lines[4], '🥈 闷神  +400');
  assert.equal(lines[5], '🥉 我    −1,800');
  assert.ok(!text.includes('买入') && !text.includes('余 '), '文案不含买入/余额');
});

test('局中收场：进行中的一局作废退注后，筹码仍与总买入对平', () => {
  const api = engineHarness();
  const E = api.createEngine(aiDefs, { ante: 10, maxRounds: 10, buyIn: 1000 });
  assert.equal(api.startHand(E), true);
  assert.equal(E.phase, 'playing', '开局后本局进行中');
  // 手工造一笔下注：当前行动者掏 100 进底池（等价于他跟了一注）
  const seat = E.turn;
  E.players[seat].chips -= 100; E.players[seat].totalBet += 100; E.pot += 100;
  assert.ok(E.pot > 0, '底池里有正在打的钱');
  assert.ok(chipsSum(E) < buyInSum(E), '下注中的钱不在玩家手里');
  assert.equal(api.voidInProgressHand(E), true, '收场作废本局');
  assert.equal(E.phase, 'ended');
  assert.equal(E.pot, 0, '底池清零');
  assert.equal(chipsSum(E), buyInSum(E), '退注后：剩余之和 == 总买入之和');
  assert.equal(sum(E.players.map((p) => p.chips - p.totalBuyIn)), 0, '退注后净盈亏仍相加为 0');
  assert.ok(E.log.some((l) => l.includes('下注已原路退回')));
  assert.equal(api.voidInProgressHand(E), false, '已结束的牌局不再重复退注');
});

test('补码引擎守卫（v5.2.0）：付得起跟注时局中补码被拒，付不起才放行', () => {
  const api = engineHarness();
  const E = api.createEngine(
    [{ id: 'me', name: '我' }, { id: 'b', name: '别人' }],
    { ante: 10, maxRounds: 10, buyIn: 1000 }
  );
  assert.equal(api.startHand(E), true);
  const seat = E.turn;
  const p = E.players[seat];
  const need = api.costOf(E, p);
  assert.ok(p.chips >= need, '开局筹码付得起跟注');
  const before = p.chips;
  assert.equal(api.applyAction(E, seat, { type: 'rebuy' }), '筹码足够，无需补码');
  assert.equal(p.chips, before, '被拒不入账');
  assert.equal(p.rebuyCount, 0);
  // 掏空到付不起：补码放行，补完仍是本人回合
  p.chips = need - 1;
  assert.equal(api.applyAction(E, seat, { type: 'rebuy' }), null);
  assert.equal(p.rebuyCount, 1);
  assert.equal(E.turn, seat, '补码不结束回合');
  // 补完付得起了，再补被拒（堵反复补码重置倒计时）
  assert.equal(api.applyAction(E, seat, { type: 'rebuy' }), '筹码足够，无需补码');
});

test('版本握手（v6.9.6）：protoVersionOk 只认 PROTO_VERSION，与展示版本 APP_VERSION 解耦', () => {
  const m = html.match(/const APP_VERSION = '(v[\d.]+)'/);
  const p = html.match(/const PROTO_VERSION = '(v[\d.]+)'/);
  assert.ok(m, 'index.html 应有 APP_VERSION 常量');
  assert.ok(p, 'index.html 应有 PROTO_VERSION 常量');
  const context = vm.createContext({});
  vm.runInContext(
    `const PROTO_VERSION = '${p[1]}';\n` +
    `${declaration(html, 'function protoVersionOk(ver)')}\n` +
    `globalThis.api = { protoVersionOk, PROTO_VERSION };`,
    context
  );
  const { protoVersionOk, PROTO_VERSION } = context.api;
  assert.equal(PROTO_VERSION, 'v7.2.0', '线协议沿用线上 v6.9.5 握手值，新旧版本仍可同桌');
  assert.equal(protoVersionOk(PROTO_VERSION), true);
  assert.equal(protoVersionOk('v5.1.0'), false, '老版本不放行');
  assert.equal(protoVersionOk(undefined), false, '老房主/老客人不带 ver 不放行');
  assert.equal(protoVersionOk(null), false);
  // 展示版本升版（v6.9.6）不再影响握手：即使之后二者数值重合也仍只认 PROTO_VERSION
  assert.equal(protoVersionOk(m[1]), m[1] === PROTO_VERSION);
  assert.ok(/function protoVersionOk\(ver\)\{ return ver === PROTO_VERSION; \}/.test(html), 'protoVersionOk 必须比较 PROTO_VERSION 而不是 APP_VERSION');
  assert.ok(html.includes(`<p class="app-version">${m[1]}</p>`), '首页标签与 APP_VERSION 同版');
});

test('注额阶梯（v5.6.2）：引擎只接受阶梯目标档，非阶梯/向下拒绝', () => {
  const api = engineHarness();
  const E = api.createEngine(
    [{ id: 'me', name: '我' }, { id: 'b', name: '别人' }],
    { ante: 10, maxRounds: 10, buyIn: 5000 }
  );
  assert.equal(api.startHand(E), true);
  E.players.forEach((p) => { p.seen = true; }); // 看牌付目标档双倍（闷牌半价另有专测）
  const seat = E.turn;
  assert.equal(api.applyAction(E, seat, { type: 'raise', amount: 15 }), '加注金额无效');
  assert.equal(api.applyAction(E, seat, { type: 'raise', amount: 30 }), '加注金额无效');
  assert.equal(api.applyAction(E, seat, { type: 'raise', amount: 40 }), null, '升两档 10→40');
  assert.equal(E.stake, 40);
  const seat2 = E.turn;
  assert.equal(api.applyAction(E, seat2, { type: 'raise', amount: 20 }), '加注金额无效', '向下跳档拒绝');
  assert.equal(api.applyAction(E, seat2, { type: 'raise', amount: 80 }), null, '升一档 40→80');
  assert.equal(E.stake, 80);
});

test('v5.6.2 自定义底注 AI 选档：目标恒在注额阶梯上', () => {
  const api = engineHarness();
  for (const ante of [11, 22, 23, 41, 44, 46, 49]) {
    const E = api.createEngine(
      [{ id: 'a', name: 'A', isAI: true, persona: 'cannon' }, { id: 'b', name: 'B' }],
      { ante, maxRounds: 10, buyIn: 5000 }
    );
    api.startHand(E);
    const p = E.players[0]; p.seen = true; p.chips = 5000;
    for (let i = 0; i < 200; i++) {
      const amt = api.pickRaiseTarget(E, p, api.PERSONAS.cannon, 'normal');
      if (amt) assert.ok([1,2,4,8,16].map(m=>ante*m).includes(amt), `底注 ${ante} 目标 ${amt} 不在阶梯上`);
    }
  }
});

test('v5.4.17 闷牌封顶摊牌双方亮牌，牌型文案公开', () => {
  const api = engineHarness();
  const E = api.createEngine(
    [{ id: 'a', name: '闷家' }, { id: 'b', name: '看家' }],
    { ante: 10, maxRounds: 10, buyIn: 1000 }
  );
  api.startHand(E);
  // 闷家豹子（未看牌），看家散牌（已看牌）
  E.players[0].cards = [{ r: 9, s: 0 }, { r: 9, s: 1 }, { r: 9, s: 2 }];
  E.players[0].seen = false;
  E.players[1].cards = [{ r: 2, s: 0 }, { r: 7, s: 1 }, { r: 12, s: 2 }];
  E.players[1].seen = true;
  E.pot = 200;
  assert.equal(api.settleShowdown(E, '封顶开牌'), true);
  assert.equal(E.winner, 0);
  assert.ok(E.winLabel.includes('豹子'), 'winLabel 带牌型：' + E.winLabel);
  assert.equal(E.potResults[0].label, '豹子');
});

test('v5.4.3 补码重置倒计时每回合至多一次', () => {
  const api = engineHarness();
  const E = api.createEngine(
    [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }],
    { ante: 10, maxRounds: 10, buyIn: 500 }
  );
  api.startHand(E);
  const t = E.turn, p = E.players[t];
  p.seen = true; E.stake = 1000; p.chips = 10;   // 应付 1000，一份补码 500 仍不够
  E.turnDeadline = Date.now() - 5000;   // 模拟已耗掉大半回合
  const d0 = E.turnDeadline;
  assert.equal(api.applyAction(E, t, { type: 'rebuy' }), null);
  const d1 = E.turnDeadline;
  assert.ok(d1 > d0, '第一次补码重置倒计时');
  assert.equal(api.applyAction(E, t, { type: 'rebuy' }), null);
  assert.equal(E.turnDeadline, d1, '第二次补码不再重置');
});

test('v5.6.3 AI 单挑比牌：存活 2 人强牌会发起决胜比牌且引擎接受，首圈禁比', () => {
  const api = engineHarness();
  let compares = 0;
  for (let trial = 0; trial < 300 && compares === 0; trial++) {
    const E = api.createEngine(
      [{ id: 'a', name: '小狐', isAI: true, persona: 'fox' }, { id: 'b', name: '对手' }],
      { ante: 10, maxRounds: 10, buyIn: 5000 }
    );
    api.startHand(E);
    E.players[0].cards = [{ r: 14, s: 0 }, { r: 13, s: 0 }, { r: 12, s: 0 }]; // 顺金
    E.players[0].seen = true; E.players[1].seen = true;
    E.round = 3; E.turn = 0;
    const act = api.aiDecide(E, 0, 'normal');
    if (act.type === 'compare') {
      compares++;
      assert.equal(act.target, 1);
      assert.equal(api.applyAction(E, 0, act), null, '单挑决胜比牌引擎接受');
    }
  }
  assert.ok(compares > 0, '300 次决策内 AI 应至少发起一次单挑比牌');
  const E = api.createEngine(
    [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }],
    { ante: 10, maxRounds: 10, buyIn: 5000 }
  );
  api.startHand(E); E.round = 1;
  assert.equal(api.applyAction(E, E.turn, { type: 'compare', target: 1 - E.turn }), '首圈不能比牌', 'v6.8.2 首圈禁比');
  E.round = 2;
  assert.equal(api.applyAction(E, E.turn, { type: 'compare', target: 1 - E.turn }), null, 'v6.8.2 第2圈可比牌');
});


test('v6.8.7 决胜双倍开关：关=比牌费=跟注价，开=双看牌决胜双倍、闷牌不双倍，付不起双倍可补码同回合比', () => {
  const api = engineHarness();
  assert.equal(api.normSettings({}).duelDouble, false, '旧存档无此键默认关');
  assert.equal(api.normSettings({ duelDouble:true }).duelDouble, true);
  const mk = (duelDouble, n=2) => {
    const E = api.createEngine(Array.from({length:n},(_,i)=>({id:'p'+i,name:'P'+i})),
      { ante:10, maxRounds:10, buyIn:2000, duelDouble });
    assert.equal(api.startHand(E), true);
    E.round = 2; E.stake = 160; E.turn = 0;
    E.players.forEach(q=>{ q.seen = true; q.chips = 5000; });
    return E;
  };
  let E = mk(false);
  assert.equal(api.compareCostOf(E, E.players[0], E.players[1]), 320, '关:封顶跟320比牌也320');
  E = mk(true);
  assert.equal(api.compareCostOf(E, E.players[0], E.players[1]), 640, '开:双看牌决胜双倍');
  E.players[1].seen = false;
  assert.equal(api.compareCostOf(E, E.players[0], E.players[1]), 320, '闷牌决胜不双倍');
  E = mk(true, 3);
  assert.equal(api.compareCostOf(E, E.players[0], E.players[1]), 320, '三家在局不双倍');
  // 付得起跟注(320)付不起双倍(640):补码放行,补完同回合比牌付640
  E = mk(true); E.players[0].chips = 400;
  E.players[0].cards = [{r:14,s:0},{r:14,s:1},{r:14,s:2}];
  E.players[1].cards = [{r:2,s:1},{r:8,s:1},{r:13,s:1}];
  assert.equal(api.applyAction(E, 0, {type:'compare', target:1}), '筹码不足，无法比牌');
  assert.equal(api.applyAction(E, 0, {type:'rebuy'}), null, '付不起双倍可补码');
  assert.equal(E.turn, 0, '补码不结束回合');
  assert.equal(api.applyAction(E, 0, {type:'compare', target:1}), null, '补完同回合比牌');
  // 开关关时付得起跟注则补码仍被守卫拒绝
  E = mk(false); E.players[0].chips = 400;
  assert.equal(api.applyAction(E, 0, {type:'rebuy'}), '筹码足够，无需补码');
});

test('v6.8.7 底池再大不强制开牌：只认封顶圈数', () => {
  const api = engineHarness();
  const E = api.createEngine([{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}],
    { ante:10, maxRounds:10, buyIn:2000 });
  assert.equal(api.startHand(E), true);
  E.round = 2; E.pot = 99999; // 远超旧底注x200
  assert.equal(api.applyAction(E, E.turn, {type:'call'}), null);
  assert.equal(E.phase, 'playing', '底池超限不再强制摊牌');
});

/* 胜因文案（对局记录 `赢得底池 …（…）`）：按实际淘汰方式写清——
   全是主动弃牌 → 其他人弃牌；全是比牌出局 → 其余比牌出局；
   两种都有 → 其他人弃牌/比牌出局。 */
function seatWinReasonTable(api) {
  const E = api.createEngine(
    [{ id: 'a', name: '小狐' }, { id: 'b', name: '闷神' }, { id: 'c', name: '金花小王子' }],
    { ante: 10, maxRounds: 10, buyIn: 2000 }
  );
  assert.equal(api.startHand(E), true);
  E.players[0].cards = [{ r: 14, s: 0 }, { r: 14, s: 1 }, { r: 14, s: 2 }]; // 小狐 豹子
  E.players[1].cards = [{ r: 2, s: 0 }, { r: 5, s: 1 }, { r: 9, s: 2 }];   // 散牌
  E.players[2].cards = [{ r: 3, s: 0 }, { r: 6, s: 1 }, { r: 10, s: 2 }];  // 散牌
  return E;
}

test('胜因文案：两家都被比牌淘汰 → 其余比牌出局（不再写成其他人弃牌）', () => {
  const api = engineHarness();
  const E = seatWinReasonTable(api);
  let guard = 0;
  while (E.phase === 'playing' && guard++ < 60) {
    const t = E.turn;
    if (E.round < 2) { assert.equal(api.applyAction(E, t, { type: 'call' }), null); continue; }
    if (t === 0) {
      const target = E.players.findIndex((p, i) => i !== 0 && p.inHand && !p.folded);
      assert.ok(target > 0, '应还有可比的对手');
      assert.equal(api.applyAction(E, 0, { type: 'compare', target }), null);
    } else {
      assert.equal(api.applyAction(E, t, { type: 'call' }), null);
    }
  }
  assert.equal(E.phase, 'ended');
  assert.equal(E.winner, 0);
  assert.equal(E.winLabel, '其余比牌出局');
  assert.ok(E.log.some((l) => l.includes('小狐 赢得底池') && l.includes('（其余比牌出局）')),
    '记录应写明其余比牌出局：' + E.log.join(' | '));
  assert.ok(!E.log.some((l) => l.includes('赢得底池') && l.includes('其他人弃牌')),
    '比牌出局不得写成其他人弃牌');
  assert.equal(E.wonByFolds, false, '决胜比牌不算弃牌独赢');
});

test('胜因文案：一人弃牌 + 一人比牌出局 → 其他人弃牌/比牌出局', () => {
  const api = engineHarness();
  const E = seatWinReasonTable(api);
  let guard = 0;
  while (E.round < 2 && guard++ < 30) {
    const t = E.turn;
    if (t === 1) assert.equal(api.applyAction(E, 1, { type: 'fold' }), null);
    else assert.equal(api.applyAction(E, t, { type: 'call' }), null);
  }
  assert.ok(guard < 30, '第二圈应在有限步内到来');
  guard = 0;
  while (E.turn !== 0 && guard++ < 10) assert.equal(api.applyAction(E, E.turn, { type: 'call' }), null);
  assert.equal(api.applyAction(E, 0, { type: 'compare', target: 2 }), null);
  assert.equal(E.phase, 'ended');
  assert.equal(E.winner, 0);
  assert.equal(E.winLabel, '其他人弃牌/比牌出局');
  assert.ok(E.log.some((l) => l.includes('小狐 赢得底池') && l.includes('（其他人弃牌/比牌出局）')),
    '记录应同时写明弃牌与比牌出局：' + E.log.join(' | '));
});

test('胜因文案：其他人确实全部弃牌 → 文案保持其他人弃牌', () => {
  const api = engineHarness();
  const E = seatWinReasonTable(api);
  let guard = 0;
  while (E.phase === 'playing' && guard++ < 30) {
    const t = E.turn;
    if (t === 0) assert.equal(api.applyAction(E, 0, { type: 'call' }), null);
    else assert.equal(api.applyAction(E, t, { type: 'fold' }), null);
  }
  assert.equal(E.phase, 'ended');
  assert.equal(E.winner, 0);
  assert.equal(E.winLabel, '其他人弃牌');
  assert.ok(E.log.some((l) => l.includes('小狐 赢得底池') && l.includes('（其他人弃牌）')),
    '全弃牌记录文案不变：' + E.log.join(' | '));
  assert.equal(E.wonByFolds, true, '全弃牌仍是弃牌独赢');
});
