// v7.1.2 用户实测十一条：补码精简 / 子页弹窗逐级返回 / 首页收档 /
// hover 圆角 / 图鉴居中 / 主题整页 / 拖拽统一 / 副标题 / 复制战绩效果+文案
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离后版本块注释已删：以该块首条规则为锚（行动按钮标签基线对齐），其后即原 v7.1.2 块
const blockStart = html.indexOf('.act-btn .lbl{ display:inline-flex; align-items:baseline;');
assert.notEqual(blockStart, -1, '缺 v7.1.2 CSS 块（行动按钮标签规则）');
const block = html.slice(blockStart);
assert.ok(block.length > 500, '缺 v7.1.2 CSS 块');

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

function summaryFns() {
  // @summary-text 标记已随注释剥离删除，改按声明抽取；fmtChips 用源码真身（现为无千分位）
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext([
    'function fmtChips(n)', 'function summaryWhen(ts)', 'function summaryTextFrom(rows, meta)',
  ].map(declaration).join('\n'), ctx);
  return vm.runInContext('({ summaryTextFrom, summaryWhen })', ctx);
}

test('战绩文案：带时间、简洁对齐、无多余信息', () => {
  const { summaryTextFrom, summaryWhen } = summaryFns();
  const ts = new Date(2026, 11, 25, 21, 30).getTime();
  assert.equal(summaryWhen(ts), '12月25日 21:30');
  const rows = [
    { name: '笑面虎', net: 1200 }, { name: '阿稳', net: 300 },
    { name: '我', net: -500 }, { name: '大炮', net: -1000 },
  ];
  const text = summaryTextFrom(rows, { hands: 12, ante: 10, ts });
  const lines = text.split('\n');
  assert.equal(lines[0], '🃏 炸金花 · 12月25日 21:30');
  assert.equal(lines[1], '共 12 局 · 底注 10');
  // fmtChips 现为无千分位（String(Math.round(n))），文案随之无逗号
  assert.equal(lines[3], '🥇 笑面虎  +1200');
  assert.equal(lines[4], '🥈 阿稳    +300');
  assert.equal(lines[5], '🥉 我      −500');
  assert.equal(lines[6], '4. 大炮    −1000');
  assert.equal(lines.at(-1), '账已对平，江湖再见 🍵');
  assert.ok(!/买入|剩余|合计/.test(text), '无多余信息');
});

test('逐级返回：历史/详情/子页叠层不关下层，Esc 只关最上层', () => {
  assert.ok(!/closeMore\(\); showSessionHistory\(\)/.test(html), '打开历史不再关更多设置');
  assert.ok(!/\$\('#history-mask'\)\.classList\.remove\('open'\);\s*\n\s*Game\.summaryFromHome/.test(html), '打开详情不再关历史列表');
  assert.match(html, /function openSubPage\(fold\)/);
  assert.match(html, /function closeSubPage\(instant\)/);
  // 注释锚点已剥离，改守代码：fold-head 只在更多设置内触发子页（绑定时折叠区尚未搬入亦不误开）
  assert.match(html, /if\(!fold \|\| !h\.closest\('#more-mask'\)\) return;/);
  assert.match(html, /openSubPage\(fold\);/);
  // Esc 逐级返回：先关最上层叠层（子页走 closeSubPage 回下层），无叠层才关更多设置；
  // 图鉴已内嵌玩法速览，#rank-mask 不再是叠层
  assert.match(html, /const top = \['#summary-mask','#history-mask','#subpage-mask'\]/);
  assert.match(html, /if\(top\.id === 'subpage-mask'\) closeSubPage\(\);/);
  assert.ok(!html.includes('#rank-mask'), '图鉴弹窗已删，不再参与 Esc 叠层');
  // 子页内容搬入/搬回，关闭回更多设置（下层仍 open）
  assert.match(html, /bodyHost\.appendChild\(body\)/);
  assert.match(html, /subpageFold\.appendChild\(body\)/);
});

