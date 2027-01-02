// v7.4.26：手机三项同桌面/联机退出自动移出/观战全桌可见/局间踢人/回房卡与房号保存
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
test('手机结算条隐藏余筹（v7.6.3 大道至简）、结算手牌居中、比牌胶囊自适应', () => {
  assert.match(html, /\.result-strip \.rs-remain\{ display:none; \}/);
  assert.doesNotMatch(html, /\.result-strip \.rs-remain\{ display:inline; \}/);
  assert.match(html, /grid-template-columns:24px minmax\(0,1fr\) 103px 38px 46px/); // v7.4.27 单行收高
  assert.match(html, /\.sd-row \.sd-cards\{ gap:2px; justify-content:center; \}/);
  assert.match(html, /\.sd-row \.sd-net\{ justify-self:end; \}\s*\.duel-pill\{ flex:0 1 auto; width:fit-content; \}/);
});
test('主动退出下一局自动移出不发牌，掉线保留重连', () => {
  assert.match(html, /kind:'leave'/);
  assert.match(html, /p\.leftRoom = true/);
  assert.match(html, /findIndex\(p=>p\.kickPending \|\| p\.leftRoom\)/);
  assert.match(html, /p\.inHand = !p\.spectator && !p\.leftRoom && p\.chips >= S\.ante/);
  assert.match(html, /p\.connected = true; p\.disconnectedAt = 0; p\.leftRoom = false;/);
});
test('观战互动全桌浮泡可见，加入/离开提示全桌', () => {
  assert.match(html, /function showSpecBubble\(name, text\)/);
  assert.match(html, /showSpecBubble\(nm, em\)/);
  assert.match(html, /roomToastAll\(`\$\{name\} 开始观战`, conn\)/);
  assert.match(html, /roomToastAll\(specName \+ ' 离开了观战席'\)/);
});
test('房主踢人现形态：局中弃牌+待移出，局间直接移出', () => {
  assert.match(html, /function hostKickSeat\(seat, expectId\)\{/);
  assert.match(html, /if\(Game\.E && Game\.E\.phase==='playing'\)\{\s+if\(p\.inHand && !p\.folded\) applyAction\(Game\.E, seat, \{type:'fold'\}\);/);
  assert.match(html, /p\.kickPending = true;/);
  assert.doesNotMatch(html, /局中不能踢人，打完这局再踢/);
});
test('自己退出不误报房主掉线', () => {
  assert.match(html, /if\(Game\.leaving\) return;/);
  assert.match(html, /Game\.leaving = true;/);
});
test('回房胶囊入座即存+重设计，加入自动保存上次房号', () => {
  assert.match(html, /saveRoomCard\(\); saveLastJoinCode\(Game\.code\)/);
  assert.match(html, /class="rc-dot"/);
  assert.match(html, /zjh-last-join-code/);
  assert.match(html, /const last = loadLastJoinCode\(\); if\(last\) syncJoinCode\(last\)/);
});
test('入座需房主同意，观战免批准，拒绝/超时提示客人', () => {
  assert.match(html, /queueJoinApproval\(conn, name, avatar\)/);
  assert.match(html, /kind:'join-pending'/);
  assert.match(html, /房主拒绝了你的加入申请/);
  assert.match(html, /加入申请已超时/);
  assert.match(html, /if\(msg\.spectate===true\)\{[\s\S]*?Game\.spectators\[conn\.peer\] = \{ conn, name, color:avatar \};[\s\S]*?queueJoinApproval\(conn, name, avatar\);/); // 观战分支在入座批准之前，不进批准队列
});
test('版本同步，协议不变（leave 为兼容追加）', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.10'/);
  assert.match(sw, /const VERSION = 'v7\.8\.10'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
