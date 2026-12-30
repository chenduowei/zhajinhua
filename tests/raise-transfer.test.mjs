// v5.6.2 · 注额阶梯加注与房主转让状态校验（纯逻辑单测）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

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
function markedBlock(begin, end) {
  const b = html.indexOf(begin), e = html.indexOf(end);
  assert.notEqual(b, -1); assert.notEqual(e, -1);
  return html.slice(b, e);
}
const FNS = [
  'function normSettings(s)', 'function engLog(E, msg)', 'function createEngine(defs, settings)',
  'function alivePlayers(E)', 'function costOf(E, p)', 'function compareCostOf(E, p, t)',
  'function stakeLevels(ante)', 'function raiseTargets(stake, ante, seen, pot)',
  'function raiseTargetOk(stake, target, ante, seen, chips)', 'function payInto(E, p, amt)',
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
  'function sanitizeTransferState(s)',
];
function harness() {
  // v7.6.0 注释剥离：引擎核心以 evalHand → sha256Hex 现标识符为界（sha256Hex/cardCommit/handNetOf 在 FNS 单独抽）
  const core = markedBlock('function evalHand(cards)', 'function sha256Hex(str)');
  const context = vm.createContext({});
  vm.runInContext(
    `${core}\n` +
    `const ENGINE_PHASE = { IDLE:'idle', PLAYING:'playing', ENDED:'ended' };\n` +
    `const TURN_SECONDS = 30; const turnSecondsFor = E => (E.players.filter(q=>q.inHand&&!q.folded).length===2 || E.stake>=E.settings.ante*8) ? 30 : 20; let handSeq = 0;\n` +
    `const MAX_SEATS = 8;\n` +
    `const AVATAR_COLORS = ['#b3372f','#2471a3','#1e8449','#7d3c98','#ca6f1e','#117a65','#884ea0','#2e4053'];\n` +
    `const ANTE_MIN = 1, ANTE_MAX = 100, BUYIN_MIN = 100, BUYIN_MAX = 10000, BUYIN_OPTIONS = [1000,2000];\n` +
    `const DEFAULT_SETTINGS = { ante:10, maxRounds:10, buyIn:2000 };\n` +
    `const PERSONAS = { steady:{name:'阿稳'}, cannon:{name:'大炮'}, blind:{name:'闷神'}, fox:{name:'小狐'}, rich:{name:'豪哥'} };\n` +
    FNS.map((m) => declaration(html, m)).join('\n') + '\n' +
    `globalThis.api = { normSettings, stakeLevels, raiseTargets, raiseTargetOk, createEngine, startHand, applyAction, pickRaiseTarget, sanitizeTransferState, PERSONAS };`,
    context
  );
  return context.api;
}
const api = harness();
function freshEngine(buyIn = 5000) {
  const E = api.createEngine(
    [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }],
    { ante: 10, maxRounds: 10, buyIn });
  assert.equal(api.startHand(E), true);
  return E;
}

test('注额阶梯：五档翻倍，单注=闷牌价封顶 = 底注 ×16', () => {
  assert.deepEqual([...api.stakeLevels(10)], [10, 20, 40, 80, 160]);
  assert.deepEqual([...api.stakeLevels(7)], [7, 14, 28, 56, 112]);
  assert.equal(api.normSettings({ ante: 10, maxRounds: 10, buyIn: 1000 }).maxStake, 160);
  assert.equal(api.normSettings({ ante: 50, maxRounds: 10, buyIn: 1000 }).maxStake, 800);
});

test('目标档：升一/二/三档+底池参考档，去重且封顶为空', () => {
  assert.deepEqual([...api.raiseTargets(10, 10, true)], [20, 40, 80]);
  assert.deepEqual([...api.raiseTargets(10, 10, false)], [20, 40, 80]);
  assert.deepEqual([...api.raiseTargets(20, 10, true)], [40, 80, 160]);
  assert.deepEqual([...api.raiseTargets(10, 10, true, 640)], [20, 80, 160]); // 底池参考档>=160
  assert.deepEqual([...api.raiseTargets(40, 10, true)], [80, 160]);
  assert.deepEqual([...api.raiseTargets(80, 10, true)], [160]);
  assert.deepEqual([...api.raiseTargets(160, 10, false)], []);
});

test('跳档加注：闷牌付单注价、看牌付双倍，同一组目标', () => {
  const E = freshEngine();
  const seat = E.turn, p = E.players[seat];
  const before = p.chips;
  assert.equal(p.seen, false);
  assert.equal(api.applyAction(E, seat, { type: 'raise', amount: 20 }), null, '闷牌升一档 10→20');
  assert.equal(E.stake, 20);
  assert.equal(before - p.chips, 20, '闷牌者付单注价');
  const seat2 = E.turn, p2 = E.players[seat2];
  p2.seen = true;
  const before2 = p2.chips;
  assert.equal(api.applyAction(E, seat2, { type: 'raise', amount: 80 }), null, '看牌升至封顶档');
  assert.equal(E.stake, 80);
  assert.equal(before2 - p2.chips, 160, '看牌者付双倍');
});

test('非法目标拒绝且注额不动：非阶梯 / 同档 / 向下 / 超封顶', () => {
  const E = freshEngine();
  E.stake = 20;
  const seat = E.turn, p = E.players[seat];
  const before = p.chips;
  for (const amt of [30, 50, 20, 10, 320, 0, -20])
    assert.equal(api.applyAction(E, seat, { type: 'raise', amount: amt }), '加注金额无效', `目标 ${amt} 应拒绝`);
  assert.equal(E.stake, 20);
  assert.equal(p.chips, before, '拒绝不扣筹码');
});

