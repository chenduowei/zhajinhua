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
const pickBestAmongSource = declaration(html, 'function pickBestAmong(players, idxs)');
const ruleContext = vm.createContext({ RANK_TXT: { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } });
vm.runInContext(`${evalHandSource}\n${compareHandsSource}\n${pickBestAmongSource}\n${showdownSource}\nglobalThis.rules = { evalHand, compareHands, resolveShowdownWinner };`, ruleContext);
const { evalHand, compareHands, resolveShowdownWinner } = ruleContext.rules;
const hand = (...cards) => evalHand(cards.map(([r, s]) => ({ r, s })));
const seat = (name, cards, patch) => Object.assign({ name, cards: cards.map(([r, s]) => ({ r, s })), inHand: true, folded: false }, patch || {});
const permutations = (arr) => arr.length <= 1 ? [arr] : arr.flatMap((x, i) => permutations([...arr.slice(0, i), ...arr.slice(i + 1)]).map(p => [x, ...p]));

const protocolStart = html.indexOf('const MSG = Object.freeze({');
const protocolEnd = html.indexOf('/* 统一 store', protocolStart);
assert.notEqual(protocolStart, -1, '源码缺少消息协议定义');
assert.notEqual(protocolEnd, -1, '消息协议定义边界缺失');
const protocolContext = vm.createContext({});
vm.runInContext(`${html.slice(protocolStart, protocolEnd)}\nglobalThis.protocol = { MSG, Protocol };`, protocolContext);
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

// 分池派彩（v4.0.4）：从 index.html 的 @pot-view-begin / @pot-view-end 标记之间抽三个纯函数，
// stub 掉 collectPot 与 setTimeout 记录调用顺序，守住「每池飞给自己的赢家」「按实得滚分」「顶栏分池文案」
function potViewHelpers() {
  const begin = html.indexOf('@pot-view-begin');
  const end = html.indexOf('@pot-view-end');
  assert.notEqual(begin, -1, '源码缺少分池视图段起点标记');
  assert.notEqual(end, -1, '源码缺少分池视图段终点标记');
  const source = html.slice(html.indexOf('\n', begin) + 1, html.lastIndexOf('\n', end));
  const events = [];
  const context = vm.createContext({
    collectPot: (seat, amt) => { events.push({ kind: 'fly', seat, amt }); },
    setTimeout: (fn, ms) => { events.push({ kind: 'delay', ms }); fn(); return 0; },
  });
  vm.runInContext(`${source}\nglobalThis.pv = { potWonBySeat, collectPotsForView, settleCenterMsg };`, context);
  return { ...context.pv, events };
}

test('分池收池：单池整池飞给赢家，多池逐池飞给各自的赢家并错峰', () => {
  const { collectPotsForView, events } = potViewHelpers();
  const flies = () => events.filter(e => e.kind === 'fly');

  events.length = 0;
  assert.equal(collectPotsForView({ winner: 1, potResults: [{ amount: 480, winner: 1, label: '对子' }] }, 480), 1);
  assert.deepEqual(flies(), [{ kind: 'fly', seat: 1, amt: 480 }], '单池：整池飞给本局赢家');
  assert.equal(events.some(e => e.kind === 'delay'), false, '单池不插错峰');

  events.length = 0;
  assert.equal(collectPotsForView({ winner: 2, potResults: null }, 300), 1);
  assert.deepEqual(flies(), [{ kind: 'fly', seat: 2, amt: 300 }], '无分池明细：整池飞给赢家');

  events.length = 0;
  const multi = { winner: 0, potResults: [{ amount: 200, winner: 0, label: '顺子' }, { amount: 600, winner: 2, label: '金花' }] };
  assert.equal(collectPotsForView(multi, 800), 2);
  assert.deepEqual(flies(), [
    { kind: 'fly', seat: 0, amt: 200 },
    { kind: 'fly', seat: 2, amt: 600 },
  ], '每池飞向自己的赢家、飞行该池金额');
  assert.deepEqual(events[1], { kind: 'delay', ms: 260 }, '第二池错开 260ms');
  assert.equal(multi.potResults.reduce((sum, r) => sum + r.amount, 0), 800, '跨池合计恒等于底池');

  events.length = 0;
  assert.equal(collectPotsForView({ winner: -1, potResults: null }, 0), 0, '无底池不飞');
});

test('分池实得按座位汇总，决胜派彩滚分起点不再用总底池', () => {
  const { potWonBySeat } = potViewHelpers();
  // 沙盒里造的对象原型与本 realm 不同，比较前转成普通对象
  const plain = (o) => JSON.parse(JSON.stringify(o));
  const multi = { winner: 0, potResults: [{ amount: 200, winner: 0 }, { amount: 600, winner: 2 }] };
  assert.deepEqual(plain(potWonBySeat(multi, 800)), { 0: 200, 2: 600 }, '主池赢家只算主池，边池归边池赢家');
  assert.deepEqual(plain(potWonBySeat({ winner: 1, potResults: [{ amount: 200, winner: 1 }, { amount: 600, winner: 1 }] }, 800)), { 1: 800 }, '同一人包揽全部池：实得为各池之和');
  assert.deepEqual(plain(potWonBySeat({ winner: 1, potResults: [{ amount: 480, winner: 1 }] }, 480)), { 1: 480 }, '单池实得为整池');
  assert.deepEqual(plain(potWonBySeat({ winner: 1, potResults: null }, 480)), { 1: 480 }, '无分池明细实得为整池');
  assert.deepEqual(plain(potWonBySeat({ winner: -1, potResults: null }, 0)), {}, '无人赢：实得为空');
});

test('结算顶栏文案：分池多人赢注明分池，单池与同一人包揽保持原文案', () => {
  const { settleCenterMsg } = potViewHelpers();
  assert.equal(settleCenterMsg(true, '阿明', [{ amount: 200, winner: 0 }, { amount: 600, winner: 2 }]), '阿明 赢主池 · 分 2 个池结算');
  assert.equal(settleCenterMsg(true, '阿明', [{ amount: 800, winner: 0 }]), '阿明 赢下本局');
  assert.equal(settleCenterMsg(true, '阿明', [{ amount: 200, winner: 0 }, { amount: 600, winner: 0 }]), '阿明 赢下本局');
  assert.equal(settleCenterMsg(true, '阿明', null), '阿明 赢下本局');
  assert.equal(settleCenterMsg(false, '阿明', [{ amount: 200, winner: 0 }, { amount: 600, winner: 2 }]), '');
  assert.equal(settleCenterMsg(true, '', [{ amount: 200, winner: 0 }, { amount: 600, winner: 2 }]), '');
});
