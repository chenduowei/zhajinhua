// v5.6.4 AI 结构性决策单测：底池赔率 / 范围胜率 / 防守频率 / 对手建模 / 动作合法性。
// 与 sim 同法抽取 index.html 实际源码在 vm 运行。
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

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
// v7.6.0 注释剥离后 @engine-core 标记已删：引擎核心段改以现代码标识符为界
// （evalHand 起、sha256Hex 前，含 compareHands/pickWinnersAmong/resolveShowdownWinner）。
function engineCore() {
  const b = html.indexOf('function evalHand(cards){');
  const e = html.indexOf('function sha256Hex(str){', b);
  assert.notEqual(b, -1, '源码缺少 function evalHand(cards){');
  assert.notEqual(e, -1, '源码缺少 function sha256Hex(str){');
  return html.slice(b, e);
}

const FNS = [
  'function normSettings(s)', 'function engLog(E, msg)', 'function createEngine(defs, settings)',
  'function alivePlayers(E)', 'function costOf(E, p)', 'function compareCostOf(E, p, t)', 'function stakeLevels(ante)',
  'function raiseTargets(stake, ante, seen, pot)', 'function raiseTargetOk(stake, target, ante, seen, chips)',
  'function payInto(E, p, amt)', 'function rebuyChips(E, idx, units)',
  'function settleShowdown(E, prefix)', 'function startHand(E)',
  'function endHand(E, winnerIdx, label)', 'function nextTurn(E)',
  'function applyAction(E, actorIdx, act)', 'function evalHand(cards)',
  'function compareHands(a, b)', 'function handStrength(cards)',
  'function pickRaiseTarget(E, p, per, diff)', 'function mcEquity(E, p, trials)',
  'function aiPotOdds(E, p)', 'function aiRangeEquity(q, seenOpp, blindOpp, diff)',
  'function aiDefenseP(diff, per, potRatio)', 'function aiOpponentModel(E, diff)',
  'function aiDecide(E, idx, diff)', 'function aiWantsRebuy(E, p, per)',
  'function aiDecideCore(E, idx, p, per, diff)',
  'function shuffleDeck(deck)', 'function randBelow(n)',
  // startHand/endHand 现依赖：发牌承诺（sha256Hex 在引擎段边界之后，单独抽）+ 喜钱净额
  'function sha256Hex(str)', 'function cardCommit(salt, cards)', 'function handNetOf(p)',
  'function rebuyGuard(E, p, kind)',
];
const personasSrc = declaration('const PERSONAS = {');

function harness() {
  const context = vm.createContext({});
  vm.runInContext(
    engineCore() + '\n' +
    `const ENGINE_PHASE = { IDLE:'idle', PLAYING:'playing', ENDED:'ended' };\n` +
    `const TURN_SECONDS = 30; const turnSecondsFor = E => (E.players.filter(q=>q.inHand&&!q.folded).length===2 || E.stake>=E.settings.ante*8) ? 30 : 20; let handSeq = 0;\n` +
    `const AVATAR_COLORS = ['#a','#b','#c','#d','#e','#f'];\n` +
    `const ANTE_MIN = 1, ANTE_MAX = 100, BUYIN_MIN = 100, BUYIN_MAX = 10000, BUYIN_OPTIONS = [500,1000,2000];\n` +
    `const DEFAULT_SETTINGS = { ante:10, maxRounds:10, buyIn:2000, joyMoney:true, duelDouble:false };\n` +
    personasSrc + ';\n' +
    FNS.map(declaration).join('\n') + '\n' +
    `globalThis.api = { createEngine, startHand, applyAction, aiDecide, aiPotOdds,
       aiRangeEquity, aiDefenseP, aiOpponentModel, PERSONAS };`,
    context
  );
  return context.api;
}
const api = harness();

function table(diff) {
  const keys = Object.keys(api.PERSONAS);
  const E = api.createEngine(
    keys.concat('steady').map((k, i) => ({ id: 's' + i, name: k, isAI: true, persona: k })),
    { ante: 10, maxRounds: 10, buyIn: 1000 });
  assert.equal(api.startHand(E), true);
  return E;
}

test('底池赔率：跟注价/(底池+跟注价)，闷牌半价', () => {
  const E = table();
  const p = E.players[0];
  E.pot = 180; E.stake = 10; p.seen = false;
  assert.ok(Math.abs(api.aiPotOdds(E, p) - 10 / 190) < 1e-9);
  p.seen = true;
  assert.ok(Math.abs(api.aiPotOdds(E, p) - 20 / 200) < 1e-9);
  E.stake = 80;
  assert.ok(api.aiPotOdds(E, p) > 0.45, '高注额小底池赔率应很差');
});

test('范围胜率：对手越多越低，看牌对手折扣大于闷牌，困难折扣更小（v7.5 AI 重校准）', () => {
  const q = 0.85;
  assert.ok(api.aiRangeEquity(q, 0, 1, 'hard') > api.aiRangeEquity(q, 1, 0, 'hard'));
  assert.ok(api.aiRangeEquity(q, 2, 0, 'hard') < api.aiRangeEquity(q, 1, 0, 'hard'));
  assert.ok(api.aiRangeEquity(q, 3, 2, 'hard') < 0.35);
  assert.ok(api.aiRangeEquity(0.99, 5, 0, 'hard') > 0.4, '坚果多路仍占优');
  // 现值：hard seenAdj=0.10 < normal 0.11、blindAdj 0.02 < 0.03，困难估得更高（少打折）
  assert.ok(api.aiRangeEquity(q, 1, 0, 'hard') > api.aiRangeEquity(q, 1, 0, 'normal'));
  assert.ok(api.aiRangeEquity(q, 0, 1, 'hard') > api.aiRangeEquity(q, 0, 1, 'normal'));
});