test('封顶后加注拒绝；付不起的目标拒绝且注额不动（闷/看两路）', () => {
  const E = freshEngine();
  E.stake = 160;
  assert.equal(api.applyAction(E, E.turn, { type: 'raise', amount: 160 }), '已达单注上限');
  assert.equal(E.stake, 160);
  const E2 = freshEngine(1000);
  const seat = E2.turn, p = E2.players[seat];
  p.chips = 15;
  assert.equal(api.applyAction(E2, seat, { type: 'raise', amount: 20 }), '筹码不足，无法加注');
  assert.equal(E2.stake, 10, '闷牌付不起：注额不涨');
  p.seen = true; p.chips = 35;
  assert.equal(api.applyAction(E2, seat, { type: 'raise', amount: 20 }), '筹码不足，无法加注');
  assert.equal(E2.stake, 10, '看牌付不起（需 40）：注额不涨');
  p.chips = 45;
  assert.equal(api.applyAction(E2, seat, { type: 'raise', amount: 20 }), null, '付得起的目标可加');
  assert.equal(E2.stake, 20);
});

test('AI 选档恒为合法可付目标档（各单注档位 × 闷/看 × 难度）', () => {
  const per = { raiseJumps: [1, 2, 3] };
  for (const stake of [10, 20, 40, 80]) {
    for (const seen of [false, true]) {
      for (const diff of ['easy', 'normal', 'hard']) {
        const E = freshEngine();
        E.stake = stake;
        const p = E.players[0]; p.seen = seen; p.chips = 200;
        for (let i = 0; i < 100; i++) {
          const t = api.pickRaiseTarget(E, p, per, diff);
          if (!t) continue;
          assert.ok(api.raiseTargetOk(stake, t, 10, seen, p.chips), `stake ${stake} seen ${seen} ${diff} → ${t} 必须合法可付`);
          assert.ok(api.raiseTargets(stake, 10, seen).includes(t), '只能选升一档/升两档/封顶');
        }
      }
    }
  }
  // 简单档 mostly 升一档
  const E = freshEngine();
  const p = E.players[0]; p.chips = 5000;
  let one = 0;
  for (let i = 0; i < 400; i++) if (api.pickRaiseTarget(E, p, per, 'easy') === 20) one++;
  assert.ok(one > 240, `简单档升一档应占多数，实际 ${one}/400`);
});

const CLAIM = 'a'.repeat(32);
function validState() {
  return {
    targetId: 'zjinhua-p2p-v1-1234-g-' + 'b'.repeat(32), claim: CLAIM, pwd: '1234',
    settings: { ante: 20, maxRounds: 15, buyIn: 2000 }, handsPlayed: 7, handSeq: 42,
    roster: [
      { id: 'host', name: '旧房主', color: '#b3372f', isAI: false, persona: null, chips: 1500, totalBuyIn: 2000, rebuyCount: 1, claim: CLAIM, cards: [{ r: 14, s: 0 }] },
      { id: 'zjinhua-p2p-v1-1234-g-' + 'b'.repeat(32), name: '新房主', color: '#2471a3', isAI: false, persona: null, chips: 800, totalBuyIn: 2000, rebuyCount: 0 },
      { id: 'ai-1', name: '大炮', color: null, isAI: true, persona: 'cannon', chips: 2600, totalBuyIn: 2000, rebuyCount: 0 },
    ],
  };
}
test('转让状态校验：合法状态清洗通过且不带牌面', () => {
  const s = api.sanitizeTransferState(validState());
  assert.ok(s);
  assert.equal(s.roster.length, 3);
  assert.equal(s.handsPlayed, 7);
  assert.equal(s.settings.ante, 20);
  assert.equal('cards' in s.roster[0], false, '牌面字段不得带入');
  assert.equal(s.roster[0].claim, CLAIM);
  assert.equal(s.roster[2].persona, 'cannon');
});
test('转让状态校验：畸形状态整体拒绝', () => {
  const bad = (mut) => { const s = validState(); mut(s); return api.sanitizeTransferState(s); };
  assert.equal(bad((s) => { s.roster = s.roster.slice(0, 1); }), null, '人数不足');
  assert.equal(bad((s) => { s.targetId = 'nobody'; }), null, '目标不在名单');
  assert.equal(bad((s) => { s.claim = 'xyz'; }), null, 'claim 格式');
  // 房密码已删：旧 pwd 字段不校验也不带入（守不传播红线）
  assert.equal('pwd' in bad((s) => { s.pwd = '12'; }), false, 'pwd 不得带入转让状态');
  assert.equal(bad((s) => { s.roster[1].chips = -5; })?.roster[1].chips, 0, '负筹码钳制为 0');
  assert.equal(bad((s) => { s.roster[1].chips = 'rich'; }), null, '非数值筹码拒绝');
  assert.equal(bad((s) => { s.roster[1].name = 42; }), null, '非字符串昵称拒绝');
  assert.equal(api.sanitizeTransferState(null), null);
});

test('v6.8.4 闷牌不限圈数：闷到第6圈仍不被强制看牌', () => {
  const E = freshEngine(5000);
  let guard = 0;
  while (E.round < 6 && guard++ < 60) {
    assert.equal(api.applyAction(E, E.turn, { type: 'call' }), null);
  }
  assert.equal(E.round, 6);
  assert.ok(E.players.every((p) => !p.seen), '无人被强制看牌');
});
