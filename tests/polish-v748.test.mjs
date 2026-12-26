// v7.4.8：顶部决胜药丸常驻后，结算条删与顶部重复的信息
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('药丸常驻时结算条只留局数/我的净额/平分家数，不重复赢家牌型净胜', () => {
  assert.match(html, /const pillResident = !!\(Game\.verdictPill && Game\.verdictPill\.final && pillEl && !pillEl\.hidden\);/);
  const block = html.slice(html.indexOf('v7.4.8 顶部决胜药丸常驻'));
  const resident = block.slice(block.indexOf('pillResident && view.players[view.winner]'), block.indexOf(': (!view.players[view.winner]'));
  assert.match(resident, /第 \$\{view\.handId\} 局/);
  assert.match(resident, /myNetRs != null && view\.winner !== view\.you/);
  assert.match(resident, /家平分/);
  assert.doesNotMatch(resident, /w\.name|w\.handLabel|净胜/);
});
test('无顶部药丸的局保留全文，信息不丢', () => {
  assert.match(html, /净胜 <b>\$\{net>=0\?'\+':''\}\$\{net\}<\/b>`\) \+ extraRs;/);
  assert.match(html, /const extraRs = `<span class="rs-extra">\$\{w\.handLabel/);
});
test('决胜药丸落点同步刷新已出现的结算条', () => {
  assert.match(html, /if\(final && Game\.view && Game\.view\.phase==='ended' && Game\.resultStripHand===Game\.view\.handId\)\s*\n\s*showResultStrip\(Game\.view\);/);
});
test('版本与协议：APP v7.4.10，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.10'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
