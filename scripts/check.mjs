// 炸金花 P2P 联机版 · 自动检查
// 用法：node scripts/check.mjs（在仓库根目录运行，读取 ./index.html）
// 检查：1) 内联脚本语法 2) 质量红线常量 3) 无 AI 教练引用 4) 文件完整性
// 5) 比牌桌内对决仪式 6) 加密洗牌 7) 版本与回归测试 8) 引擎核心单测（vm 沙盒） 9) 无第三方外链
// 10) 边池与闷牌状态 11) v4.0.1 修复 12) v4.0.2 修复 13) v4.0.3 飞筹面额 14) v4.0.4 分池派彩
// 15) v4.0.5 平局平分（引擎结算 + 视图分钱） 16) v4.0.5 轻量 PWA（主屏幕 + 离线缓存，不破单文件零外链）
// 17) v4.0.6 UI 质感（牌背/牌面/名牌分层/首屏/底部抽屉与操作坞，只动呈现层）
// 18) v5.0.0 牌桌本体（满屏毡面 / 底池单锚点 / 两行名牌 / 玻璃气泡 / 操作坞去彩光 / 抽屉退场）
// 19) v5.0.1 闷牌决胜隐私（决胜比牌与局末摊牌不再公开闷牌牌面 / 亮牌扩到闷牌赢家）
//     · 牌面小花色与大花色分层（角标当索引、大花色退居中）/ 聊天行「名字：内容」
// 20) v5.0.2 牌面角标同轴（点数零字距居中 / 对称负外边距裁字边 / 与小花色同一条中线）
// 21) v5.1.0 首页四改 + 去全下边池改补码 + 全场总结算（单池 / 补码记账 / 净盈亏守恒）
// 22) v5.2.0 九项优化（版本握手 / 补码引擎守卫 / 总结算广播全桌 / 飞筹落点头像 /
//     座位呼吸感 / 结算行对齐 / 复制文案对齐 / 大屏牌桌 / 按钮文案对齐）
// 23) v5.3.0 九项反馈（飞筹锚桌心 / 座位上限 8 / 弃牌提亮 / 复制文案表格 /
//     只留经典绿 / 等大手牌 / 弃牌可互动 / 桌面文字胶囊加大 / 加注五档）
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

let failed = 0;
const ok = (msg) => console.log('✓ ' + msg);
const bad = (msg) => { failed++; console.error('✗ ' + msg); };

// 版本号只在这里改一处：路线图、首页、README 的断言共用
const VERSION = 'v7.8.13';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const roadmap = readFileSync(new URL('../ROADMAP.md', import.meta.url), 'utf8');
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

// 4) 文件完整性（并校验 index.html 与 src/ 源分片逐字节一致，防改了 src 忘合成）
let srcBuildOk = true, srcBuildErr = '';
try {
  execFileSync(process.execPath, [new URL('./build.mjs', import.meta.url).pathname, '--check'], { stdio: ['ignore', 'pipe', 'pipe'] });
} catch (e) { srcBuildOk = false; srcBuildErr = String(e.stderr || e.message || '').trim().split('\n')[0]; }
if (html.length > 100000 && srcBuildOk) ok(`index.html 完整（${html.length} 字节）且与 src/ 源分片逐字节一致`);
else if (html.length > 100000) bad(`index.html 与 src/ 源分片不一致（请运行 node scripts/build.mjs 重新合成）：${srcBuildErr}`);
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
if (!/FINAL_COMPARE_HOLD_MS/.test(html)) ok('旧决胜常量 FINAL_COMPARE_HOLD_MS 已删除（手牌直比时序由 duelProfile 分档）');
else bad('FINAL_COMPARE_HOLD_MS 仍存在（v4.0 已删除旧 10 秒仪式常量）');

// 7) 路线图版本与回归测试
if (roadmap.includes(`当前版本为 ${VERSION}。`)) ok(`路线图版本为 ${VERSION}`);
else bad(`路线图当前版本未同步为 ${VERSION}`);
if (readme.includes(`当前版本 **${VERSION}**`)) ok(`README 版本为 ${VERSION}`);
else bad(`README 当前版本未同步为 ${VERSION}`);
if (readFileSync(new URL('../tests/game-protocol.test.mjs', import.meta.url), 'utf8').includes('node:test')) ok('牌局规则与联机消息自动化测试存在');
else bad('缺少牌局规则与联机消息自动化测试');

// 6) 洗牌使用加密随机源
if (html.includes('crypto.getRandomValues')) ok('洗牌使用 crypto.getRandomValues 加密随机源');
else bad('未发现 crypto.getRandomValues，洗牌随机源可能被降级');

