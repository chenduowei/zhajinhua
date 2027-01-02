// v7.1.5 同槽轮换 / 首页同行 / 等宽纠正 / 结算条全文 / 底池不缩小
// 用户提议：牌型胶囊与文字气泡同槽位，发送互动时胶囊暂时退出、
// 气泡停留 3 秒后胶囊淡回，比气泡直接覆盖胶囊好（桌面同口径）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离后版本块注释已删：以该块首条规则为锚（牌型胶囊同槽过渡），其后即原 v7.1.5 块
const blockStart = html.indexOf('.seat-hand-label{ transform-origin:center bottom; }');
assert.notEqual(blockStart, -1, '缺 v7.1.5 CSS 块（同槽轮换规则）');
const block = html.slice(blockStart);
assert.ok(block.length > 500, '缺 v7.1.5 CSS 块');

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

test('同槽轮换（v7.8.10 共享 slot-tuck-out / slot-pop-in）：胶囊收起、气泡弹出先后不重叠', () => {
  assert.match(block, /\.seat-hand-label\.swapped-out\{ opacity:0; transform:translateX\(-50%\) translateY\(3px\) scale\(\.88\); \}/);
  assert.match(block, /\.seat-hand-label\.slot-tuck\{ animation:slot-tuck-out \.16s cubic-bezier\(\.4,0,1,1\) both !important; \}/);
  assert.match(block, /\.seat \.bubble\.placed\{ animation:slot-pop-in \.24s cubic-bezier\(\.22,1\.15,\.36,1\) both !important; \}/);
  assert.match(block, /\.seat \.bubble\.placed\.slot-tuck\{ animation:slot-tuck-out \.16s cubic-bezier\(\.4,0,1,1\) both !important; \}/);
  assert.match(html, /\.seat \.bubble\.swap-in\{ animation-delay:0s; \}/); // v7.3.6 取消延迟空窗
  // attach 时胶囊收起、旧气泡先 tuck-out 再错开 ~10ms 弹新气泡
  assert.match(html, /tuckSlotLabel\(seatEl\.querySelector\('\.seat-hand-label'\)\);\s*\n\s*if\(old\.length\)\{\s*\n\s*old\.forEach\(el=>\{ el\.classList\.add\('fading','slot-tuck'\); \}\);/);
  assert.match(html, /entry\._tuckT = setTimeout\(build, reducedMotion\(\) \? 0 : 150\);/);
  assert.match(html, /seat-hand-label\$\{mergedLabel \? ' merged' : ''\}\$\{isMeSeat && lookLabelHold \? ' look-hold' : ''\}\$\{\(\(Game\.bubbles && Game\.bubbles\[seatIdx\]\) \|\| \(isMeSeat && Game\.shownSlotUntil > Date\.now\(\)\)\) \? ' swapped-out' : ''\}/); // v7.4.24 动作并入牌型胶囊；后加 look-hold 段，同槽 swapped-out 口径不变
});

test('同槽轮换时序：首发延迟、连续发送不延迟、过期气泡先淡出胶囊再淡回', () => {
  // 连续发送（旧气泡在场且未淡出）swapIn=false，胶囊保持退出不闪现
  assert.match(html, /entry\.swapIn = !\(Game\.bubbles\[seatIdx\] && !Game\.bubbles\[seatIdx\]\.fading\);/);
  assert.match(html, /entry\.animated \? ' no-anim' : \(entry\.swapIn \? ' swap-in' : ''\)/);
  // 过期：先 fading，210ms 后才删 entry 并摘 swapped-out（顺序断言）
  const exp = html.slice(html.indexOf('entry.fading = true;'), html.indexOf('function attachBubble'));
  assert.ok(exp.indexOf("el.classList.add('fading')") < exp.indexOf("lab.classList.remove('swapped-out')"),
    '气泡收起在胶囊弹回之前');
  assert.match(exp, /if\(el\) el\.classList\.add\('slot-tuck'\);/);
  assert.match(exp, /\}, 180\);/);
  // 淡出中座位重建：restore 不提前删 entry、贴回带 fading
  assert.match(html, /if\(entry\.until <= now && !entry\.fading\)\{ delete Game\.bubbles\[k\]; return; \}/);
  assert.match(html, /\+ \(entry\.fading \? ' fading' : ''\);/);
  // 未看牌无胶囊时气泡照常占槽：attach 对 lab 做空守卫
  assert.match(html, /function tuckSlotLabel\(lab\)\{\s*\n\s*if\(!lab \|\| lab\.classList\.contains\('swapped-out'\)\) return;/);
});

