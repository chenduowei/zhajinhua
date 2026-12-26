// v7.4.12：右上互动面板收窄/结算条补余筹/结算页底部只留发牌承诺
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('右上角记录/聊天面板宽度收窄', () => {
  assert.match(html, /\.log-panel\{width:min\(288px,calc\(100vw - 32px\)\)/);
  assert.doesNotMatch(html, /\.log-panel\{ width:min\(360px/);
  assert.match(html, /\.log-panel\{ width:min\(340px,calc\(100vw - 24px\)\); \}/);
});
test('结算条常驻态补底池且不重复顶部', () => {
  const block = html.slice(html.indexOf('v7.4.8 顶部决胜药丸常驻'));
  const resident = block.slice(block.indexOf('pillResident && view.players[view.winner]'), block.indexOf(': (!view.players[view.winner]'));
  assert.match(resident, /第 \$\{view\.handId\} 局\$\{meRs \? ' · 余 ' \+ meRs\.chips/);
  assert.doesNotMatch(resident, /w\.name|w\.handLabel|净胜/);
});
test('结算页底部只留发牌承诺一句', () => {
  assert.doesNotMatch(html, /id="modal-text"/);
  assert.match(html, /<p id="modal-fair" class="modal-fair"><\/p>\s*<div class="btn-row">/);
});
test('版本与协议：APP v7.4.12，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.12'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
