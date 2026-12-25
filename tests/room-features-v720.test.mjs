// v7.2.0 联机功能包：换座/托管/观战入座/转观战/踢人/回房卡片/菜单设置。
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
  assert.equal(RoomLogic.canSwap('lobby', 1, -1, 4, 8), '');
  assert.match(RoomLogic.canSwap('ended', 0, -1, 8, 8), /没有空位/);
  assert.match(RoomLogic.canSwap('ended', 0, 0, 4, 8), /已经在这个座位/);
  assert.match(RoomLogic.canSwap('ended', 0, 9, 4, 8), /不存在/);
  assert.match(RoomLogic.canSwap('ended', -1, 1, 4, 8), /不在座位/);
});

test('托管保守封顶：不加注不比牌不补码，跟不起弃牌', () => {
  assert.equal(RoomLogic.awayCap({type:'raise', amount:40}, true).type, 'call');
  assert.equal(RoomLogic.awayCap({type:'compare', target:1}, true).type, 'call');
  assert.equal(RoomLogic.awayCap({type:'rebuy'}, true).type, 'call');
  assert.equal(RoomLogic.awayCap({type:'borrow'}, false).type, 'fold');
  assert.equal(RoomLogic.awayCap({type:'call'}, false).type, 'fold');
  assert.equal(RoomLogic.awayCap({type:'look'}, false).type, 'look');
  assert.equal(RoomLogic.awayCap(null, true).type, 'fold');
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

test('七功能接线：菜单设置/换座/托管徽章/观战互转/踢人/回房卡片', () => {
  for (const id of ['btn-theme-menu','btn-haptics-menu','btn-swap','btn-away','btn-spec-join','btn-to-spec','btn-kick','room-card','swap-banner'])
    assert.ok(html.includes(`id="${id}"`), '缺 #' + id);
  assert.match(html, /state-dot away">托</);
  assert.match(html, /function hostSpecJoinApprove\(accept\)/);
  assert.match(html, /function convertSeatToSpec\(seat\)/);
  assert.match(html, /bank = \{ chips:p\.chips/);
  assert.match(html, /function hostKickSeat\(seat\)/);
  assert.match(html, /saveRoomCard\(\);/);
  assert.match(html, /leaveToHome\(\{ noCard:true \}\)/);
});
