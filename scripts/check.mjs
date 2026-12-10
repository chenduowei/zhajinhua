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

// 5) 决胜比牌仪式常量
if (/FINAL_COMPARE_HOLD_MS\s*=\s*10000/.test(html)) ok('决胜比牌仪式 FINAL_COMPARE_HOLD_MS=10000');
else bad('FINAL_COMPARE_HOLD_MS 不是 10000（决胜比牌 10 秒）');

// 7) 版本与回归测试
if (/当前版本为 v3\.11(?:[。.]|$)/.test(roadmap)) ok('路线图版本为 v3.11');
else bad('路线图当前版本未同步为 v3.11');
if (readFileSync(new URL('../tests/game-protocol.test.mjs', import.meta.url), 'utf8').includes('node:test')) ok('牌局规则与联机消息自动化测试存在');
else bad('缺少牌局规则与联机消息自动化测试');

// 6) 洗牌使用加密随机源
if (html.includes('crypto.getRandomValues')) ok('洗牌使用 crypto.getRandomValues 加密随机源');
else bad('未发现 crypto.getRandomValues，洗牌随机源可能被降级');

// 8) 引擎核心单测：从 index.html 的 @engine-core-begin / @engine-core-end 标记之间抽纯函数源码，
//    在 vm 沙盒里跑（不加载 DOM、不发网络请求），守住牌型判定与封顶多人开牌的关键规则
const lines = html.split('\n');
const coreBegin = lines.findIndex(l => l.includes('@engine-core-begin'));
const coreEnd = lines.findIndex(l => l.includes('@engine-core-end'));
let engine = null;
let engineChecks = 0;
let engineFails = 0;
if (coreBegin === -1 || coreEnd === -1 || coreEnd <= coreBegin) {
  bad('未找到 @engine-core-begin/@engine-core-end 标记（引擎核心单测缺失）');
} else {
  const coreSource = lines.slice(coreBegin + 1, coreEnd).join('\n');
  const sandbox = {};
  vm.createContext(sandbox);
  try {
    vm.runInContext(`${coreSource}\nglobalThis.engine = { evalHand, compareHands, resolveShowdownWinner };`, sandbox);
    engine = sandbox.engine;
  } catch (e) {
    bad('引擎核心沙盒执行失败：' + (e && e.message ? e.message : e));
  }
}
if (engine) {
  const eq = (actual, expected, label) => {
    engineChecks++;
    const a = JSON.stringify(actual);
    const b = JSON.stringify(expected);
    if (a === b) ok(label);
    else { engineFails++; bad(`${label}：期望 ${b}，实际 ${a}`); }
  };
  const cards = (...pairs) => pairs.map(([r, s]) => ({ r, s }));
  const hand = (h) => h;
  const seat = (name, pairs, patch = {}) => ({ name, active: true, hand: hand(engine.evalHand(cards(...pairs))), ...patch });
  const perms = (arr) => {
    if (arr.length <= 1) return [arr];
    return arr.flatMap((item, i) => perms([...arr.slice(0, i), ...arr.slice(i + 1)]).map((rest) => [item, ...rest]));
  };
  const trips = (r) => cards([r, '♠'], [r, '♥'], [r, '♦']);
  const trips235 = cards(['2', '♠'], ['3', '♥'], ['5', '♦']);
  const straight = (ranks) => cards([ranks[0], '♠'], [ranks[1], '♥'], [ranks[2], '♦']);
  eq(engine.evalHand(trips('A')), { cat: 6, label: '豹子', tie: [14, 14, 14] }, '8.1 豹子 cat=6');
  eq(engine.evalHand(trips('A')).label, '豹子', '8.1 豹子 label');
  eq(engine.evalHand(straight(['K', 'Q', 'J'])), { cat: 3, label: '顺子', tie: [13, 12, 11] }, '8.2 顺子 cat=3（非同花）');
  eq(engine.evalHand(straight(['A', '2', '3'])), { cat: 3, label: '顺子', tie: [3, 2, 1] }, '8.2 A23 是最小顺子（tie=3,2,1）');
  eq(engine.compareHands(hand(engine.evalHand(trips235)), hand(engine.evalHand(trips('K')))), -1, '8.3 235 吃豹子（返回 -1）');
  eq(engine.compareHands(hand(engine.evalHand(trips('K'))), hand(engine.evalHand(trips235))), 1, '8.3 豹子输给 235（反向比较）');
  eq(engine.compareHands(hand(engine.evalHand(trips('K'))), hand(engine.evalHand(trips('K')))), 0, '8.3 同型同点平局');
  const players = [
    seat('A', [['K', '♠'], ['K', '♥'], ['K', '♦']]),
    seat('B', [['Q', '♠'], ['Q', '♥'], ['Q', '♦']]),
    seat('C', [['A', '♠'], ['K', '♥'], ['Q', '♦']]),
    seat('D', [['A', '♠'], ['A', '♥'], ['A', '♦']], { active: false }),
  ];
  const showdownFailures = perms(players)
    .map((order) => engine.resolveShowdownWinner(order))
    .filter((w) => w.index !== 0 || w.label !== 'A');
  if (showdownFailures.length === 0) ok('8.4 封顶多人开牌与座位顺序无关（K 豹子唯一赢家）');
  else bad('8.4 封顶多人开牌：座位顺序改变了赢家（' + showdownFailures.length + ' 种排列异常）');
}
if (engine && engineFails > 0) bad(`引擎核心单测失败 ${engineFails}/${engineChecks} 项`);

// 9) 真单文件离线可用：不得再引用第三方 CDN / 外部字体，PeerJS 必须内联
const externalRefs = [
  ['Google 字体', /fonts\.googleapis\.com/],
  ['Google 字体静态资源', /fonts\.gstatic\.com/],
  ['jsDelivr CDN', /cdn\.jsdelivr\.net/],
  ['unpkg CDN', /unpkg\.com/],
  ['cdnjs CDN', /cdnjs\.cloudflare\.com/],
  ['外部脚本 src', /<script[^>]+src\s*=\s*["']https?:/i],
  ['外部样式 link', /<link[^>]+href\s*=\s*["']https?:/i],
  ['Google 字体 @import', /@import\s+url\(\s*["']?https?:/i],
];
const hitRef = externalRefs.find(([name, pattern]) => pattern.test(html));
if (!hitRef) ok('无第三方外链（纯内联单文件）');
else bad('发现第三方外链：' + hitRef[0]);
if (/window\.Peer\s*=/.test(html)) ok('PeerJS 已内联（window.Peer 存在）');
else bad('未检测到 window.Peer（PeerJS 未内联）');
if (/PeerJS v1\.5\.4/.test(html)) ok('PeerJS v1.5.4 已内联');
else bad('未检测到 PeerJS v1.5.4 内联标记');

if (failed) {
  console.error(`\n检查未通过：${failed} 项`);
  process.exit(1);
}
console.log('\n全部检查通过');
