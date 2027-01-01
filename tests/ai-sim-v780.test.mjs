// v7.8.0 AI 人设模拟校准单测：
//   · PERSONAS 校准值（小狐 raiseP 0.12 < 大炮 0.46、豪哥 raiseJumps [2,2,3,3] 更大）与不变的看家人设（ bluffP / compareP / lookP 排序）
//   · scripts/sim-ai.mjs 零第三方依赖，同种子逐手可复现、不同种子结果不同
//   · 真跑快照（2500 手）：零异常、零缺赛、筹码守恒、零和 EV，五人设行为指纹符合 README 人设
//   · CLI --json 可解析、--help 退出 0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import { runSimulation, formatTable, parseSimArgs, PERSONA_ORDER } from '../scripts/sim-ai.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const simSrc = readFileSync(join(root, 'scripts/sim-ai.mjs'), 'utf8');

function personas() {
  const b = html.indexOf('const PERSONAS = {');
  assert.notEqual(b, -1, 'index.html 缺少 PERSONAS');
  const e = html.indexOf('};', b);
  const ctx = vm.createContext({});
  vm.runInContext(html.slice(b, e + 2) + '\nglobalThis.P = PERSONAS;', ctx);
  return ctx.P;
}

test('PERSONAS 校准：小狐加注率低于大炮、豪哥加注跳档更大；人设看家参数不动', () => {
  const P = personas();
  assert.deepEqual(Object.keys(P), PERSONA_ORDER);
  // 校准点（v7.8.0）
  assert.equal(P.fox.raiseP, 0.12, '小狐 raiseP 校准为 0.12（原先 0.20 与大炮加注局几乎打平）');
  assert.deepEqual([...P.rich.raiseJumps], [2, 2, 3, 3], '豪哥加注跳档变大（原先与大众完全相同的 [1,2,2,2]）');
  assert.equal(P.cannon.raiseP, 0.46, '大炮 raiseP 保持 0.46（不动）');
  // 加注倾向顺序：大炮 > 小狐，大炮 > 豪哥；豪哥跳档最大
  assert.ok(P.cannon.raiseP > P.fox.raiseP && P.cannon.raiseP > P.rich.raiseP);
  const jumpMax = (p) => Math.max(...p.raiseJumps);
  const jumpAvg = (p) => p.raiseJumps.reduce((a, b) => a + b, 0) / p.raiseJumps.length;
  assert.ok(jumpAvg(P.rich) > jumpAvg(P.cannon) && jumpAvg(P.rich) > jumpAvg(P.fox), '豪哥跳档均值应为全桌最大');
  assert.equal(jumpMax(P.rich), 3);
  // 看家人设不动：小狐诈唬 / 比牌双第一，闷神最不爱看牌，阿稳最爱看牌
  for (const k of PERSONA_ORDER.filter((x) => x !== 'fox')) {
    assert.ok(P.fox.bluffP > P[k].bluffP, `小狐 bluffP 应全桌第一（对比 ${k}）`);
    assert.ok(P.fox.compareP > P[k].compareP, `小狐 compareP 应全桌第一（对比 ${k}）`);
  }
  for (const k of PERSONA_ORDER.filter((x) => x !== 'blind')) {
    assert.ok(P.blind.lookP < P[k].lookP, `闷神 lookP 应全桌最低（对比 ${k}）`);
  }
  for (const k of PERSONA_ORDER.filter((x) => x !== 'steady')) {
    assert.ok(P.steady.lookP > P[k].lookP, `阿稳 lookP 应全桌最高（对比 ${k}）`);
  }
  assert.deepEqual([...P.steady.raiseJumps], [1, 1, 1, 2]);
  assert.deepEqual([...P.blind.raiseJumps], [1, 1, 2, 1]);
});

