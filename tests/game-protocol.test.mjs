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
const ruleContext = vm.createContext({ RANK_TXT: { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } });
vm.runInContext(`${evalHandSource}\n${compareHandsSource}\nglobalThis.rules = { evalHand, compareHands };`, ruleContext);
const { evalHand, compareHands } = ruleContext.rules;
const hand = (...cards) => evalHand(cards.map(([r, s]) => ({ r, s })));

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