test('首页两行（v7.1.6 改回）：头像编辑胶囊与单机对局各一行等宽等高对称', () => {
  assert.match(block, /\.home-main-row\{ max-width:380px; margin:0 auto; display:flex; flex-direction:column; gap:12px; \}/);
  assert.match(block, /#screen-home \.home-main-row \.id-card\{\s*max-width:none; width:100%; height:56px; min-height:56px;/);
  assert.match(block, /#screen-home \.home-main-row \.btn-start\{\s*width:100%; max-width:none; height:56px; min-height:56px;/);
  assert.doesNotMatch(block, /\.home-main-row\{[^}]*grid-template-columns:1fr 1fr/); // v7.2.2 恢复面板两按钮等宽用 1fr 1fr，不在此列
  const row = html.slice(html.indexOf('<div class="home-main-row">'), html.indexOf('<div class="home-start">'));
  assert.ok(row.includes('id="id-zone"') && row.includes('id="btn-start"'), '名片与主按钮同容器两行');
  assert.ok(row.indexOf('id="btn-start"') < row.indexOf('id="restore-panel"'), '恢复面板在容器之后');
  assert.match(html, /ct\.textContent = playerLevel\(\);/);
});

test('等宽纠正：桌面托盘/结算条同 620（以原互动胶囊为准），手机同宽同左缘', () => {
  assert.match(html, /\.interact-tray\{ width:min\(620px, calc\(100% - 20px\)\); \}/);
  assert.match(html, /\.result-strip\{ width:min\(620px, 100%\); \}/);
  assert.match(html, /\.result-strip\.has-rebuy\{ width:min\(620px, calc\(100% - 20px\)\); \}/);
  assert.doesNotMatch(html, /width:min\(780px/);
});

test('手机结算条与桌面同内容绝不截断：extra 全端显示、文字换行小字自适应', () => {
  assert.match(html, /\.rs-extra\{ display:inline; color:var\(--ink-dim\); \}/);
  assert.doesNotMatch(html, /\.rs-extra\{ display:none; \}/);
  assert.match(block, /\.result-strip \.rs-text\{\s*white-space:normal; overflow:visible; text-overflow:clip; line-height:1\.3;\s*\}/);
  assert.match(block, /@media \(max-width:640px\)\{\s*\.result-strip \.rs-text\{ font-size:clamp\(10\.5px,3\.2vw,12\.5px\); \}/);
  assert.match(block, /@media \(max-width:340px\)\{\s*\.result-strip \.rs-text\{ font-size:10px; \}/);
  // v7.4.17 文案只含局数/我的净额（全端同一 rs-extra）
  assert.match(html, /rs-extra"><span class="rs-round">第 \$\{view\.handId\} 局<\/span>/);
});

test('决胜后底池不变小且常显（v7.1.6）：金光收束定格，不淡出不消失', () => {
  assert.doesNotMatch(html, /\.table-center\.settled \.pot-amount\{ font-size:/);
  assert.match(block, /\.table-center\.settled \.pot-amount,\.table-center\.settled \.pot-label\{ opacity:1; \}/);
  assert.match(block, /\.table-center\.settled \.pot-amount\{ animation:pot-settle-glow \.95s var\(--ease-io\) both; \}/);
  assert.match(block, /@keyframes pot-settle-glow\{/);
  assert.match(html, /\.table-center\.settled \.pot-chips\{ display:flex; opacity:1;/);
  assert.doesNotMatch(html, /\.table-center\.settled \.pot-chips\{[^}]*height:0;/);
});

test('追加：投掷选人不再弹提示（v7.5.45 删 toast），只靠名牌金圈，不遮底池', () => {
  // 旧「点一位玩家…」toast 已删：armProp 只置 propArm 并重渲染，选人反馈走 prop-pick 金圈
  const arm = html.slice(html.indexOf('function armProp(kind){'), html.indexOf('function cancelPropArm(){'));
  assert.doesNotMatch(arm, /点一位玩家的座位/);
  assert.match(arm, /Game\.propArm = kind;/);
  assert.match(html, /Game\.propArm \? \(' prop-pick ' \+ \(p\.inHand \? 'prop-eligible' : 'prop-ineligible'\)\) : ''/);
  assert.doesNotMatch(html, /toast-dock/);
  assert.doesNotMatch(html, /'dock'/);
  assert.match(html, /if\(nearHand !== true\)\{ pushToastStack\(msg, ms\); return; \}/);
  // 投掷动画本体保留（弧线飞道具 + 命中气泡）
  assert.match(html, /function flyProp\(fromSeat, toSeat, kind\)/);
  assert.match(html, /showEmojiBubble\(toSeat, def\.emoji\)/);
});

test('追加：名牌胶囊左右间隙对称，封顶同步放宽不截断', async () => {
  // 左内边距补齐到与右侧相等：手机 6/6、桌面 8/8、大屏 9/9、横屏 6/6
  assert.match(block, /\.seat \.plate,\.seat\.me \.plate\{ padding-left:6px; max-width:122px; \}/);
  assert.match(block, /@media \(min-width:641px\)\{\s*\.seat \.plate,\.seat\.me \.plate\{ padding-left:8px; max-width:143px; \}/);
  assert.match(block, /@media \(min-width:1600px\)\{\s*\.seat \.plate,\.seat\.me \.plate\{ padding-left:9px; max-width:169px; \}/);
  assert.match(block, /@media \(orientation:landscape\) and \(max-height:520px\)\{\s*\.seat \.plate,\.seat\.me \.plate\{ padding-left:6px; max-width:124px; \}/);
  // 贴合宽预算真跑：pad=左右内边距和，最坏/旧6字装进新封顶
  const vm = (await import('node:vm')).default;
  // @component-polish 标记已随注释剥离删除，改按声明抽取（plateFitWidth 依赖 nameFontScale）
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(
    declaration('function nameFontScale(len)') + '\n' +
    declaration('function plateFitWidth(name, chipsText, tier)'), ctx);
  const { plateFitWidth } = vm.runInContext('({ plateFitWidth })', ctx);
  const tiers = [
    [12.6, 12, 24, 8, 17, 122], [13.8, 16, 30, 10, 19, 143],
    [14.6, 16, 32, 12, 20, 152], [15.4, 16, 34, 12, 21, 159],
    [16, 18, 36, 14, 22, 169], [12.2, 12, 23, 8, 16, 119],
    [13, 12, 23, 8, 17, 124],
  ];
  for (const [base, pad, avatar, gap, badge, cap] of tiers) {
    const tier = { base, pad, avatar, gap, badge };
    assert.ok(plateFitWidth('五字昵称啊', '12.3万', tier) <= cap, `base=${base} 最坏装进封顶`);
    assert.ok(plateFitWidth('六个字昵称啊', '12.3万', tier) <= cap, `base=${base} 旧6字装进封顶`);
  }
});

test('已下药丸图标（v7.4.11 换结算底池同款 coin）：全金额同款，不随金额变化无 pop', () => {
  assert.doesNotMatch(html, /betChipTier|betChipsHTML|bet-chips|_betTier|bet-chip-pop/);
  assert.match(html, /const BET_COIN_HTML = '<svg class="ic sm bet-coin" aria-hidden="true"><use href="#i-coin"\/><\/svg>';/);
  assert.match(block, /\.seat \.bet-pill \.bet-coin\{ width:15px; height:15px;/);
  assert.match(block, /@media \(min-width:641px\)\{\s*\.seat \.bet-pill \.bet-coin\{ width:16px; height:16px; \}/);
  assert.match(block, /@media \(max-width:640px\) and \(orientation:portrait\)\{\s*\.seat \.bet-pill \.bet-coin\{ width:14px; height:14px; \}/);
});
