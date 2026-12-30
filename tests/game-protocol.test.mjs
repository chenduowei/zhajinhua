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

const evalHandSource = declaration(html, 'function evalHand(cards)');
const compareHandsSource = declaration(html, 'function compareHands(a, b)');
const showdownSource = declaration(html, 'function resolveShowdownWinner(players)');
const winnersSource = declaration(html, 'function pickWinnersAmong(players, idxs)');
const ruleContext = vm.createContext({ RANK_TXT: { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } });
vm.runInContext(`${evalHandSource}\n${compareHandsSource}\n${winnersSource}\n${showdownSource}\nglobalThis.rules = { evalHand, compareHands, pickWinnersAmong, resolveShowdownWinner };`, ruleContext);
const { evalHand, compareHands, resolveShowdownWinner, pickWinnersAmong } = ruleContext.rules;
const hand = (...cards) => evalHand(cards.map(([r, s]) => ({ r, s })));
const seat = (name, cards, patch) => Object.assign({ name, cards: cards.map(([r, s]) => ({ r, s })), inHand: true, folded: false }, patch || {});
const permutations = (arr) => arr.length <= 1 ? [arr] : arr.flatMap((x, i) => permutations([...arr.slice(0, i), ...arr.slice(i + 1)]).map(p => [x, ...p]));

// v7.6.0 注释剥离后段落边界注释已删：协议定义改按声明抽取（MSG + Protocol，
// 中间夹的 RoomLogic 与协议校验无关，不必带入）。
const msgSource = declaration(html, 'const MSG = Object.freeze({');
const protocolSource = declaration(html, 'const Protocol = {');
const protocolContext = vm.createContext({});
// declaration 只配平到 Object.freeze 的对象字面量右括号，须补回调用右括号
vm.runInContext(`${msgSource});\n${protocolSource};\nglobalThis.protocol = { MSG, Protocol };`, protocolContext);
const { MSG, Protocol } = protocolContext.protocol;

test('牌型按规则分类：豹子、顺金、金花、顺子、对子、散牌', () => {
  assert.equal(hand([7, 0], [7, 1], [7, 2]).label, '豹子');
  assert.equal(hand([12, 2], [13, 2], [14, 2]).label, '顺金');
  assert.equal(hand([2, 1], [8, 1], [13, 1]).label, '金花');
  assert.equal(hand([4, 0], [5, 1], [6, 2]).label, '顺子');
  assert.equal(hand([9, 0], [9, 1], [3, 2]).label, '对子');
  assert.equal(hand([14, 0], [9, 1], [4, 2]).label, '散牌');
});

test('特殊顺子与 235：A23 最小顺，杂色 235 可胜豹子', () => {
  const a23 = hand([14, 0], [2, 1], [3, 2]);
  const qka = hand([12, 0], [13, 1], [14, 2]);
  assert.equal(a23.label, '顺子');
  assert.equal(compareHands(a23, qka), -1);
  const special235 = hand([2, 0], [3, 1], [5, 2]);
  const trips = hand([4, 0], [4, 1], [4, 2]);
  assert.equal(special235.is235, true);
  assert.equal(compareHands(special235, trips), 1);
  assert.equal(compareHands(hand([2, 0], [3, 0], [5, 0]), trips), -1, '同花 235 不享受特殊胜豹子规则');
});

test('同牌型比较踢脚并识别平局', () => {
  assert.equal(compareHands(hand([8, 0], [8, 1], [14, 2]), hand([8, 0], [8, 1], [13, 2])), 1);
  assert.equal(compareHands(hand([14, 0], [10, 1], [7, 2]), hand([14, 1], [10, 2], [7, 3])), 0);
});

test('封顶多人开牌：任意座位顺序赢家一致（235 吃豹子，不被夹着的金花替换）', () => {
  const flushSeat = seat('金花', [[2, 1], [8, 1], [13, 1]]);
  const tripsSeat = seat('豹子', [[4, 0], [4, 1], [4, 2]]);
  const killerSeat = seat('235', [[2, 0], [3, 1], [5, 2]]);
  for (const table of permutations([flushSeat, tripsSeat, killerSeat])) {
    const result = resolveShowdownWinner(table);
    assert.equal(table[result.index].name, '235');
    assert.equal(result.label, '235 吃豹子');
  }
  const two = [tripsSeat, killerSeat];
  assert.equal(two[resolveShowdownWinner(two).index].name, '235', '两人封顶 235 > 豹子');
  const noTrips = [killerSeat, flushSeat];
  assert.equal(noTrips[resolveShowdownWinner(noTrips).index].name, '金花', '无豹子时 235 按普通散牌比较');
  const normal = [flushSeat, tripsSeat];
  assert.equal(normal[resolveShowdownWinner(normal).index].name, '豹子');
  const foldedAway = [seat('弃牌235', [[2, 0], [3, 1], [5, 2]], { folded: true }), tripsSeat];
  assert.equal(foldedAway[resolveShowdownWinner(foldedAway).index].name, '豹子', '弃牌玩家不参与判定');
  assert.equal(resolveShowdownWinner([]).index, -1);
  assert.equal(resolveShowdownWinner([seat('旁观', [], { inHand: false })]).index, -1);
});

