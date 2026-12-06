// 炸金花 P2P 联机版 · 自动检查
// 用法：node scripts/check.mjs（在仓库根目录运行，读取 ./index.html）
// 检查：1) 内联脚本语法 2) 质量红线常量 3) 无 AI 教练引用 4) 文件完整性
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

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
if (/TURN_SECONDS\s*=\s*60/.test(html)) ok('回合 TURN_SECONDS=60');
else bad('TURN_SECONDS 不是 60（60 秒回合红线）');
if (/\.act-btn\s*\{[^}]*padding:\s*\.36rem/.test(html)) ok('操作按钮小尺寸（.act-btn padding .36rem）');
else bad('.act-btn padding 不是 .36rem（按钮尺寸红线）');

// 3) 无 AI 教练引用
if (!/coach/i.test(html)) ok('无 AI 教练（coach）引用');
else bad('发现 coach 引用（AI 教练红线：已明确移除，不得加回）');

// 5) 决胜比牌仪式常量
if (/FINAL_COMPARE_HOLD_MS\s*=\s*12000/.test(html)) ok('决胜比牌仪式 FINAL_COMPARE_HOLD_MS=12000');
else bad('FINAL_COMPARE_HOLD_MS 不是 12000（决胜比牌 12 秒）');

// 7) 路线图版本与回归测试
if (/当前版本为 v3\.2(?:[。.]|$)/.test(roadmap)) ok('路线图版本为 v3.2');
else bad('路线图当前版本未同步为 v3.2');
if (readFileSync(new URL('../tests/game-protocol.test.mjs', import.meta.url), 'utf8').includes("node:test")) ok('牌局规则与联机消息自动化测试存在');
else bad('缺少牌局规则与联机消息自动化测试');

// 6) 洗牌使用加密随机源
if (html.includes('crypto.getRandomValues')) ok('洗牌使用 crypto.getRandomValues 加密随机源');
else bad('未发现 crypto.getRandomValues，洗牌随机源可能被降级');

if (failed) { console.error(`\n检查未通过：${failed} 项`); process.exit(1); }
console.log('\n全部检查通过');
