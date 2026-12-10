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
else bad('TURN_SECONDS 不是 30（30 秒回合红线）');
if (/\.act-btn\s*\{[^}]*padding:\s*\.36rem/.test(html)) ok('操作按钮小尺寸（.act-btn padding .36rem）');
else bad('.act-btn padding 不是 .36rem（按钮尺寸红线）');

// 3) 无 AI 教练引用
if (!/coach/i.test(html)) ok('无 AI 教练（coach）引用');
else bad('发现 coach 引用（AI 教练红线：已明确移除，不得加回）');

// 5) 决胜比牌常量
if (/FINAL_COMPARE_HOLD_MS\s*=\s*10000/.test(html)) ok('决胜比牌仪式 FINAL_COMPARE_HOLD_MS=10000');
else bad('FINAL_COMPARE_HOLD_MS 不是 10000（决胜比牌 10 秒）');

// 7) 版本与回归测试
if (/当前版本为 v3\.11(?:[。.]|$)/.test(roadmap)) ok('路线图版本为 v3.11');
else bad('路线图当前版本未同步为 v3.11');
if (readFileSync(new URL('../tests/game-protocol.test.mjs', import.meta.url), 'utf8').includes('node:test')) ok('牌局规则与联机消息自动化测试存在');
else bad('缺少牌局规则与联机消息自动化测试');

// 6) 加密洗牌
if (html.includes('crypto.getRandomValues')) ok('洗牌使用 crypto.getRandomValues 加密随机源');
else bad('未发现 crypto.getRandomValues，洗牌随机源可能被降级');

// 8) 引擎核心单测：从 index.html 的 @engine-core-begin / @engine-core-end 标记之间提取游戏核心代码，
//    在 vm 沙盒内执行（不碰 DOM、不发网络请求），它在牌型判定与封顶多人开牌的关键规则上
const lines = html.split('\n');
const coreBegin = lines.findIndex(l => l.includes('@engine-core-begin'));
const coreEnd = lines.findIndex(l => l.includes('@engine-core-end'));
if (coreBegin === -1 || coreEnd === -1 || coreEnd <= coreBegin) {
  bad('未找到 @engine-core-begin/@engine-core-end 标记（引擎核心单测缺失）');
} else {
  const coreSource = lines.slice(coreBegin + 1, coreEnd).join('\n');
  const sandbox = {};
  vm.createContext(sandbox);
  let engine = null;
  try {
    vm.runInContext(`${coreSource}\nglobalThis.engine = { evalHand, compareHands, resolveShowdownWinner };`, sandbox);
    engine = sandbox.engine;
  } catch (e) {
    bad('引擎核心沙盒执行失败：' + (e && e.message ? e.message : e));
  }
  if (engine) {
    const eq = (actual, expected, label) => {
      if (actual === expected) ok(label);
      else bad(`${label}：期望 ${expected}，实际 ${actual}`);
    };
    const cards = (ranks) => ranks.map((rank, i) => ({ rank, suit: '♠♥♦'[i % 3] }));
    const hand = (cat, label, tie) => ({ cat, label, tie, is235: cat === 0 });
    const seat = (label, active, handCards) => ({ seat: 0, active, cards: handCards, hand: handCards ? engine.evalHand(handCards) : null, label });
    const perms = (arr) => {
      if (arr.length <= 1) return [arr];
      const out = [];
      for (let i = 0; i < arr.length; i++) {
        const rest = arr.slice(0, i).concat(arr.slice(i + 1));
        perms(rest).forEach((p) => out.push([arr[i], ...p]));
      }
      return out;
    };
    eq(engine.evalHand(cards(['A', 'A', 'A'])).cat, 6, '8.1 豹子 cat=6');
    eq(engine.evalHand(cards(['A', 'A', 'A'])).label, '豹子', '8.1 豹子 label');
    eq(engine.evalHand(cards(['K', 'Q', 'J'])).cat, 3, '8.2 顺子 cat=3（非同花）');
    eq(engine.evalHand(cards(['A', '2', '3'])).cat, 3, '8.2 A23 是顺子');
    eq(engine.compareHands(hand(0, '散牌', [9, 9, 9]), hand(6, '豹子', [9, 9, 9])), -1, '8.3 235（cat=0）吃豹子');
    eq(engine.compareHands(hand(6, '豹子', [9, 9, 9]), hand(0, '散牌', [9, 9, 9])), 1, '8.3 豹子输给 235（反向比较）');
    eq(engine.compareHands(hand(6, '豹子', [9, 9, 9]), hand(6, '豹子', [9, 9, 9])), 0, '8.3 同型同点平局');
    const survivors = [
      seat('A', true, cards(['K', 'K', 'K'])),
      seat('B', true, cards(['Q', 'Q', 'Q'])),
      seat('C', true, cards(['A', 'K', 'Q'])),
      seat('D', false, cards(['A', 'A', 'A'])),
    ];
    let showdownOk = true;
    perms(survivors).forEach((order) => {
      const winners = engine.resolveShowdownWinner(order);
      if (!winners || winners.length !== 1 || winners[0].label !== 'A') showdownOk = false;
    });
    if (showdownOk) ok('8.4 封顶多人开牌与座位顺序无关（K 豹子唯一赢家）');
    else bad('8.4 封顶多人开牌：座位顺序改变了赢家');
  }
}

// 9) 无第三方外链
const externalRefs = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net', 'unpkg.com', 'cdnjs.cloudflare.com', '<script src="http', '<link href="http'];
const foundRefs = externalRefs.filter((ref) => html.includes(ref));
if (foundRefs.length === 0) ok('无第三方外链（纯内联单文件）');
else bad('发现第三方外链：' + foundRefs.join(', '));
if (/PeerJS 1\.5\.4/.test(html)) ok('PeerJS 1.5.4 已内联（联机可用）');
else bad('未检测到 PeerJS 1.5.4 内联标记');

if (failed) {
  console.error(`\n检查未通过：${failed} 项`);
  process.exit(1);
}
console.log('\n全部检查通过');
