// v7.2.0 联机功能包：换座/观战入座/转观战/踢人/回房卡片/菜单设置（托管 v7.2.4 已删）。
// 纯逻辑真跑（RoomLogic 抽取执行）+ 房主权威接线断言。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const start = html.indexOf('const RoomLogic = {');
const end = html.indexOf('\n    const Protocol = {', start);
assert.ok(start > 0 && end > start, '缺 RoomLogic');
const ctx = vm.createContext({});
vm.runInContext(html.slice(start, end) + '\nthis.RoomLogic = RoomLogic;', ctx);
const { RoomLogic } = ctx;

test('换座合法性：局中禁换、空位需有空、目标合法', () => {
  assert.match(RoomLogic.canSwap('playing', 0, 1, 4, 8), /局中不能换座/);
  assert.equal(RoomLogic.canSwap('ended', 0, 1, 4, 8), '');
  assert.match(RoomLogic.canSwap('lobby', 1, -1, 4, 8), /等候区不能换座/); // v7.2.4 等候页换座已删
  assert.match(RoomLogic.canSwap('ended', 0, -1, 8, 8), /没有空位/);
  assert.match(RoomLogic.canSwap('ended', 0, 0, 4, 8), /已经在这个座位/);
  assert.match(RoomLogic.canSwap('ended', 0, 9, 4, 8), /不存在/);
  assert.match(RoomLogic.canSwap('ended', -1, 1, 4, 8), /不在座位/);
});

test('暂离托管已删（v7.2.4）：无入口无徽章无代打，旧端请求忽略兼容', () => {
  assert.equal(RoomLogic.awayCap, undefined);
  assert.ok(!html.includes('id="btn-away"'));
  assert.ok(!html.includes('state-dot away'));
  // v7.6.0 注释剥离：旧端 away/back 空分支忽略、紧接 to-spec 正常处理为现形态
  assert.match(html, /kind==='away' \|\| kind==='back'\)\{\s*\}\s*\n\s*else if\(kind==='to-spec'\)\{ hostToSpec\(seat\); \}/);
});

test('回房卡片有效期：3 小时内且房号合法', () => {
  const now = 10000000000;
  assert.equal(RoomLogic.roomCardOk({code:'1234', at:now-1000}, now), true);
  assert.equal(RoomLogic.roomCardOk({code:'1234', at:now-3*60*60*1000-1}, now), false);
  assert.equal(RoomLogic.roomCardOk({code:'12', at:now}, now), false);
  assert.equal(RoomLogic.roomCardOk(null, now), false);
});

test('协议升版与新消息登记：旧版握手被拒路径不变', () => {
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
  assert.match(html, /ROOM_REQ:'room-req', ROOM_EVT:'room-evt'/);
  assert.match(html, /CLIENT_TYPES: new Set\(\[[^\]]*MSG\.ROOM_REQ\]\)/);
  assert.match(html, /HOST_TYPES: new Set\(\[[^\]]*MSG\.ROOM_EVT\]\)/);
  assert.match(html, /与房主版本不一致，请刷新页面后重新加入/);
});

test('房主权威：ROOM_REQ 按连接认座，伪造他人无效；踢人 token 封禁', () => {
  assert.match(html, /function hostOnRoomReq\(conn, msg\)\{\s*\n\s*const kind = msg && msg\.kind;/);
  assert.match(html, /const seat = hostSeatAny\(conn\.peer\);\s*\n\s*if\(seat < 0\) return;/);
  assert.match(html, /conn\.peer===sp\.toId && msg\.reqId===sp\.reqId/);
  assert.match(html, /Game\.bannedTokens\[tokM\[1\]\]/);
  assert.match(html, /function banTokenOf\(peerId\)/);
});

test('功能接线：菜单设置/换座/观战互转/踢人/回房卡片', () => {
  for (const id of ['btn-theme-menu','btn-haptics-menu','btn-swap','btn-spec-join','btn-to-spec','btn-kick','room-card','swap-banner'])
    assert.ok(html.includes(`id="${id}"`), '缺 #' + id);
  assert.match(html, /function hostSpecJoinApprove\(accept\)/);
  assert.match(html, /function convertSeatToSpec\(seat\)/);
  assert.match(html, /bank = \{ chips:p\.chips/);
  assert.match(html, /function hostKickSeat\(seat, expectId\)/);
  assert.match(html, /if\(expectId && \(!p \|\| p\.id!==expectId\)\)\{ toast\('座位已变化，踢人取消'\); return; \}/);
  assert.match(html, /saveRoomCard\(\);/);
  assert.match(html, /leaveToHome\(\{ noCard:true \}\)/);
});
