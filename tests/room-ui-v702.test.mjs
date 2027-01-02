// v7.0.2 创建/加入房间页重设计：邀请卡 / 座位网格 / 四格房号
// 纯函数从 index.html 现标识符边界（otpCellsFromCode→INVITE_LINES）抽取在 vm 沙盒真跑；
// 结构断言守住邀请卡、四格输入、复制成功态与错误就近呈现不回退。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function roomUiFns() {
  // v7.6.0 注释剥离：@room-ui 标记块已删，按现函数名边界抽取
  const b = html.indexOf('function otpCellsFromCode(code){');
  const e = html.indexOf('const INVITE_LINES = [', b);
  assert.ok(b >= 0 && e > b, 'index.html 缺 otp 纯函数块');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(b, e), ctx);
  return vm.runInContext(
    '({ otpCellsFromCode, otpCodeOf, otpComplete, otpApply, otpBackspace, emptySeatInfo, copyDoneState })', ctx);
}
// vm 沙盒里造的数组与本进程 Array 不同原型，deepEqual 前先转普通数组
const cells = r => Array.from(r.cells);

test('四格房号：逐格键入自动跳格，填满判定', () => {
  const { otpApply, otpComplete, otpCodeOf } = roomUiFns();
  let r = otpApply(['', '', '', ''], 0, '8');
  assert.deepEqual(cells(r), ['8', '', '', '']);
  assert.equal(r.focus, 1);
  r = otpApply(r.cells, 1, '8');
  r = otpApply(r.cells, 2, '8');
  assert.equal(otpComplete(r.cells), false);
  r = otpApply(r.cells, 3, '8');
  assert.deepEqual(cells(r), ['8', '8', '8', '8']);
  assert.equal(r.focus, 3); // 末格填完焦点留在末格
  assert.equal(otpComplete(r.cells), true);
  assert.equal(otpCodeOf(r.cells), '8888');
  // 改中间一格不影响其余格
  r = otpApply(r.cells, 1, '3');
  assert.deepEqual(cells(r), ['8', '3', '8', '8']);
  assert.equal(r.focus, 2);
  // 非数字输入不改变状态
  r = otpApply(r.cells, 2, 'a');
  assert.deepEqual(cells(r), ['8', '3', '8', '8']);
});

test('四格房号：粘贴/自动填充分填，满 4 位从头填', () => {
  const { otpApply, otpCellsFromCode } = roomUiFns();
  let r = otpApply(['', '', '', ''], 0, '1234');
  assert.deepEqual(cells(r), ['1', '2', '3', '4']);
  assert.equal(r.focus, 3);
  // 粘贴到任意格、带杂字（邀请文案整段粘贴）也能取满 4 位从头填
  r = otpApply(['9', '', '', ''], 2, '房号 5678 进桌');
  assert.deepEqual(cells(r), ['5', '6', '7', '8']);
  // 粘贴 2 位自落点起逐格填
  r = otpApply(['1', '', '', ''], 1, '23');
  assert.deepEqual(cells(r), ['1', '2', '3', '']);
  assert.equal(r.focus, 3);
  // 邀请链接自动填入走 otpCellsFromCode
  assert.deepEqual(Array.from(otpCellsFromCode('0420')), ['0', '4', '2', '0']);
  assert.deepEqual(Array.from(otpCellsFromCode('')), ['', '', '', '']);
  assert.deepEqual(Array.from(otpCellsFromCode('12')), ['1', '2', '', '']);
});

test('四格房号：退格先删本格、空格回退删前格', () => {
  const { otpBackspace, otpApply } = roomUiFns();
  let r = otpBackspace(['8', '8', '8', '8'], 3);
  assert.deepEqual(cells(r), ['8', '8', '8', '']);
  assert.equal(r.focus, 3);
  r = otpBackspace(r.cells, 3); // 本格已空 → 回退并删前格
  assert.deepEqual(cells(r), ['8', '8', '', '']);
  assert.equal(r.focus, 2);
  r = otpBackspace(['', '', '', ''], 0); // 首格空格退格无副作用
  assert.deepEqual(cells(r), ['', '', '', '']);
  assert.equal(r.focus, 0);
  // 输入事件删空本格（raw 为空串）只清本格、焦点不跳
  r = otpApply(['8', '8', '8', '8'], 1, '');
  assert.deepEqual(cells(r), ['8', '', '8', '8']);
  assert.equal(r.focus, 1);
});