test('补码精简 + 首页收档 + 副标题 + hover 圆角 + 图鉴内嵌玩法速览', () => {
  assert.equal((html.match(/mkBtn\('补码', 'rebuy', \(\)=>doAction\(\{type:'rebuy'\}\), view\.buyIn \+ ' · 剩'/g) || []).length, 2);
  assert.ok(!/mkBtn\('补码（剩'/.test(html));
  assert.match(block, /\.act-btn \.lbl\{ display:inline-flex; align-items:baseline;/);
  assert.match(html, /<p class="subtitle">三张牌，一桌江湖<\/p>/);
  assert.ok(!html.includes('光随人走 · 三张定乾坤'));
  assert.match(block, /#screen-home \.btn-start\{ max-width:380px; min-height:50px;/);
  assert.match(block, /#screen-home \.id-card \.avatar\{ width:38px; height:38px;/);
  assert.match(block, /#more-mask \.fold-head\{ border-radius:14px; margin:2px 6px;/); // v7.3.7 已改直线分隔，见 polish-v737
  // 图鉴按钮行/弹窗已删：牌型图鉴现为玩法速览折叠区内的 rank-list
  assert.doesNotMatch(html, /rank-btn-row/);
  assert.match(html, /<div class="rank-list" aria-label="牌型图鉴，从大到小">/);
});

test('主题整页氛围 + 拖拽统一 + 复制战绩同款效果', () => {
  // 整页表面走 --panel 系变量（随主题），meta theme-color 同步
  assert.match(block, /\.topbar,\.actionbar\{[^}]*var\(--panel\)/);
  assert.match(block, /\.modal,\.modal\.sheet,\.game-menu,\.log-panel\{[^}]*var\(--panel\)/);
  for (const t of ['blue', 'red'])
    assert.match(html, new RegExp(`html\\[data-theme="${t}"\\]\\{[^}]*--panel:`));
  assert.match(html, /:root\{ --felt:#0c5533;[^}]*--panel:/); // 经典绿为默认 :root
  assert.match(html, /meta\.setAttribute\('content', \{ green:'#051a0f', blue:'#061626', red:'#1d080a' \}/);
  // 加入页与更多设置同绑拖拽下滑收起
  assert.match(html, /initSheetDrag\('#more-mask', closeMore\);/);
  assert.match(html, /initSheetDrag\('#join-mask', \(\)=>closeJoinSheet\(\)\);/);
  assert.match(html, /function initSheetDrag\(maskSel, closeFn\)/);
  // 复制战绩：同款图标+已复制态
  assert.match(html, /class="btn invite-copy" id="summary-copy"/);
  assert.match(html, /id="summary-copy-label">复制战绩</);
  assert.match(html, /setCopyDone\('#summary-copy', '#summary-copy-label', '复制战绩'\)/);
});

test('v7.1.2 防抖：数字列常驻+宽度过渡、气泡锁定无过渡、底池脉冲收档', () => {
  // 注释锚点已剥离，改守代码：列结构常驻（plan.cols 逐列输出 roll-col/roll-static）
  // + data-roll-w 驱动宽度过渡
  assert.match(html, /plan\.cols\.map\(c=>\{/);
  assert.match(block, /\.roll-num\{ transition:width \.45s/);
  assert.match(html, /data-roll-w/);
  assert.match(block, /\.roll-col\.new\{ animation:roll-col-fade \.45s/);
  assert.doesNotMatch(block, /\.roll-col\.new\{ animation:roll-col-in/);
  // 气泡位置锁定：lockedPos 命中直接贴回 locked，不重算；过渡只有 opacity，无 left/top
  assert.match(html, /entry\.lockedPos/);
  assert.match(html, /bub\.classList\.add\('placed', 'side-' \+ L\.side, 'locked'\);/);
  assert.match(html, /\.seat \.bubble\{ transition:opacity \.2s var\(--ease-io\); \}/);
  assert.doesNotMatch(html, /\.seat \.bubble\{[^}]*transition:[^}]*\b(left|top)\b/);
  assert.match(html, /38%\{ transform:scale\(1\.04\)/);
});

test('v7.1.2 桌面结算条补信息、结算页提示去重复', () => {
  assert.match(html, /rs-extra/);
  assert.match(html, /\.result-strip\{ width:min\(620px, 100%\); \}/); // v7.1.5 以托盘 620 为准
  assert.doesNotMatch(html, /id="modal-text"/); // v7.4.17 结算页底部只留发牌承诺
  assert.ok(!html.includes('最大底池 '+'' ) || !/modal-text[\s\S]{0,200}最大底池/.test(html));
  assert.ok(!html.includes('已自动保存，可在首页回看'));
  assert.match(html, /发牌承诺已验证 ✓/);
  // 本局净盈亏去重复：上方汇总行删除，只留明细表右列（自己行金边突出）
  assert.ok(!html.includes('本局净盈亏（你）'), '上方重复净盈亏行已删');
  assert.match(html, /sd-row \$\{winSeats\.includes\(i\)\?'win':''\} \$\{p\.folded\?'out':''\} \$\{i===view\.you\?'me':''\}/);
  assert.match(html, /\.sd-row\.me\{ border-color:rgba\(217,164,65,\.5\); \}/);
});

test('v7.1.2 底池结算丝滑：金光降档、飞筹钉住尺寸、飞完同尺寸常显（v7.1.6 不变小不消失）', () => {
  // 判定金光不再 .7→1.45 跳变（只查 pot-verdict-flash 本体；别处动画的 1.45 与此无关）
  const flash = block.slice(block.indexOf('@keyframes pot-verdict-flash{'));
  const flashBody = flash.slice(0, flash.indexOf('\n      }'));
  assert.match(flashBody, /35%\{ filter:brightness\(1\.16\)/);
  assert.ok(!/brightness\(1\.45\)/.test(flashBody), '金光峰值已降档');
  // 同尺寸常显：筹码列不再 display:none/塌高/淡出，字号不砍
  assert.match(block, /\.pot-amount,\.pot-label\{ transition:opacity \.65s/);
  assert.match(block, /\.table-center\.settled \.pot-chips\{ display:flex; opacity:1;/);
  assert.doesNotMatch(html, /\.table-center\.settled \.pot-amount\{ font-size:/);
  assert.match(block, /\.stake-line\{ min-height:1\.35em; \}/);
  // 飞筹期间钉住非结算尺寸，落地后定时加 settled
  assert.match(html, /potCollectUntil:0, potSettleTimer:null/);
  assert.match(html, /Date\.now\(\) >= \(Game\.potCollectUntil \|\| 0\)/);
  assert.match(html, /Game\.potCollectUntil = Date\.now\(\) \+ dur;/);
  assert.match(html, /c2\.classList\.add\('settled'\)/);
});

test('v7.1.2 toast 关闭钮：点 × 不进拖拽捕获、hover 展开只绑真鼠标', () => {
  // 条身 pointerdown 对整条 setPointerCapture 会把 click 重定向到条身，
  // × 的 click 收不到（桌面鼠标单条/折叠/展开三态全失效）——点 × 须短路
  assert.match(html, /if\(e\.target\.closest\('\.toast-x'\)\) return;/);
  assert.match(html, /x\.addEventListener\('click', e=>\{ e\.stopPropagation\(\); dismissToast\(it\); \}\);/);
  // 触摸点按合成 mouseleave 会把刚展开的堆叠立刻收起：hover 只绑真鼠标
  assert.match(html, /if\(!matchMedia\('\(hover:hover\) and \(pointer:fine\)'\)\.matches\) return;/);
});
