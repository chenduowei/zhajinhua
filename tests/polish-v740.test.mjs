// v7.4.0 大道至简细节收官（2026-12-26 用户实测）：互动盘恢复原样、
// 记录面板按菜单实高、结算抽屉不合上+顶部文案、换座两步清晰、
// 首页提示避三牌/键盘不上移、加入页去红框/去重复提示（自动键盘 v7.4.11 撤销）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('互动盘恢复原样大小：不再写 height 拉到菜单高', () => {
  assert.doesNotMatch(html, /tray\.style\.height = h \+ 'px'/);
  assert.doesNotMatch(html, /Game\.panelH = Math\.max/);
  assert.match(html, /\.interact-tray\{ height:auto; max-height:min\(52dvh,240px\); \}/);
});

test('记录/聊天面板以菜单当刻实高为基准（无历史最大值）', () => {
  assert.match(html, /const h = gm\.getBoundingClientRect\(\)\.height;/);
  assert.match(html, /lp\.style\.height = h \+ 'px'; lp\.style\.maxHeight = 'none';/);
});

test('结算座位调整已去掉（v7.4.17，换座走菜单）', () => {
  assert.doesNotMatch(html, /modal-seats|renderModalSeats/);
  assert.match(html, /id="btn-swap"/);
});

test('结算顶部文案：新开回顶、刷新保位，不被滚出屏外', () => {
  assert.match(html, /const keepScroll = wasOpen && modalEl \? modalEl\.scrollTop : 0;/);
  assert.match(html, /if\(modalEl\) modalEl\.scrollTop = wasOpen \? keepScroll : 0;/);
});

test('换座两步清晰：第一步互换、停 150ms、第二步就近轮转', () => {
  assert.match(html, /const holdMs = \(step1Dur && step2Dur\) \? 150 : 0;/);
  assert.match(html, /Game\.swapAnimPlan = \{ step1:step1Dur, hold:holdMs, step2:step2Dur, total:moveDur \};/);
  // 第一步只有互换两人径向让行（原注释「第一步只有互换两人沿椭圆弧」已剥离，改守现标识符）
  assert.match(html, /const lift = moved1 && k && \(it\.from===anchor \? 8 : \(disp1Of\(it\)===0 \? -8 : 0\)\);/);
  assert.match(html, /if\(step1Dur && ms < step1Dur\)\{/);
  assert.match(html, /else if\(ms < step1Dur \+ holdMs \|\| !step2Dur\)\{/);
});

test('首页提示条落底部避开三张牌；首页 dvh 安全区口径键盘不上移', () => {
  assert.match(html, /body:has\(#screen-home\.active\) \.toast-stack\{\s*\n?\s*top:auto; bottom:calc\(env\(safe-area-inset-bottom,0px\) \+ 18px\); \}/);
  assert.match(html, /#screen-home,#screen-lobby\{\s*\n\s*height:100dvh; min-height:100dvh;/);
  assert.doesNotMatch(html, /inp\.focus\(\{ preventScroll:true \}\); inp\.select\(\);/); // v7.4.11 编辑头像不自动弹输入法
});

test('加入页打开清旧红框+不自动弹输入法（v7.4.11）', () => {
  // 打开加入页不自动弹系统输入法（原注释已剥离，改守 openJoinSheet 作用域）
  const joinFn = html.slice(html.indexOf('function openJoinSheet(){'), html.indexOf('function otpCellEls()'));
  assert.match(joinFn, /clearJoinError\(\);/);
  assert.doesNotMatch(joinFn, /\.focus\(/);
  assert.doesNotMatch(html, /els\[idx\]\.focus\(\{ preventScroll:true \}\)/);
  assert.doesNotMatch(html, /setTimeout\(\(\)=>\{ renderOtpCells\(cells, Math\.max\(0, cells\.findIndex/);
});

test('房号填满无光标选中：失焦收键盘+complete 无高亮', () => {
  assert.match(html, /\.otp-row\.complete \.otp-cell\{ caret-color:transparent; \}/);
  assert.match(html, /document\.activeElement\.blur\(\);/);
  assert.match(html, /cell\.setSelectionRange\(1,1\)/);
});

test('输错房号提示只留一个：toast 与行内错误不重复', () => {
  assert.doesNotMatch(html, /toast\('没找到这个房间/);
  assert.doesNotMatch(html, /toast\('请输入 4 位数字房号'\)/);
  assert.doesNotMatch(html, /toast\('联机服务暂时异常，请稍后重试'\); showJoinError/);
  assert.match(html, /showJoinError\('没找到这个房间，请核对房号后重试'\);/);
});