test('空座位逐座胶囊：汇总口径保留，满员无空位胶囊（现形态逐座渲染）', () => {
  const { emptySeatInfo } = roomUiFns();
  assert.deepEqual({ ...emptySeatInfo(2, 8) }, { empty: 6, label: '空位 6' });
  assert.deepEqual({ ...emptySeatInfo(1, 8) }, { empty: 7, label: '空位 7' });
  assert.equal(emptySeatInfo(8, 8), null);
  assert.equal(emptySeatInfo(9, 8), null); // 超员防御
  // 现形态：空位逐座胶囊（合并汇总行 emptySeatsEl 已删），满员逐槽无空位即不渲染
  assert.doesNotMatch(html, /function emptySeatsEl/);
  assert.doesNotMatch(html, /虚位以待/);
  assert.match(html, /function emptySeatChipEl\(i, onAdd\)/);
  assert.match(html, /for\(let i = 0; i < MAX_SEATS; i\+\+\) if\(!occupied\.has\(i\)\) list\.appendChild\(emptySeatChipEl\(i, onAdd\)\);/);
  // 房主点空位胶囊加 AI，客人只读（onAdd=null）
  assert.match(html, /make:\(\)=>emptySeatChipEl\(slot, s=>addAIToRoster\(s\)\)/);
  assert.match(html, /make:\(\)=>emptySeatChipEl\(slot, null\)/);
});

test('复制成功态：按钮内变已复制约 1.6 秒恢复，不弹 toast', () => {
  const { copyDoneState } = roomUiFns();
  assert.deepEqual({ ...copyDoneState() }, { label: '已复制 ✓', holdMs: 1600 });
  assert.match(html, /function setCopyDone\(btnSel, labSel, restore\)/);
  assert.match(html, /lab\.textContent = st\.label/);
  assert.match(html, /lab\.textContent = restore \|\| '复制邀请链接'/);
  assert.doesNotMatch(html, /toast\(ok \? '邀请链接已复制/);
  // v7.0.3 起去系统分享页，文案直达剪贴板（详见 invite-copy-v703）
  assert.doesNotMatch(html, /navigator\.share/);
});

test('创建页邀请卡结构：四格瓷砖+参数一行+状态行，无副题重复说明', () => {
  assert.match(html, /class="invite-card"/);
  assert.equal((html.match(/class="code-tile"/g) || []).length, 4);
  assert.doesNotMatch(html, /id="lobby-subtitle"/);
  assert.doesNotMatch(html, /id="lobby-hint"/);
  assert.match(html, /class="invite-params" id="lobby-settings"/);
  assert.match(html, /底注 \$\{st\.ante\} · 封顶 \$\{st\.maxRounds\} 圈 · 带入 \$\{st\.buyIn\}/);
  assert.match(html, /class="invite-state"><span class="conn-dot" id="conn-dot"/);
  assert.match(html, /@keyframes conn-breathe/);
  // 座位网格 + 吸底主按钮 + 文字链
  assert.match(html, /class="seat-grid" id="lobby-seats"/);
  // v7.0.4 起开始区回归文档流（flex 卡底固定），不再 sticky 浮层盖补位行
  assert.match(html, /\.lobby-foot\{ position:static; \}/);
  assert.match(html, /startBtn\.className='btn room-main-btn'/);
  assert.match(html, /trBtn\.className='lobby-link'/);
  assert.match(html, /disBtn\.className='lobby-link danger'/);
  assert.match(html, /id="lobby-status" role="status"/);
});

test('加入页四格结构：填满才可点，密码展开/观战文字链/错误就近', () => {
  assert.equal((html.match(/class="otp-cell"/g) || []).length, 4);
  assert.match(html, /autocomplete="one-time-code"/);
  assert.match(html, /<input id="inp-code" type="hidden" \/>/);
  assert.match(html, /id="btn-join" type="button" disabled/);
  assert.match(html, /jb\.disabled = !!Game\.joining \|\| !ready/);
  assert.doesNotMatch(html, /id="join-pwd-toggle"/); // v7.3.8 加入页删密码
  assert.doesNotMatch(html, /id="join-pwd-wrap"/);
  assert.match(html, /id="btn-spectate" type="button">只看牌？观战本桌</);
  assert.match(html, /id="join-error" role="alert" hidden/);
  // 满员/密码错/找不到房间都进 sheet 内错误行
  assert.match(html, /showJoinError\(deniedMsg\)/);
  assert.match(html, /showJoinError\('没找到这个房间，请核对房号后重试'\)/);
  assert.match(html, /id="join-full-note"/);
  // 邀请链接自动填入四格
  assert.match(html, /syncJoinCode\(code\);\s*\n\s*openJoinSheet\(\);/);
});
