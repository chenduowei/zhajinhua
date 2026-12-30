import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// v5.0.1 闷牌决胜隐私：从 index.html 抽引擎核心 + 视图工具 + buildView / canShowHand /
// viewCanShowHand，在 vm 沙盒里按不同视角（参战者 / 第三方 / 观战）逐条断言裁剪结果。
// 只守「谁能看到什么」这条口径，不碰 DOM。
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

// v7.6.0 注释剥离后无 @engine-core/@pot-view 标记：引擎核心按现标识符边界
// evalHand…sha256Hex 切片，buildView 的现依赖（winnerSeatsOf 含 potSharesOf、
// settleCenterMsg）逐个补抽，隐私口径断言不变。
function sliceBetween(source, begin, end) {
  const b = source.indexOf(begin);
  const e = source.indexOf(end, b);
  assert.notEqual(b, -1, `源码缺少标识符：${begin}`);
  assert.notEqual(e, -1, `源码缺少标识符：${end}`);
  assert.ok(e > b, `标识符顺序异常：${begin} … ${end}`);
  return source.slice(b, e);
}

function viewHarness() {
  const core = sliceBetween(html, 'function evalHand(cards)', 'function sha256Hex(str)');
  const potView = [
    declaration(html, 'function potSharesOf(r)'),
    declaration(html, 'function winnerSeatsOf(view)'),
    declaration(html, 'function settleCenterMsg(ended, winnerName, potResults)'),
  ].join('\n');
  const buildViewSource = declaration(html, 'function buildView(E, youIdx)');
  const canShowHandSource = declaration(html, 'function canShowHand(E, seat)');
  const viewCanShowHandSource = declaration(html, 'function viewCanShowHand(view)');
  const context = vm.createContext({});
  vm.runInContext(
    `${core}\n${potView}\n` +
    `const ENGINE_PHASE = { IDLE:'idle', PLAYING:'playing', ENDED:'ended' };\n` +
    `let lastPotAmount = 0;\n` +
    `${canShowHandSource}\n${viewCanShowHandSource}\n${buildViewSource}\n` +
    `globalThis.api = { buildView, canShowHand, viewCanShowHand, evalHand };`,
    context
  );
  return context.api;
}

const cards = (pairs) => pairs.map(([r, s]) => ({ r, s }));
const player = (name, pairs, patch) => Object.assign({
  name, color: 0, chips: 1000, cards: cards(pairs), inHand: true, folded: false,
  seen: false, spectator: false, allIn: false, connected: true,
  totalBet: 10, potWon: 0, lastAction: '', handLabel: '', revealedTo: [],
}, patch || {});
const engine = (players, patch) => Object.assign({
  players, pot: 100, stake: 10, dealer: 0, handId: 7, turn: -1, round: 2,
  phase: 'ended', winner: -1, winLabel: '', wonByFolds: false, winnerShown: false,
  settings: { ante: 10, maxRounds: 10, maxStake: 100, relief: 1000, buyIn: 1000 },
  lastCompare: null, log: [], potResults: null, lastEvent: null,
  turnDeadline: Date.now() + 30000,
}, patch || {});
const plain = (o) => JSON.parse(JSON.stringify(o));
const seatOf = (view, i) => plain(view.players[i]);

// 一手闷牌（!seen）、一手已看牌（seen）的决胜比牌桌面：
// 0 = 阿稳（已看牌，比牌胜出）、1 = 闷神（闷牌，比牌落败）、2 = 第三方在座、观战 = -1
const decisiveTable = () => engine([
  player('阿稳', [[14, 0], [14, 1], [14, 2]], { seen: true, revealedTo: [1], potWon: 100 }),
  player('闷神', [[2, 1], [8, 1], [13, 1]], { seen: false, folded: true, revealedTo: [0] }),
  player('小狐', [[9, 0], [9, 1], [3, 2]], { seen: true }),
], {
  winner: 0, winLabel: '决胜比牌 · 豹子', wonByFolds: false,
  lastCompare: { a: 0, b: 1, loser: 1, seq: 1, at: Date.now(), cost: 20, final: true },
});

