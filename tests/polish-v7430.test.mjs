// v7.4.30：局中站起只登记申请（不自动弃牌、下一局自动转观战，可取消）；
// 房主局中申请局末自动转让、转让后自动转观战；换到空位保留（末座恒等轮转拦截）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('客人局中站起只登记申请，不自动弃牌，局末自动转', () => {
  assert.match(html, /function hostToSpec\(seat\)\{[\s\S]*?if\(Game\.E && Game\.E\.phase==='playing'\)\{/);
  assert.match(html, /p\.pendingSpec = true;\s+if\(c && c\.open\)\{ try\{ c\.send\(\{t:MSG\.TOAST, msg:'已申请站起，本局照常打完，下一局自动转观战'\}\); \}catch\(e\)\{\} \}/);
  assert.doesNotMatch(html, /已弃牌，本局结束转观战，筹码保留/);
  // 局末仍由 processPendingRoom 统一转观战，下一局不发牌
  assert.match(html, /idx = Game\.E\.players\.findIndex\(p=>p\.pendingSpec\);[\s\S]*?convertSeatToSpec\(idx\);/);
});

test('局中申请可取消，菜单文案随待转态切换，提示只认房主一条', () => {
  assert.match(html, /if\(p\.pendingSpec\)\{\s+p\.pendingSpec = false;[\s\S]*?已取消转观战，继续在座/);
  assert.match(html, /pendingSpec: i===youIdx && !!p\.pendingSpec/);
  assert.match(html, /\? '取消转观战' : '站起转观战';/);
  assert.doesNotMatch(html, /toast\('已申请转观战'\);/);
});

test('房主局中申请站起：局末自动转让，转让后自动转观战', () => {
  assert.match(html, /Game\.hostPendingSpec = !Game\.hostPendingSpec;/);
  assert.match(html, /已申请站起，本局打完先转让房主，再自动转观战/);
  assert.match(html, /if\(Game\.hostPendingSpec\)\{\s+Game\.hostPendingSpec = false;\s+openTransferPicker\('to-spec'\);\s+\}/);
  assert.match(html, /Game\.specAfterTransfer = forSpec;/);
  assert.match(html, /if\(Game\.specAfterTransfer && !isSpec && Game\.hostConn && Game\.hostConn\.open\)\{\s+Game\.specAfterTransfer = false;\s+Game\.hostConn\.send\(\{t:MSG\.ROOM_REQ, kind:'to-spec'\}\);/);
  // 取消/拒绝/无接任者清标记，不留残留自动转观战
  assert.ok((html.match(/Game\.specAfterTransfer = false;/g) || []).length >= 6);
});

test('换到空位保留：与互换不同（轮转改邻座），末座恒等轮转拦截', () => {
  const start = html.indexOf('const RoomLogic = {');
  const end = html.indexOf('\n    const Protocol = {', start);
  assert.ok(start > 0 && end > start);
  const ctx = vm.createContext({});
  vm.runInContext(html.slice(start, end) + '\nthis.RoomLogic = RoomLogic;', ctx);
  assert.equal(ctx.RoomLogic.canSwap('ended', 1, -1, 4, 8), '');
  assert.match(ctx.RoomLogic.canSwap('ended', 3, -1, 4, 8), /最后一个座位/);
  assert.match(html, /function moveToEmptySeat\(a\)/);
});

test('回房胶囊关闭动画不留 fill 残留，再显示可见', () => {
  assert.match(html, /el\.classList\.remove\('closing'\);\s+if\(el\.getAnimations\) el\.getAnimations\(\)\.forEach\(a=>a\.cancel\(\)\);\s+el\.hidden = false;/);
  assert.match(html, /anim\.onfinish = \(\)=>\{ anim\.cancel\(\); done\(\); \};/);
});

test('版本同步，协议不变', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.11'/);
  assert.match(sw, /const VERSION = 'v7\.6\.11'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
