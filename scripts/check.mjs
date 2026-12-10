// 炸金花 P2P 联机版 · 自动检查
// 用法：node scripts/check.mjs（在仓库根目录运行，读取 ./index.html）
// 检查：1) 内联脚本语法 2) 质量红线常量 3) 无 AI 教练引用 4) 文件完整性
//       5) 决胜比牌常量 6) 加密洗牌 7) 版本与回归测试 8) 引擎核心单测（vm 沙盒） 9) 无第三方外链
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

let failed = 0;
const ok = (msg) => console.log('✓ ' + msg);
const bad = (msg) => { failed++; console.error('✗ ' + msg); };

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const roadmap = readFileSync(new URL('../ROADMAP.md', import.meta.url), 'utf8');

// 4) 文件完整性
if (html.length > 100000) ok(`index.html 完整（${html.length} 字节）`);
else bad(`index.html 过小（${html.length} 字节），疑似不完整`);

// 1) 内联脚本语法：抽取无 src 的 <script> 段逐段 node --check
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => s.trim());
if (scripts.length === 0) bad('未找到内联脚本');
const dir = mkdtempSync(join(tmpdir(), 'zjh-check-'));
scripts.forEach((code, i) => {
  const f = join(dir, `inline-${i}.js`);
  writeFileSync(f, code);
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); ok(`内联脚本 #${i + 1} 语法通过`); }
  catch (e) { bad(`内联脚本 #${i + 1} 语法错误：${e.stderr?.toString().split('\n')[0] || e.message}`); }
});

// 2) 质量红线常量
if (/COMPARE_HOLD_MS\s*=\s*9000/.test(html)) ok('比牌仪式 COMPARE_HOLD_MS=9000');
else bad('COMPARE_HOLD_MS 不是 9000（比牌 9 秒红线）');
if (/TURN_SECONDS\s*=\s*30/.test(html)) ok('回合 TURN_SECONDS=30');
else bad('TURN_SECONDS 不是 30（30 秒自动红线）');
if (/\.act-btn\s*{[^}]*padding\s*:\s*\.36rem/.test(html)) ok('操作按钮小尺寸（.act-btn padding .36rem）');
else bad('.act-btn padding 不是 .36rem（按钮尺寸红线）');

// 3) 无 AI 教练引用
if (!/coach/i.test(html)) ok('无 AI 教练（coach）引用');
else bad('发现 coach 引用（AI 教练红线：已明确移除，不得加回）');

// 5) 决胜比牌常量
if (/FINAL_COMPARE_HOLD_MS\s*=\s*10000/.test(html)) ok('决胜比牌 FINAL_COMPARE_HOLD_MS=10000');
else bad('FINAL_COMPARE_HOLD_MS 不是 10000（决胜比牌 10 秒红线）');

// 7) 版本与回归测试
if (/当前版本为 v3\.11(?:[。.]|$)/.test(roadmap)) ok('路线图版本为 v3.11');
else bad('路线图当前版本未同步为 v3.11');
if (readFileSync(new URL('../tests/game-protocol.test.mjs', import.meta.url), 'utf8').includes('node:test')) ok('牌局规则与联机消息回归测试存在');
else bad('牌局规则与联机消息回归测试缺失');

// 6) 加密洗牌
if (/\bcrypto\.getRandomValues\b/.test(html)) ok('洗牌使用 crypto.getRandomValues 加密随机源');
else bad('未检测到 crypto.getRandomValues，洗牌可能使用弱随机源');