test('防守频率：困难>正常，底池越大守得越多，恒在 [0.05,0.85]', () => {
  const per = api.PERSONAS.steady;
  assert.ok(api.aiDefenseP('hard', per, 4) > api.aiDefenseP('normal', per, 4));
  assert.ok(api.aiDefenseP('hard', per, 8) > api.aiDefenseP('hard', per, 1));
  for (const d of ['easy', 'normal', 'hard'])
    for (const r of [0.2, 1, 3, 10, 50]) {
      const v = api.aiDefenseP(d, api.PERSONAS.rich, r);
      assert.ok(v >= 0.05 && v <= 0.85, `${d}/${r}=${v}`);
    }
});

test('对手建模：样本不足不调整；爱弃多诈唬，跟注站停诈唬，正常为轻量版', () => {
  const E = table();
  assert.deepEqual({ ...api.aiOpponentModel(E, 'hard') },
    { modelAdj: 0, bluffBoost: 0, callStation: false, foldy: false });
  E.humanStats = { actions: 40, raises: 4, compares: 2, foldsToRaise: 9, facedRaise: 10 };
  const foldy = api.aiOpponentModel(E, 'hard');
  assert.equal(foldy.foldy, true);
  assert.ok(foldy.bluffBoost > 0);
  assert.ok(api.aiOpponentModel(E, 'normal').bluffBoost < foldy.bluffBoost);
  E.humanStats = { actions: 40, raises: 4, compares: 2, foldsToRaise: 0, facedRaise: 10 };
  const station = api.aiOpponentModel(E, 'hard');
  assert.equal(station.callStation, true);
  assert.ok(station.bluffBoost < 0);
});

test('AI 动作恒合法：三档难度各跑完整对局无引擎拒绝', () => {
  for (const diff of ['easy', 'normal', 'hard']) {
    const E = table();
    let guard = 0;
    while (E.phase === 'playing' && guard++ < 500) {
      const idx = E.turn;
      const act = api.aiDecide(E, idx, diff);
      assert.equal(api.applyAction(E, idx, act), null, `${diff} 非法动作 ${JSON.stringify(act)}`);
    }
    assert.equal(E.phase, 'ended');
  }
});

test('强牌不弃、弱牌面对高注额弃：困难/正常 seen 决策方向正确', () => {
  for (const diff of ['normal', 'hard']) {
    let strongFolds = 0, weakCalls = 0;
    for (let i = 0; i < 60; i++) {
      const E = table();
      const idx = E.turn, p = E.players[idx];
      p.seen = true; E.round = 3; E.stake = 40; E.pot = 400;
      p.cards = [{ r: 14, s: 0 }, { r: 14, s: 1 }, { r: 14, s: 2 }]; // 豹子 A
      if (api.aiDecide(E, idx, diff).type === 'fold') strongFolds++;
      p.cards = [{ r: 2, s: 0 }, { r: 3, s: 1 }, { r: 5, s: 2 }]; // 235 异色散牌
      E.stake = 160; E.pot = 300;
      const act = api.aiDecide(E, idx, diff);
      if (act.type === 'call') weakCalls++;
    }
    assert.equal(strongFolds, 0, `${diff} 豹子不应弃牌`);
    assert.ok(weakCalls <= 6, `${diff} 弱牌高注额跟注过多 ${weakCalls}/60`);
  }
});

test('v6.8.6 回归：首圈AI恒不比牌（诈唬路径漏网修复），全难度全人数多随机种子动作恒合法', () => {
  // 定向复现旧漏网：看牌弱牌+底池够大+多闷牌对手，旧诈唬分支首圈会 compare
  for (const diff of ['easy', 'normal', 'hard']) {
    for (let i = 0; i < 300; i++) {
      const E = table();
      const idx = E.turn, p = E.players[idx];
      p.seen = true; E.round = 1; E.stake = 10; E.pot = 200;
      p.cards = [{ r: 2, s: 0 }, { r: 5, s: 1 }, { r: 9, s: 2 }]; // 弱散牌
      E.players.forEach((q, j) => { if (j !== idx) { q.seen = false; q.folded = false; q.inHand = true; } });
      const act = api.aiDecide(E, idx, diff);
      assert.notEqual(act.type, 'compare', `${diff} 首圈不得比牌 ${JSON.stringify(act)}`);
    }
  }
  // 全人数完整对局多轮：引擎恒不拒绝
  const keys = Object.keys(api.PERSONAS);
  for (const diff of ['easy', 'normal', 'hard']) {
    for (let n = 2; n <= 8; n++) {
      for (let g = 0; g < 12; g++) {
        const E = api.createEngine(
          Array.from({ length: n }, (_, i) => ({ id: 's' + i, name: 'p' + i, isAI: true, persona: keys[i % keys.length] })),
          { ante: 10, maxRounds: 10, buyIn: 2000 });
        assert.equal(api.startHand(E), true);
        let guard = 0;
        while (E.phase === 'playing' && guard++ < 600) {
          const idx = E.turn;
          const act = api.aiDecide(E, idx, diff);
          if (E.round < 2) assert.notEqual(act.type, 'compare', `${diff}/${n}人 首圈比牌`);
          assert.equal(api.applyAction(E, idx, act), null, `${diff}/${n}人 非法动作 ${JSON.stringify(act)} round=${E.round}`);
        }
        assert.equal(E.phase, 'ended');
      }
    }
  }
});
