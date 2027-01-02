// v7.4.27：客人换座/局中申请入座排队/入座提示/更新条局中暂缓/手机结算行高收回
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
test('客人可请求与房主/其他真人换座：选座态重渲染不依赖 Game.E', () => {
  assert.match(html, /function toggleSwapMode\(\)\{[\s\S]*?if\(Game\.view\) renderGame\(Game\.view\); \s+else if\(Game\.mode==='host'\) renderHostLobby\(\);/);
  assert.match(html, /kind:'swap-ask'/);
  assert.match(html, /想与你互换座位，同意吗/);
});
test('牌局中可申请入座，批准排队、局末自动入座下一局发牌', () => {
  assert.doesNotMatch(html, /本局进行中，局间再申请入座/);
  assert.match(html, /sp\.pendingSeat = true/);
  assert.match(html, /msg:'下一局入座'/); // v7.4.31 提示精简
  assert.match(html, /seatSpectator\(pend\[0\], pend\[1\]\)/);
  assert.match(html, /pendingSeatCount\(\) >= MAX_SEATS/);
});
test('入座成功提示精简一句，本人不收第三人称重复', () => {
  assert.match(html, /toast\('已入座'\)/); // v7.4.31 大道至简
  assert.doesNotMatch(html, /已入座，下一局开始发牌|已入座，等房主开始|房主已批准，你已入座/);
  assert.match(html, /roomToastAll\(sp\.name \+ ' 已入座', sp\.conn\)/);
});
test('新版更新条联机牌桌中暂缓，局中不自动刷新不打断', () => {
  assert.match(html, /function inOnlineGame\(\)/);
  assert.match(html, /if\(inOnlineGame\(\)\)\{ bar\.hidden = true; showUpdateBar\(waiting\); return; \}/);
  assert.match(html, /deferTimer = setInterval/);
});
test('手机结算手牌居中不撑高：单行定宽列', () => {
  assert.match(html, /\.sd-row \.sd-cards\{ gap:2px; justify-content:center; \}/);
  assert.match(html, /grid-template-columns:24px minmax\(0,1fr\) 103px 38px 46px/);
  assert.doesNotMatch(html, /grid-template-areas:"av name label net"/);
});
test('回房胶囊顶级重设计：活点+房号金字+实心回去，无图标徽无重复文案', () => {
  assert.match(html, /class="rc-dot"/);
  assert.doesNotMatch(html, /class="rc-icon"/);
  assert.match(html, /回到房间 <i>/);
  assert.match(html, /\.room-card \.rc-go\{[^}]*linear-gradient\(160deg,#f6e3ae,#d9a441\)/);
});
test('版本同步，协议不变', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.13'/);
  assert.match(sw, /const VERSION = 'v7\.8\.13'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
