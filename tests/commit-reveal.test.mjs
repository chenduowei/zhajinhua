import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// v5.5.0 发牌承诺-揭示：SHA-256 标准向量 + 承诺验算 + buildView 揭示口径
// （已公开座位与本人座位揭示 salt，弃牌座位永不揭示）。
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function declaration(source, marker) {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `源码缺少声明：${marker}`);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  assert.fail(`声明未闭合：${marker}`);
}
// v7.6.0 注释剥离后无 @engine-core/@pot-view 标记：引擎核心按现标识符边界
// evalHand…sha256Hex 切片，sha256Hex/cardCommit/verifyCommit 与 buildView 的
// 现依赖（winnerSeatsOf 含 potSharesOf、settleCenterMsg）逐个补抽。
function sliceBetween(source, begin, end) {
  const b = source.indexOf(begin), e = source.indexOf(end, b);
  assert.notEqual(b, -1, `源码缺少标识符：${begin}`);
  assert.notEqual(e, -1, `源码缺少标识符：${end}`);
  assert.ok(e > b, `标识符顺序异常：${begin} … ${end}`);
  return source.slice(b, e);
}
function harness() {
  const core = sliceBetween(html, 'function evalHand(cards)', 'function sha256Hex(str)');
  const potView = [
    declaration(html, 'function sha256Hex(str)'),
    declaration(html, 'function cardCommit(salt, cards)'),
    declaration(html, 'function verifyCommit(commit, salt, cards)'),
    declaration(html, 'function potSharesOf(r)'),
    declaration(html, 'function winnerSeatsOf(view)'),
    declaration(html, 'function settleCenterMsg(ended, winnerName, potResults)'),
  ].join('\n');
  const buildViewSource = declaration(html, 'function buildView(E, youIdx)');
  const context = vm.createContext({});
  vm.runInContext(
    `${core}\n${potView}\nlet lastPotAmount = 0;\n${buildViewSource}\n` +
    `globalThis.api = { sha256Hex, cardCommit, verifyCommit, buildView };`,
    context
  );
  return context.api;
}
const cards = (pairs) => pairs.map(([r, s]) => ({ r, s }));
const player = (name, pairs, patch) => Object.assign({
  name, color: 0, chips: 1000, cards: cards(pairs), inHand: true, folded: false,
  seen: false, spectator: false, connected: true,
  totalBet: 10, potWon: 0, lastAction: '', handLabel: '', revealedTo: [],
}, patch || {});

test('SHA-256 标准测试向量', () => {
  const { sha256Hex } = harness();
  assert.equal(sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(
    sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'),
    '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'
  );
});

test('承诺验算：原牌通过，换牌/错 salt 不通过', () => {
  const { cardCommit, verifyCommit } = harness();
  const hand = cards([[14, 0], [9, 1], [3, 2]]);
  const commit = cardCommit('0123456789abcdef', hand);
  assert.equal(verifyCommit(commit, '0123456789abcdef', hand), true);
  assert.equal(verifyCommit(commit, '0123456789abcdef', cards([[14, 0], [9, 1], [4, 2]])), false, '换一张牌验算失败');
  assert.equal(verifyCommit(commit, 'fedcba9876543210', hand), false, '错 salt 验算失败');
  assert.equal(verifyCommit(commit, null, hand), false);
});

test('buildView 揭示口径：决胜双方与本人揭示 salt，弃牌座位永不揭示', () => {
  const { buildView, cardCommit } = harness();
  const players = [
    player('阿稳', [[14, 0], [14, 1], [14, 2]], { seen: true, potWon: 100 }),
    player('闷神', [[2, 1], [8, 1], [13, 1]], { seen: false, folded: true }),
    player('小狐', [[9, 0], [9, 1], [3, 2]], { seen: true, folded: true }),
  ];
  const salts = { 0: 'aa'.repeat(16), 1: 'bb'.repeat(16), 2: 'cc'.repeat(16) };
  const E = {
    players, pot: 0, stake: 10, dealer: 0, handId: 7, turn: -1, round: 3,
    phase: 'ended', winner: 0, winLabel: '决胜比牌 · 豹子', wonByFolds: false, winnerShown: false,
    settings: { ante: 10, maxRounds: 10, maxStake: 100, buyIn: 1000 },
    lastCompare: { a: 0, b: 1, loser: 1, seq: 1, at: Date.now(), cost: 20, final: true },
    log: [], potResults: null, turnDeadline: Date.now() + 30000, handsPlayed: 1,
    commitSalts: salts,
    commits: { 0: cardCommit(salts[0], players[0].cards), 1: cardCommit(salts[1], players[1].cards), 2: cardCommit(salts[2], players[2].cards) },
  };
  const spec = buildView(E, -1);
  assert.ok(spec.players[0].commit && spec.players[0].revealSalt, '决胜胜方揭示 salt');
  assert.ok(spec.players[1].revealSalt, '决胜败方（已亮牌）揭示 salt');
  assert.equal(spec.players[2].revealSalt, null, '中途弃牌座位永不揭示 salt');
  assert.ok(spec.players[2].commit, '弃牌座位承诺仍公开（不可反推牌面）');
  const own = buildView(E, 2);
  assert.equal(own.players[2].revealSalt, salts[2], '本人座位局末揭示 salt 可自验');
  // 进行中不揭示任何 salt
  E.phase = 'playing';
  const live = buildView(E, -1);
  assert.equal(live.players[0].revealSalt, null, '局中不揭示 salt');
  assert.ok(live.players[0].commit, '局中承诺已公布');
});