// 8) 引擎核心单测：从 index.html 的 @engine-core-begin / @engine-core-end 标记之间抽纯函数源码，
// 在 vm 沙盒里跑（不加载 DOM、不发网络请求），守住牌型判定与封顶多人开牌的关键规则
const lines = html.split('\n');
const coreBegin = html.indexOf('function evalHand(cards){');
const coreEnd = html.indexOf('function sha256Hex(str){', coreBegin);
let engine = null;
let coreSource = '';
if (coreBegin === -1 || coreEnd === -1 || coreEnd <= coreBegin) {
  bad('未找到引擎核心段（evalHand…sha256Hex 边界）');
} else {
  coreSource = html.slice(coreBegin, coreEnd);
  const sandbox = vm.createContext({});
  try{
    vm.runInContext(`${coreSource}\nglobalThis.engine = { evalHand, compareHands, pickWinnersAmong, resolveShowdownWinner };`, sandbox);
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

  // 8.5 v4.0.5 平局平分：pickWinnersAmong 返回全体并列赢家（座位序升序），单赢家时分毫不差
  let tieChecks = 0, tieFails = 0;
  const eqw = (actual, expected, what) => {
    tieChecks++;
    if (JSON.stringify(actual) === JSON.stringify(expected)) return true;
    tieFails++;
    console.error(`  ✗ ${what}：期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}`);
    return false;
  };
  // 两副同点数同牌型的对子（花色不同）完全并列
  const tiePairA = seat('对子A', [[8, 0], [8, 1], [14, 2]]);
  const tiePairB = seat('对子B', [[8, 2], [8, 3], [14, 0]]);
  const tiePairC = seat('对子C', [[3, 0], [3, 1], [13, 2]]);
  const t1 = engine.pickWinnersAmong([tiePairA, tiePairB, tiePairC], [0, 1, 2]);
  eqw(t1.winners, [0, 1], '同点数平局：两家并列赢家');
  eqw(t1.tie, true, '同点数平局：tie 为真');
  eqw(t1.label, '对子', '同点数平局：牌型标签不带后缀');
  // 座位序无关：顺序反转后 wins 仍是这两家（下标随序）
  const t2 = engine.pickWinnersAmong([tiePairC, tiePairB, tiePairA], [0, 1, 2]);
  eqw(t2.winners, [1, 2], '同点数平局：与入座顺序无关，仍是那两家');
  // 两家杂色 235 同遇豹子：两家同为赢家
  const s235a = seat('235A', [[2, 0], [3, 1], [5, 2]]);
  const s235b = seat('235B', [[2, 1], [3, 2], [5, 3]]);
  const t3 = engine.pickWinnersAmong([s235a, seat('豹子', [[4, 0], [4, 1], [4, 2]]), s235b], [0, 1, 2]);
  eqw(t3.winners, [0, 2], '两家 235 遇豹子：两家 235 并列吃豹子');
  eqw(t3.label, '235 吃豹子', '两家 235 遇豹子：牌型标注');
  eqw(t3.tie, true, '两家 235 遇豹子：tie 为真');
  // 单赢家：与旧口径完全一致
  const solo = engine.pickWinnersAmong([seat('金花', [[2, 1], [8, 1], [13, 1]]), tiePairC], [0, 1]);
  eqw(solo.winners, [0], '单赢家：只返回一人');
  eqw(solo.tie, false, '单赢家：tie 为假');
  eqw(solo.label, '金花', '单赢家：标签不变');
  eqw(engine.pickWinnersAmong([], []).winners, [], '无人可判：winners 为空');
  if (!tieFails) ok(`并列赢家判定通过（${tieChecks} 项断言：同点同型 / 两家 235 / 座位序无关 / 单赢家不变）`);
  else bad(`并列赢家判定失败 ${tieFails} 项（共 ${tieChecks} 项）`);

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

// 10) 底池与闷牌状态：v5.1.0 起只有一个底池——全下 / 边池 / 多池拆分全部下线；比牌揭示不写 seen
if (!/function computePots\(/.test(html) && !/potLayers/.test(html) && !/\ballIn\b/.test(html) && !/_potAwards/.test(html))
  ok('全下 / 边池已彻底下线（无 computePots / potLayers / allIn / _potAwards 残留）');
else bad('仍残留全下或边池代码（computePots / potLayers / allIn / _potAwards）');
if (/E\.potResults = \[\{ amount, winner/.test(html) && /const awards = E\._awards \|\| \[\{ index:winnerIdx, amount:E\.pot \}\];/.test(html))
  ok('摊牌结算恒为单池明细（potResults 一条，派彩整池或按份额）');
else bad('摊牌结算不是单池口径');
if (/function duelProfile\(party, fin\)/.test(html)
  && ['settle:4050', 'settle:2950', 'settle:2960', 'settle:2110'].every(v => html.includes(v)))
  ok('手牌直比 duelProfile 四档总时长齐全（参战 2950/4050、非参战 2110/2960 加速，翻牌放慢约40%）');
else bad('duelProfile 四档总时长缺失（参战 2950/4050、非参战 2110/2960）');
const seenWrites = (html.match(/\.seen\s*=\s*true/g) || []).length;
if (seenWrites === 1 && !/autoSeen|lookDiscount|blindWarn/.test(html)) ok('seen 只由自愿看牌写入一处(v6.8.4取消自动看牌),比牌不写');
else bad(`p.seen = true 出现 ${seenWrites} 处（应仅自愿看牌一处）`);

// 11) v4.0.1 修复：闷牌隐私遮蔽、结算摊牌、首页收尾
if (/const maskA = selfMask===ci\.a \|\| !A\.cards;/.test(html)) ok('闷牌比牌遮蔽 maskA / maskB 已定义（座位翻牌/判定/记录不泄闷牌一手）');
else bad('未发现 maskA / maskB（闷牌被比牌仍会向本人泄牌）');
if (/ownWinHidden/.test(html)) ok('闷牌独赢标签遮蔽 ownWinHidden 已定义（未亮牌不挂本人牌型标签）');
else bad('未发现 ownWinHidden（闷牌独赢未亮牌仍会显示牌型）');
if (/return !\(p && p\.cards\)/.test(html)) ok('结算摊牌遮蔽门双向判定（公开才摊开、未公开一律遮蔽）');
else bad('结算摊牌遮蔽门未收紧（seatFaceBlocked ended 分支应为 return !(p && p.cards)）');
if (!/进入游戏/.test(html)) ok('身份按钮「进入游戏」文案已删除（第一次与修改均显示「保存」）');
else bad('仍有「进入游戏」文案残留（身份按钮应统一为「保存」）');
if (!/轻点手牌即可看牌/.test(html) && !/look-hint/.test(html)) ok('「轻点手牌即可看牌」提示已删除（look-hint 零残留）');
else bad('「轻点手牌即可看牌」提示仍存在（v4.0.1 已删除）');
if (html.includes(`class="app-version">${VERSION}<`)) ok(`首页版本号为 ${VERSION}`);
else bad(`首页版本号不是 ${VERSION}`);

// 12) v4.0.2 修复：闷牌座位亮牌、下注图标删除
if (/myP0\.seen \|\| srMine\.loser===view\.you/.test(html)) ok('mySeatConfirm 只对已看牌者或败方放行（闷牌赢家不亮、输家同拍亮自己牌）');
else bad('mySeatConfirm 放行条件不对');
if (!/const betChip = [^\n]*chip sm/.test(html)) ok('下注数旁小筹码图标已删除（betChip 只剩数字）');
else bad('betChip 仍带小筹码图标（v4.0.2 已删除）');

// 13) v4.0.3 飞筹面额真实：下注与收池按面额拆分
if (/function decomposeChips\(amount\)/.test(html)) ok('decomposeChips 面额拆分存在');
else bad('decomposeChips 缺失（飞筹面额拆分）');
if (/function flyChip\(seatIdx, amount\)[\s\S]{0,400}?decomposeChips\(amount\)/.test(html)) ok('flyChip 按实付金额面额拆分飞筹');
else bad('flyChip 未按面额拆分');
if (/function collectPot\(seatIdx, amount\)[\s\S]{0,800}?decomposeChips\(amount\)/.test(html)) ok('collectPot 按底池金额面额拆分收池');
else bad('collectPot 未按底池面额拆分');
if (/collectPotsForView\(view, potAmt\)[\s\S]{0,1400}?collectPot\(view\.winner, potAmt\)/.test(html)) ok('collectPotsForView 单池时整池飞给赢家（旧口径兜底）');
else bad('collectPotsForView 缺少单池整池兜底');
if (/potSharesOf\(r\)\.forEach[\s\S]{0,400}?collectPot\(s\.index, s\.amount\)/.test(html)) ok('collectPotsForView 按池内每份飞筹（平局各飞各的份额）');
else bad('collectPotsForView 未按池内份额飞筹（平局平分金额仍整池飞给一人）');
const flyCalls = (html.match(/if\(potAmt\s*>\s*0\)\s*collectPotsForView\(/g) || []).length;
if (flyCalls === 3) ok('分池收池三处调用点统一走 collectPotsForView（决胜对决派彩 / 决胜补播 / 局末派彩）');
else bad(`分池收池调用点 ${flyCalls} 处（应 3 处：决胜对决派彩 / 决胜补播 / 局末派彩）`);
if (!/collectPot\(duel\.winner, potAmt\)/.test(html) && (html.match(/collectPot\(view\.winner, potAmt\)/g) || []).length === 1)
  ok('整池飞筹只剩 collectPotsForView 内的单池兜底一处（调用点不再整池飞）');
else bad('仍有调用点把总底池整池飞给主池赢家（分池金额会飞错座位）');

// 14) v4.0.4 分池派彩：逐池飞筹、按实得滚分、顶栏分池文案
if (/function potWonBySeat\(view, potAmt\)/.test(html)) ok('potWonBySeat 按座位汇总各池实得金额');
else bad('未发现 potWonBySeat（决胜派彩滚分仍按总底池扣减）');
if (/function collectPotsForView\(view, potAmt\)/.test(html)) ok('collectPotsForView 分池收池存在');
else bad('未发现 collectPotsForView（分池时整池飞给主池赢家）');
if (/function settleCenterMsg\(ended, winnerName, potResults\)/.test(html)) ok('settleCenterMsg 结算顶栏文案存在');
else bad('未发现 settleCenterMsg（分池结算顶栏仍只写一人赢下本局）');
if (/centerMsg: settleCenterMsg\(/.test(html)) ok('buildView 的 centerMsg 走 settleCenterMsg 口径');
else bad('buildView 的 centerMsg 未接 settleCenterMsg');
if (/rollSeatChips\(seat, Math\.max\(0, wP\.chips - wonBySeat\[k\]\)/.test(html)) ok('决胜派彩座位滚分按各赢家实得金额计起点');
else bad('决胜派彩滚分起点未按实得金额（仍按总底池 potAmt 扣减）');
if (!/wP\.chips - potAmt/.test(html)) ok('不再有「筹码 − 总底池」的滚分起点（主池赢家数字不会先掉一截）');
else bad('仍有 wP.chips - potAmt 的整池扣减');

// 14.1 沙盒行为断言：从真实文件抽三个纯函数，stub 掉 collectPot / setTimeout
const pvBegin = html.indexOf('function potSharesOf(r){');
const pvEnd = html.indexOf('function celebrate(seatIdx){', pvBegin);
if (pvBegin === -1 || pvEnd === -1 || pvEnd <= pvBegin) {
  bad('未找到分池视图段（potSharesOf…celebrate 边界）');
} else {
  const pvSource = html.slice(pvBegin, pvEnd);
  const events = [];
  const pvSandbox = vm.createContext({
    collectPot: (seat, amt) => { events.push({ kind: 'fly', seat, amt }); },
    setTimeout: (fn, ms) => { events.push({ kind: 'delay', ms }); fn(); return 0; },
  });
  let pv = null;
  try {
    vm.runInContext(`${pvSource}\nglobalThis.pv = { potSharesOf, winnerSeatsOf, potWonBySeat, collectPotsForView, settleCenterMsg };`, pvSandbox);
    pv = pvSandbox.pv;
  } catch (e) {
    bad('分池视图段沙盒执行失败：' + (e && e.message ? e.message : e));
  }
  if (pv) {
    let pvChecks = 0, pvFails = 0;
    const eqv = (actual, expected, what) => {
      pvChecks++;
      if (JSON.stringify(actual) === JSON.stringify(expected)) return true;
      pvFails++;
      console.error(`  ✗ ${what}：期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}`);
      return false;
    };
    const reset = () => { events.length = 0; };
    const flies = () => events.filter(e => e.kind === 'fly');

    // 单池：整池一枚飞给本局赢家（旧口径不变）
    reset();
    eqv(pv.collectPotsForView({ winner: 1, potResults: [{ amount: 480, winner: 1, label: '对子' }] }, 480), 1, '单池返回飞出 1 池');
    eqv(flies(), [{ kind: 'fly', seat: 1, amt: 480 }], '单池整池飞给赢家');
    eqv(events.some(e => e.kind === 'delay'), false, '单池不插错峰延迟');

    // 无 potResults（旧视图 / 弃牌独赢）：仍整池飞给赢家
    reset();
    eqv(pv.collectPotsForView({ winner: 2, potResults: null }, 300), 1, '无分池明细返回 1 池');
    eqv(flies(), [{ kind: 'fly', seat: 2, amt: 300 }], '无分池明细整池飞给赢家');

    // 平局平分（v4.0.5 / v5.1.0 单池）：池内每人只飞自己那份，份间错开 160ms
    const tieView = { winner: 0, winnerSeats: [0, 2], potResults: [{ amount: 481, winner: 0, winners: [0, 2], shares: [{ index: 0, amount: 241 }, { index: 2, amount: 240 }], label: '对子', tie: true }] };
    reset();
    eqv(pv.collectPotsForView(tieView, 481), 2, '单池平分：飞出两份');
    eqv(flies(), [{ kind: 'fly', seat: 0, amt: 241 }, { kind: 'fly', seat: 2, amt: 240 }], '单池平分：各飞各的份额（余数归前一位）');
    eqv(events[1], { kind: 'delay', ms: 160 }, '单池平分：第二份错开 160ms');
    eqv(tieView.potResults[0].shares.reduce((s2, x) => s2 + x.amount, 0), 481, '平分份额合计恒等于该池金额');
    eqv(pv.potWonBySeat(tieView, 481), { 0: 241, 2: 240 }, '平分：按份额汇总实得');
    eqv(pv.winnerSeatsOf(tieView), [0, 2], '平分：全体赢家座位');
    eqv(pv.settleCenterMsg(true, '阿明', tieView.potResults), '阿明 等 2 家平分本局', '平分：顶栏说清几家平分');
    // 单赢家：整池飞给赢家、顶栏原文案（v5.1.0 只有一个底池）
    eqv(pv.settleCenterMsg(true, '阿明', [{ amount: 800, winner: 0 }]), '阿明 赢下本局', '单赢家：保持原文案');
    eqv(pv.potWonBySeat({ winner: 1, potResults: [{ amount: 480, winner: 1 }] }, 480), { 1: 480 }, '单赢家实得为整池');
    // 多池旧明细（老客户端 / 老存档视图）不再拆分：只认第一条，金额不外泄
    reset();
    eqv(pv.collectPotsForView({ winner: 0, potResults: [{ amount: 200, winner: 0 }, { amount: 600, winner: 2 }] }, 800), 1, '旧多池明细只按首条飞一份');
    eqv(flies(), [{ kind: 'fly', seat: 0, amt: 200 }], '旧多池明细不再向第二条的座位飞筹');
    // 顶栏：无明细 / 未结束 / 无名均不给文案
    eqv(pv.settleCenterMsg(true, '阿明', null), '阿明 赢下本局', '无明细：保持原文案');
    eqv(pv.settleCenterMsg(false, '阿明', tieView.potResults), '', '对局未结束：顶栏无结算文案');
    eqv(pv.settleCenterMsg(true, '', tieView.potResults), '', '无赢家名：顶栏无结算文案');

    if (!pvFails) ok(`派彩沙盒断言通过（${pvChecks} 项：单池整池 / 平分各飞份额 / 实得汇总 / 顶栏文案）`);
    else bad(`派彩沙盒断言失败 ${pvFails} 项（共 ${pvChecks} 项）`);
  }
}

// 15) v4.0.5 平局平分：从真实文件抽 settleShowdown + endHand，沙盒里跑完整结算
//     （同点数平分 / 带死钱的余数 / 分池+平局 / 单赢家原样 / 筹码守恒）
const settleStart = html.indexOf('function settleShowdown(E, prefix)');
const settleEnd = html.indexOf('function startHand(E)');
const endHandStart = html.indexOf('function endHand(E, winnerIdx, label)');
const endHandEnd = html.indexOf('function nextTurn(E)');
if (settleStart === -1 || settleEnd === -1 || endHandStart === -1 || endHandEnd === -1) {
  bad('未找到 settleShowdown / endHand 源码段（平局平分结算无法验证）');
} else {
  const settleSrc = html.slice(settleStart, settleEnd);
  const endHandSrc = html.slice(endHandStart, endHandEnd);
  const coreSrc15 = coreSource;
  const ctx = vm.createContext({});
  let sd = null;
  try {
    vm.runInContext(`${coreSrc15}\nfunction handNetOf(q){ return 0; }\nconst ENGINE_PHASE = { IDLE:'idle', PLAYING:'playing', ENDED:'ended' };\nfunction engLog(E, m){ E.log.push(m); }\n${endHandSrc}\n${settleSrc}\nglobalThis.sd = { settleShowdown };`, ctx);
    sd = ctx.sd;
  } catch (e) {
    bad('平局平分沙盒执行失败：' + (e && e.message ? e.message : e));
  }
  if (sd) {
    let c15 = 0, f15 = 0;
    const eqs = (actual, expected, what) => {
      c15++;
      if (JSON.stringify(actual) === JSON.stringify(expected)) return true;
      f15++;
      console.error(`  ✗ ${what}：期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}`);
      return false;
    };
    const mkP = (name, pairs, bet, patch) => Object.assign({
      name, cards: pairs.map(([r, s]) => ({ r, s })), inHand:true, folded:false,
      totalBet:bet, chips:0, potWon:0, seen:false, spectator:false, handLabel:'',
    }, patch || {});
    const mkE = (players) => ({
      players, pot: players.reduce((s, p) => s + (p.inHand ? p.totalBet : 0), 0),
      phase:'playing', winner:-1, winLabel:'', log:[], potResults:null, _awards:null, handsPlayed:0,
    });
    const chips = (E) => E.players.map(p => p.chips);
    const sum = (a) => a.reduce((s, x) => s + x, 0);

    // 15.1 同点数同牌型平局：单池 200，两家各 100
    const e1 = mkE([
      mkP('阿明', [[8, 0], [8, 1], [14, 2]], 100, { seen:true }),
      mkP('小狐', [[8, 2], [8, 3], [14, 0]], 100, { seen:true }),
    ]);
    sd.settleShowdown(e1, '封顶开牌');
    eqs(e1.potResults.length, 1, '同点平局：一个池');
    eqs(e1.potResults[0].tie, true, '同点平局：tie 为真');
    eqs(e1.potResults[0].winners, [0, 1], '同点平局：两家并列赢家');
    eqs(e1.potResults[0].shares, [{ index: 0, amount: 100 }, { index: 1, amount: 100 }], '同点平局：各得一半');
    eqs(chips(e1), [100, 100], '同点平局：筹码各到账一半');
    eqs(e1.players.map(p => p.potWon), [100, 100], '同点平局：potWon 各记一半');
    eqs(e1.winner, 0, '同点平局：主位置赢家为座位序最先者');
    eqs(e1.winLabel, '封顶开牌 · 对子 · 平分', '同点平局：winLabel 标注平分');
    eqs(e1.log.some(l => l.includes('平分底池')), true, '同点平局：日志说清平分');
    eqs(sum(chips(e1)), sum(e1.players.map(p => p.totalBet)), '同点平局：筹码守恒');

    // 15.2 带死钱的余数：池 151 分两家 → 76 / 75（余数归座位序靠前）
    const e2 = mkE([
      mkP('阿明', [[10, 0], [10, 1], [4, 2]], 50),
      mkP('大炮', [[10, 2], [10, 3], [4, 0]], 50),
      mkP('弃牌者', [[12, 0], [9, 1], [3, 2]], 51, { folded:true }),
    ]);
    sd.settleShowdown(e2, '封顶开牌');
    eqs(e2.potResults[0].amount, 151, '余数：池金额含弃牌死钱 151');
    eqs(e2.potResults[0].shares, [{ index: 0, amount: 76 }, { index: 1, amount: 75 }], '余数：除不尽的 1 枚按座位序给前一位');
    eqs(chips(e2), [76, 75, 0], '余数：筹码分毫不差、弃牌者不拿');
    eqs(sum(chips(e2)), sum(e2.players.map(p => p.totalBet)), '余数：筹码守恒');

    // 15.3 整池只有一份：三家都未弃牌时，整池归唯一最大的一家（不再有边池分层）
    const e3 = mkE([
      mkP('阿明', [[7, 0], [7, 1], [7, 2]], 100),
      mkP('小狐', [[7, 1], [7, 2], [7, 3]], 100),
      mkP('豪哥', [[9, 0], [9, 1], [3, 2]], 300),
    ]);
    sd.settleShowdown(e3, '封顶开牌');
    eqs(e3.potResults.length, 1, '整池：只有一条结算明细');
    eqs(e3.potResults[0].amount, 500, '整池：三人投入全部进同一个池');
    eqs(e3.potResults[0].winner, 0, '整池：两家豹子并列，座位序最先者为位置赢家');
    eqs(e3.potResults[0].winners, [0, 1], '整池：豹子并列两家都算赢家');
    eqs(chips(e3), [250, 250, 0], '整池：500 分给并列两家各 250');
    eqs(sum(chips(e3)), sum(e3.players.map(p => p.totalBet)), '整池：筹码守恒');

    // 15.4 单赢家：旧路径与旧文案逐字不变（不建 _potAwards，只记「赢得底池」）
    const e4 = mkE([
      mkP('阿明', [[2, 1], [8, 1], [13, 1]], 480, { seen:true }),
      mkP('小狐', [[9, 0], [9, 1], [3, 2]], 480, { seen:true }),
    ]);
    sd.settleShowdown(e4, '封顶开牌');
    eqs(e4.potResults.length, 1, '单赢家：一个池');
    eqs(e4.potResults[0].tie, false, '单赢家：tie 为假');
    eqs(e4.winner, 0, '单赢家：金花胜对子');
    eqs(chips(e4), [960, 0], '单赢家：整池归赢家');
    eqs(e4.winLabel, '封顶开牌 · 金花', '单赢家：winLabel 不带平分后缀');
    eqs(e4.log.some(l => l.includes('赢得底池 960（封顶开牌 · 金花）')), true, '单赢家：日志文案与旧版一致');

    if (!f15) ok(`平局平分结算沙盒断言通过（${c15} 项：同点平分 / 余数守恒 / 整池单份 / 单赢家不变 / 筹码守恒）`);
    else bad(`平局平分结算沙盒断言失败 ${f15} 项（共 ${c15} 项）`);
  }
}

// 16) v4.0.5 轻量 PWA：主屏幕全屏 + 离线缓存，同时不得破单文件零外链红线
const manifestRaw = readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8');
const swSource = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
let manifest = null;
try { manifest = JSON.parse(manifestRaw); ok('manifest.webmanifest 是合法 JSON'); }
catch (e) { bad('manifest.webmanifest 不是合法 JSON：' + e.message); }
if (manifest) {
  if (manifest.name === '炸金花三张牌') ok('PWA 应用名「炸金花三张牌」');
  else bad(`PWA 应用名不是「炸金花三张牌」（${manifest.name}）`);
  if (manifest.short_name === '炸金花') ok('PWA 短名「炸金花」');
  else bad(`PWA 短名不是「炸金花」（${manifest.short_name}）`);
  if (manifest.display === 'standalone') ok('PWA display 为 standalone（主屏幕全屏）');
  else bad(`PWA display 不是 standalone（${manifest.display}）`);
  if (manifest.start_url === './' && manifest.scope === './') ok('PWA start_url / scope 为相对路径 ./（子路径部署也能装）');
  else bad('PWA start_url / scope 不是相对路径 ./');
  if (/^#[0-9a-f]{6}$/i.test(manifest.theme_color || '') && /^#[0-9a-f]{6}$/i.test(manifest.background_color || ''))
    ok(`PWA 主题色 ${manifest.theme_color} / 背景色 ${manifest.background_color}`);
  else bad('PWA theme_color / background_color 缺失或格式不对');
  const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
  const has192 = icons.some(i => String(i.sizes).includes('192x192') && String(i.src).startsWith('./'));
  const has512 = icons.some(i => String(i.sizes).includes('512x512') && String(i.src).startsWith('./'));
  if (has192 && has512) ok('PWA 图标齐全（192 / 512，全部本地相对路径）');
  else bad('PWA 图标缺失（需 192 与 512，且本地相对路径）');
  if (icons.every(i => !/^https?:/i.test(String(i.src)))) ok('PWA 图标无外链');
  else bad('PWA 图标含外链（违反单文件零外链）');
}
[['icon-180-v3.png', '../icon-180-v3.png'], ['icon-192-v3.png', '../icon-192-v3.png'], ['icon-512-v3.png', '../icon-512-v3.png'], ['icon-maskable-512-v3.png', '../icon-maskable-512-v3.png']].forEach(([name, rel]) => {
  try { if (readFileSync(new URL(rel, import.meta.url)).length > 0) ok(`PWA 图标文件存在：${name}`); }
  catch (e) { bad(`PWA 图标文件缺失：${name}`); }
});
if (swSource.includes(`const VERSION = '${VERSION}'`)) ok(`sw.js 版本与 VERSION 同步（${VERSION}）`);
else bad(`sw.js 版本未同步为 ${VERSION}（离线缓存不会随发版刷新）`);
if (/SHELL\.map\(async/.test(swSource) && /fetch\(url, \{ cache: 'reload' \}\)/.test(swSource) && /cache\.put\(url, res\)/.test(swSource)) ok('sw.js 安装时绕过 HTTP 缓存缓存 app shell（防新版缓存装进旧版 index）');
else bad('sw.js 未缓存 app shell（断网无法秒开）');
const shellLine = (swSource.match(/const SHELL = \[[^\]]*\];/) || [''])[0];
if (shellLine.includes("'./index.html'") && shellLine.includes("'./manifest.webmanifest'") && !shellLine.includes("'./'")
    && !/cache\.put\(/.test(swSource.slice(swSource.indexOf("self.addEventListener('fetch'"))))
  ok('sw.js 缓存清单只留 ./index.html 一份首页（不再重复缓存 ./，与 manifest 同列），命中缓存不回源覆盖版本缓存');
else bad('sw.js 缓存清单应只含 ./index.html 与 manifest（不得重复列 ./），且 fetch 命中缓存不得 cache.put 覆盖版本缓存');
if (/caches\.keys\(\)[\s\S]{0,200}startsWith\('zjh-'\)[\s\S]{0,80}caches\.delete/.test(swSource)) ok('sw.js 版本更新时清掉旧缓存');
else bad('sw.js 未清理旧版本缓存');
if (/if \(req\.method !== 'GET'\) return;/.test(swSource) && /url\.origin !== self\.location\.origin/.test(swSource))
  ok('sw.js 只拦同源 GET（跨域 / 联机信令一律不碰）');
else bad('sw.js 拦截范围过宽（跨域请求不应经过缓存）');
['apple-mobile-web-app-capable', 'apple-mobile-web-app-status-bar-style', 'apple-mobile-web-app-title']
  .forEach(m => { if (html.includes(`name="${m}"`)) ok(`index.html 含 ${m}`); else bad(`index.html 缺 ${m}`); });
if (/<link[^>]+rel="manifest"[^>]+href="\.\/manifest\.webmanifest"/.test(html)) ok('index.html 以相对路径引用 manifest');
else bad('index.html 未以相对路径引用 ./manifest.webmanifest');
if (/<link[^>]+rel="apple-touch-icon"[^>]+sizes="180x180"[^>]+href="\.\/icon-180-v3\.png"/.test(html)) ok('apple-touch-icon 指向 icon-180-v3.png（透明底+真换新文件名，iOS 无旧缓存可取）');
else bad('apple-touch-icon 未指向 icon-180-v3.png（透明底新图须真换新文件名，iOS 按 URL 缓存旧图）');
if (/if\(\(location\.protocol === 'http:' \|\| location\.protocol === 'https:'\) && 'serviceWorker' in navigator\)/.test(html))
  ok('Service Worker 仅在 http/https 部署环境注册（file:// 双击打开不注册、不报错）');
else bad('Service Worker 注册缺少协议门卫（单文件 file:// 打开会报错）');
if (/register\('\.\/sw\.js'/.test(html) && !/register\('https?:/i.test(html)) ok('SW 以相对路径 ./sw.js 注册（零外链）');
else bad('SW 注册路径不是相对路径');

// 17) v4.0.6 UI 质感打磨：只动呈现层，四项改动各自的“意图”守住；
//     红线（零外链 / 44px / 按钮终身配色表 / 座位几何）已在前面各节守住
if (!/content:"金"/.test(html)) ok('牌背大号「金」字已删除（v4.0.6 改菱形徽记）');
else bad('牌背仍在用大字「金」（小牌上会糊成一团）');
if (!/rgba\(255,255,255,\.14\) 0 5px/.test(html)) ok('牌背旧 45° 白斜纹已删除（改低对比细菱格）');
else bad('牌背仍是旧 5px 白斜纹（小牌上碎成噪点）');
if (/speaking/.test(html) && /speakingSeats/.test(html)) ok('speaking 类切换机制存在（名牌高光 CSS 待恢复，见报告）'); else bad('speaking 机制缺失');
if (/\.pcard \.back::before\{[\s\S]{0,260}?inset 0 0 0 3px rgba\(243,210,122,\.30\)/.test(html))
  ok('牌背双层金线内框存在（1px 金线 + 暗缝 + 1px 细金线）');
else bad('牌背双层金线内框缺失');
if (/\.pcard \.corner \.rk\{ font-size:max\(7px, calc\(var\(--w\)\*\.30\)\); letter-spacing:0; margin:0 -\.05em; \}/.test(html)
  && /\.pcard \.corner \.st\{ font-size:max\(6px, calc\(var\(--w\)\*\.21\)\)/.test(html))
  ok('牌面角标只当索引（点数 .30 零字距居中 / 花色 .21，带 7px / 6px 字号地板）');
else bad('牌面角标比例未收紧或点数仍在用负字距（会相对小花色右偏）');
if (/\.seat \.plate\{[\s\S]{0,400}?border:1px solid rgba\(255,255,255,\.10\)[\s\S]{0,120}?box-shadow:0 2px 6px/.test(html))
  ok('普通座位名牌已静音（描边 .10 / 投影 2-6，退居背景层）');
else bad('普通座位名牌仍是重描边重投影（视觉重心未分层）');
['.seat.turn .plate','.seat.winner .plate','.seat.duel-seat .plate','.seat.me .plate']
  .forEach(sel => { if (html.includes(sel + '{') || html.includes(sel + '{ ')) ok(`焦点态名牌高光存在：${sel.trim()}`); else bad(`焦点态名牌高光缺失：${sel.trim()}`); });
if (!/0 2px 0 #7a5c14/.test(html)) ok('首页标题硬棕倒角阴影已删除（改柔和质感阴影 + 微光）');
else bad('首页标题仍是 0 2px 0 #7a5c14 硬倒角');
if (/\.id-card\{[\s\S]{0,240}?grid-template-columns:44px 1fr auto/.test(html) && /\.id-card-title\{/.test(html) && /\.id-edit\{/.test(html))
  ok('首屏身份区收成一条个人名片（头像 / 昵称 + 称号 / 编辑）');
else bad('首屏身份区未收成名片行');
if (/\.modal\.sheet::before\{[\s\S]{0,220}?width:36px; height:4px; border-radius:999px/.test(html))
  ok('底部 sheet 有 iOS 风格拖拽指示条（36×4 圆角条）');
else bad('底部 sheet 拖拽指示条缺失');
if (/\.modal\.sheet\{ animation:sheet-in \.36s cubic-bezier\(\.32,\.72,0,1\)/.test(html))
  ok('底部 sheet 弹出用跟手曲线 cubic-bezier(.32,.72,0,1)');
else bad('底部 sheet 弹出曲线未改跟手曲线');
if (/#more-mask \.sheet-fold-wrap, #more-mask \.fold-panel\{ border-top:1px solid rgba\(255,255,255,\.08\)/.test(html)
  && /#more-mask \.panel\{[\s\S]{0,220}?background:none; border:0;/.test(html))
  ok('sheet 内多层 .panel 去边框 / 去阴影，只留 1px 细分割线');
else bad('sheet 内 .panel 仍是重边框重阴影（未收敛为轻盈分组）');
const raiseChipBlock = (html.match(/\.raise-chip\{[^}]*\}/) || [''])[0];
if (raiseChipBlock && !/dashed/.test(raiseChipBlock)) ok('加注筹码虚线边框已删除（改双环内描边）');
else bad('.raise-chip 仍是虚线边框');
['.chip.c10','.chip.c20','.chip.c50','.chip.c100','.chip.c500'].forEach(sel => {
  if (html.includes(sel + '{')) ok(`筹码识别色保留：${sel}`); else bad(`筹码识别色丢失：${sel}`);
});
['.act-btn.fold','.act-btn.primary','.act-btn.raise','.act-btn.rebuy'].forEach(sel => {
  if (html.includes(sel + '{')) ok(`按钮终身配色表保留：${sel}`); else bad(`按钮终身配色表缺失：${sel}`);
});

// 18) v5.0.0 牌桌本体：材料分层与信息秩序。红线（零外链 / 44px / 配色表 / 座位坐标 /
//     引擎与协议）仍由前面各节守住；本节只断言「这一版到底改成了什么样」：
//     满屏毡面、皮革围边、底池单锚点、两行名牌、玻璃气泡、按钮去彩光、抽屉退场。
const grab = (re) => { const m = html.match(re); return m ? m[0] : ''; };
// 18.1 满屏毡面：整片游戏区是同一张布，牌桌不再浮在黑带上
if (/#screen-game\{[\s\S]{0,420}?radial-gradient\(96% 62% at 50% 40%/.test(html)) ok('牌桌场铺满整片毡面（#screen-game 毡底 + 中心柔光）');
else bad('牌桌场未铺满（上下仍会露出黑带）');
if (/\.table-wrap\{[\s\S]{0,320}?repeating-linear-gradient\(45deg[\s\S]{0,420}?overflow:hidden/.test(html)) ok('毡面编织纹在 .table-wrap 上，且 overflow:hidden 守住横向不溢出');
else bad('.table-wrap 缺毡面编织纹或 overflow:hidden（围边受光会顶出 1–2px 横向滚动）');
// 18.2 皮革围边：内暗缝 → 皮革 → 金线 → 外暗边，逐层可辨
if (/\.table\{[\s\S]{0,700}?0 0 0 7px #432a14[\s\S]{0,120}?0 0 0 8px rgba\(232,193,90,\.50\)/.test(html)) ok('牌桌围边为「暗缝 1px + 皮革 6px + 金线 1px」');
else bad('牌桌围边未按材料分层（仍是旧三层硬边）');
if (/\.table::after\{[\s\S]{0,420}?mask:radial-gradient\(closest-side/.test(html)) ok('围边有一圈顶部受光的渐变（皮革的鼓感）');
else bad('围边缺少受光层（.table::after + mask）');
// 18.3 底池单锚点：数字最大、筹码不叠压、元信息单行
if (/\.pot-amount\{[\s\S]{0,220}?font-size:clamp\(1\.9rem,4\.2vw,2\.6rem\)/.test(html)) ok('底池数字放大为桌心唯一锚点（clamp 1.9–2.6rem）');
else bad('底池数字未放大（桌心缺少锚点）');
if (html.includes('.pot-chips .chip + .chip{ margin-left:0; }') && html.includes('.pot-chips .chip:nth-child(n+6){ display:none; }'))
  ok('底池筹码改为正间隙、最多 5 枚（不再负边距叠压数字）');
else bad('底池筹码仍负边距叠压 / 未限枚数');
if (/\.stake-line\{[\s\S]{0,420}?white-space:nowrap/.test(html)) ok('单注元信息单行不换行（360px 下不再出孤字）');
else bad('.stake-line 仍可换行为多行');
if (!/当前单注 \$\{view\.stake\} · 第/.test(html) && html.includes('单注 ${view.stake}') && html.includes('先行动'))
  ok('单注文案改为「单注 60 · 1/10 圈」短句');
else bad('单注文案未收短（旧长句会换行）');
// 18.4 座位两行名牌：宽度不越座位舱，名字可省略、筹码不截断
if (/\.seat \.plate\{[\s\S]{0,420}?grid-template-areas:"av nm" "av ch"/.test(html)) ok('座位名牌为两行制（头像 | 名字 / 筹码）');
else bad('座位名牌未改为两行制（4 位筹码会撑破座位舱）');
if (/\.seat \.plate \.nm\{[\s\S]{0,260}?min-width:0/.test(html) && /\.seat \.plate\{[\s\S]{0,420}?max-width:100%/.test(html))
  ok('名牌宽度封在座位舱内（名字省略、筹码一位不动）');
else bad('名牌仍可横向溢出（压到邻座的牌）');
// 18.5 气泡退到第二层：深色玻璃、弃牌后收起
if (/\.seat \.bubble\{[\s\S]{0,320}?background:linear-gradient\(180deg, rgba\(9,26,17,\.90\)/.test(html)) ok('行动气泡为深色玻璃（桌面不再撒米白药丸）');
else bad('行动气泡仍是米白药丸');
if (!html.includes('.seat.folded .bubble:not(.emoji):not(.chat){ display:none; }')) ok('弃牌气泡常驻最近一次动作（v7.4.22）');
else bad('弃牌座位气泡仍被藏');
if (html.includes('.seat.pos-top .bubble.chat{ max-width:calc(14.2em + 1.2rem)') && html.includes('.seat.pos-top.has-hlabel .bubble{ top:-9px; }') && html.includes("' pos-tl'"))
  ok('上方座位气泡防裁切：聊天放宽两行、挂牌型标签时侧移并排（v6.6.0）');
else bad('上方座位气泡仍可能顶进顶栏被裁');
// 18.6 按钮：保留终身配色表的色相，去掉彩色外发光
const primaryBlock = (html.match(/\.act-btn\.primary\{[^}]*\}/g) || []).pop() || '';
if (primaryBlock.includes('var(--gold-bright)') && primaryBlock.includes('#e08e1b')) ok('跟注按钮金色主操作（v6.10.1 主次修正）');
else bad('跟注按钮未改金色主操作');
if (!/0 0 10px rgba\(232,193,90/.test(grab(/\.act-btn\{[^}]*\}/)) && !/color:#fff/.test(grab(/@keyframes potPulse\{[\s\S]{0,320}?\}/)))
  ok('按钮与底池跳动不再用彩色外发光 / 白字闪');
else bad('仍有彩色外发光或底池白字闪');
// 18.7 抽屉退场：.closing → 180ms 后移除 .open，带连点守卫与减弱动效直关
if (html.includes('.sheet-mask.closing{ animation:sheet-mask-out .18s') && html.includes('.sheet-mask.closing .modal.sheet{ animation:sheet-out .18s'))
  ok('抽屉退场动效存在（面板下落 + 遮罩淡出 180ms）');
else bad('抽屉缺少退场动效（关闭仍是即时消失）');
if (html.includes('const SHEET_OUT_MS = 180;') && html.includes("mm.classList.add('closing')") && html.includes("mm.classList.remove('open','closing','closing-waapi')") && html.includes("closeSheetMask($('#more-mask'))"))
  ok('closeMore 先挂 .closing，180ms 后再移除 .open（退场结束后才隐藏）');
else bad('closeMore 未接退场状态');
if (/if\(instant \|\| reducedMotion\(\) \|\| !sheet\)\{\s*mm\.classList\.remove\('open','closing','closing-waapi'\);/.test(html)) ok('减弱动效下抽屉直接关闭（不等待 180ms）');
else bad('closeMore 缺减弱动效直关分支');
if (/if\(!mm \|\| !mm\.classList\.contains\('open'\) \|\| mm\.classList\.contains\('closing'\)\) return;/.test(html)) ok('退场中重复关闭 / 连点有守卫（不叠加定时器）');
else bad('closeMore 缺重复调用守卫');
// 18.8 抽屉折叠行：标题一行、摘要一行
if (/#more-mask \.fold-head\{[\s\S]{0,320}?grid-template-areas:"title arrow" "sum arrow"/.test(html)) ok('抽屉折叠行为「标题 / 摘要」两行（不再断在半句）');
else bad('抽屉折叠行仍是单行摘要（会被截成「无…」）');
// 18.9 轮次提示短句 + 大屏缩放
if (html.includes("hint.innerHTML = me.seen ? '轮到你' : '轮到你 · 看牌后 ×2'") && !/hint\.innerHTML = '轮到你了！/.test(html)) ok('轮次提示改短句（360px 下不截断）');
else bad('轮次提示仍偏长（360px 下会被省略号截断）');
if (/@media \(min-width:900px\)\{[\s\S]{0,260}?\.pcard\{ --w:46px; \}/.test(html)) ok('≥900px 牌面放大一档（对手 46 / 自己 64）');
else bad('大屏牌面未放大（1280 宽下仍像缩略图）');
// 18.10 局末桌心（v5.4.4 口径）：持续显示底池总额与圈数，只收陶片行
if (html.includes("centerEl.classList.toggle('settled', view.phase==='ended' && !outcomeHold(view)") && html.includes('Game.potCollectUntil') && /\.table-center\.settled \.pot-chips\{ display:flex; opacity:1;/.test(html))
  ok('局末桌心保留底池总额常显（v7.1.6 不淡出，筹码列同显）');
else bad('局末桌心口径不对');

// 19) v5.0.1 闷牌决胜隐私 + 牌面分层 + 聊天行格式（红线：零外链 / 引擎与协议照旧）：
//     本节只断言「这一版到底改成了什么样」，具体裁剪行为由 tests/blind-privacy.test.mjs 逐条验证。
// 19.1 闷牌保密门存在于 buildView，且决胜比牌与局末摊牌都过这道门
if (/const blindHidden = !p\.seen && !\(i===E\.winner && E\.winnerShown\);/.test(html)) ok('视图带闷牌保密门（blindHidden）');
else bad('视图缺少闷牌保密门（闷牌者仍会被摊牌公开）');
if (/const endedReveal = ended && p\.inHand && !p\.folded && \(!E\.wonByFolds/.test(html)) ok('局末摊牌未弃牌者亮牌（v5.4.17 决胜双方亮牌，弃牌独赢保密）');
else bad('局末摊牌口径不对');
if (/const decisiveReveal = !!\(E\.lastCompare && E\.lastCompare\.final && \(E\.lastCompare\.a===i \|\| E\.lastCompare\.b===i\)\);/.test(html))
  ok('决胜比牌双方亮牌（闷牌亦然）');
else bad('决胜比牌亮牌口径不对');
// 19.2 亮牌资格单点：引擎 canShowHand + 视图 viewCanShowHand，三处入口不各写条件
if (/function canShowHand\(E, seat\)\{/.test(html) && /return !!E\.wonByFolds;/.test(html))
  ok('亮牌资格单点在引擎（只剩弃牌独赢）');
else bad('引擎亮牌资格口径不对');
if (/function viewCanShowHand\(view\)\{/.test(html) && /return !!view\.wonByFolds;/.test(html))
  ok('客户端亮牌入口走同一口径（viewCanShowHand）');
else bad('客户端亮牌条件口径不对');
const showBtnConds =
  (html.match(/\$\('#modal-show'\);\s*if\(showBtn\) showBtn\.hidden = !viewCanShowHand\(view\);/g) || []).length +
  (html.match(/const revealHtml = \(isMeSeat && viewCanShowHand\(view\)\)/g) || []).length;
if (showBtnConds === 2) ok('手牌原位亮牌钮与结算弹窗亮牌钮都走 viewCanShowHand（2 处）');
else bad(`亮牌钮还有硬编码条件（应有 2 处走 viewCanShowHand，实际 ${showBtnConds} 处）`);
if (/if\(!canShowHand\(E, seat\)\) return;/.test(html) && /if\(!canShowHand\(E, Game\.myIdx\)\) return;/.test(html))
  ok('房主中转与本端置标记都走 canShowHand（客人 / 单机同一口径）');
else bad('亮牌校验仍有第二套条件（房主或本端自行判断）');
// 19.3 对决舞台按「本端有没有牌面」遮蔽，不再靠 final 一刀切
if (/const reveal = !!\(A\.cards && B\.cards\);/.test(html) && /const maskA = selfMask===ci\.a \|\| !A\.cards;/.test(html) && /const maskB = selfMask===ci\.b \|\| !B\.cards;/.test(html))
  ok('对决舞台按每一侧是否有牌面分别遮蔽（maskA / maskB）');
else bad('对决舞台仍按 final / maskSeat 一刀切（闷牌一方会被舞台亮牌）');
if (!/maskSeat/.test(html)) ok('旧 maskSeat 单座位遮蔽已彻底移除（不留半套口径）');
else bad('仍残留 maskSeat 旧口径（与 maskA / maskB 双轨）');
// 19.4 牌面分层：大花色退居中、尺寸收小，与角标几何分开
if (/\.pcard \.pip\{[\s\S]{0,180}?font-size:calc\(var\(--w\)\*\.38\)/.test(html)) ok('中心大花色收小到 .38w（与角标几何分开）');
else bad('中心大花色仍是 .74w（任何档位都压在角标上）');
if (/\.pcard \.corner\.tl\{ top:5%; left:6%; \}/.test(html) && /\.pcard \.corner\.br\{ bottom:5%; right:6%; transform:rotate\(180deg\); \}/.test(html))
  ok('角标贴角 6% / 5%（给中心花色腾出留白）');
else bad('角标内缩量未改（中心花色仍会擦到角标）');
// 19.5 聊天行「名字：内容」与对局记录（自然主谓句）可一眼区分
if (html.includes('<span class="chat-sep">：</span>')) ok('聊天行名字后带中文冒号（名字：内容）');
else bad('聊天行缺中文冒号分隔');
if (html.includes('.chat-row .chat-sep{')) ok('冒号有独立样式（淡一档，不抢名字）');
else bad('冒号缺样式（沿用正文色会抢名字）');
if ((html.match(/chat-sep">：/g) || []).length === 1) ok('冒号只出现在聊天行模板一处（对局记录不跟着改）');
else bad('冒号出现在多处渲染里（聊天与记录口径又混了）');
if (html.includes("return esc(m).replace(/^(.*赢得底池.*)$/,'<b>$1</b>');")) ok('对局记录仍是自然主谓句渲染（不加冒号）');
else bad('对局记录渲染被改动（与聊天的区分度丢了）');

// 20) v5.0.2 牌面角标同轴（点数与小花色落在同一条竖直中线上）：
//     病根是负字距只加在末字之后——整串点数相对自身盒子右偏半格字距（19.2px 字号
//     下近 1px），小花色没有这层偏移，上下就对不齐。红线：角标点数不得再用负字距；
//     居中靠字号与对称外边距，不靠字距。
const rkRule = (html.match(/\.pcard \.corner \.rk\{[^}]*\}/) || [''])[0];
const stRule = (html.match(/\.pcard \.corner \.st\{[^}]*\}/) || [''])[0];
if (rkRule && !/letter-spacing:-[.\d]/.test(rkRule)) ok('角标点数不再用负字距（不再相对小花色右偏半格）');
else bad('角标点数又加了负字距（点数会相对小花色右偏，上下角标对不齐）');
if (/letter-spacing:0;/.test(rkRule)) ok('角标点数零字距（单字符与「10」都按自身字宽居中）');
else bad('角标点数未显式把字距归零（居中会随字体漂移）');
if (/margin:0 -\.05em;/.test(rkRule)) ok('两位点数靠对称负外边距裁字边（角标宽度不变、中线不动）');
else bad('两位点数缺对称裁边（角标被撑宽，会擦到中心花色）');
if (/margin-top:calc\(var\(--w\)\*\.008\)/.test(stRule)) ok('角标小花色保持同一竖直节奏（margin-top .008w）');
else bad('角标小花色的竖直间距被改动（点数与花色的上下关系会变）');
if ((html.match(/\.pcard \.corner \.(rk|st)\{/g) || []).length === 2) ok('点数与小花色各只有一条样式（上下两个角标共用，不留第二套）');
else bad('角标样式不止两条（上下角标可能各写一套口径）');

// 21) v5.1.0 首页四改 + 去全下边池改补码 + 全场总结算：
//     本节守「这一版到底改成了什么样」；补码记账与净盈亏守恒的行为由 tests/rebuy-summary.test.mjs 逐条跑。
// 21.1 首页四处
if (/\.id-card\{[\s\S]{0,200}?grid-template-columns:44px 1fr auto/.test(html)
  && html.includes('id="id-card-avatar"') && html.includes('id="id-card-name"') && html.includes('id="id-card-title"'))
  ok('个人名片行：头像色标 + 昵称 + 称号 + 编辑（一条网格，不再左右两套对齐）');
else bad('个人名片行缺失（欢迎行仍是左对齐 + 居中下划线链接）');
if (html.includes('>单机对局</button>') && html.includes('id="btn-start"') && !html.includes('id="btn-single"'))
  ok('1 + 2 主次按钮：主按钮定死「单机对局」，重复的单机胶囊已删');
else bad('主次按钮仍有重复的单机入口（#btn-single）或主按钮文案不一致');
if (!/id="guide-card"/.test(html) && !html.slice(html.indexOf('</style>')).includes('guide-mini'))
  ok('「新手三步」已删（v7.3.7 大道至简，首页只剩海报与行动）');
else bad('新手三步仍在首页');
if (/@media \(min-width:900px\)\{[\s\S]{0,400}?#screen-home \.home-card\{[\s\S]{0,260}?border-radius:30px/.test(html)
  && /\.btn-start\{ max-width:430px/.test(html))
  ok('桌面宽屏聚拢容器 + 主按钮收窄（430 / 桌面 380px，不再拉得过长）');
else bad('宽屏没有聚拢容器或主按钮仍未收窄');
// 21.2 规则：补码取代全下
if (/function rebuyChips\(E, idx, units\)\{/.test(html) && /p\.chips \+= add; p\.totalBuyIn \+= add; p\.rebuyCount/.test(html))
  ok('补码记账单点：chips / totalBuyIn / rebuyCount 一次写齐');
else bad('缺少补码记账函数（或三个字段没有一起写）');
if (/totalBuyIn: Number\.isFinite\(d\.totalBuyIn\)/.test(html)) ok('每位玩家的总买入初始化为初始带入（恢复时续用账目）');
else bad('玩家没有 totalBuyIn / rebuyCount 字段');
if (/\['look','call','fold','rebuy','borrow'\]\.includes\(a\.type\)/.test(html)) ok('补码是协议合法动作（客人可发、房主校验）');
else bad('协议不认 rebuy 动作（联机客人无法补码）');
if (/if\(p\.chips < c\) return '筹码不足，请补码或弃牌';/.test(html)) ok('跟注付不起时引擎明确要求补码或弃牌（不再部分支付 / 全下）');
else bad('跟注仍可部分支付（全下残留）');
if (/if\(p\.chips < need\)\{[\s\S]{0,260}?return \{type:'rebuy'\}/.test(html) && /function aiWantsRebuy\(E, p, per\)\{/.test(html))
  ok('单机 AI 钱不够时按人格决定补码或弃牌');
else bad('AI 钱不够时没有补码策略');
if (html.includes("if(short && (me.rebuyCount||0) < 3){") && html.includes("mkBtn('补码', 'rebuy'") && html.includes("' · 剩' + Math.max(0,3-(me.rebuyCount||0)) + '次'") && /hint\.innerHTML = '轮到你 · <b>筹码不够<\/b>，补码继续或弃牌'/.test(html))
  ok('操作行钱不够时只给「补码 + 弃牌」两个选择');
else bad('操作行仍会给出付不起的跟注 / 全下');
if (!/relief/.test(html)) ok('救济金彻底下线（不再有不记账的注资）');
else bad('仍有 relief 救济金残留（总结算会对不平）');
// 21.3 全场总结算页
if (/function summaryRows\(E, extraRows\)\{/.test(html) && /net:\(p\.chips\|\|0\) - totalBuyIn/.test(html)) ok('总结算净盈亏口径 = 最终筹码 − 总买入');
else bad('总结算没有净盈亏口径');
if (/id="summary-mask"/.test(html) && /id="summary-list"/.test(html) && /id="summary-copy"/.test(html) && /id="summary-home"/.test(html))
  ok('总结算页齐全：名单 / 复制战绩 / 返回首页');
else bad('总结算页缺元素');
if (/if\(\(E\.handsPlayed\|\|0\) < 1\)\{ toast\('本场还没打完一局，直接退出'\); leaveToHome\(\); return; \}/.test(html))
  ok('总结算只在打过至少 1 局时出现（一局没打完直接退）');
else bad('总结算缺少「至少 1 局」判据');
if (/function voidInProgressHand\(E\)\{[\s\S]{0,320}?p\.chips \+= p\.totalBet; p\.totalBet = 0;/.test(html) && /voidInProgressHand\(E\);/.test(html))
  ok('局中收场：进行中的一局作废（voidInProgressHand）、下注原路退回（账单不会把没派出的钱算成亏损）');
else bad('局中收场没有退回下注（净盈亏会对不平）');
if (html.includes("'合计净盈亏 0 · 账已对平'")) ok('总结算底部给出净盈亏合计（0 = 账已对平）');
else bad('总结算缺少合计行');
if (/id="btn-settle"/.test(html) && /function refreshGameMenuRows\(\)\{/.test(html) && /settleRow\.hidden = guestSide/.test(html))
  ok('牌桌菜单出口按身份分流：房主 / 单机「结束本场 · 看总结算」，客人「离开牌桌」');
else bad('牌桌菜单没有结束本场入口或身份分流');
if (/\.gm-row\[hidden\]\{ display:none !important; \}/.test(html))
  ok('菜单行 hidden 守卫生效（.gm-row 是 display:flex，不守一条就藏不住）');
else bad('缺 .gm-row[hidden] 守卫（离开牌桌与结束本场会同时出现）');

// 22) v5.2.0 九项优化：评审五项 + 真机反馈四项
// 22.1 版本握手：APP_VERSION 与首页标签 / sw.js 同步，HELLO / WELCOME 互带 ver
const swJs = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
if (html.includes(`const APP_VERSION = '${VERSION}'`) && swJs.includes(`const VERSION = '${VERSION}'`))
  ok('APP_VERSION / 首页标签 / sw.js VERSION 三处同版（' + VERSION + '）');
else bad('版本号三处不一致（APP_VERSION / 首页 / sw.js）');
if (/t:MSG\.HELLO, ver:PROTO_VERSION/.test(html) && (html.match(/t:MSG\.WELCOME, ver:PROTO_VERSION/g) || []).length === 2)
  ok('HELLO / WELCOME（座位 + 观战）互带 ver 版本握手');
else bad('版本握手缺失（新旧版本会混桌）');
if (html.includes("const PROTO_VERSION = 'v7.2.0'") && /function protoVersionOk\(ver\)\{ return ver === PROTO_VERSION; \}/.test(html))
  ok('协议版本 PROTO_VERSION 与展示版本 APP_VERSION 解耦（沿用 v6.9.5 握手值）');
else bad('协议版本未解耦（改小版本号会把朋友踢出房间）');
if (/if\(!protoVersionOk\(msg\.ver\)\)/.test(html) && html.includes("reason:'version'") && html.includes('与房主版本不一致，请刷新页面后重新加入'))
  ok('版本不一致双向拦截并明确提示刷新（房主拒老客人、客人拒老房主）');
else bad('版本不一致没有明确拦截与提示');
// 22.2 补码引擎守卫：付得起不许局中补码，等待者补码不重置行动者倒计时
if (html.includes("p.chips >= cmpNeed) return '筹码足够，无需补码'"))
  ok('局中补码只在付不起跟注（=比牌费）时开放（引擎守卫，与 UI 同口径）');
else bad('补码引擎无守卫（付得起也能局中加深 / 反复补码拖局）');
if (/E\.turn===actorIdx && !E\._rbResetDone/.test(html))
  ok('补码重置倒计时只限本人回合（等待入局者补码不延长他人时限）');
else bad('补码仍会重置当前行动者的倒计时');
// 22.3 总结算广播全桌 + 复制文案对齐
if (/SUMMARY:'summary'/.test(html) && /MSG\.SUMMARY,/.test(html) && /t:MSG\.SUMMARY, rows:summaryRows\(E, hostLedgerRows\(\)\)/.test(html))
  ok('总结算广播全桌（MSG.SUMMARY 房主→客人/观战，老客人丢弃无副作用）');
else bad('总结算仍只有房主看得到');
if (/function summaryTextFrom\(rows, meta\)/.test(html) && html.includes('🥇') && /function showSummaryFrom\(rows, meta, record, peek\)/.test(html))
  ok('复制战绩文案走行式纯函数（一人两行，微信粘贴不靠对齐）');
else bad('复制战绩文案未行式化');
// 22.4 飞筹落点头像：赢家收入恒从底池飞入头像，下注从头像飞出
if ((html.match(/querySelector\('\.avatar-wrap'\)/g) || []).length >= 2 && !/s\.top \+ 33/.test(html))
  ok('飞筹锚定头像（收池落点头像中心、下注起点头像中心，不再落座位顶部）');
else bad('飞筹仍锚定座位顶部（赢家收入不飞入头像）');
// 22.5 座位呼吸感 + 结算行对齐 + 按钮文案对齐 + 大屏
if (/\.seat-mid\{ bottom:41px; \}/.test(html) && /column-gap:7px; row-gap:1px/.test(html))
  ok('座位呼吸感：状态行与名牌留间隙、名牌内距放宽（舱体同步加高承接）');
else bad('座位仍拥挤（状态行贴名牌）');
if (/\.sd-row\{[^}]*grid-template-columns:26px minmax\(0,1fr\) 103px 54px 62px/.test(html) && html.includes('<span class="sd-tag">'))
  ok('结算行定宽五列（所有玩家手牌对齐成列）');
else bad('结算行手牌未对齐');
if (/class="amt"/.test(html) && !/class="sub">/.test(html))
  ok('操作按钮单行化（金额并入主文案，无空副行占位）');
else bad('操作按钮仍有空副行');
if (/@media \(min-width:1280px\)\{[\s\S]{0,200}?\.table\{ width:min\(78vw,1180px\)/.test(html))
  ok('大屏牌桌放大（1280+ 牌桌 1180 上限 + 座位同步放大）');
else bad('桌面端仍是手机页面居中');

// 23) v5.3.0 九项反馈
if (/function potAnchorEl\(\)\{ return document\.querySelector\('\.table-center'\)/.test(html)
  && (html.match(/const potEl = potAnchorEl\(\);/g) || []).length >= 2)
  ok('飞筹锚点恒为桌心（下注落点 + 收池起点都是底池中心，局末隐藏底池数字也不跑偏）');
else bad('飞筹仍锚 #pot-amount（局末被隐藏时从左上角飞出）');
if (/const MAX_SEATS = 8;/.test(html) && /7:\[\[50,86\]/.test(html) && /8:\[\[50,86\]/.test(html) && /8:\[\[50,84\.5\]/.test(html)
  && /Math\.min\(MAX_SEATS, n\)/.test(html) && !/players\.length >= 6|roster\.length>=6|count >= 6/.test(html))
  ok('联机座位上限 8（7/8 人桌面 + 竖屏坐标齐全，满员/补位/大厅空位同一口径）');
else bad('座位上限未升到 8 或坐标缺失');
if (/\.sd-row\.out\{ opacity:\.88; \}/.test(html) && /\.seat\.folded\{ opacity:\.62/.test(html))
  ok('弃牌提亮（结算页弃牌行 .88、桌上弃牌座位 .62）');
else bad('弃牌仍过暗');
if (!/data-season|seg-season|applySeason/.test(html))
  ok('季节主题零残留（v5.4.0 只加回主题色，不加回季节主题）');
else bad('季节主题残留');
if (/\.seat \.pcard, \.seat\.me \.pcard\{ --w:48px; \}/.test(html)
  && /\.seat \.pcard, \.seat\.me \.pcard\{ --w:36px; \}/.test(html))
  ok('所有座位手牌等大（桌面 48 / 手机 36，v5.4.0 再加大一档）');
else bad('手牌大小仍不一致');
if (!/\.seat\.folded \.bubble:not\(\.emoji\):not\(\.chat\)\{ display:none; \}/.test(html))
  ok('弃牌后行动/表情/文字气泡同槽轮换显示（v7.4.22）');
else bad('弃牌座位仍藏气泡');
if (/@media \(min-width:1024px\)\{[\s\S]{0,300}?\.seat \.plate \.nm\{ font-size:14px; font-weight:800; \}/.test(html))
  ok('桌面文字胶囊加大加粗（≥1024 名牌 14/800、标签与下注 12/800）');
else bad('桌面文字未加大');
if (/function stakeLevels\(ante\)\{ return \[1,2,4,8,16\]/.test(html)
  && (html.match(/class="raise-chip chip c\d+" data-jump="[0-2]"/g) || []).length === 3)
  ok('注额阶梯（引擎五档翻倍与 UI 三个目标钮同一口径）');
else bad('注额阶梯未落地');
if (/\.act-btn \.lbl,\.act-btn \.sub\{ display:flex; align-items:center; justify-content:center; width:100%/.test(html))
  ok('操作按钮文字上下左右居中');
else bad('按钮文字未居中');

// 24) v5.4.0 七项反馈（按钮真居中 / 手牌加大扇面等同 / 气泡 3 秒 / 文案行式 /
 //     主题色与牌背加回 / 局末桌心加大 / 结算手牌加大）
if (/\.act-btn\{ padding:0; gap:2px; letter-spacing:0; \}/.test(html)
  && /class="amt"/.test(html) && !html.includes("'<span class=\"sub\">'"))
  ok('操作按钮单行化（金额并入主文案，无空副行，四钮真居中）');
else bad('按钮仍有空副行');
if (/\.seat \.cards \.pcard \+ \.pcard, \.seat\.me \.cards \.pcard \+ \.pcard\{ margin-left:-11px; \}/.test(html))
  ok('扇面重叠全座位等同（自己的牌不再看着更小）');
else bad('扇面重叠仍不一致');
if (/const BUBBLE_MS = 3000;/.test(html) && /function restoreBubbles\(\)/.test(html)
  && (html.match(/showSeatBubble\(seatIdx, '(emoji|chat)'/g) || []).length === 2)
  ok('互动气泡固定 3 秒且重绘不消失（表情/文字同一口径）');
else bad('气泡时长或贴回逻辑不对');
if (/html\[data-theme="blue"\]/.test(html) && /html\[data-theme="red"\]/.test(html)
  && /html\[data-cardback="black"\]/.test(html) && html.includes('id="seg-theme"') && html.includes('id="seg-cardback"')
  && /tableTheme:'green', cardBack:'red'/.test(html))
  ok('主题色三款 + 牌背四款加回设置（新键名，老存档不突然变色）');
else bad('主题/牌背未加回或键名不对');
if (/\.table-center\.settled \.center-msg\{[\s\S]{0,200}?font-size:17px; font-weight:800/.test(html)
  && /\.table-center\.settled \.hand-label\{ font-size:16px/.test(html))
  ok('局末桌心文案加大加粗（赢家行 17/800 金字、牌型签 16）');
else bad('局末桌心文案未加大');
if (/\.sd-cards \.pcard\{ --w:33px; \}/.test(html) && /\.sd-cards \.pcard\{ --w:29px; \}/.test(html))
  ok('结算页手牌加大（桌面 33 / 小屏 29）');
else bad('结算手牌未加大');

// 25) v5.4.1 三项反馈（我的牌略大 / 状态行重设计 / 文案极简）
if (/\.seat\.me \.pcard\{ --w:54px; \}/.test(html) && /\.seat\.me \.pcard\{ --w:40px; \}/.test(html))
  ok('我的手牌比其他玩家大一档（桌面 54/48、手机 40/36）');
else bad('我的手牌未略大');
if (/\.state-dot\.blind/.test(html) && html.includes('state-dot fold') && !html.includes('<span class="fold-tag">弃牌</span>'))
  ok('v6.7.1 状态瘦身（闷/看/弃/掉线/观战改头像角标圆点，无并排药丸）');
else bad('状态角标瘦身未落地');
const sumFn = html.slice(html.indexOf('function summaryTextFrom(rows, meta){'), html.indexOf('function summaryText(E){'));
if (sumFn && !sumFn.includes('买入') && !sumFn.includes('余额') && /summaryWhen\(meta\.ts\)/.test(sumFn) && sumFn.includes('${sign}${fmtChips(Math.abs(r.net))}'))
  ok('复制战绩极简版（只留输赢+时间，无买入/余额）');
else bad('复制文案未极简');

// 26) v5.4.3 正确性包（评测发现）
if (/const labelPublic = true;/.test(html) && /label:pubLabel/.test(html))
  ok('摊牌牌型随双方亮牌公开（v5.4.17）');
else bad('摊牌牌型口径不对');
if (/totalBuyIn:E\.settings\.buyIn, rebuyCount:0, debt:0, borrowed:false, potWon:0/.test(html))
  ok('中途入座补齐记账字段（总结算不 NaN）');
else bad('中途入座字段不全');
if (!/s\.roster\.length > 6|i<6\)\{|E\.players\.length < 6/.test(html) && /s\.roster\.length > MAX_SEATS/.test(html))
  ok('8 人上限无 6 人残留（快照/等候区/加 AI 同一口径）');
else bad('仍有 6 人残留');
if (/handSeq,/.test(html) && /handSeq = Math\.max\(handSeq, s\.handSeq\)/.test(html) && /Game\.view = null; Game\.lastViewSig = null;/.test(html))
  ok('房主恢复局号续用 + 客人入座清旧画面');
else bad('恢复时序未修');
if (/function pickRaiseTarget/.test(html) && /raiseJumps/.test(html)) ok('AI 按注额阶梯跳档选目标（自定义底注不误弃）');
else bad('AI 阶梯选档未落地');
if (/_rbResetDone/.test(html)) ok('补码重置倒计时每回合至多一次');
else bad('补码拖局未封顶');
if (/\[0-9a-f\]\{32\}/.test(html) && /crypto\.getRandomValues\(b\)/.test(html))
  ok('客人身份 token 128 位随机');
else bad('token 仍可枚举');
if (/calc\(\(100dvh - 205px\) \* 1\.55\)/.test(html) && /max-width:1023px\) and \(orientation:portrait\)/.test(html))
  ok('桌宽高度预算 + 平板竖屏专属档');
else bad('几何修正缺失');

// 27) v5.4.4 三项反馈
if (/\(duelPending \|\| view\.phase==='ended'\) \? '' : \(view\.centerMsg \|\| ''\)/.test(html) && /view\.phase==='ended' \? \(parseInt\(view\.winAmount,10\)/.test(html)
    && !/\.table-center\.settled \.pot-amount,[\s\S]{0,80}display:none/.test(html))
  ok('局末桌心底池总额常显 + center-msg 去重');
else bad('局末桌心未只留底池');
if (!/id="modal-home"/.test(html) && !/modal-home/.test(html))
  ok('结算页已删除「返回主页」（防误触丢总结算）');
else bad('结算页仍有返回主页');
if (/zjh-last-summary/.test(html) && /btn-last-summary/.test(html) && /refreshLastSummaryBtn/.test(html))
  ok('总结算自动保存 + 首页「更多设置」回看入口');
else bad('总结算保险缺失');

// 28) v5.4.6 判定药丸常显
if (/hideDuelVisuals\(!!data\.final\)/.test(html) && /duel\.final && !duel\.verdictShown/.test(html))
  ok('决胜判定药丸覆盖上一条显示，仪式被打断也补显示');
else bad('判定药丸口径不对');

// 29) v5.4.7 决胜后底池不显示 0
if (!/rollPotToZero\(potAmt/.test(html) && /Game\.duelPotHold = data\.winAmount/.test(html) && /Game\.duelPotHold = null;\s*\n\s*if\(duel\.final/.test(html))
  ok('决胜派彩底池数字不滚到 0，局末常显总额');
else bad('决胜后底池仍会滚到 0');

// 30) v5.4.8 总结算可关闭
if (/id="summary-close"/.test(html) && /e\.target !== sumMaskEl/.test(html))
  ok('全场总结算右上角 × 与点空白处均可关闭（不离开牌局）');
else bad('总结算关闭入口缺失');

// 31) v5.4.9 收场口径
if (/E\.phase==='playing'\)\{ toast\('本局还没结束/.test(html)
    && /id="summary-home" type="button">结束本场</.test(html))
  ok('本局进行中拒绝结束本场；总结算页按钮为「结束本场」');
else bad('收场口径未更新');

// 32) v6.8.0 手牌直比：幽灵飞牌/箭头全撤，座位原地高光
if (!/duel-hand|duel-layer/.test(html) && /duel-arrow/.test(html) && /\.table\.dueling \.seat\.duel-seat \.cards\{ z-index:9; filter:drop-shadow/.test(html))
  ok('手牌直比：无幽灵层/箭头，双方座位手牌原地高光翻开（不放大）');
else bad('手牌直比未落地或幽灵残留');

// 33) v5.4.11 聊天口径
if (/CHAT_MAX = 15/.test(html) && /maxlength="15"/.test(html) && /max-width:calc\(10em/.test(html))
  ok('互动文字最多 15 字（v7.3.9），气泡限宽换行');
else bad('聊天口径未更新');

// 34) v5.4.14 旁观判定条完整 + 保存钮小巧
if (/胜 \$\{esc\(lName\)\}/.test(html) && /\.welcome-enter\{ justify-self:end/.test(html))
  ok('旁观判定条含胜负双方名，首页保存钮为右对齐小胶囊');
else bad('判定条/保存钮未更新');

// 35) v5.4.15 旁观决胜判定条状态化（打断补显示/跨局保留/迟到直显/重入安全）
if (/FINAL_PILL_MIN_MS = 4500/.test(html) && /hideCompareBannerForNewHand/.test(html)
  && /showVerdictPill\(verdictPillHTML\(data\), data\.final, key\)/.test(html)
  && /const cur = duel;/.test(html) && /hideCompareBanner\(true\)/.test(html))
  ok('决胜判定条状态化：打断补显示、跨局保留 4.5s、迟到直显、重入安全');
else bad('决胜判定条状态化未更新');

// 35) v7.4.13 非比牌结束谁胜也上顶部常驻药丸（覆盖旧中途判定）
if (/showVerdictPill\(endPillHTML\(view\), true, 'end:' \+ view\.handId\)/.test(html))
  ok('弃牌独赢/封顶摊牌/平分谁胜顶部常驻至下一局');
else bad('非比牌结束顶部常驻未落地');

// 36) v5.4.17 决胜双方亮牌
if (/decisiveReveal = !!\(E\.lastCompare && E\.lastCompare\.final/.test(html)
    && !/decisiveReveal = [^;]*blindHidden/.test(html)
    && /selfMask = \(party && meP && !meP\.seen && !ci\.final && ci\.loser !== view\.you\)/.test(html))
  ok('决胜比牌/摊牌双方亮牌（含闷牌），弃牌独赢仍保密');
else bad('决胜亮牌口径未更新');

// 37) v5.4.18 决胜结果等比牌动画判定后再公布
if (/duelPending/.test(html) && /Game\.pendingResult = \{ handId: view\.handId \}/.test(html))
  ok('决胜比牌结算条与桌心赢家等判定落定再公布');
else bad('决胜结果仍抢先公布');

// 38) v5.5.0 定版五项
if (/function sha256Hex/.test(html) && /E\.commits\[i\] = cardCommit/.test(html)
    && /revealSalt: \(ended && reveal/.test(html) && /modal-fair/.test(html))
  ok('发牌承诺-揭示：开局公布哈希、局末揭示已公开座位、结算页验算');
else bad('发牌承诺-揭示未落地');
if (/humanStats/.test(html) && /bluffBoost/.test(html) && /function aiOpponentModel/.test(html))
  ok('AI 对手建模（正常轻量/困难完整）+ 诈唬自适应');
else bad('AI 建模/诈唬未落地');
if (/createDynamicsCompressor/.test(html) && /createStereoPanner/.test(html) && /seatPan\(seatIdx\)/.test(html))
  ok('音效层次：限幅 + 混响发送 + 座位声像');
else bad('音效层次未落地');
if (/@keyframes deal-in\{[\s\S]{0,300}55%/.test(html) && /offset:0\.96/.test(html))
  ok('发牌弧线回弹 + 飞筹重力弧落地小弹');
else bad('动画物理感未落地');
if (/zjh-session-history/.test(html) && /btn-session-history/.test(html) && /hist\.slice\(0, 50\)/.test(html))
  ok('好友对局历史：本地保存 50 场，更多设置回看');
else bad('对局历史未落地');

// v5.5.1 更多设置去重复身份行 + 比牌败方弃牌态等落定
if (!/id="btn-edit-id"/.test(html) && !/sheet-id/.test(html)) ok('更多设置无重复头像编辑');
else bad('更多设置仍有重复身份行');
if (/compareFoldHold/.test(html)) ok('比牌未落定前败方不提前显弃牌');
else bad('比牌弃牌态提前显示');

// v5.5.2 设置折叠摘要初始化即有提示文字
if (/buildAppearanceSegs\(\);\s*refreshSettingsSummary\(\);/.test(html)) ok('设置摘要初始化刷新');
else bad('设置摘要初始化为空');

// v5.6.0 查看总结算与结束本场拆开
if (/btn-summary-peek/.test(html) && /showSummaryPeek/.test(html)) ok('随时查看总结算入口');
else bad('查看总结算入口缺失');

// v5.6.0 房主转让
if (/btn-transfer/.test(html) && /TRANSFER_OFFER/.test(html) && /sanitizeTransferState/.test(html) && /guestAutoMove/.test(html))
  ok('房主转让：局间选人+接受确认+全员自动重连');
else bad('房主转让未落地');
// v5.6.2 注额阶梯：封顶底注16倍，目标钮「升至 X」，无 +金额 换算残留
if (/maxStake:ante\*16/.test(html) && /function raiseTargets/.test(html) && html.includes("lbl.textContent = '加到 ' + (seenR ? t*2 : t)")
  && !/raiseNewStake|raiseTierOk|pickRaiseAmt|data-mult/.test(html))
  ok('加注：注额阶梯五档翻倍，目标钮显示升至单注，旧换算已清除');
else bad('注额阶梯未落地');
// 引擎/UI/AI 共用 raiseTargetOk 合法谓词
// v5.6.4 AI 档位合并为单点 tiers，判定面不减、调用点减少
if ((html.match(/raiseTargetOk\(/g) || []).length >= 5) ok('加注目标合法性同一谓词（引擎口径/UI置灰/AI选档）');
else bad('raiseTargetOk 未覆盖全部加注判定面');
// v5.6.2 菜单图标（v7.3.6 全菜单查重：主题调色盘/震动波/踢出人形×/结束旗帜/离开门）
if (/id="btn-summary-peek"[^>]*><svg class="ic"[^>]*><use href="#i-ledger"\/>/.test(html)
  && /id="btn-settle"[^>]*><svg class="ic"[^>]*><use href="#i-flag"\/>/.test(html)
  && /id="btn-exit"[^>]*><svg class="ic"[^>]*><use href="#i-door"\/>/.test(html)
  && /id="btn-theme-menu"[^>]*><svg class="ic"[^>]*><use href="#i-palette"\/>/.test(html)
  && /id="btn-to-spec"[^>]*><svg class="ic"[^>]*><use href="#i-eye"\/>/.test(html)
  && /id="i-ledger"/.test(html) && /id="i-door"/.test(html) && /id="i-swap"/.test(html))
  ok('菜单图标：账本/旗帜/门/调色盘/眼睛/双向箭头，全菜单贴切互不相同');
else bad('菜单图标仍重复');

// v5.6.4 AI 结构性决策：赔率/范围胜率/防守/建模助手齐备，且 AI 不读他人牌面
if (/function aiPotOdds/.test(html) && /function aiRangeEquity/.test(html)
  && /function aiDefenseP/.test(html) && /function aiOpponentModel/.test(html))
  ok('AI 结构性决策助手（底池赔率/范围胜率/防守频率/对手建模）');
else bad('AI 结构性决策助手缺失');
{
  const aiStart = html.indexOf('function aiDecideCore');
  const aiEnd = html.indexOf('</script>', aiStart);
  const aiSrc = html.slice(aiStart, aiEnd);
  const peek = /\.q\.cards|qq\.cards|opps[^;]*\.cards|targets[^;]*\.q\.cards/.test(aiSrc);
  if (!peek) ok('AI 决策不读他人牌面（只用自己牌 + 公开状态）');
  else bad('AI 决策疑似读取他人牌面');
}

// v5.7.0 精修包：转场 / 翻牌光泽 / 筹码落地阴影 / 判定条文字入场（纯表现层）
if (/@keyframes screen-in/.test(html) && /cur\.id === id\) return;/.test(html)
  && /@keyframes modal-spring/.test(html) && /@keyframes sheet-spring/.test(html)
  && /@keyframes pop-in/.test(html) && /@keyframes tray-in/.test(html))
  ok('页面转场：切屏淡入缩放（同屏守卫防重播）+ 弹窗弹簧上滑 + 菜单/浮层锚点入场');
else bad('页面转场未落地');
if ((html.match(/classList\.add\('flipped','sheen'\)/g) || []).length === 3
  && /@keyframes card-sheen/.test(html)
  && /function seatFaceBlocked\(view, seatIdx\)/.test(html))
  ok('翻牌光泽：三处翻牌同拍触发，遮蔽侧座位牌背不泄漏');
else bad('翻牌光泽未落地或遮蔽口径变化');
if ((html.match(/'0 22px 26px rgba\(0,0,0,\.16\)/g) || []).length === 2
  && (html.match(/'0 1px 3px rgba\(0,0,0,\.56\)/g) || []).length === 2)
  ok('筹码落地阴影：飞筹/收池升空扩散、落地收紧（v7.4.33 重量感）');
else bad('筹码落地阴影未落地');
if (/duel-pill-txt/.test(html) && /@keyframes pill-txt-in/.test(html))
  ok('判定条文字入场：单体上浮淡入，停留时序不动');
else bad('判定条文字入场未落地');
{
  const rm = html;
  if (/prefers-reduced-motion: reduce\)\{[\s\S]{0,400}\.screen\.active[\s\S]{0,400}\.duel-pill-txt\{ animation:none !important; \}/.test(rm))
    ok('精修包减弱动效整段关闭（转场/光泽/判定条文字）');
  else bad('精修包缺减弱动效守卫');
}

// v5.8.0 夜宴牌室：首页氛围层 / 烫金标题 / 黑金名片 / 按压触感 / 减弱动效守卫
if (/home-ambience/.test(html) && /@keyframes dust-drift/.test(html) && /@keyframes title-shimmer/.test(html))
  ok('夜宴牌室首页：暖灯浮尘氛围层 + 烫金标题流光（一次）');
else bad('夜宴牌室首页氛围未落地');
if (/--champagne:/.test(html) && /\.id-card\{[^}]*--hairline/.test(html) && /\.btn-start\{[^}]*62px/.test(html))
  ok('香槟金材料系统：黑金玩家卡 + 主行动金面按钮');
else bad('香槟金材料系统未落地');
if (/\.chip:not\(\.raise-chip\)::after/.test(html) && /\.pcard \.face\{[^}]*146,110,44/.test(html))
  ok('陶瓷筹码釉光 + 象牙纸牌面烫金边');
else bad('牌与筹码材料未落地');
if (/pointerdown/.test(html) && /Haptics\.play\('tap'\)/.test(html) && /button:focus-visible/.test(html))
  ok('操作手感：按压轻震同拍 + 金色焦点环');
else bad('操作手感未落地');
{
  const rm = html;
  if (/prefers-reduced-motion: reduce\)\{[\s\S]{0,300}\.home-ambience\{ display:none !important; \}[\s\S]{0,300}h1\.title\{ animation:none !important;/.test(rm))
    ok('夜宴牌室减弱动效整段关闭（浮尘/流光/按压过渡）');
  else bad('夜宴牌室缺减弱动效守卫');
}


// v5.8.1 签名层：光随人走 / 首页视差 / 香槟金环 / 筹码堆 / 荣誉时刻 / 分级震感
if (/--pot-glow/.test(html) && /chip-stack/.test(html) && /handLabelTier/.test(html))
  ok('签名层：底池辉光档位 + 筹码成列堆叠 + 豹子顺金烫金牌型');
else bad('签名层底池/荣誉未落地');
if (!/initHomeParallax/.test(html))
  ok('首页已静：三牌与标题不再随鼠标视差（v6.6.0）');
else bad('首页视差仍在');
if (/#f6e3ae/.test(html) && /ring-urgent/.test(html) && /patterns:\{[^}]*raise:16[^}]*\}/.test(html))
  ok('香槟金倒计时环 + 最后10秒脉冲 + 动作分级震感（v7.7.0 加注一记 16ms）');
else bad('光环/震感未落地');
{
  const rm = html;
  if (/prefers-reduced-motion: reduce\)\{[\s\S]{0,500}\.seat \.plate\.turn-ring\.urgent::after[\s\S]{0,300}animation:none !important;/.test(rm))
    ok('签名层减弱动效整段关闭（视差/脉冲/烫金/暗角）');
  else bad('签名层缺减弱动效守卫');
}

// v5.9.2 去宣言 + iOS 丝滑：首页中轴 / 毛玻璃 / 分段轨道 / sheet 橡皮筋拖拽
if (!/ink-column|table-inscription/.test(html) && /result-hand\.hl-high/.test(html))
  ok('去宣言：竖排对句与桌边微铭已移除，结算荣誉签保留');
else bad('宣言元素未清干净');
if (/#screen-home \.home-card\{ text-align:center; \}/.test(html) && /justify-content:center; margin-left:0/.test(html))
  ok('首页中轴构图：标题/牌徽/名片/行动居中协调');
else bad('首页未恢复居中');
if (/--ease-ios-spring/.test(html) && /backdrop-filter:blur\(12px\) saturate\(1\.4\)/.test(html) && /\.seg\{[^}]*border-radius:999px/.test(html))
  ok('iOS 语言：弹簧曲线 + 毛玻璃 + 分段控件轨道');
else bad('iOS 丝滑层未落地');
if (/initSheetDrag/.test(html) && /Math\.sqrt\(-raw\) \* 6/.test(html) && /drag\.v > \.55/.test(html))
  ok('sheet 橡皮筋拖拽 + 速度/位移吸附关闭');
else bad('sheet 拖拽未落地');
if (/deck-visual/.test(html) && /initOwnCardTilt/.test(html) && /--tiltx/.test(html))
  ok('发牌编舞牌堆现身 + 自己手牌 3D 倾斜光泽跟随');
else bad('发牌编舞/手牌倾斜未落地');
if (/applyDaypart/.test(html) && /data-daypart/.test(html) && /goldDustBurst/.test(html) && /ante\*50/.test(html))
  ok('时段氛围光温 + 大底池胜利金尘（小赢安静）');
else bad('时段氛围/金尘未落地');
if (/careerFrameTier/.test(html) && /frame-blackgold/.test(html) && /applyCareerFrame/.test(html))
  ok('段位边框：生涯胜场铜/银/金/黑金头像框');
else bad('段位边框未落地');
if (/setAmbience/.test(html) && /btn-ambience/.test(html) && /ambience:false/.test(html))
  ok('音景默认关、设置可开、关音效即停');
else bad('音景未落地');
{
  const rm = html;
  if (/prefers-reduced-motion: reduce\)\{[\s\S]{0,900}\.screen\.active/.test(rm) && /initSheetDrag[\s\S]{0,900}reducedMotion\(\)/.test(html))
    ok('v5.9.2 减弱动效整段关闭（转场/入场层级/sheet 拖拽）');
  else bad('v5.9.2 缺减弱动效守卫');
}

if (/function outcomeHold\(view\)/.test(html) && /outcomeHold\(view\) \? Math\.max\(0, \(p\.chips\|0\) - \(p\.potWon\|0\) - \(p\.joyNet\|0\)\)/.test(html) && /if\(!outcomeHold\(view\)\) renderLog/.test(html) && /决胜比牌中，落定后再看账/.test(html))
  ok('v5.9.2 决胜结局扣留门（底池/赢家/筹码/记录/看账）');
else bad('v5.9.2 结局扣留门未落地');

// v5.9.3 稳定视口与流畅度：app-shell 锁定 / 屏内滚动 / 去缩放转场 / 毛玻璃预算
if (/html,body\{ height:100vh; height:100dvh; overflow:hidden; \}/.test(html) && /#screen-game\{ height:100%; overflow:hidden; \}/.test(html))
  ok('app-shell 锁定：整页无滚动条，牌桌定高裁剪');
else bad('app-shell 未锁定（页面滚动条会回来）');
if (/#screen-home,#screen-lobby\{[^}]*overflow-y:auto; overflow-x:hidden;[^}]*scrollbar-width:none;/.test(html) && /\.modal,\.log-panel\{[^}]*scrollbar-gutter:stable;/.test(html))
  ok('屏内/弹窗内滚动：首页滚动条不占位，弹窗细条+稳定槽位不挤内容');
else bad('内部滚动口径未落地');
if (/@keyframes screen-in-ios\{ from\{ opacity:0; transform:translateY\(8px\); \}/.test(html) && /\.table\{ max-width:100%; \}/.test(html))
  ok('入桌无抖动：切屏去全屏缩放，桌宽不超包裹区');
else bad('切屏缩放/桌宽未收敛');
if (/\.modal,\.game-menu,\.log-panel,\.interact-tray,\.toast\{[^}]*backdrop-filter:none;/.test(html) && /page-hidden/.test(html) && /animation-play-state:paused/.test(html))
  ok('流畅度：近不透明面撤毛玻璃，隐藏页签暂停氛围动画');
else bad('毛玻璃预算/隐藏暂停未落地');

// v5.9.4 首页纵向节奏：底部安全距 / 卡片自然高 / 高度感知收紧 / 等候区同口径
if (/#screen-home\{ padding-bottom:calc\(28px \+ max\(env\(safe-area-inset-bottom/.test(html) && /@media \(max-width:640px\)\{[^}]*#screen-home\{ padding-top:12px; padding-bottom:calc\(34px/.test(html))
  ok('首页底部安全距常驻（桌面 28 / 手机 34 + safe-area，宿主底栏盖不到）');
else bad('首页底部安全距未落地');
if (/#screen-home \.home-card,#screen-lobby \.lobby-wrap\{ flex:0 0 auto; height:auto; \}/.test(html) && /@media \(max-height:780px\)\{[\s\S]{0,900}#screen-home \.home-alt-row\{ margin-top:12px; \}/.test(html) && /@media \(max-height:940px\)\{[\s\S]{0,2600}\.welcome-form\{/.test(html))
  ok('卡片自然高不压缩，矮窗两档收紧节奏（身份表单紧凑排），入口与版本号一屏可见');
else bad('高度感知节奏未落地');
if (/#screen-lobby\{ padding-bottom:calc\(34px \+ max\(env\(safe-area-inset-bottom/.test(html) && /@media \(max-height:780px\)\{[\s\S]{0,1600}#screen-lobby \.seat-row\{ padding:6px 11px; \}/.test(html))
  ok('等候区同口径：底部安全距 + 矮窗紧凑座位行，满员才内部滚动');
else bad('等候区纵向节奏未落地');

// v5.9.5 说明文字左对齐：玩法速览正文左排，中轴只管标题与行动（新手三步 v7.3.7 已删）
if (/\.rules\{[^}]*text-align:left;/.test(html))
  ok('玩法速览正文左对齐');
else bad('玩法速览正文未左对齐');

// v6.6.0 细节打磨包：四色牌面 / 读屏 / 热区 / 空异常态 / 图标 / 满桌几何
if (/fourColor:false/.test(html) && /data-fourcolor/.test(html) && /seg-fourcolor/.test(html)
  && /html\[data-fourcolor="1"\] \.pcard\.s2/.test(html) && /html\[data-fourcolor="1"\] \.pcard\.s3/.test(html))
  ok('四色牌面：默认关保经典红黑，设置可开（梅花绿/方块蓝），偏好持久化');
else bad('四色牌面未落地');
if (/手牌未公开/.test(html) && /faceShown/.test(html) && /ariaParts\.join/.test(html)
  && /role="status" aria-live="polite"/.test(html) && /底池 ' \+ potDisplayVal/.test(html))
  ok('读屏座位标签与视觉同一遮蔽口径（未公开牌面不进标签），底池/判定/回合 live region');
else bad('读屏标签未落地或有泄底风险');
if (/\.btn\{ min-height:44px; \}/.test(html) && /\.seg button\{ min-height:44px; \}/.test(html)
  && /\.emoji-btn::after\{[^}]*inset:-7px/.test(html) && /\.icon-btn::after\{ inset:-5px; \}/.test(html)
  && /\[tabindex\]:focus-visible/.test(html))
  ok('触控热区 ≥44px 全覆盖（长高或透明外扩），焦点环全覆盖');
else bad('热区/焦点环未收口');
if (/\.empty-state\{/.test(html) && /还没有记录/.test(html) && /还没有对局历史/.test(html)
  && /房主离开 · 等待恢复/.test(html) && /\.conn-dot\.wait/.test(html))
  ok('空/异常态统一质感：空状态有下一步，房主离开等待恢复有持续状态');
else bad('空/异常态未落地');
if (!/i-globe/.test(html) && /stroke-width="1\.7"/.test(html)
  && (html.match(/<symbol id="i-/g) || []).length === 23
  && (html.match(/viewBox="0 0 24 24"/g) || []).length >= 23)
  ok('图标系统统一：23 个符号图标同 24 viewBox/1.7 描边，动态图标（复制/菜单/音效/发送）改内联部件动画，未用符号已删');
else bad('图标系统未统一');
if (/8:\[\[50,84\.5\],\[13,75\],\[13,46\]/.test(html)
  && /\.table\[data-seats="8"\] \.seat\{ height:96px/.test(html)
  && /\.table\[data-seats="8"\] \.seat \.pcard\{ --w:30px; \}/.test(html))
  ok('8 人满桌手机几何：座位舱收紧 + 坐标拉开，360px 相邻座位不再重叠');
else bad('满桌几何未收紧');

// v6.7.0 21-40 全修断言
for (const [re,label] of [
  [/type:'borrow'|type === 'borrow'|'borrow'/,'22 借筹码'],[/首圈不能比牌/,'23 首圈禁比'],
  [/专吃豹子/,'25 判定顺序公开'],[/buyIn = v<=1\?500:\(v<=5\?1000:2000\)/,'26 带入联动'],
  [/joyMoney/,'27 喜钱'],
  [/grudge/,'29 AI记仇'],
  [/if\(d==='easy' && Math\.random\(\) < 0\.15\)[\s\S]{0,220}persona==='blind'/,'31 人格化失误'],
  [/stat-hero[\s\S]{0,140}净胜筹码/,'33 战绩净胜'],[/错过期间/,'34 重连摘要'],
  [/forAmount/,'35 金额分级'],[/SLOT_POS_L/,'36 横屏坐标'],
  [/genCode\(\)/,'37 房号随机生成（常用房号 v7.3.7 已删）'],
  [/PEER_HOSTS/,'40 信令备用'],
]) { if (re.test(html)) ok(label); else bad(label+' 缺失'); }


// v6.7.1 UI瘦身断言
for (const [re,label] of [
  [/\.round-dots\{display:none !important\}/,'圈数圆点撤下'],
  [/stake-line\.alarm/,'承诺异常报警'],
  [/pill-room'\); if\(pr\) pr\.title/,'承诺收进顶栏title'],
]) { if (re.test(html)) ok('v6.7.1 '+label); else bad('v6.7.1 '+label+' 缺失'); }
if (!/sl\.textContent \+= ' · 发牌承诺/.test(html)) ok('v6.7.1 承诺不常驻桌心'); else bad('承诺仍常驻桌心');


// v6.7.2 去繁就简断言:同槽气泡 + 花哨可见层已撤
for (const [re,label] of [
  [/气泡同槽/,'互动气泡同槽'],[/const EMOJIS = \['😀','😎','😭','🔥','👍','😱','🤔','💪'\]/,'原表情集'],[/const PROPS = \{ egg:\{ emoji:'🥚', name:'鸡蛋' \}, flower:\{ emoji:'🌸', name:'花' \}, kiss:\{ emoji:'💋', name:'飞吻' \} \}/,'原道具集'],[/boot-loading/,'简单加载提示'],
]) { if (re.test(html)) ok('v6.7.2 '+label); else bad('v6.7.2 '+label+' 缺失'); }
for (const [re,label] of [
  [/bubble interact/,'气泡分槽残留'],[/saveShareImage|summary-share-img/,'分享图残留'],
  [/maybeTutorial|tutorial-bubble/,'新手引导残留'],[/boot-skeleton/,'骨架屏残留'],
  [/blindWarnHand/,'预警横幅残留'],[/🍅|🍺|🤑/,'新增表情道具残留'],
]) { if (!re.test(html)) ok('v6.7.2 已撤 '+label); else bad('v6.7.2 '+label); }

// v6.8.0 手牌直比断言
for (const [re,label] of [
  [/seatFlipHTML\(c, srSeatCardFlipped\(seatIdx, i\)/,'手牌直比'],[/duel-winner/,'赢家金光'],[/duel-loser/,'输家变暗'],
  [/srV\.verdict = true/,'判定拍才挂标签光效'],[/clearDuelSeatFx/,'座位光效清理'],
]) { if (re.test(html)) ok('v6.8.0 '+label); else bad('v6.8.0 '+label+' 缺失'); }

// v6.8.1 比牌氛围断言
for (const [re,label] of [
  [/duel-final/,'决胜暗角'],[/pot-verdict-flash/,'判定拍底池金光'],[/flipHeavy/,'末张重音'],
  [/flipLight/,'逐张轻音'],[/transition-duration:\.56s/,'翻牌放慢'],[/\.table\.decisive-dim \.decisive-veil\{ opacity:1; \}/,'氛围层'],
]) { if (re.test(html)) ok('v6.8.1 '+label); else bad('v6.8.1 '+label+' 缺失'); }

// v6.8.2 首圈禁比与比牌箭头断言
for (const [re,label] of [
  [/首圈不能比牌/,'引擎首圈禁比'],[/view\.round>=2/,'UI首圈无比牌钮'],
  [/showDuelArrow/,'弧线箭头'],[/hideDuelArrow/,'箭头淡出清理'],
]) { if (re.test(html)) ok('v6.8.2 '+label); else bad('v6.8.2 '+label+' 缺失'); }
if (/首圈双倍|首圈比牌费双倍/.test(html)) bad('v6.8.2 首圈双倍费残留'); else ok('v6.8.2 首圈双倍费已删');

// v6.8.7 决胜双倍开关断言（默认关=比牌费=跟注价；开=双看牌决胜双倍）
if (/duelDouble/.test(html) && /seg-duel-host/.test(html) && /seg-duel-single/.test(html) && /view\.duelDouble && opp && me\.seen && opp\.seen/.test(html) && /E\.settings\.duelDouble/.test(html)) ok('v6.8.7 决胜双倍开关（设置/引擎/UI同口径）'); else bad('v6.8.7 决胜双倍开关未落地');
if (/ante\*8, Math\.min\(cost|决胜夹逼|决胜双看牌比牌费夹|huDouble/.test(html)) bad('v6.8.7 决胜封顶下限残留'); else ok('v6.8.7 决胜封顶下限已删');
if (/底池封顶开牌|底池达底注/.test(html)) bad('v6.8.7 底池×200强制开牌残留'); else ok('v6.8.7 底池×200强制开牌已删（只认圈数封顶）');


// v6.8.4 箭头补全与闷牌自由
if (/duel-arrow-head/.test(html) && /hs=17/.test(html) && /\.duel-arrow polygon\{fill:rgba\(255,217,122,1\)/.test(html))
  ok('v6.8.4 比牌弧线带放大金色箭头指向被比方');
else bad('v6.8.4 比牌箭头未补全');
if (!/autoSeen|lookDiscount|blindWarn|state-dot warn/.test(html) && /if\(act\.type==='look'\)\{[\s\S]{0,90}p\.seen = true/.test(html))
  ok('v6.8.4 闷牌不限圈数:无自动看牌/预警/半价残留');
else bad('v6.8.4 自动看牌残留未清');

// v6.9.0 决胜双倍付不起不摆五钮:该状态加注必然禁用(cost=2×stake、
// cmpCost=4×stake、最低加注看牌价同为4×stake),不渲染加注钮回四钮同排
if (/const duelRebuy = view\.round>=2 && cmpCost > cost && me\.chips < cmpCost && \(\(me\.rebuyCount\|\|0\) < 3 \|\| !me\.borrowed\)/.test(html) && /if\(!duelRebuy\)\{\s*const raiseTgts = view\.round >= view\.maxRounds \? \[\] : raiseTargets\(view\.stake/.test(html))
  ok('v6.9.0 决胜双倍付不起时不渲染必然禁用的加注钮（四钮同排）');
else bad('v6.9.0 五钮状态未消除（加注钮未按 duelRebuy 守卫）');
if (/mkBtn\('补码', 'rebuy', \(\)=>doAction\(\{type:'rebuy'\}\), view\.buyIn\)/.test(html) && /决胜双倍 <b>' \+ cmpCost \+ '<\/b> · 补码剩'/.test(html))
  ok('v6.9.0 决胜补码钮短标签「补码」+金额，剩余次数在提示行');
else bad('v6.9.0 决胜补码短标签/提示行剩余次数缺失');
// 长标签只剩空间够的两处（筹码不够跟注二钮、未入局一钮），决胜分支不得再用
if ((html.match(/mkBtn\('补码', 'rebuy', \(\)=>doAction\(\{type:'rebuy'\}\), view\.buyIn \+ ' · 剩'/g) || []).length === 2)
  ok('v7.1.2 补码钮精简文案「补码 2000 · 剩N次」仅二钮/一钮状态两处');
else bad('v6.9.0 补码长标签出现次数异常（决胜四钮分支可能又挤了）');

if (/#action-btns\.row2 \.act-btn\{ flex:1 1 0; width:auto; max-width:132px/.test(html) && (html.match(/classList\.add\('row2'\)/g) || []).length === 4)
  ok('v6.9.0 一/二钮补码长标签放宽至132px上限（360px不裁）');
else bad('v6.9.0 row2 放宽缺失（一/二钮长标签可能被裁）');

// v6.9.0 UI打磨:toast挂顶栏下不遮桌,筹码三位面额收字号防溢出
if (/\.toast\{top:calc\(env\(safe-area-inset-top,0px\) \+ 54px\);bottom:auto/.test(html) && /chip\.d3/.test(html) && /length>=3\?' d3'/.test(html))
  ok('v6.9.0 toast顶栏下细条不遮桌;底池筹码三位面额防溢出');
else bad('v6.9.0 toast/筹码打磨未落地');

// v6.9.1 速览精简/亮牌提示贴手牌/箭头直实线/筹码居中
if (/toast-near-hand/.test(html) && /toast\('已亮牌', 2600, true\)/.test(html) && /function positionNearHandToast\(t, inSlot\)/.test(html))
  ok('v6.9.1/v6.10.2 已亮牌提示锚定手牌正上方,不盖牌面,其余toast仍挂顶栏下');
else bad('v6.9.1 亮牌提示位置未落地');
if (/M \$\{sx\} \$\{sy\} L \$\{ex\} \$\{ey\}/.test(html) && /\.duel-arrow\{z-index:2\}/.test(html) && /\.duel-arrow path\{stroke-dasharray:none;animation:none\}/.test(html) && !/Q \$\{cx\}/.test(html))
  ok('v6.9.1 比牌箭头直实线,层级在底池托盘之下');
else bad('v6.9.1 箭头直实线未落地');
if (/\.chip,\.pot-chips \.chip-stack \.chip,\.fly-chip\{display:inline-grid;place-items:center/.test(html))
  ok('v6.9.1 底池筹码/飞筹数字上下左右居中');
else bad('v6.9.1 筹码数字居中未落地');
if (/专吃豹子/.test(html) && !/PeerJS 公共信令/.test(html) && !/公平与信任边界/.test(html))
  ok('v6.9.1 玩法速览精简至核心规则');
else bad('v6.9.1 玩法速览未精简');

// v6.9.2 气泡防闪烁:同一气泡保留节点/贴回no-anim/行动气泡只首帧动画/过期淡出
if (/\.bubble\.no-anim\{ animation:none !important; \}/.test(html) && /data-bid=/.test(html) && /entry\.animated/.test(html) && /actBubbleState/.test(html) && /classList\.add\('fading'\)/.test(html))
  ok('v6.9.2 互动/行动气泡存续期不重播动画,过期平滑淡出');
else bad('v6.9.2 气泡防闪烁未落地');

// v6.9.3 比牌箭头画过去:dashoffset生长绘制约0.35s,箭头绘制完成时出现,减弱动效直接显示
if (/\.duel-arrow path\{transition:stroke-dashoffset \.35s/.test(html) && /\.duel-arrow\.on polygon\{opacity:1\}/.test(html) && /pathEl\.style\.strokeDashoffset=String\(drawLen\)/.test(html) && /pathEl\.style\.strokeDashoffset='0'/.test(html))
  ok('v6.9.3 比牌箭头从发起方画向被比方,箭头绘制完成时出现');
else bad('v6.9.3 箭头画过去未落地');

// v6.9.5 手机+平板适配:旋转锁解除/矮屏自己座位上移/平板竖屏收比例放大
if (/\.rotate-lock\{display:none !important\}/.test(html) && /max-height:700px/.test(html) && /min-width:641px\) and \(max-width:900px/.test(html))
  ok('v6.9.5 横屏旋转锁解除,矮屏座位上移,平板竖屏牌桌收比例');
else bad('v6.9.5 手机平板适配未落地');

// v6.9.6 稳健性加固六项断言
// 1) 协议版本解耦 + PWA 更新提示（不强刷：waiting → 点击 SKIP_WAITING → controllerchange）
if (/id="sw-update"/.test(html) && /\.sw-update\[hidden\]\{display:none !important\}/.test(html) && /updatefound/.test(html) && /SKIP_WAITING/.test(html) && /controllerchange/.test(html))
  ok('v6.9.6 PWA 更新提示条：悬浮胶囊（v7.3.7 重设计）+ 点击 SKIP_WAITING + controllerchange 刷新');
else bad('v6.9.6 PWA 更新提示未落地');
if (/self\.addEventListener\('message'/.test(swSource) && /SKIP_WAITING/.test(swSource) && !/addAll\(SHELL\)[\s\S]{0,80}skipWaiting/.test(swSource))
  ok('v6.9.6 sw.js 安装不自动 skipWaiting（由页面确认后才接管）');
else bad('v6.9.6 sw.js 仍安装即 skipWaiting（对局中途会被强刷）');
// 2) 客人身份按房号持久化（localStorage 24h → sessionStorage → 内存）
if (/GUEST_ID_KEY = 'zjh-guest-id-'/.test(html) && /GUEST_ID_TTL = 24\*60\*60\*1000/.test(html) && /function pruneGuestTokens\(\)/.test(html) && /sessionStorage\.setItem\(k, rec\)/.test(html) && /const guestMemTok = \{\}/.test(html))
  ok('v6.9.6 客人身份按房号存 localStorage（24h 过期 + 过期清理 + sessionStorage/内存降级）');
else bad('v6.9.6 客人身份持久化未落地');
if (/function adoptGuestToken\(fromCode, toCode\)/.test(html) && /if\(prevMode === 'guest' && prevCode && prevCode !== code\) adoptGuestToken\(prevCode, code\)/.test(html))
  ok('v6.9.6 房主转让换房号时身份 token 随行');
else bad('v6.9.6 房主转让未保留客人身份 token');
// 3) 复制兜底统一
if (/function copyText\(text\)/.test(html) && /document\.execCommand\('copy'\)/.test(html) && (html.match(/copyText\(/g) || []).length >= 3)
  ok('v6.9.6 复制统一走 copyText（Clipboard API → textarea+execCommand 兜底）');
else bad('v6.9.6 复制兜底未统一');
if (!/navigator\.clipboard\.writeText\(invite\)\.then\(\(\)=>toast/.test(html) && /const ok = await copyText\(inviteCopyText\(room, link, Math\.random\(\)\)\)/.test(html))
  ok('v6.9.6 复制邀请文案接入共享兜底（v7.0.3 直达剪贴板）');
else bad('v6.9.6 复制邀请文案仍无降级兜底');
// 4) 异常诊断日志
if (/window\.__zjhErrLog = window\.__zjhErrLog \|\| \[\]/.test(html) && /function reportErr\(tag, err\)/.test(html) && /log\.length > 30/.test(html) && /addEventListener\('unhandledrejection'/.test(html) && /reportErr\('host-data', e\)/.test(html) && /reportErr\('guest-id', e\)/.test(html) && /reportErr\('sw', e\)/.test(html) && /reportErr\('clipboard', e\)/.test(html))
  ok('v6.9.6 诊断日志：__zjhErrLog 30 条环形 + 全局监听 + 关键 catch 接入 reportErr');
else bad('v6.9.6 诊断日志未落地');
// 5) 跨网兜底：可注入自有 TURN（默认无凭证）+ 超时可操作提示
if (/function extraTurnServers\(\)/.test(html) && /window\.ZJH_TURN/.test(html) && /getItem\('zjh-turn'\)/.test(html) && /\^turns\?:/.test(html) && /extra\.concat\(PEER_CONFIG\.config\.iceServers\)/.test(html))
  ok('v6.9.6 支持运行时/本地注入自有 TURN（仅 turn/turns，默认不启用）');
else bad('v6.9.6 TURN 注入未落地');
if (/跨网可换 4G\/5G 再试，或换对方当房主/.test(html))
  ok('v6.9.6 连接超时给出可操作提示（换 4G/5G 或换房主）');
else bad('v6.9.6 连接超时提示未更新');
// 6) 单文件可维护性：模块分区目录注释（仍保持单文件）
if (readFileSync(new URL('../src/README.md', import.meta.url),'utf8').includes('06-engine-ai.html') && /const RoomLogic = \{/.test(html) && !/<script[^>]+type="module"/.test(html))
  ok('v6.9.6 src 分片目录（仍单文件交付）');
else bad('v6.9.6 模块分区目录缺失或破单文件');

// v6.9.7 比牌翻牌音画同步
// 1) 音效落点对齐 90°：DUEL_FLIP_MID_MS 常量 + duelAt(mid) 延迟 + 判定拍后不补响
if (/const DUEL_FLIP_MID_MS = 108;/.test(html) && /const heavy = \(k === duel\.lastFlipK\);/.test(html) && /duelAt\(mid, \(\)=>\{[\s\S]{0,160}duel\.verdictShown\) return;/.test(html) && /if\(heavy\) AudioFX\.flipHeavy\(\); else AudioFX\.flipLight\(k\);/.test(html))
  ok('v6.9.7 翻牌音改到 90° 中点（108ms）落点，判定后不补响、重音只认实际末张');
else bad('v6.9.7 翻牌音画同步（90° 落点）未落地');
// 2) 比牌中自己手牌与座位同速 .56s；平时看牌仍 .95s；减弱动效 none
if (/\.table\.dueling \.flip-inner\.my-flip\{transition:transform \.56s var\(--ease-flip\)\}/.test(html) && /\.flip-inner\.my-flip\{ transition:transform \.95s/.test(html) && html.includes('.table.dueling .flip-inner.my-flip{transition:none}'))
  ok('v6.9.7 比牌期间 .my-flip 与 .seat-flip 同速 .56s（平时 .95s，减弱动效 none）');
else bad('v6.9.7 比牌手牌翻牌速度未统一');
// 3) 逐张翻状态由 duel.flipped 驱动（初始不翻）+ 起翻前 reflow
if (/srSeatCardFlipped\(seatIdx, i\)/.test(html) && !/seatFlipHTML\(c, Game\.seatReveal\.flipAnimated/.test(html) && /void table\.offsetWidth;/.test(html) && /duel\.lastFlipK = -1;/.test(html))
  ok('v6.9.7 座位手牌按 duel.flipped 逐张落位，起翻前强制 reflow 第 1 张不跳帧');
else bad('v6.9.7 逐张翻牌/首张 reflow 未落地');
// 4) 协议版本不变
if (html.includes("const PROTO_VERSION = 'v7.2.0'"))
  ok('v6.9.7 纯客户端表现修复：PROTO_VERSION 保持 v6.9.5');
else bad('v6.9.7 改动 PROTO_VERSION（不应踢掉老页面玩家）');

// v6.8.8 箭头终点按方向选锚点:自上而下/左右→手牌边缘,自下而上→头像胶囊边缘
if (/handRect/.test(html) && /plateRect/.test(html) && /upToPlate/.test(html) && /GAP=6/.test(html) && /edge\(ra,ca,ux,uy\)/.test(html) && /edge\(rb,cb,-ux,-uy\)/.test(html))
  ok('v6.8.8 比牌箭头终点按方向落手牌/头像胶囊边缘外侧,不压牌面名牌');
else bad('v6.8.8 箭头终点锚点未落地');

// v6.9.4 UI顶级打磨:角标双编码/判定药丸长名字/横屏均匀
if (/state-dot seen">看/.test(html) &&
    /function duelPillFontSize\(text, availPx\)/.test(html) &&
    /SLOT_POS_L = \{/.test(html))
  ok('v6.9.4 角标双编码、判定药丸长名字完整、横屏坐标均匀');
else bad('v6.9.4 UI顶级打磨未落地');

// v6.9.8 评审修复
// 1) 未看牌自己手牌不入 DOM：myFlipHTML 未揭示时牌面为空、无花色 class
if (/const showFace = !!seen \|\| !!\(duelFlipped && duelFlipped\.has\(i\)\);/.test(html) &&
    /showFace \? `<div class="face/.test(html) && /: '<div class="face" aria-hidden="true"><\/div>'/.test(html))
  ok('v6.9.8 未看牌时自己手牌牌面不入 DOM（空牌面、无点数花色文本）');
else bad('v6.9.8 未看牌牌面仍可能进入 DOM');
// 2) 结算口径（v7.1.1 精简）：判定药丸与结算条只报净额/净胜，底池桌心已显示不再重复
if (!/底池 \$\{data\.winAmount\}/.test(html) && /function endPillHTML/.test(html) && /第 \$\{view\.handId\} 局/.test(html) && !/底池 \$\{potAmt\}/.test(html) && !/· 赢 \$\{data\.winAmount\}/.test(html))
  ok('v7.4.13 顶部报谁胜净额、结算条只报局数与我的净额（底池桌心已显示）');
else bad('v7.1.1 结算去底池口径未落地');
// 3) 新手语义：跟注按钮只写实付金额（v7.0.4 去 ×2 后缀，读屏保留翻倍语义）、加注封顶原因、比牌提示去金光且按钮纯文字无图标
if (!html.includes("'跟注×2'") && /看牌后跟注，金额翻倍/.test(html) && /已封顶/.test(html) && html.includes('rgba(159,196,222,.9)') && html.includes("mkBtn('比牌','warn'") && !html.includes('i-swords'))
  ok('v7.0.4 跟注去×2后缀/比牌纯文字无图标，加注已封顶标注在位，比牌首次提示不再金光抢主操作');
else bad('v6.9.8 新手语义标注未落地');
// 4) 结算明细亮牌口径 + 单机跳到结算
if (/比牌出局/.test(html) && /未亮牌/.test(html) && /跳到结算/.test(html) && /function fastForwardSingle\(\)/.test(html))
  ok('v6.9.8 结算明细区分比牌出局/未亮牌，单机弃牌后可跳到结算');
else bad('v6.9.8 结算亮牌口径或跳到结算未落地');
// 5) 协议版本不变（outByCompare 为追加字段，老客户端忽略）
if (html.includes("const PROTO_VERSION = 'v7.2.0'"))
  ok('v6.9.8 PROTO_VERSION 保持 v6.9.5（不踢老页面玩家）');
else bad('v6.9.8 改动 PROTO_VERSION（不应踢掉老页面玩家）');

// v6.10.0 邀请链接 / 桌面宽屏 / 工程小债
// 1) 邀请链接：按钮、参数解析、入座清参数，密码不进链接
if (html.includes('id="btn-copy-invite"') && /function parseRoomParam\(search\)/.test(html) &&
    /function inviteLinkFor\(code, loc\)/.test(html) && /applyInviteParam\(\);/.test(html) &&
    (html.match(/clearInviteParam\(\);/g) || []).length >= 2)
  ok('v6.10.0 邀请链接在位（复制按钮/自动填房号/入座清参数）');
else bad('v6.10.0 邀请链接未落地');
// 2) 桌面宽屏两档放大
if (html.includes('.table{ width:min(84vw,1320px,calc((100dvh - 190px) * 1.62)); aspect-ratio:1.62/1; }') &&
    html.includes('.table{ width:min(86vw,1480px,calc((100dvh - 180px) * 1.68)); aspect-ratio:1.68/1; }'))
  ok('v6.10.0 桌面宽屏 ≥1280/≥1600 两档牌桌放大');
else bad('v6.10.0 桌面宽屏档未落地');
// 3) 协议版本不变（邀请链接纯客户端）
if (html.includes("const PROTO_VERSION = 'v7.2.0'"))
  ok('v6.10.0 PROTO_VERSION 保持 v6.9.5（不踢老页面玩家）');
else bad('v6.10.0 改动 PROTO_VERSION（不应踢掉老页面玩家）');


// v6.10.1 牌桌设计十项
if (/\.interact-tray\{ bottom:calc\(100% \+ 8px\)/.test(html)) ok('v6.10.1 互动托盘移到操作坞上方，不遮按钮行');
else bad('v6.10.1 互动托盘仍遮操作坞');
if (/function actBubbleState\(prev, key, now\)/.test(html) && /until:Infinity/.test(html) && /data-act-bub/.test(html) &&
    /const mergedLabel = handLabelShow && actBubShow;/.test(html) && /seat-hand-label\.merged/.test(html))
  ok('v7.4.22 行动常驻 + v7.4.24 牌型·动作合并胶囊零新增高度');
else bad('v7.4.22/v7.4.24 行动常驻或合并胶囊未落地');
if (/\$\{dealerBadge\}\$\{crownHTMLFor\(view, seatIdx\)\}<\/span>/.test(html) && /fmtPlateChips\(dispChips\)\)\}<\/span><\/span>\$\{stateDot\}/.test(html) && !/const secBadge = isTurn/.test(html) && !/createElement\('span'\); sec\.className = 'turn-sec'/.test(html))
  ok('状态徽章胶囊右侧居中（v7.0.7 用户定版），头像秒徽已删');
else bad('状态角标/秒徽未去重');
if (/sd-net/.test(html) && /const pNet = handNetOf\(p\);/.test(html) && /sd-net \$\{netCls\}/.test(html))
  ok('v6.10.1 结算明细每行补净盈亏，桌心只留底池');
else bad('v6.10.1 结算去重/明细净额未落地');
if (/\.act-btn\.primary\{ background:linear-gradient\(180deg,var\(--gold-bright\),#e08e1b\)/.test(html) &&
    /\.act-btn\.raise\{ background:linear-gradient\(180deg,#33566b,#1f3d4f\)/.test(html))
  ok('v6.10.1 跟注金色主按钮、加注蓝灰次级');
else bad('v6.10.1 操作坞主次未修正');
if (/duelPendingHint/.test(html) && /hint\.innerHTML = '比牌中…'/.test(html))
  ok('v6.10.1 比牌对决文案不抢跑，选人药丸上移');
else bad('v6.10.1 比牌文案/药丸未修正');
if (/prop-eligible/.test(html) && /prop-ineligible/.test(html) && !/toast-dock/.test(html) &&
    /选完道具待扔不再弹提示/.test(html))
  ok('投掷只亮在座座位（含弃牌），选人无 toast 只靠金圈');
else bad('v6.10.1 投掷选人未修正');
if (/hand-label\.hl-low/.test(html) && /hand-label\.hl-mid/.test(html) && /hand-label\.hl-high/.test(html) && /function handLabelTier\(label\)/.test(html))
  ok('v6.10.1 牌型标签按牌力三档配色');
else bad('v6.10.1 牌型标签分档未落地');
if (/\.seat\.me \.cards \.pcard \+ \.pcard\{ margin-left:-8px; \}/.test(html))
  ok('v6.10.1 自己手牌重叠收窄到 -8px');
else bad('v6.10.1 手牌重叠未收窄');
if (/function fmtPlateChips\(n\)/.test(html))
  ok('v6.10.1 筹码大额缩写');
else bad('v6.10.1 名牌钳制未落地');
if (html.includes("const PROTO_VERSION = 'v7.2.0'"))
  ok('v6.10.1 PROTO_VERSION 保持 v6.9.5');
else bad('v6.10.1 改动 PROTO_VERSION');

// v6.10.2 昵称永不截断（6 字上限+（你）完整显示）/ 已亮牌提示不遮手牌
if (/\.seat \.plate \.nm,\.seat\.me \.plate \.nm\{ max-width:none; overflow:visible; text-overflow:clip; \}/.test(html) &&
    !/\.seat \.plate \.nm\{ max-width:(72|48)px/.test(html) && !/\.seat\.me \.plate \.nm\{ max-width:62px/.test(html))
  ok('v6.10.2 名牌昵称无省略钳制，6 字+（你）完整显示');
else bad('v6.10.2 昵称仍有省略钳制');
if (!/function nmTierCls/.test(html) && !/\.(nm|sd-name|cmp-name)\.n[57]\{/.test(html) &&
    /function nameFontScale\(len\)/.test(html) && /const nmCls = nameLenCls\(p\.name\);/.test(html) &&
    /grid-template-areas:"av nm st" "av ch st";/.test(html))
  ok('昵称字号按字数自动收放（v7.1.0 nameFontScale 阶梯），全桌等宽胶囊完整显示');
else bad('v7.1.0 昵称字号阶梯未落地');
if (/function positionNearHandToast\(t, inSlot\)/.test(html) && /a\.top - h - 10/.test(html) &&
    !/toast-near-hand\{top:(30|34)%/.test(html))
  ok('v6.10.2 已亮牌提示 JS 锚定手牌正上方，不盖牌面/名牌/底池/操作坞');
else bad('v6.10.2 已亮牌提示未锚定手牌');

if (/function needCallAmount\(stake, seen\)\{ return seen \? stake \* 2 : stake; \}/.test(html) &&
    /需跟 <b>\$\{fmtChips\(need\)\}<\/b>/.test(html) && /const cost = needCallAmount\(view\.stake, me\.seen\);/.test(html))
  ok('v6.10.2 别人回合提示行常驻需跟金额，与跟注按钮同一口径');
else bad('v6.10.2 需跟金额提示未落地');

// v7.0.0 字号升档提对比度 / 恶意客人测试定版
if (/--nm-base:12\.6px; width:max-content; max-width:118px/.test(html) &&
    /\.stake-line\{ font-size:12\.5px; font-weight:700; color:rgba\(255,244,214,\.88\); \}/.test(html) &&
    /--nm-base:16px; max-width:163px/.test(html))
  ok('v7.0.0 昵称/筹码/单注行字号升档提对比度，全员统一字号不变');
else bad('v7.0.0 字号升档未落地');
if (readFileSync(new URL('../tests/malicious-guest.test.mjs', import.meta.url), 'utf8').includes('冒充座位') &&
    html.includes("const PROTO_VERSION = 'v7.2.0'"))
  ok('v7.0.0 恶意客人场景测试在仓，PROTO_VERSION 保持 v6.9.5');
else bad('v7.0.0 恶意客人测试缺失或 PROTO_VERSION 被改');

// v7.0.1 房间页精简与设置页风格 / 桌面比牌条不遮挡
if (!/toast\('房间已创建，把房号发给朋友吧'\)/.test(html) && !/id="btn-copy-code"/.test(html) &&
    /id="btn-copy-invite"[^>]*><svg class="ic sm copy-ic"[\s\S]*?cp-check[\s\S]*?<span id="copy-invite-label">复制邀请链接<\/span>/.test(html))
  ok('v7.0.1 创建房间页无入口提示条、无复制房号，只留复制邀请链接');
else bad('v7.0.1 创建房间页未精简');
if (/id="join-mask" role="dialog"/.test(html) && /function closeJoinSheet\(instant\)/.test(html) &&
    /function openJoinSheet\(\)/.test(html) && /id="lobby-close"/.test(html) &&
    /id="lobby-title">创建房间</.test(html))
  ok('v7.0.1 创建/加入房间页为可关闭设置页风格（标题栏+关闭钮）');
else bad('v7.0.1 房间页未改设置页风格');
if (!/cmp-cost/.test(html) && /点对手头像<\/b>比牌/.test(html))
  ok('v7.4.5 比牌弹出费用条删除，只留操作区中央提示含费用');
else bad('v7.4.5 比牌弹出条未删');

// v7.0.2 创建/加入房间页重设计：邀请卡 / 座位网格 / 四格房号
if (/class="invite-card"/.test(html) && (html.match(/class="code-tile"/g) || []).length === 4 &&
    !/id="lobby-subtitle"/.test(html) && !/id="lobby-hint"/.test(html) &&
    /class="btn room-main-btn invite-copy" id="btn-copy-invite"/.test(html) &&
    /function setCopyDone\(btnSel, labSel, restore\)/.test(html) && /已复制 ✓/.test(html) &&
    !/toast\(ok \? '邀请链接已复制/.test(html))
  ok('v7.0.2 创建页邀请卡：四格房号瓷砖+全宽复制主按钮，成功按钮内变已复制不弹 toast，无副题/重复说明');
else bad('v7.0.2 邀请卡未落地');
if (/class="seat-grid" id="lobby-seats"/.test(html) && /function emptySeatChipEl\(i, onAdd\)/.test(html) && /function syncLobbySeats\(list, entries\)/.test(html) &&
    !/虚位以待/.test(html) && /class="lobby-foot"/.test(html) &&
    /\.lobby-foot\{ position:static; \}/.test(html) &&
    /startBtn\.className='btn room-main-btn'/.test(html) &&
    /trBtn\.className='lobby-link'/.test(html) && /disBtn\.className='lobby-link danger'/.test(html))
  ok('v7.0.2 座位两列网格+空位逐座胶囊，开始全宽吸底、转让/解散降文字链');
else bad('v7.0.2 座位网格/吸底未落地');
if ((html.match(/class="otp-cell"/g) || []).length === 4 &&
    /autocomplete="one-time-code"/.test(html) && /<input id="inp-code" type="hidden" \/>/.test(html) &&
    /id="btn-join" type="button" disabled/.test(html) &&
    /jb\.disabled = !!Game\.joining \|\| !ready/.test(html) &&
    !/id="join-pwd-toggle"/.test(html) && /只看牌？观战本桌/.test(html) &&
    /id="join-error" role="alert"/.test(html) && /function showJoinError\(msg\)/.test(html))
  ok('v7.0.2 加入页四格房号：填满才可点，密码可展开、观战文字链、错误 sheet 内就近呈现');
else bad('v7.0.2 四格房号未落地');
if (readFileSync(new URL('../tests/room-ui-v702.test.mjs', import.meta.url), 'utf8').includes('otpCellsFromCode') &&
    html.includes("const PROTO_VERSION = 'v7.2.0'"))
  ok('v7.0.2 房间页纯函数单测在仓，PROTO_VERSION 保持 v6.9.5');
else bad('v7.0.2 单测缺失或 PROTO_VERSION 被改');

// v7.0.3 复制邀请文案直达剪贴板，去系统分享页
if (!/navigator\.share/.test(html) && /function inviteCopyText\(room, url, pick\)/.test(html) &&
    /复制邀请链接/.test(html) && /const INVITE_LINES = \[/.test(html) && /三张牌，一桌江湖。房号 \{code\}/.test(html) &&
    readFileSync(new URL('../tests/invite-copy-v703.test.mjs', import.meta.url), 'utf8').includes('inviteCopyText'))
  ok('v7.0.3 复制邀请链接直达剪贴板，无系统分享页，10 条精选文案轮换');
else bad('v7.0.3 邀请文案复制未落地');

// v7.0.4 已下注融入名牌 / 状态角标放大 / 手机补位行随座位下移
if (/function plateBetText\(totalBet\)/.test(html) &&
    /<div class="bet-pill\$\{betTxt\.length>=5\?' d5':\(betTxt\.length===4\?' d4':''\)\}" aria-hidden="true">\$\{BET_COIN_HTML\}<span class="static-num">\$\{esc\(betTxt\)\}/.test(html) &&
    !/class="plate-bet"/.test(html) &&
    /ariaParts\.push\('本局已下 ' \+ p\.totalBet\)/.test(html))
  ok('v7.0.7 已下注药丸回手牌与胶囊间距（筹码图标+静态数字 v7.1.4），aria 本局已下保留');
else bad('v7.0.7 已下注药丸未落地');
if (/grid-template-areas:"av nm st" "av ch st";/.test(html) &&
    /\.seat \.plate \.state-dot\{ position:static; grid-area:st; align-self:center;/.test(html))
  ok('v7.0.7 状态徽章胶囊右侧上下居中，庄家徽保留头像左上角');
else bad('v7.0.7 状态徽章未回胶囊右侧');
if (/\.lobby-wrap\{ display:flex; flex-direction:column; overflow:hidden; \}/.test(html) &&
    /\.lobby-wrap \.seat-grid\{\s*flex:1 1 auto; min-height:0; overflow-y:auto;/.test(html) &&
    /function scrollLobbySeatsEnd\(list\)/.test(html) &&
    (html.match(/scrollLobbySeatsEnd\(list\);/g) || []).length === 2 &&
    readFileSync(new URL('../tests/plate-bet-v704.test.mjs', import.meta.url), 'utf8').includes('plateBetText') &&
    html.includes("const PROTO_VERSION = 'v7.2.0'"))
  ok('v7.0.4 等候卡 flex+座位网格滚动区，补位行随座位下移整行可见，单测在仓');
else bad('v7.0.4 手机补位行修复未落地');


// v7.0.5 组件手法融入：数字滚动 / toast 堆叠 / 气泡避让 / 四格打磨
if (/function rollPlan\(fromText, toText\)/.test(html) && /function digitRollPos\(fromD, toD, dir\)/.test(html) &&
    /rollNumHTML\('pot', String\(to\)\)/.test(html) &&
    !/rollNumHTML\('chips'/.test(html) && !/rollNumHTML\('bet'/.test(html) && /class="static-num"/.test(html) &&
    !/potAnimRaf/.test(html))
  ok('数字逐位滚动只留底池（v7.1.4 用户定：名牌/已下改静态 tabular），旧计数动画退役');
else bad('v7.0.5 数字滚动未落地');
if (/id="toast-stack"/.test(html) && /function pushToastStack\(msg, ms\)/.test(html) &&
    /function toastStackLayout\(count, expanded\)/.test(html) &&
    /if\(nearHand !== true\)\{ pushToastStack\(msg, ms\); return; \}/.test(html))
  ok('v7.0.5 toast 堆叠（sonner 手法）：普通/投掷提示进顶部堆叠，near-hand 特殊条原落点');
else bad('v7.0.5 toast 堆叠未落地');
if (/\.toast-stack\{ left:50%; right:auto; bottom:auto; transform:translateX\(-50%\);/.test(html) &&
    /top:calc\(env\(safe-area-inset-top,0px\) \+ 10px\); align-items:center;/.test(html) &&
    /\.toast-stack\.expanded\{ flex-direction:row;/.test(html) &&
    /box\.classList\.toggle\('expanded', on\)/.test(html) &&
    !/\.toast-stack\{ position:fixed; right:16px; bottom:118px;/.test(html.split('v7.0.6 toast')[1] || ''))
  ok('v7.0.6 toast 全场景统一顶部居中（桌面顶栏空区展开横铺，手机顶栏下方展开限高）');
else bad('v7.0.6 toast 顶部居中未落地');
if (/\.invite-copy\.copied \.copy-ic \.cp-check\{ stroke-dashoffset:0; \}/.test(html) &&
    /#btn-menu\[aria-expanded="true"\] \.menu-ic \.ml1/.test(html) &&
    /\[aria-pressed="false"\] \.snd-ic \.snd-slash\{ stroke-dashoffset:0; \}/.test(html) &&
    !/function flySendPlane/.test(html) && !/@keyframes plane-fly/.test(html))
  ok('动态图标：复制变对勾/菜单变形×/音效声波斜线；发送小飞机已删（v7.1.4 用户定）');
else bad('v7.0.5 动态图标未落地');
if (/function bubblePlace\(anchor, size, viewport, obstacles, opts\)/.test(html) &&
    /function placeBubble\(bub, seatEl\)/.test(html) && /placeAllBubbles\(\);/.test(html) &&
    /\.seat \.bubble\.placed\.side-bottom::after/.test(html))
  ok('v7.0.5 气泡避让（floating-ui 手法）：flip/shift 实测落位，箭头回指锚点');
else bad('v7.0.5 气泡避让未落地');
if (/@keyframes otp-shake/.test(html) && /function otpVisualState\(cells, focusIdx, error\)/.test(html) &&
    /jb\.classList\.toggle\('ready'/.test(html) &&
    readFileSync(new URL('../tests/component-polish-v705.test.mjs', import.meta.url), 'utf8').includes('rollNumValue') &&
    html.includes("const PROTO_VERSION = 'v7.2.0'"))
  ok('v7.0.5 四格打磨（input-otp 手法）：错误抖动/填满呼吸，纯函数单测在仓，PROTO 不变');
else bad('v7.0.5 四格打磨未落地');


// v7.0.6 等候网格禁横滚 / 名牌胶囊重设计
if (/\.lobby-wrap \.seat-grid\{ overflow-x:hidden; overflow-y:auto;/.test(html) &&
    /grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\);\s*scrollbar-gutter:stable;/.test(html) &&
    /\.seat-chip\{ min-width:0; overflow:hidden; \}/.test(html))
  ok('v7.0.6 等候座位网格禁横滚：移除钮热区外扩不再撑出横向滚动条，纵滚细条预留槽位');
else bad('v7.0.6 等候网格横滚未修');
if (/width:144px; max-width:none;/.test(html) && /width:198px;/.test(html) && /width:140px; column-gap:5px;/.test(html) &&
    /\$\{esc\(p\.name\)\}<\/span><span class="\$\{chipsCls\}"><span class="static-num">/.test(html) &&
    !/isMeSeat\?'（你）':''/.test(html) &&
    readFileSync(new URL('../tests/plate-toast-v706.test.mjs', import.meta.url), 'utf8').includes('等宽') &&
    html.includes("const PROTO_VERSION = 'v7.2.0'"))
  ok('名牌胶囊全桌等宽固定，自己去「（你）」后缀（v7.0.7 三区布局），单测在仓');
else bad('v7.0.6 名牌胶囊重设计未落地');

// v7.0.7 用户定版胶囊 / 牌型胶囊放大
if (/\.seat-hand-label \.hand-label\.sm\{ font-size:12\.5px;/.test(html) &&
    /const mergedLabel = handLabelShow && actBubShow;/.test(html) &&
    /@media \(orientation:landscape\) and \(max-height:520px\)\{[\s\S]*?\.seat \.pcard\{ --w:30px; \}/.test(html) &&
    readFileSync(new URL('../tests/plate-design-v707.test.mjs', import.meta.url), 'utf8').includes('等宽') &&
    html.includes("const PROTO_VERSION = 'v7.2.0'"))
  ok('v7.0.7 牌型胶囊放大、气泡让位同步、横屏手牌收档不压胶囊，单测在仓');
else bad('v7.0.7 牌型胶囊放大未落地');

// v7.0.8 比牌条零位移 / 同类动态条审计
if (/点对手头像<\/b>比牌 ·/.test(html) && !/cmp-cost/.test(html) &&
    readFileSync(new URL('../tests/compare-strip-v708.test.mjs', import.meta.url), 'utf8').includes('零位移'))
  ok('v7.0.8 比牌条文案合并点头像指令、max-content 单行，单测在仓');
else bad('v7.0.8 比牌条零位移未落地');
if (/\.follow-bar\{\s*position:absolute;/.test(html) &&
    /#result-strip\.has-rebuy:not\(\[hidden\]\)\) #action-btns/.test(html))
  ok('v7.0.8 观战条/手机结算补码条悬浮零位移（同类审计）');
else bad('v7.0.8 同类动态条未修');
if (/id="inp-wname" type="text" maxlength="5"/.test(html) &&
    /\[\.\.\.name\]\.length > 5 && name !== Prefs\.data\.name/.test(html) &&
    /--nm-base:12\.6px; width:max-content; max-width:118px/.test(html) &&
    /slice\(0,16\)/.test(html))
  ok('v7.0.9 昵称上限 5 字/胶囊收窄/旧 6 字兼容，接收端不收紧');
else bad('v7.0.9 昵称 5 字未落地');

// v7.1.0 定版：呼吸感/零遮挡/零挤压
if (/function bubblePlace\(anchor, size, viewport, obstacles, opts\)/.test(html) &&
    /const pos = bubblePlace\(anchor, size, \{ width:window\.innerWidth, height:window\.innerHeight \}, obstacles,/.test(html) && /\{ topOnly: bub\.classList\.contains\('chat'\) \}/.test(html) &&
    readFileSync(new URL('../tests/ui-polish-v710.test.mjs', import.meta.url), 'utf8').includes('手牌上方'))
  ok('v7.1.0 气泡默认锚手牌上方居中，上方溢视口才 flip，下方三座不再翻侧');
else bad('v7.1.0 气泡锚定未落地');
if (/--nm-base:12\.6px; width:max-content; max-width:118px/.test(html) &&
    /\.seat \.plate \.nm-len5\{ --nm-scale:0\.95; \}/.test(html) &&
    /\.toast-item \.toast-x::after\{ content:""; position:absolute; inset:-8px; \}/.test(html))
  ok('v7.1.0 名牌胶囊内容贴合（手机上限 118）+ 昵称字号阶梯 + toast 关闭钮热区外扩');
else bad('v7.1.0 胶囊收窄未落地');
if (/if\(open\) closeGameMenu\(\);/.test(html) && /\{ const lp = \$\('#log-panel'\); if\(lp\) lp\.classList\.remove\('open'\);[\s\S]{0,260}const tray = \$\('#interact-tray'\); if\(tray\) tray\.hidden = true;/.test(html))
  ok('v7.1.0 顶栏面板互斥、行动即收起浮层不遮桌');
else bad('v7.1.0 面板互斥未落地');

// v7.1.1 用户澄清六条
if (/\.seat \.plate,\.seat\.me \.plate\{\s*--nm-base:12\.6px; width:max-content; max-width:118px;/.test(html) &&
    /\.seat \.plate \.nm,\.seat \.plate \.chips/.test(html) &&
    /function plateFitWidth\(name, chipsText, tier\)/.test(html))
  ok('v7.1.1 胶囊昵称/筹码同字号、宽度按内容贴合不留空隙');
else bad('v7.1.1 胶囊同字号贴合未落地');
if (/function duelPillFontSize\(text, availPx\)/.test(html) &&
    /topbar:has\(\.duel-pill:not\(\[hidden\]\)\) #pill-room/.test(html) &&
    /\.seat-hand-label \.hand-label\.sm\{ font-size:12\.5px; padding:\.12rem \.6rem; \}/.test(html))
  ok('v7.1.1 判定药丸精简自适应字号、房号签让位、手机牌型胶囊调小');
else bad('v7.1.1 判定药丸/牌型胶囊未落地');
if (/function myCardsStayUp\(o\)/.test(html) && /Game\.myRevealedHand = view\.handId;/.test(html) &&
    readFileSync(new URL('../tests/ui-refine-v711.test.mjs', import.meta.url), 'utf8').includes('不翻回'))
  ok('v7.1.1 自己牌亮开不翻回（登记局号保持亮开），单测在仓');
else bad('v7.1.1 自己牌不翻回未落地');

// v7.1.2 用户实测十一条
if (/三张牌，一桌江湖/.test(html) && !/光随人走 · 三张定乾坤/.test(html) &&
    /#screen-home \.btn-start\{ max-width:380px; min-height:50px;/.test(html) &&
    /#screen-home \.id-card \.avatar\{ width:38px; height:38px;/.test(html))
  ok('v7.1.2 首页副标题换新、头像名片与单机按钮收一档');
else bad('v7.1.2 首页未落地');
if (/function openSubPage\(fold\)/.test(html) && /function closeSubPage\(instant\)/.test(html) &&
    /id="subpage-mask"/.test(html) && !/closeMore\(\); showSessionHistory\(\);/.test(html) &&
    /if\(top\.id === 'subpage-mask'\) closeSubPage\(\);/.test(html))
  ok('v7.1.2 设置子页弹窗+逐级返回（历史/详情不关下层）');
else bad('v7.1.2 子页弹窗/导航栈未落地');
if (/#more-mask \.fold-head\{ border-radius:14px; margin:2px 6px;/.test(html) &&
    /\.rank-list\{ display:grid; gap:6px; margin:0; text-align:left; \}/.test(html) &&
    /initSheetDrag\('#join-mask'/.test(html) && /initSheetDrag\('#more-mask'/.test(html))
  ok('v7.1.2 hover 圆角内缩、牌型图鉴网格左对齐、sheet 拖拽统一（含加入页）');
else bad('v7.1.2 hover/图鉴/拖拽未落地');
if (/color-mix\(in srgb, var\(--panel\) 88%, transparent\)/.test(html) &&
    /meta\.setAttribute\('content'/.test(html) &&
    /setCopyDone\('#summary-copy', '#summary-copy-label', '复制战绩'\)/.test(html) &&
    readFileSync(new URL('../tests/details-v712.test.mjs', import.meta.url), 'utf8').includes('逐级返回'))
  ok('v7.1.2 主题整页氛围跟随、复制战绩同款效果，单测在仓');
else bad('v7.1.2 主题/复制效果未落地');

// v7.1.3 用户实测四条对齐
if (/\.interact-tray\{ width:min\(620px, calc\(100% - 20px\)\); \}/.test(html) &&
    /#summary-mask \.btn-row \.btn\{/.test(html) &&
    /font-size:var\(--nm-base\); line-height:1\.12;/.test(html) &&
    /\.roll-col\{ height:1\.24em; margin:-\.12em 0; \}/.test(html) &&
    readFileSync(new URL('../tests/align-v713.test.mjs', import.meta.url), 'utf8').includes('全桌同高'))
  ok('v7.1.3 托盘/结算条等宽、复制战绩等高、名牌筹码全桌同高、药丸数字不截断，单测在仓');
else bad('v7.1.3 四条对齐未落地');

// v7.1.4 手机端气泡槽位 / 数字口径
if (/onBubbleViewportResize/.test(html) &&
    /\.seat \.bubble\.emoji\{[^}]*min-width:38px; height:28px;/.test(html) &&
    /max-width:min\(68vw,264px\)/.test(html) &&
    /cubic-bezier\(\.22,\.61,\.36,1\)/.test(html) &&
    readFileSync(new URL('../tests/mobile-v714.test.mjs', import.meta.url), 'utf8').includes('同槽'))
  ok('v7.1.4 气泡与牌型胶囊同槽不遮底池、表情定尺寸、打字气泡同槽、底池滚动去过冲，单测在仓');
else bad('v7.1.4 手机端气泡/数字未落地');

// v7.1.5 同槽轮换 / 等宽纠正 / 结算条全文 + v7.1.6 首页两行 / 底池常显 / 药丸静态图标
if (/\.seat-hand-label\.swapped-out\{ opacity:0;/.test(html) &&
    /entry\.swapIn = !\(Game\.bubbles\[seatIdx\]/.test(html) &&
    /\.home-main-row\{ max-width:380px; margin:0 auto; display:flex; flex-direction:column; gap:12px; \}/.test(html) &&
    /\.result-strip\{ width:min\(620px, 100%\); \}/.test(html) &&
    /\.result-strip \.rs-text\{\s*white-space:normal; overflow:visible;/.test(html) &&
    /\.table-center\.settled \.pot-amount,\.table-center\.settled \.pot-label\{ opacity:1; \}/.test(html) &&
    /@keyframes pot-settle-glow\{/.test(html) &&
    /const BET_COIN_HTML = '<svg class="ic sm bet-coin" aria-hidden="true"><use href="#i-coin"\/>/.test(html) && !/betChipTier/.test(html) &&
    !/\.table-center\.settled \.pot-amount\{ font-size:/.test(html) &&
    readFileSync(new URL('../tests/bubble-swap-v715.test.mjs', import.meta.url), 'utf8').includes('同槽轮换'))
  ok('v7.1.5 同槽轮换/620 等宽/结算条全文 + v7.1.6 首页两行等宽等高、底池不变小常显金光收束、药丸静态极简图标，单测在仓');
else bad('v7.1.5/v7.1.6 未落地');

// v7.1.7 房主转让后客人面板被每秒 STATE 收起修复
if (/if\(cur && cur\.id === id\) return;/.test(html) &&
    /const lp = \$\('#log-panel'\); if\(lp\) lp\.classList\.remove\('open'\);/.test(html) &&
    readFileSync(new URL('../tests/host-transfer-v717.test.mjs', import.meta.url), 'utf8').includes('同屏 showScreen 无操作'))
  ok('v7.1.7 客人 STATE 同步不收互动盘/菜单/记录面板，真切屏才收起，单测在仓');
else bad('v7.1.7 客人面板同步收起修复未落地');

// v7.2.0 联机功能包：菜单设置/换座/回房入口/托管/观战入座/转观战/踢人，协议升 v7.2.0
if (/const PROTO_VERSION = 'v7\.2\.0'/.test(html) &&
    /ROOM_REQ:'room-req', ROOM_EVT:'room-evt'/.test(html) &&
    /function hostOnRoomReq\(conn, msg\)/.test(html) &&
    /function convertSeatToSpec\(seat\)/.test(html) &&
    /function hostKickSeat\(seat, expectId\)/.test(html) &&
    html.includes('id="room-card"') && html.includes('id="btn-swap"') &&
    readFileSync(new URL('../tests/room-features-v720.test.mjs', import.meta.url), 'utf8').includes('暂离托管已删'))
  ok('v7.2.0 联机功能包（换座/观战互转/踢人/回房入口/菜单设置，托管 v7.2.4 已删），协议 v7.2.0，单测在仓');
else bad('v7.2.0 联机功能包未落地');

// v7.2.1 换座三修：回房卡可关闭/选座点空白取消/承诺对象随座位迁移
if (/\.room-card\[hidden\]\{ display:none !important; \}/.test(html) &&
    /function cancelSwapMode\(\)/.test(html) &&
    /E\.commits = permute\(E\.commits\); E\.commitSalts = permute\(E\.commitSalts\);/.test(html) &&
    readFileSync(new URL('../tests/seat-swap-v721.test.mjs', import.meta.url), 'utf8').includes('承诺对象随座位迁移'))
  ok('v7.2.1 回房卡可关闭、选座点空白/Esc 取消、发牌承诺随座位迁移，单测在仓');
else bad('v7.2.1 换座三修未落地');

// v7.2.2 首页大按钮统一 + 呼吸感：同列宽/主次两档/行距统一/恢复面板不再贴死
if (/--home-col:380px; --home-main-h:56px; --home-alt-h:48px;/.test(html) &&
    /#screen-home \.restore-panel\{\s*width:100%; max-width:var\(--home-col\);/.test(html) &&
    /card\.animate\(\[/.test(html) &&
    readFileSync(new URL('../tests/home-buttons-v722.test.mjs', import.meta.url), 'utf8').includes('呼吸感'))
  ok('v7.2.2 首页大按钮统一（列宽/主次档高/内胶囊/行距/圆角一套令牌，恢复面板不再 0 间距贴死，回房卡平滑收起），单测在仓');
else bad('v7.2.2 首页大按钮统一未落地');

// v7.2.3 换座动画：映射广播 + 名牌 FLIP 弧线飞行 + 减弱动效淡入
if (/kind:'swap-anim', map/.test(html) &&
    /function playSwapAnim\(pending\)/.test(html) &&
    /\.swap-ghost\{ position:fixed !important;/.test(html) &&
    readFileSync(new URL('../tests/seat-swap-anim-v723.test.mjs', import.meta.url), 'utf8').includes('弧线飞行'))
  ok('v7.2.3 换座动画（真人互换对飞/换空位滑座/全桌同看/减弱动效淡入），单测在仓');
else bad('v7.2.3 换座动画未落地');

// v7.2.4 房间打磨：7-8 人空间重分配/人数不足出路/全员轮转（v7.3.1 最短弧）/删托管/菜单排序
if (/function eligibleCount\(E\)/.test(html) && /补 AI 并开局/.test(html) &&
    /const wrapDelta = d =>/.test(html) && !html.includes('id="btn-away"') &&
    !html.includes('class="gm-sep"') &&
    readFileSync(new URL('../tests/room-polish-v724.test.mjs', import.meta.url), 'utf8').includes('最短弧轮转'))
  ok('v7.2.4 7-8 人空间重分配、人数不足出路弹窗、换座全员沿桌环最短弧轮转（v7.8.7 统一单段旋转）、删暂离托管、菜单排序（v7.2.5 去分组线），单测在仓');
else bad('v7.2.4 房间打磨未落地');

// v7.2.5 房间打磨二：移除 AI 全路径不卡死/整座轮转/菜单去分组线
if (/wasWinner/.test(html) && /补码并补 AI 开局/.test(html) &&
    /function playSwapAnim\(pending\)/.test(html) && !html.includes('class="gm-sep"') &&
    readFileSync(new URL('../tests/room-polish-v725.test.mjs', import.meta.url), 'utf8').includes('整座轮转'))
  ok('v7.2.5 移除 AI 全路径不卡死（赢家被移除兜底/筹码不足补码出路/单机补 AI）、换座整座轮转、菜单去分组线，单测在仓');
else bad('v7.2.5 房间打磨二未落地');

// v7.2.6 换座平滑依次旋转零闪烁 + App 图标居中
if (/ghost\.animate\(frames/.test(html) &&
    !/\.swap-ghost\{[^}]*drop-shadow/.test(html) &&
    readFileSync(new URL('../tests/swap-rotate-v726.test.mjs', import.meta.url), 'utf8').includes('零闪烁'))
  ok('v7.2.6 换座平滑依次旋转零闪烁（去光晕/克隆冻结/rAF 统一时钟/落位摘当前座）、App 图标居中，单测在仓');
else bad('v7.2.6 平滑轮转未落地');

// v7.2.7 首页胶囊实际放大（换座全员波浪已于 v7.2.9 删除）
if (!html.includes('stepAng') &&
    /--home-id-h:calc\(var\(--home-main-h\) \+ 4px\);/.test(html) &&
    readFileSync(new URL('../tests/swap-rotate-all-v727.test.mjs', import.meta.url), 'utf8').includes('全员真实位移'))
  ok('v7.2.7 首页胶囊实际高主档+4px（换座波浪 v7.2.9 已删），单测在仓');
else bad('v7.2.7 胶囊放大未落地');

// v7.2.8 加注胶囊刚好覆盖操作区四按钮 + 内钮等宽铺满
if (/function syncRaiseCapsule\(\)/.test(html) &&
    /\.raise-row\.open\{\s*display:grid; grid-auto-flow:column; grid-auto-columns:minmax\(0,1fr\);/.test(html) &&
    /\.raise-row \.raise-chip \{\s*flex:1 1 0; width:auto; max-width:none; min-width:0;\s*height:100%; min-height:44px;/.test(html) &&
    readFileSync(new URL('../tests/raise-capsule-v728.test.mjs', import.meta.url), 'utf8').includes('刚好覆盖四按钮'))
  ok('v7.2.8 加注胶囊按四按钮并集实测定位刚好覆盖、内钮自适应等宽铺满热区 44，单测在仓');
else bad('v7.2.8 加注胶囊未落地');

// v7.2.9 换座全员同拍统一时长（v7.8.7 收成单段最短弧旋转）
if (/const wrapDelta = d =>/.test(html) && !html.includes('stepAng') &&
    /const delta = wrapDelta\(p2\.a - p0\.a\);/.test(html) &&
    readFileSync(new URL('../tests/swap-simple-v729.test.mjs', import.meta.url), 'utf8').includes('单段逻辑'))
  ok('v7.8.7 换座单段旋转（逻辑换座后全员沿椭圆最短弧到新槽位、180° 统一顺时针、不错峰统一时长），单测在仓');
else bad('v7.8.7 换座单段旋转未落地');

// v7.3.0 审计清单一版收完（横屏首页/单注移顶栏/热区44/320内收/托盘上移/结算条收起/聊天空收缩/菜单图标）
if (/id="pill-stake"/.test(html) &&
    /\.toast-item \.toast-x::after\{ inset:-11px; \}/.test(html) &&
    /#screen-game:has\(#interact-tray:not\(\[hidden\]\)\) \.table-wrap/.test(html) &&
    /<symbol id="i-swap"/.test(html) && /<symbol id="i-door"/.test(html) &&
    readFileSync(new URL('../tests/audit-v730.test.mjs', import.meta.url), 'utf8').includes('审计清单一版收完'))
  ok('v7.3.0 审计 9 条一版收完（横屏/热区/320/托盘/结算/聊天/图标），单测在仓');
else bad('v7.3.0 审计修复未落地');

// v7.3.1 手机竖屏定版+首页海报感（横屏禁用/8人收紧/换座最短弧/海报首页）
if (/pointer:coarse/.test(html) && html.includes('请竖屏游玩') &&
    /if\(Math\.abs\(Math\.abs\(d\) - Math\.PI\) < 1e-6\) return Math\.PI;/.test(html) &&
    /#screen-home h1\.title\{ font-size:5\.4rem;/.test(html) &&
    readFileSync(new URL('../tests/portrait-poster-v731.test.mjs', import.meta.url), 'utf8').includes('手机竖屏定版'))
  ok('v7.3.1 手机竖屏定版+首页海报感（横屏禁用遮罩/8人间距收紧/换座最短弧/三牌标题放大），单测在仓');
else bad('v7.3.1 竖屏定版未落地');

// v7.3.5 全面响应式收官+质感（间距体系/iPad横竖补档/数字底纹消失）
if (/--sp-5:24px/.test(html) &&
    /min-width:901px\) and \(max-width:1279px\) and \(orientation:landscape\)/.test(html) &&
    readFileSync(new URL('../tests/responsive-v735.test.mjs', import.meta.url), 'utf8').includes('全面响应式收官'))
  ok('v7.3.5 全面响应式收官（11视口矩阵/iPad补档/间距体系），单测在仓');
else bad('v7.3.5 响应式收官未落地');

// v7.3.6 九条打磨（气泡贴手牌/加注圆角/换座零缩放降速/互动零闪烁/比牌零位移/toast降噪/结算去黑/面板严丝合缝/菜单图标查重）
if (/rc-first/.test(html) && /toastMergeKey/.test(html) &&
    /translate3d/.test(html) && !html.includes('midScX') &&
    /id="i-palette"/.test(html) && /id="i-vibrate"/.test(html) &&
    readFileSync(new URL('../tests/polish-v736.test.mjs', import.meta.url), 'utf8').includes('九条打磨'))
  ok('v7.3.6 九条打磨（气泡贴手牌/加注圆角对称/换座零缩放降速/互动零闪烁/比牌零位移/toast降噪/结算条去黑/菜单图标查重；面板严丝合缝 v7.3.7 已恢复原托盘），单测在仓');
else bad('v7.3.6 九条打磨未落地');

// v7.3.7 四条+互动面板恢复（更新条重设计/设置直线分隔/删新手三步海报放大/创建删密码常用房号/托盘恢复）
if (/id="sw-update-x"/.test(html) &&
    /#more-mask \.fold-head\{\s*border-radius:0; margin:0; width:100%; border-bottom:0; \}/.test(html) &&
    !html.slice(html.indexOf('</style>')).includes('guide-mini') &&
    !html.includes('id="inp-room-pwd"') && !html.includes('id="inp-fixed-code"') &&
    !html.slice(html.indexOf('</style>')).includes('syncInteractTray') &&
    !/id="inp-join-pwd"/.test(html) &&
    readFileSync(new URL('../tests/polish-v737.test.mjs', import.meta.url), 'utf8').includes('互动面板恢复'))
  ok('v7.3.7 四条+互动面板恢复（更新条底部胶囊可关闭/设置只留直线/删三步海报放大/创建删密码常用房号旧房兼容/托盘恢复原样优化），单测在仓');
else bad('v7.3.7 未落地');

// v7.3.8 换座顶级重设计+战绩简化+创建抽屉/加入删密码/结算顶部
if (/ghost\.animate\(frames/.test(html) && /id="create-mask"/.test(html) &&
    !/id="inp-join-pwd"/.test(html) && /class="result-head"/.test(html) &&
    readFileSync(new URL('../tests/swap-stats-v738.test.mjs', import.meta.url), 'utf8').includes('椭圆弧'))
  ok('v7.3.8 换座椭圆弧WAAPI/战绩简化/创建抽屉/加入删密码/设置呼吸感/结算顶部重设计，单测在仓');
else bad('v7.3.8 未落地');

// v7.3.9 打字限15字气泡固定上方 + 发送纯文字（跳过提示 v7.4.9 已删）
if (!html.includes('duel-hint') && !html.includes('轻点桌面跳过</div>') &&
    /const CHAT_MAX = 15/.test(html) && /topOnly: bub\.classList\.contains\('chat'\)/.test(html) &&
    /id="chat-send" type="button">发送<\/button>/.test(html) && !html.includes('send-ic') &&
    readFileSync(new URL('../tests/polish-v739.test.mjs', import.meta.url), 'utf8').includes('固定手牌上方'))
  ok('v7.3.9 打字限15字气泡固定上方/发送删小飞机，单测在仓');
else bad('v7.3.9 未落地');

// v7.4.0 大道至简细节收官（互动盘恢复原样/记录面板菜单实高/结算抽屉不合上/换座两步清晰/首页提示避三牌键盘不上移/加入页自动键盘去重复）
if (!/tray\.style\.height = h/.test(html) && !/Game\.panelH = Math\.max/.test(html) &&
    !/modal-seats/.test(html) && /Game\.swapAnimPlan = \{ total:moveDur \};/.test(html) &&
    /height:100dvh; min-height:100dvh;/.test(html) &&
    !html.includes("toast('没找到这个房间") &&
    readFileSync(new URL('../tests/polish-v740.test.mjs', import.meta.url), 'utf8').includes('大道至简细节收官'))
  ok('v7.4.0 互动盘恢复原样/记录面板菜单实高/结算顶部文案/换座两步清晰/首页提示避三牌/加入页自动键盘去红框去重复，单测在仓');
else bad('v7.4.0 未落地');

// v7.4.4 主屏幕 standalone 上下边缘根治（安全区变量/首页顶距/坞底收束/边缘同色/桌宽扣安全区）
if (/--sat:env\(safe-area-inset-top,0px\);/.test(html) &&
    /padding-top:calc\(var\(--sat\) \+ 12px\);/.test(html) &&
    /padding-bottom:calc\(8px \+ var\(--sab\) \* \.55\);/.test(html) &&
    /100dvh - var\(--sat\) - var\(--sab\) - 196px/.test(html) &&
    readFileSync(new URL('../tests/standalone-v744.test.mjs', import.meta.url), 'utf8').includes('上下边缘颜色连续'))
  ok('v7.4.4 standalone 首页上边缘不截断/牌桌下边缘收束同色/桌宽扣安全区，单测在仓');
else bad('v7.4.4 未落地');

// v7.4.5 闷牌倒计时环同等明显/比牌弹出条删除只留中央
if (/inset:-4px; padding:3px;/.test(html) &&
    !/cmp-cost/.test(html) &&
    readFileSync(new URL('../tests/polish-v745.test.mjs', import.meta.url), 'utf8').includes('同等明显'))
  ok('v7.4.5 闷牌倒计时环 3px 深轨道提亮/比牌弹出条删除只留中央，单测在仓');
else bad('v7.4.5 未落地');

// v6.9.8 汇总必须位于全部检查之后（此前两项尾部检查在汇总后执行，失败也不让 CI 红）
if (failed) { console.error(`\n检查未通过：${failed} 项`); process.exit(1); }

console.log('\n全部检查通过');
