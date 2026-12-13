// 炸金花 P2P 联机版 · 自动检查
// 用法：node scripts/check.mjs（在仓库根目录运行，读取 ./index.html）
// 检查：1) 内联脚本语法 2) 质量红线常量 3) 无 AI 教练引用 4) 文件完整性
// 5) 比牌桌内对决仪式 6) 加密洗牌 7) 版本与回归测试 8) 引擎核心单测（vm 沙盒） 9) 无第三方外链
// 10) 边池与闷牌状态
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
if (!/COMPARE_HOLD_MS/.test(html)) ok('旧比牌常量 COMPARE_HOLD_MS 已删除（桌内对决取代 9 秒横幅仪式）');
else bad('COMPARE_HOLD_MS 仍存在（v4.0 已删除旧 9 秒仪式常量）');
if (/TURN_SECONDS\s*=\s*30/.test(html)) ok('回合 TURN_SECONDS=30');
else bad('TURN_SECONDS 不是 30（30 秒回合红线）');
if (/\.act-btn\s*\{[^}]*height:\s*44px/.test(html)) ok('操作按钮 44px 等高（.act-btn height 44px）');
else bad('.act-btn 不是 44px 等高（按钮尺寸红线）');

// 3) 无 AI 教练引用
if (!/coach/i.test(html)) ok('无 AI 教练（coach）引用');
else bad('发现 coach 引用（AI 教练红线：已明确移除，不得加回）');

// 5) 比牌桌内对决仪式：旧 9 秒/10 秒常量已删除，时序由 duelProfile 分档
if (!/FINAL_COMPARE_HOLD_MS/.test(html)) ok('旧决胜常量 FINAL_COMPARE_HOLD_MS 已删除（决胜对决约 6.5 秒由 duelProfile 分档）');
else bad('FINAL_COMPARE_HOLD_MS 仍存在（v4.0 已删除旧 10 秒仪式常量）');

// 7) 路线图版本与回归测试
if (/当前版本为 v4\.0\.3(?:[。.]|$)/.test(roadmap)) ok('路线图版本为 v4.0.3');
else bad('路线图当前版本未同步为 v4.0.3');
if (readFileSync(new URL('../tests/game-protocol.test.mjs', import.meta.url), 'utf8').includes('node:test')) ok('牌局规则与联机消息自动化测试存在');
else bad('缺少牌局规则与联机消息自动化测试');

// 6) 洗牌使用加密随机源
if (html.includes('crypto.getRandomValues')) ok('洗牌使用 crypto.getRandomValues 加密随机源');
else bad('未发现 crypto.getRandomValues，洗牌随机源可能被降级');