test('决胜比牌双方亮牌：第三方与观战也看到闷牌方牌面与牌型（v5.4.17）', () => {
  const { buildView } = viewHarness();
  const E = decisiveTable();

  const viewA = buildView(E, 0);
  assert.ok(seatOf(viewA, 0).cards, '参战者 A 看到自己的牌');
  assert.ok(seatOf(viewA, 1).cards, '参战者 A 通过 revealedTo 看到闷牌对手的牌');
  assert.equal(seatOf(viewA, 1).handLabel, '金花', 'A 眼里对手牌型可见（已比过大小）');

  const viewB = buildView(E, 1);
  assert.ok(seatOf(viewB, 1).cards, '参战者 B 看到自己的牌');
  assert.ok(seatOf(viewB, 0).cards, '参战者 B 通过 revealedTo 看到对手的牌');

  const viewC = buildView(E, 2);
  assert.ok(seatOf(viewC, 1).cards, '决胜双方亮牌：第三方看到闷牌方牌面');
  assert.equal(seatOf(viewC, 1).handLabel, '金花', '决胜双方亮牌：第三方拿到牌型');
  assert.equal(seatOf(viewC, 0).cards !== null, true, '决胜比牌不改变已看牌一方的公开口径');

  const viewSpec = buildView(E, -1);
  assert.ok(seatOf(viewSpec, 1).cards, '观战同样看到决胜亮牌');
  assert.equal(seatOf(viewSpec, 1).handLabel, '金花', '观战同样拿到牌型');
});

test('封顶自动摊牌双方亮牌：第三方与观战看到闷牌方牌面（v5.4.17）', () => {
  const { buildView } = viewHarness();
  const E = engine([
    player('阿稳', [[14, 0], [14, 1], [14, 2]], { seen: true, potWon: 100 }),
    player('闷神', [[9, 0], [9, 1], [3, 2]], { seen: false }),
    player('小狐', [[2, 1], [8, 1], [13, 1]], { seen: true, folded: true }),
  ], {
    winner: 0, winLabel: '封顶开牌 · 豹子', wonByFolds: false,
    potResults: [{ amount: 100, winner: 0, winners: [0], shares: [{ index: 0, amount: 100 }], label: '豹子', tie: false }],
  });

  const viewC = buildView(E, 2);
  assert.ok(seatOf(viewC, 1).cards, '摊牌亮牌：闷牌方牌面公开');
  assert.equal(seatOf(viewC, 1).handLabel, '对子', '摊牌亮牌：牌型公开');
  assert.ok(seatOf(viewC, 0).cards, '已看牌者的摊牌口径不变（照常公开）');

  const viewSpec = buildView(E, -1);
  assert.ok(seatOf(viewSpec, 1).cards, '观战摊牌同样看到亮牌');

  const viewB = buildView(E, 1);
  assert.ok(seatOf(viewB, 1).cards, '闷牌者本人的牌仍下发给自己');
});

test('闷牌赢家赢下封顶摊牌：双方亮牌，牌型公开，无需自愿亮牌（v5.4.17）', () => {
  const { buildView, canShowHand } = viewHarness();
  const E = engine([
    player('闷神', [[9, 0], [9, 1], [3, 2]], { seen: false, potWon: 100 }),
    player('阿稳', [[14, 0], [14, 1], [14, 2]], { seen: true }),
    player('小狐', [[2, 1], [8, 1], [13, 1]], { seen: true }),
  ], {
    winner: 0, winLabel: '封顶开牌 · 对子', wonByFolds: false,
    potResults: [{ amount: 100, winner: 0, winners: [0], shares: [{ index: 0, amount: 100 }], label: '对子', tie: false }],
  });
  const viewOwn = buildView(E, 0);
  assert.ok(seatOf(viewOwn, 0).cards, '赢家自己的牌仍下发给自己（牌面自己可看）');
  assert.equal(seatOf(viewOwn, 0).handLabel, '对子', '摊牌亮牌后本人牌型公开');
  assert.equal(seatOf(buildView(E, 2), 0).handLabel, '对子', '第三方拿到牌型');
  assert.ok(seatOf(buildView(E, 2), 0).cards, '第三方看到牌面');
  assert.equal(canShowHand(E, 0), false, '已亮牌，无需自愿亮牌');
});