test('sim-ai.mjs 零第三方依赖：只 import node: 内置；CLI 选项默认 5 种子 × 10000 手', () => {
  const imports = [...simSrc.matchAll(/^import .* from '([^']+)';/gm)].map((m) => m[1]);
  assert.ok(imports.length > 0);
  for (const mod of imports) assert.ok(mod.startsWith('node:'), `只允许 node: 内置模块，发现 ${mod}`);
  assert.ok(!/\brequire\(/.test(simSrc));
  const d = parseSimArgs([]);
  assert.deepEqual({ hands: d.hands, seeds: d.seeds, seed: d.seed, diff: d.diff }, { hands: 10000, seeds: 5, seed: 20270101, diff: 'normal' });
  assert.equal(d.hands * d.seeds, 50000, '默认 50,000 手');
  assert.throws(() => parseSimArgs(['--diff', 'insane']), /--diff/);
  assert.throws(() => parseSimArgs(['--hands', '0']), /正整数/);
  assert.throws(() => parseSimArgs(['--nope']), /未知参数/);
});

test('确定性：同种子逐手可复现（两次结果完全一致），不同种子结果不同', () => {
  const a = runSimulation({ html, hands: 160, seeds: 1, seed: 4242 });
  const b = runSimulation({ html, hands: 160, seeds: 1, seed: 4242 });
  assert.equal(a.hands, 160);
  assert.deepEqual(a.metrics, b.metrics, '同种子两次模拟应逐项一致');
  assert.deepEqual(a.routes, b.routes);
  const c = runSimulation({ html, hands: 160, seeds: 1, seed: 4243 });
  assert.notDeepEqual(c.metrics.map((m) => m.ev), a.metrics.map((m) => m.ev), '换种子结果应不同');
});

test('模拟零异常：筹码守恒、零缺赛、零非法动作；五人设各 600 手、净 EV 零和', () => {
  const r = runSimulation({ html, hands: 600, seeds: 1, seed: 20270101 });
  assert.deepEqual(r.errors, [], '不应有任何模拟异常：' + r.errors.slice(0, 3).join('；'));
  assert.equal(r.hands, 600);
  assert.equal(r.settings.ante, 10);
  assert.equal(r.settings.buyIn, 2000);
  assert.equal(r.metrics.length, 5);
  for (const m of r.metrics) {
    assert.equal(m.dealt, 600, `${m.key} 应参局每一手`);
    assert.equal(m.raw.missedHands, 0);
    assert.ok(m.actionsPerHand > 0.5, `${m.key} 应有出手`);
  }
  const evSum = r.metrics.reduce((s, m) => s + m.ev, 0);
  assert.ok(Math.abs(evSum) < 0.3, `净 EV 应零和（实际 ${evSum.toFixed(3)}）`);
  assert.ok(r.routes.fold + r.routes.compare + r.routes.showdown === 600, '三种收局方式之和 = 总手数');
  const text = formatTable(r);
  assert.match(text, /600 手/);
  for (const name of ['阿稳', '大炮', '闷神', '小狐', '豪哥']) assert.ok(text.includes(name));
});

test('行为指纹快照（2500 手 · 种子 20270101 · normal）：五位人设各如其人', () => {
  const r = runSimulation({ html, hands: 2500, seeds: 1, seed: 20270101 });
  assert.deepEqual(r.errors, []);
  const M = Object.fromEntries(r.metrics.map((m) => [m.key, m]));
  // 阿稳：最爱看牌、最爱弃牌、加注很少
  assert.ok(M.steady.lookRate > 0.97, `阿稳看牌率应 >97%（${M.steady.lookRate}）`);
  assert.equal(M.steady.foldRate, Math.max(...r.metrics.map((m) => m.foldRate)), '阿稳弃牌率应全桌最高');
  assert.ok(M.steady.raiseRate < 0.1, `阿稳加注局应 <10%（${M.steady.raiseRate}）`);
  // 大炮：加注最勤（校准后应明显高于小狐与豪哥）
  assert.equal(M.cannon.raiseRate, Math.max(...r.metrics.map((m) => m.raiseRate)), '大炮加注局应全桌第一');
  assert.ok(M.cannon.raiseRate > M.fox.raiseRate + 0.02, `大炮加注局应比小狐高 2pp 以上（${M.cannon.raiseRate} vs ${M.fox.raiseRate}）`);
  assert.ok(M.cannon.raiseRate > M.rich.raiseRate + 0.02);
  assert.ok(M.cannon.aggRate > M.fox.aggRate, '大炮激进度应高于小狐（校准前低于）');
  // 闷神：闷牌出手第一、看牌最少、最不爱弃牌
  assert.ok(M.blind.blindRate > 0.7, `闷神闷牌出手应 >70%（${M.blind.blindRate}）`);
  assert.equal(M.blind.blindRate, Math.max(...r.metrics.map((m) => m.blindRate)), '闷神闷牌出手应全桌第一');
  assert.equal(M.blind.foldRate, Math.min(...r.metrics.map((m) => m.foldRate)), '闷神弃牌率应全桌最低');
  // 小狐：主动比牌第一
  assert.equal(M.fox.compareRate, Math.max(...r.metrics.map((m) => m.compareRate)), '小狐主动比牌应全桌第一');
  assert.ok(M.fox.compareRate > M.cannon.compareRate);
  // 豪哥：加注单注最大（大方）、加注频率低于大炮
  assert.equal(M.rich.avgRaiseTo, Math.max(...r.metrics.map((m) => m.avgRaiseTo)), '豪哥均加注应为全桌最高');
  assert.ok(M.rich.avgRaiseTo > M.cannon.avgRaiseTo + 5, `豪哥均加注应明显高于大炮（${M.rich.avgRaiseTo} vs ${M.cannon.avgRaiseTo}）`);
  assert.ok(M.rich.raiseRate < M.cannon.raiseRate);
  // 比牌胜率都高于 50%（主动比牌有选择性）
  for (const m of r.metrics) assert.ok(m.compareWinRate > 0.5, `${m.key} 比牌胜率应 >50%`);
});

function runCli(args) {
  return new Promise((resolve) => {
    execFile(process.execPath, [join(root, 'scripts/sim-ai.mjs'), ...args], { cwd: root, timeout: 20000 }, (err, stdout, stderr) => {
      resolve({ code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, stdout: String(stdout), stderr: String(stderr) });
    });
  });
}

test('CLI：--json 可解析出五个 persona，--help 退出 0', async () => {
  const j = await runCli(['--hands', '80', '--seeds', '1', '--json']);
  assert.equal(j.code, 0, j.stderr);
  const data = JSON.parse(j.stdout);
  assert.equal(data.hands, 80);
  assert.deepEqual(data.metrics.map((m) => m.key), PERSONA_ORDER);
  assert.deepEqual(data.errors, []);
  const h = await runCli(['--help']);
  assert.equal(h.code, 0);
  assert.match(h.stdout, /--hands/);
  assert.match(h.stdout, /--diff/);
});