// 8) 引擎核心单测：从 index.html 的 @engine-core-begin / @engine-core-end 标记之间抽纯函数源码，
// 在 vm 沙盒里跑（不加载 DOM、不发网络请求），守住牌型判定与封顶多人开牌的关键规则
const lines = html.split('\n');
const coreBegin = lines.findIndex(l => l.includes('@engine-core-begin'));
const coreEnd = lines.findIndex(l => l.includes('@engine-core-end'));
let engine = null;
if (coreBegin === -1 || coreEnd === -1 || coreEnd <= coreBegin) {
  bad('未找到引擎核心标记段（@engine-core-begin / @engine-core-end）');
} else {
  const coreSource = lines.slice(coreBegin + 1, coreEnd).join('\n');
  const sandbox = vm.createContext({});
  try{
    vm.runInContext(`${coreSource}\nglobalThis.engine = { evalHand, compareHands, resolveShowdownWinner };`, sandbox);
    engine = sandbox.engine;
  }catch(e){
    bad('引擎核心沙盒执行失败：' + (e && e.message ? e.message : e));
  }
}
if (engine){
  let engineChecks = 0, engineFails = 0;
  const eq = (actual, expected, what) => {
    engineChecks++;
    if (actual === expected) return true;
    engineFails++;
    console.error(`  ✗ ${what}：期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}`);
    return false;
  };
  const cards = (...pairs) => pairs.map(([r, s]) => ({ r, s }));
  const hand = (...pairs) => engine.evalHand(cards(...pairs));
  const seat = (name, pairs, patch) => Object.assign({ name, cards: cards(...pairs), inHand: true, folded: false }, patch || {});
  // 座位顺序无关的排列枚举
  const perms = (arr) => arr.length <= 1 ? [arr] : arr.flatMap((x, i) => perms([...arr.slice(0, i), ...arr.slice(i + 1)]).map(p => [x, ...p]));

  // 8.1 牌型分级：豹子（6）> 顺金（5）> 金花（4）> 顺子（3）> 对子（2）> 散牌（1）
  const trips = hand([7, 0], [7, 1], [7, 2]);
  const straightFlush = hand([12, 2], [13, 2], [14, 2]);
  const flush = hand([2, 1], [8, 1], [13, 1]);
  const straight = hand([4, 0], [5, 1], [6, 2]);
  const pair = hand([9, 0], [9, 1], [3, 2]);
  const high = hand([14, 0], [9, 1], [4, 2]);
  eq(trips.cat, 6, '豹子 cat 应为 6');
  eq(trips.label, '豹子', '豹子标签');
  eq(straightFlush.cat, 5, '顺金 cat 应为 5');
  eq(straightFlush.label, '顺金', '顺金标签');
  eq(flush.cat, 4, '金花 cat 应为 4');
  eq(flush.label, '金花', '金花标签');
  eq(straight.cat, 3, '顺子 cat 应为 3');
  eq(straight.label, '顺子', '顺子标签');
  eq(pair.cat, 2, '对子 cat 应为 2');
  eq(pair.label, '对子', '对子标签');
  eq(high.cat, 1, '散牌 cat 应为 1');
  eq(high.label, '散牌', '散牌标签');
  eq(engine.compareHands(trips, straightFlush), 1, '豹子 > 顺金');
  eq(engine.compareHands(straightFlush, flush), 1, '顺金 > 金花');
  eq(engine.compareHands(flush, straight), 1, '金花 > 顺子');
  eq(engine.compareHands(straight, pair), 1, '顺子 > 对子');
  eq(engine.compareHands(pair, high), 1, '对子 > 散牌');

  // 8.2 A23 是最小顺子（tie=3,2,1），QKA 是最大顺子
  const a23 = hand([14, 0], [2, 1], [3, 2]);
  const s234 = hand([2, 0], [3, 1], [4, 2]);
  const qka = hand([12, 0], [13, 1], [14, 2]);
  eq(a23.label, '顺子', 'A23 判定为顺子');
  eq(engine.compareHands(a23, s234), -1, 'A23 < 234（最小顺子）');
  eq(qka.tie[0], 14, 'QKA 顺子高点为 A');
  eq(engine.compareHands(qka, s234), 1, 'QKA > 234（最大顺子）');
  eq(engine.compareHands(qka, a23), 1, 'QKA > A23');

  // 8.3 235 吃豹子（单向）
  const s235 = hand([2, 0], [3, 1], [5, 2]);
  eq(s235.is235, true, '杂牌 235 标记 is235');
  eq(engine.compareHands(s235, trips), 1, '235 > 豹子');
  eq(engine.compareHands(s235, flush), -1, '235 < 金花');
  eq(engine.compareHands(s235, straight), -1, '235 < 顺子');
  eq(engine.compareHands(s235, pair), -1, '235 < 对子');
  eq(hand([2, 0], [3, 0], [5, 0]).is235, false, '同花 235 不是特殊 235');
  eq(engine.compareHands(hand([2, 0], [3, 0], [5, 0]), trips), -1, '同花 235 不吃豹子');

  // 8.4 封顶多人开牌：座位顺序无关（235 大于豹子大于金花）
  const seatF = seat('金花', [[2, 1], [8, 1], [13, 1]]);
  const seatT = seat('豹子', [[4, 0], [4, 1], [4, 2]]);
  const seatS = seat('235', [[2, 0], [3, 1], [5, 2]]);
  const table = [seatF, seatT, seatS];
  perms(table).forEach((order, i) => {
    const r = engine.resolveShowdownWinner(order);
    eq(order[r.index] && order[r.index].name, '235', `封顶开牌第 ${i + 1} 种座位序：235 胜出`);
    eq(r.label, '235 吃豹子', `封顶开牌第 ${i + 1} 种座位序：胜出牌型标注`);
  });

  // 只有豹子与 235：235 胜
  eq((() => { const t = [seatT, seatS]; const r = engine.resolveShowdownWinner(t); return t[r.index].name; })(), '235', '只有豹子与 235：235 胜');

  // 没有豹子：235 就是普通散牌，金花最大
  eq((() => { const t = [seatS, seatF]; const r = engine.resolveShowdownWinner(t); return t[r.index].name; })(), '金花', '没有豹子：235 是普通散牌，金花最大');

  // 常规比大小：豹子最大
  eq((() => { const t = [seatF, seatT]; const r = engine.resolveShowdownWinner(t); return t[r.index].name; })(), '豹子', '常规比大小：豹子 > 金花');

  // 已弃牌 / 未参局玩家不参与判定
  eq((() => {
    const t = [seat('弃牌235', [[2, 0], [3, 1], [5, 2]], { folded: true }), seatT];
    const r = engine.resolveShowdownWinner(t);
    return t[r.index].name;
  })(), '豹子', '弃牌玩家不参与封顶判定');
  eq(engine.resolveShowdownWinner([]).index, -1, '无人可判返回 -1');
  eq(engine.resolveShowdownWinner([seat('旁观', [], { inHand: false })]).index, -1, '未参局玩家返回 -1');

  if (!engineFails) ok(`引擎核心单测通过（${engineChecks} 项断言：牌型分级 / A23 / 235 / 封顶座位序无关）`);
  else bad(`引擎核心单测失败 ${engineFails} 项（共 ${engineChecks} 项断言）`);

}