// 8) 引擎核心单测：从 index.html 的 @engine-core-begin / @engine-core-end 标记之间提取游戏核心代码，
//    在 vm 沙盒内执行（不碰 DOM、不发网络请求），它在牌型判定与封顶多人开牌的关键规则上
const lines = html.split('\n');
const coreBegin = lines.findIndex(l => l.includes('@engine-core-begin'));
const coreEnd = lines.findIndex(l => l.includes('@engine-core-end'));
if (coreBegin === -1 || coreEnd === -1 || coreEnd <= coreBegin) {
  bad('未找到 @engine-core-begin/@engine-core-end 标记（引擎核心单测缺失）');
} else {
  const code = lines.slice(coreBegin + 1, coreEnd).join('\n');
  const mockRandom = () => 0.5;
  const sandbox = { console, globalThis: {}, crypto: { getRandomValues(arr) { arr.fill(0); return arr; } } };
  sandbox.window = sandbox;
  sandbox.Math = Math;
  sandbox.Math.random = mockRandom;
  vm.createContext(sandbox);
  try {
    vm.runInContext(code, sandbox, { filename: 'engine-core.js' });
  } catch (e) {
    bad('引擎核心在 vm 沙盒内加载失败：' + e.message);
  }
  const engine = sandbox.__engine;
  if (!engine) bad('引擎核心未导出 __engine（vm 沙盒内）');
  else {
    const t = (name, fn) => { try { fn(); ok(name); } catch (e) { bad(name + '：' + e.message); } };
    const assertEq = (a, b, m) => { if (a !== b) throw new Error(`${m}：期望 ${b}，实际 ${a}`); };
    const mk = (r, s) => ({ r, s });
    t('牌型：豹子 > 顺金 > 金花 > 顺子 > 对子 > 散牌', () => {
      const ranks = [
        engine.evalHand([mk('K', '♠'), mk('K', '♥'), mk('K', '♦')]).rank,
        engine.evalHand([mk('Q', '♠'), mk('J', '♠'), mk('10', '♠')]).rank,
        engine.evalHand([mk('K', '♠'), mk('9', '♠'), mk('5', '♠')]).rank,
        engine.evalHand([mk('Q', '♠'), mk('J', '♥'), mk('10', '♦')]).rank,
        engine.evalHand([mk('K', '♠'), mk('K', '♥'), mk('5', '♦')]).rank,
        engine.evalHand([mk('K', '♠'), mk('9', '♥'), mk('5', '♦')]).rank,
      ];
      assertEq(ranks.join(','), '6,5,4,3,2,1', '牌型分级');
    });
    t('牌型：A23 是最小顺子（QKA 最大）', () => {
      const a23 = engine.evalHand([mk('A', '♠'), mk('2', '♥'), mk('3', '♦')]);
      const qka = engine.evalHand([mk('Q', '♠'), mk('K', '♥'), mk('A', '♦')]);
      assertEq(a23.rank, 3, 'A23 应为顺子');
      if (!(qka.rank === a23.rank && engine.compareHands(qka, a23) > 0)) throw new Error('QKA 应大于 A23');
    });
    t('牌型：235 吃豹子', () => {
      const s235 = engine.evalHand([mk('2', '♠'), mk('3', '♥'), mk('5', '♦')]);
      const baozi = engine.evalHand([mk('K', '♠'), mk('K', '♥'), mk('K', '♦')]);
      if (engine.compareHands(s235, baozi) <= 0) throw new Error('235 应大于豹子');
    });
    t('牌型：同型同点数对子比第三张踢脚', () => {
      const a = engine.evalHand([mk('K', '♠'), mk('K', '♥'), mk('9', '♦')]);
      const b = engine.evalHand([mk('K', '♠'), mk('K', '♦'), mk('8', '♥')]);
      if (engine.compareHands(a, b) <= 0) throw new Error('K K 9 应大于 K K 8');
    });
    t('开牌：封顶 3 圈内多人未弃牌，轮到开牌者开牌', () => {
      if (typeof engine.simulateRounds !== 'function') throw new Error('缺少 simulateRounds');
      const result = engine.simulateRounds(4, 3);
      assertEq(result.turns, 3, '封顶 3 圈内应恰好完成 3 个回合');
      assertEq(result.canShowdown, true, '3 圈后应允许开牌');
    });
    t('开牌：无论玩家座位顺序如何，封顶 3 圈内均可开牌', () => {
      if (typeof engine.simulateRounds !== 'function') throw new Error('缺少 simulateRounds');
      const results = [0, 1, 2, 3].map(start => engine.simulateRounds(4, 3, start));
      results.forEach((r, i) => {
        if (!r.canShowdown) throw new Error(`起始座位 ${i} 时封顶 3 圈后不可开牌`);
      });
    });
  }
}

// 9) 无第三方外链
if (!/(?:https?:)?\/\/(?!chenduowei\.github\.io|github\.com)/.test(html.replace(/https:\/\/github\.com\/chenduowei\/zhajinhua/g, ''))) ok('无第三方外链（纯内联单文件）');
else bad('发现第三方外链（单文件离线红线）');

console.log(failed === 0 ? '全部检查通过 ✓' : `检查未通过：${failed} 项失败`);
process.exit(failed === 0 ? 0 : 1);