// 平局平分（v4.0.5）：从 index.html 抽 settleShowdown + endHand，在 vm 里跑完整结算，
// 守住「同牌型全体赢家平分 / 余数按座位序 / 分池+平局各归各池 / 单赢家文案不变 / 筹码守恒」
function showdownHarness() {
  const settleSource = declaration(html, 'function settleShowdown(E, prefix)');
  const endHandSource = declaration(html, 'function endHand(E, winnerIdx, label)');
  const context = vm.createContext({});
  vm.runInContext(
    `${evalHandSource}\n${compareHandsSource}\n${winnersSource}\n` +
    `const ENGINE_PHASE = { IDLE:'idle', PLAYING:'playing', ENDED:'ended' };\n` +
    `function engLog(E, m){ E.log.push(m); }\n${endHandSource}\n${settleSource}\n` +
    `globalThis.sd = { settleShowdown };`,
    context
  );
  return context.sd;
}

const mkPlayer = (name, pairs, bet, patch) => Object.assign({
  name, cards: pairs.map(([r, s]) => ({ r, s })), inHand: true, folded: false,
  totalBet: bet, chips: 0, potWon: 0, seen: false, spectator: false, handLabel: '',
}, patch || {});
const mkEngine = (players) => ({
  players, pot: players.reduce((s, p) => s + (p.inHand ? p.totalBet : 0), 0),
  phase: 'playing', winner: -1, winLabel: '', log: [], potResults: null, _awards: null, handsPlayed: 0,
});
const chipsOf = (E) => E.players.map((p) => p.chips);
const sumOf = (a) => a.reduce((s, x) => s + x, 0);
const plain = (o) => JSON.parse(JSON.stringify(o));

test('同牌型完全并列：pickWinnersAmong 返回全体赢家（座位序），单赢家与旧口径一致', () => {
  const pairA = seat('对子A', [[8, 0], [8, 1], [14, 2]]);
  const pairB = seat('对子B', [[8, 2], [8, 3], [14, 0]]);
  const weak = seat('弱对子', [[3, 0], [3, 1], [13, 2]]);
  const tie = pickWinnersAmong([pairA, pairB, weak], [0, 1, 2]);
  assert.deepEqual(plain(tie.winners), [0, 1], '同点数同牌型：两家并列');
  assert.equal(tie.tie, true);
  assert.equal(tie.label, '对子', '牌型标签不带平分后缀');
  const reversed = pickWinnersAmong([weak, pairB, pairA], [0, 1, 2]);
  assert.deepEqual(plain(reversed.winners), [1, 2], '与入座顺序无关');

  const s235a = seat('235A', [[2, 0], [3, 1], [5, 2]]);
  const s235b = seat('235B', [[2, 1], [3, 2], [5, 3]]);
  const trips = seat('豹子', [[4, 0], [4, 1], [4, 2]]);
  const k = pickWinnersAmong([s235a, trips, s235b], [0, 1, 2]);
  assert.deepEqual(plain(k.winners), [0, 2], '两家杂色 235 同遇豹子：同为赢家');
  assert.equal(k.label, '235 吃豹子');
  assert.equal(k.tie, true);

  const solo = pickWinnersAmong([seat('金花', [[2, 1], [8, 1], [13, 1]]), weak], [0, 1]);
  assert.deepEqual(plain(solo.winners), [0]);
  assert.equal(solo.tie, false);
  assert.equal(solo.label, '金花');
  assert.deepEqual(plain(pickWinnersAmong([], []).winners), [], '无人可判：空数组');
});