test('决胜闷牌赢家已亮牌：全桌可见，无自愿亮牌资格（v5.4.17）', () => {
  const { buildView, canShowHand, viewCanShowHand } = viewHarness();
  const E = engine([
    player('阿稳', [[14, 0], [14, 1], [14, 2]], { seen: true, folded: true }),
    player('闷神', [[2, 1], [8, 1], [13, 1]], { seen: false, potWon: 100 }),
    player('小狐', [[9, 0], [9, 1], [3, 2]], { seen: true }),
  ], {
    winner: 1, winLabel: '决胜比牌 · 金花', wonByFolds: false,
    lastCompare: { a: 1, b: 0, loser: 0, seq: 1, at: Date.now(), cost: 20, final: true },
  });

  assert.equal(canShowHand(E, 1), false, '决胜已亮牌，无需自愿亮牌');
  assert.equal(canShowHand(E, 0), false, '已弃牌的人即使座位位置对也不能亮牌');
  assert.equal(canShowHand(E, 2), false, '不是赢家不能亮牌');
  assert.equal(canShowHand(E, -1), false, '观战者不能亮牌');
  const viewWin = buildView(E, 1);
  assert.equal(viewCanShowHand(viewWin), false, '赢家本端不再出现亮牌钮');
  assert.equal(viewCanShowHand(buildView(E, 2)), false, '第三方不出现亮牌钮');

  const viewBefore = buildView(E, 2);
  assert.ok(seatOf(viewBefore, 1).cards, '决胜亮牌后第三方直接可见');

  E.winnerShown = true;
  const viewAfter = buildView(E, 2);
  assert.ok(seatOf(viewAfter, 1).cards, '亮牌后全桌可见闷牌赢家的牌面');
  assert.equal(seatOf(viewAfter, 1).handLabel, '金花', '亮牌后牌型标签一并公开');
  assert.equal(canShowHand(E, 1), false, '亮过牌后资格关闭（不可重复亮牌）');
  const viewOwn = buildView(E, 1);
  assert.equal(viewCanShowHand(viewOwn), false, '赢家本端亮牌钮随之消失');
});

test('靠弃牌独赢的闷牌赢家：亮牌前第三方与观战仍是牌背（旧口径不退化）', () => {
  const { buildView, canShowHand, viewCanShowHand } = viewHarness();
  const E = engine([
    player('阿稳', [[14, 0], [14, 1], [14, 2]], { seen: true, folded: true, revealedTo: [] }),
    player('闷神', [[2, 1], [8, 1], [13, 1]], { seen: false, potWon: 100 }),
  ], { winner: 1, winLabel: '其他人弃牌', wonByFolds: true });

  assert.equal(canShowHand(E, 1), true, '弃牌独赢的闷牌赢家可亮牌');
  assert.equal(viewCanShowHand(buildView(E, 1)), true);
  const viewC = buildView(E, -1);
  assert.equal(seatOf(viewC, 1).cards, null, '亮牌前观战只有牌背');
  assert.equal(seatOf(viewC, 1).handLabel, '', '亮牌前不给牌型');

  E.winnerShown = true;
  const viewAfter = buildView(E, -1);
  assert.ok(seatOf(viewAfter, 1).cards, '亮牌后观战可见');
});

test('已看牌赢家靠弃牌独赢：亮牌钮保留（旧行为不变），摊牌已看牌者本就公开', () => {
  const { buildView, canShowHand } = viewHarness();
  const foldWin = engine([
    player('阿稳', [[14, 0], [14, 1], [14, 2]], { seen: true, potWon: 100 }),
    player('闷神', [[2, 1], [8, 1], [13, 1]], { seen: true, folded: true }),
  ], { winner: 0, winLabel: '其他人弃牌', wonByFolds: true });
  assert.equal(canShowHand(foldWin, 0), true, '已看牌者弃牌独赢仍可主动秀牌');

  const showdownWin = engine([
    player('阿稳', [[14, 0], [14, 1], [14, 2]], { seen: true, potWon: 100 }),
    player('闷神', [[2, 1], [8, 1], [13, 1]], { seen: true }),
  ], { winner: 0, winLabel: '封顶开牌 · 豹子', wonByFolds: false });
  assert.equal(canShowHand(showdownWin, 0), false, '摊牌已看牌者的牌面本就公开，不再给亮牌钮');
  assert.ok(seatOf(buildView(showdownWin, 2), 0).cards, '摊牌公开已看牌者');
});

test('非决胜比牌口径不变：第三方只见牌背，决胜通道只认本局最后一比', () => {
  const { buildView } = viewHarness();
  const E = engine([
    player('阿稳', [[14, 0], [14, 1], [14, 2]], { seen: true, revealedTo: [1] }),
    player('小狐', [[9, 0], [9, 1], [3, 2]], { seen: true, folded: true, revealedTo: [0] }),
    player('闷神', [[2, 1], [8, 1], [13, 1]], { seen: false }),
  ], {
    winner: -1, phase: 'playing', wonByFolds: false,
    lastCompare: { a: 0, b: 1, loser: 1, seq: 1, at: Date.now(), cost: 20, final: false },
  });

  const viewC = buildView(E, 2);
  assert.equal(seatOf(viewC, 0).cards, null, '非决胜比牌：第三方看不到参战者的牌');
  assert.equal(seatOf(viewC, 1).cards, null, '非决胜比牌：第三方看不到落败者的牌');
  assert.equal(seatOf(viewC, 0).handLabel, '', '非决胜比牌：第三方拿不到牌型');
  assert.ok(seatOf(buildView(E, 0), 1).cards, '参战双方依旧互见');
});
