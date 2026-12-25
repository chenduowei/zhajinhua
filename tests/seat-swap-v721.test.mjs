// v7.2.1 换座三修：回房卡可关闭 / 选座点空白取消 / 发牌承诺随座位迁移。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

// 抽取 remapEngineIndices 真跑：commits/commitSalts 是对象键，须随座位迁移
const start = html.indexOf('function remapEngineIndices(map){');
const end = html.indexOf('\n    function roomSyncAfter(){', start);
assert.ok(start > 0 && end > start, '缺 remapEngineIndices');
function runRemap(map, E, myIdx = 0) {
  const ctx = vm.createContext({ Game: { E, myIdx } });
  vm.runInContext(html.slice(start, end) + '\nthis.remap = remapEngineIndices; this.Game = Game;', ctx);
  ctx.remap(map);
  return ctx.Game;
}
const mkE = () => ({
  dealer: 0, winner: 1, turn: 2, anchor: 3,
  lastCompare: { a: 0, b: 1, loser: 1 },
  commits: { 0: 'c0', 1: 'c1', 2: 'c2', 3: 'c3' },
  commitSalts: { 0: 's0', 1: 's1', 2: 's2', 3: 's3' },
  potResults: [{ winner: 1, winners: [1], shares: [{ index: 1, amount: 10 }] }],
  _awards: [{ index: 1, amount: 10 }],
  joyMoney: { winner: 1, from: [{ index: 0, amount: 5 }] },
  players: [
    { revealedTo: [1], grudge: { 1: 0.6 } },
    { revealedTo: [0], grudge: {} },
    { revealedTo: [], grudge: { 0: 1 } },
    { revealedTo: [], grudge: {} },
  ],
});

test('真人互换座位：承诺对象随座位迁移，不再验算异常', () => {
  const E = mkE();
  runRemap({ 0: 1, 1: 0, 2: 2, 3: 3 }, E, 0);
  assert.equal(E.commits[1], 'c0'); assert.equal(E.commits[0], 'c1');
  assert.equal(E.commitSalts[1], 's0'); assert.equal(E.commitSalts[0], 's1');
  assert.equal(E.dealer, 1); assert.equal(E.winner, 0); assert.equal(E.anchor, 3);
  assert.equal(E.potResults[0].winner, 0); assert.equal(E._awards[0].index, 0);
  assert.equal(E.joyMoney.winner, 0); assert.equal(E.joyMoney.from[0].index, 1);
  assert.deepEqual([...E.players[0].revealedTo], [0]);
  assert.equal(E.players[0].grudge[0], 0.6);
});

test('换到空位（轮转映射）与连续换座：承诺始终跟人走', () => {
  const E = mkE();
  // 0 号移到末尾：0->3,1->0,2->1,3->2
  runRemap({ 0: 3, 1: 0, 2: 1, 3: 2 }, E, 0);
  assert.equal(E.commits[3], 'c0'); assert.equal(E.commits[0], 'c1');
  // 再互换 3<->1
  runRemap({ 0: 0, 1: 3, 2: 2, 3: 1 }, E, 3);
  assert.equal(E.commits[1], 'c0'); assert.equal(E.commitSalts[1], 's0');
  assert.equal(E.commits[3], 'c2');
});

test('回房卡片明确可关闭：hidden 真隐藏 + 显眼关闭钮清入口', () => {
  assert.match(html, /\.room-card\[hidden\]\{ display:none !important; \}/);
  assert.match(html, /\.room-card \.rc-x\{[^}]*width:40px; height:40px/);
  assert.match(html, /rcx\.addEventListener\('click', e=>\{\s*e\.stopPropagation\(\);/); // v7.2.2 起先平滑收起再 clearRoomCard
  assert.match(html, /function clearRoomCard\(\)\{ try\{ localStorage\.removeItem\(ROOM_CARD_KEY\);/);
});

test('选座态点空白处/Esc 取消，座位与菜单不误取消，协议不变', () => {
  assert.match(html, /function cancelSwapMode\(\)\{/);
  assert.match(html, /document\.addEventListener\('pointerdown', e=>\{\s*\n\s*if\(!Game\.swapMode\) return;\s*\n\s*if\(e\.target\.closest\('\.seat, \.seat-chip, #game-menu, #btn-menu, #swap-banner, #btn-swap, \.swap-toggle'\)\) return;\s*\n\s*cancelSwapMode\(\);/);
  assert.match(html, /if\(e\.key==='Escape' && Game\.swapMode\) cancelSwapMode\(\);/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});

test('首页三按钮等宽等高：网格三等分拉伸', () => {
  assert.match(html, /#screen-home \.home-alt-row\{ display:grid; grid-template-columns:repeat\(3,minmax\(0,1fr\)\); align-items:stretch; \}/);
  assert.match(html, /#screen-home \.home-alt-row \.btn\{ width:100%; height:100%; \}/);
});