test('撞牌平分底池：同点数各一半，余数按座位序，分池+平局各归各池', () => {
  const sd = showdownHarness();

  // 同点数对子：单池 200，两家各 100
  const e1 = mkEngine([
    mkPlayer('阿明', [[8, 0], [8, 1], [14, 2]], 100, { seen: true }),
    mkPlayer('小狐', [[8, 2], [8, 3], [14, 0]], 100, { seen: true }),
  ]);
  sd.settleShowdown(e1, '封顶开牌');
  assert.equal(e1.potResults.length, 1);
  assert.equal(e1.potResults[0].tie, true);
  assert.deepEqual(plain(e1.potResults[0].winners), [0, 1]);
  assert.deepEqual(plain(e1.potResults[0].shares), [{ index: 0, amount: 100 }, { index: 1, amount: 100 }]);
  assert.deepEqual(chipsOf(e1), [100, 100], '筹码各到账一半');
  assert.deepEqual(e1.players.map((p) => p.potWon), [100, 100], 'potWon 各记一半');
  assert.equal(e1.winner, 0, '主位置赢家取座位序最先者');
  assert.equal(e1.winLabel, '封顶开牌 · 对子 · 平分');
  assert.ok(e1.log.some((l) => l.includes('平分底池')), '日志说清平分');
  assert.equal(sumOf(chipsOf(e1)), sumOf(e1.players.map((p) => p.totalBet)), '筹码守恒');

  // 带死钱的余数：池 151 分两家 → 76 / 75
  const e2 = mkEngine([
    mkPlayer('阿明', [[10, 0], [10, 1], [4, 2]], 50),
    mkPlayer('大炮', [[10, 2], [10, 3], [4, 0]], 50),
    mkPlayer('弃牌者', [[12, 0], [9, 1], [3, 2]], 51, { folded: true }),
  ]);
  sd.settleShowdown(e2, '封顶开牌');
  assert.equal(e2.potResults[0].amount, 151);
  assert.deepEqual(plain(e2.potResults[0].shares), [{ index: 0, amount: 76 }, { index: 1, amount: 75 }]);
  assert.deepEqual(chipsOf(e2), [76, 75, 0], '余数 1 枚归座位序前一位，弃牌者不拿');
  assert.equal(sumOf(chipsOf(e2)), sumOf(e2.players.map((p) => p.totalBet)));

  // 整池一份（v5.1.0）：三家投入全部进同一个池，两家豹子并列平分
  const e3 = mkEngine([
    mkPlayer('阿明', [[7, 0], [7, 1], [7, 2]], 100),
    mkPlayer('小狐', [[7, 1], [7, 2], [7, 3]], 100),
    mkPlayer('豪哥', [[9, 0], [9, 1], [3, 2]], 300),
  ]);
  sd.settleShowdown(e3, '封顶开牌');
  assert.equal(e3.potResults.length, 1, '只有一个底池');
  assert.equal(e3.potResults[0].amount, 500, '整池 = 三家投入之和');
  assert.equal(e3.potResults[0].tie, true);
  assert.deepEqual(plain(e3.potResults[0].shares), [{ index: 0, amount: 250 }, { index: 1, amount: 250 }]);
  assert.deepEqual(chipsOf(e3), [250, 250, 0], '整池平分，弃牌 / 输家不拿');
  assert.equal(sumOf(chipsOf(e3)), sumOf(e3.players.map((p) => p.totalBet)), '筹码守恒');
});

test('单赢家结算保持旧路径：整池归赢家、文案逐字不变', () => {
  const sd = showdownHarness();
  const e = mkEngine([
    mkPlayer('阿明', [[2, 1], [8, 1], [13, 1]], 480, { seen: true }),
    mkPlayer('小狐', [[9, 0], [9, 1], [3, 2]], 480, { seen: true }),
  ]);
  sd.settleShowdown(e, '封顶开牌');
  assert.equal(e.potResults.length, 1);
  assert.equal(e.potResults[0].tie, false);
  assert.equal(e.winner, 0, '金花胜对子');
  assert.deepEqual(chipsOf(e), [960, 0], '整池归赢家');
  assert.equal(e.winLabel, '封顶开牌 · 金花', '不带平分后缀');
  assert.ok(e.log.some((l) => l.includes('赢得底池 960（封顶开牌 · 金花）')), '日志与旧版一致');
});

test('客户端和房主消息方向及牌局动作校验', () => {
  assert.equal(Protocol.isClientMessage({ t: MSG.HELLO }), true);
  assert.equal(Protocol.isClientMessage({ t: MSG.ACTION, act: { type: 'call' } }), true);
  assert.equal(Protocol.isClientMessage({ t: MSG.EMOJI, emoji: '👍' }), true);
  assert.equal(Protocol.isClientMessage({ t: MSG.STATE }), false);
  assert.equal(Protocol.isHostMessage({ t: MSG.STATE, view: {} }), true);
  assert.equal(Protocol.isHostMessage({ t: MSG.JOIN_DENIED, reason: 'password' }), true);
  assert.equal(Protocol.isHostMessage({ t: MSG.ACTION }), false);
  assert.equal(Protocol.isAction({ type: 'raise', amount: 10 }), true);
  assert.equal(Protocol.isAction({ type: 'raise', amount: 0 }), false);
  assert.equal(Protocol.isAction({ type: 'raise', amount: Infinity }), false);
  assert.equal(Protocol.isAction({ type: 'compare', target: 2 }), true);
  assert.equal(Protocol.isAction({ type: 'compare', target: 2.5 }), false);
  assert.equal(Protocol.isAction({ type: 'cheat' }), false);
});