// 9) 真单文件离线可用：不得再引用第三方 CDN / 外部字体，PeerJS 必须内联
const externalRefs = [
  ['fonts.googleapis.com', /fonts\.googleapis\.com/i],
  ['fonts.gstatic.com', /fonts\.gstatic\.com/i],
  ['cdn.jsdelivr.net', /cdn\.jsdelivr\.net/i],
  ['unpkg.com', /unpkg\.com/i],
  ['cdnjs.cloudflare.com', /cdnjs\.cloudflare\.com/i],
  ['外链脚本 <script src="http…">', /<script[^>]+\bsrc\s*=\s*["']https?:/i],
  ['外链样式 <link href="http…">', /<link[^>]+\bhref\s*=\s*["']https?:/i],
];
const hitRef = externalRefs.find(([, re]) => re.test(html));
if (!hitRef) ok('无第三方 CDN / 外部字体外链（双击 index.html 即可离线打开）');
else bad(`发现第三方外链：${hitRef[0]}（单文件离线红线）`);
if (/window\.Peer\s*=/.test(html) && /PeerJS v1\.5\.4/.test(html)) ok('PeerJS 1.5.4 已内联（联机不再依赖 CDN）');
else bad('未发现内联 PeerJS 1.5.4（联机组件缺失，离线会开不了房）');

// 10) 边池与闷牌状态：v4.0 新增——按累计投入分池；比牌揭示不写 seen
if (/function computePots\(players\)/.test(html)) ok('边池 computePots 已定义（按累计投入分池）');
else bad('未发现 computePots（边池分层缺失）');
if (/function duelProfile\(party, fin\)/.test(html)
  && ['settle:6500', 'settle:4000', 'settle:3500', 'settle:2200'].every(v => html.includes(v)))
  ok('比牌仪式 duelProfile 四档总时长齐全（参战 4000/6500、旁观 2200/3500）');
else bad('duelProfile 四档总时长缺失（参战 4000/6500、旁观 2200/3500）');
const seenWrites = (html.match(/\.seen\s*=\s*true/g) || []).length;
if (seenWrites === 1) ok('seen 只由自愿看牌写入一处（p.seen = true 仅 1 处，比牌揭示不写 seen）');
else bad(`p.seen = true 出现 ${seenWrites} 处（应仅自愿看牌一处）`);

// 11) v4.0.1 修复：闷牌隐私遮蔽、结算摊牌、首页收尾
if (/maskSeat/.test(html)) ok('闷牌比牌遮蔽 maskSeat 已定义（幽灵手牌/座位翻牌/判定/记录不泄本人闷牌）');
else bad('未发现 maskSeat（闷牌被比牌仍会向本人泄牌）');
if (/ownWinHidden/.test(html)) ok('闷牌独赢标签遮蔽 ownWinHidden 已定义（未亮牌不挂本人牌型标签）');
else bad('未发现 ownWinHidden（闷牌独赢未亮牌仍会显示牌型）');
if (/return !\(p && p\.cards\)/.test(html)) ok('结算摊牌遮蔽门双向判定（公开才摊开、未公开一律遮蔽）');
else bad('结算摊牌遮蔽门未收紧（seatFaceBlocked ended 分支应为 return !(p && p.cards)）');
if (!/进入游戏/.test(html)) ok('身份按钮「进入游戏」文案已删除（第一次与修改均显示「保存」）');
else bad('仍有「进入游戏」文案残留（身份按钮应统一为「保存」）');
if (!/轻点手牌即可看牌/.test(html) && !/look-hint/.test(html)) ok('「轻点手牌即可看牌」提示已删除（look-hint 零残留）');
else bad('「轻点手牌即可看牌」提示仍存在（v4.0.1 已删除）');
if (/app-version">v4\.0\.3</.test(html)) ok('首页版本号为 v4.0.3');
else bad('首页版本号不是 v4.0.3');

// 12) v4.0.2 修复：闷牌座位亮牌、下注图标删除
if (/const mySeatConfirm = !![\s\S]{0,200}?\(\(myP0 && myP0\.seen\) \|\| srMine\.final\)/.test(html)) ok('mySeatConfirm 放行条件齐全（已看牌或决胜才翻本人座位手牌）');
else bad('mySeatConfirm 漏放行条件（闷牌比牌座位手牌会短暂亮牌）');
if (!/const betChip = [^\n]*chip sm/.test(html)) ok('下注数旁小筹码图标已删除（betChip 只剩数字）');
else bad('betChip 仍带小筹码图标（v4.0.2 已删除）');

// 13) v4.0.3 飞筹面额真实：下注与收池按面额拆分
if (/function decomposeChips\(amount\)/.test(html)) ok('decomposeChips 面额拆分存在');
else bad('decomposeChips 缺失（飞筹面额拆分）');
if (/function flyChip\(seatIdx, amount\)[\s\S]{0,400}?decomposeChips\(amount\)/.test(html)) ok('flyChip 按实付金额面额拆分飞筹');
else bad('flyChip 未按面额拆分');
if (/function collectPot\(seatIdx, amount\)[\s\S]{0,400}?decomposeChips\(amount\)/.test(html)) ok('collectPot 按底池金额面额拆分收池');
else bad('collectPot 未按底池面额拆分');
if ((html.match(/collectPot\([^)]*, potAmt\)/g) || []).length >= 3) ok('收池三处调用点均传 potAmt');
else bad('收池调用点未传 potAmt');

if (failed) { console.error(`\n检查未通过：${failed} 项`); process.exit(1); }
console.log('\n全部检查通过');
