// v7.4.17：联机提示条生命周期统一/结算页去座位调整
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('结算页无座位调整，菜单换座入口保留', () => {
  assert.doesNotMatch(html, /modal-seats|renderModalSeats|id="modal-seats"/);
  assert.match(html, /id="btn-swap"[^>]*>.*换座位/s);
});
test('换座只留横幅一条，不再叠 toast', () => {
  const fn = html.slice(html.indexOf('function toggleSwapMode'), html.indexOf('function cancelSwapMode'));
  assert.match(fn, /swap-banner/);
  assert.doesNotMatch(fn, /if\(Game\.swapMode\) toast\(/);
});
test('同类合并键覆盖换座/观战/踢人/转让', () => {
  assert.match(html, /换座\|换了座位\|换到了空位\|座位已变化/);
  assert.match(html, /入座\|转观战\|观战席/);
  assert.match(html, /移出房间\|踢出/);
  assert.match(html, /转让\|新房主\|新房号/);
});
test('展开堆叠 4 秒自动收起续计时，不常驻', () => {
  assert.match(html, /expandTimer/);
  assert.match(html, /setTimeout\(\(\)=>setToastsExpanded\(false\), 4000\)/);
});
test('版本与协议：APP v7.4.19，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.19'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