// 分池派彩（v4.0.4）：v7.6.0 注释剥离后 @pot-view 标记已删，改按声明抽三个纯函数
// （另带现依赖 potSharesOf；collectPotsForView 内的 animScale/goldDustBurst 均有 typeof 守卫），
// stub 掉 collectPot 与 setTimeout 记录调用顺序，守住「每池飞给自己的赢家」「按实得滚分」「顶栏分池文案」
function potViewHelpers() {
  const source = [
    'function potSharesOf(r)', 'function potWonBySeat(view, potAmt)',
    'function collectPotsForView(view, potAmt)', 'function settleCenterMsg(ended, winnerName, potResults)',
  ].map(marker => declaration(html, marker)).join('\n');
  const events = [];
  const context = vm.createContext({
    collectPot: (seat, amt) => { events.push({ kind: 'fly', seat, amt }); },
    setTimeout: (fn, ms) => { events.push({ kind: 'delay', ms }); fn(); return 0; },
  });
  vm.runInContext(`${source}\nglobalThis.pv = { potWonBySeat, collectPotsForView, settleCenterMsg };`, context);
  return { ...context.pv, events };
}

test('收池：单赢家整池飞给他，平分时每份各飞各的', () => {
  const { collectPotsForView, events } = potViewHelpers();
  const flies = () => events.filter(e => e.kind === 'fly');

  events.length = 0;
  assert.equal(collectPotsForView({ winner: 1, potResults: [{ amount: 480, winner: 1, label: '对子' }] }, 480), 1);
  assert.deepEqual(flies(), [{ kind: 'fly', seat: 1, amt: 480 }], '单池：整池飞给本局赢家');
  assert.equal(events.some(e => e.kind === 'delay'), false, '单赢家不插错峰');

  events.length = 0;
  assert.equal(collectPotsForView({ winner: 2, potResults: null }, 300), 1);
  assert.deepEqual(flies(), [{ kind: 'fly', seat: 2, amt: 300 }], '无结算明细：整池飞给赢家');

  events.length = 0;
  const tie = { winner: 0, potResults: [{ amount: 481, winner: 0, winners: [0, 2], shares: [{ index: 0, amount: 241 }, { index: 2, amount: 240 }], tie: true }] };
  assert.equal(collectPotsForView(tie, 481), 2, '平分：飞出两份');
  assert.deepEqual(flies(), [{ kind: 'fly', seat: 0, amt: 241 }, { kind: 'fly', seat: 2, amt: 240 }], '平分：各飞各的份额');
  assert.deepEqual(events[1], { kind: 'delay', ms: 160 }, '第二份错开 160ms');

  events.length = 0;
  assert.equal(collectPotsForView({ winner: -1, potResults: null }, 0), 0, '无底池不飞');
});

test('实得按座位汇总：单赢家整池，平分各算各的份额', () => {
  const { potWonBySeat } = potViewHelpers();
  // 沙盒里造的对象原型与本 realm 不同，比较前转成普通对象
  const plain = (o) => JSON.parse(JSON.stringify(o));
  assert.deepEqual(plain(potWonBySeat({ winner: 1, potResults: [{ amount: 480, winner: 1 }] }, 480)), { 1: 480 }, '单赢家实得为整池');
  assert.deepEqual(plain(potWonBySeat({ winner: 1, potResults: [{ amount: 481, winner: 0, winners: [0, 2], shares: [{ index: 0, amount: 241 }, { index: 2, amount: 240 }], tie: true }] }, 481)), { 0: 241, 2: 240 }, '平分：按份额汇总');
  assert.deepEqual(plain(potWonBySeat({ winner: 1, potResults: null }, 480)), { 1: 480 }, '无明细实得为整池');
  assert.deepEqual(plain(potWonBySeat({ winner: -1, potResults: null }, 0)), {}, '无人赢：实得为空');
});

test('结算顶栏文案：平分说清几家，其余「赢下本局」', () => {
  const { settleCenterMsg } = potViewHelpers();
  assert.equal(settleCenterMsg(true, '阿明', [{ amount: 800, winner: 0 }]), '阿明 赢下本局');
  assert.equal(settleCenterMsg(true, '阿明', [{ amount: 481, winner: 0, winners: [0, 2], tie: true }]), '阿明 等 2 家平分本局');
  assert.equal(settleCenterMsg(true, '阿明', null), '阿明 赢下本局');
  assert.equal(settleCenterMsg(false, '阿明', [{ amount: 800, winner: 0 }]), '');
  assert.equal(settleCenterMsg(true, '', [{ amount: 800, winner: 0 }]), '');
});
