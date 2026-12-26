// v7.4.11 两条：结算页顶部不再被遮、右上角两面板顶部间隙统一
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('结算弹窗限高扣底部88预留，顶部完整落在安全区下方', () => {
  assert.match(html, /@media \(max-width:640px\)\{\s*\.modal\{ max-height:calc\(100dvh - var\(--sat\) - var\(--sab\) - 102px\); \}/);
  assert.match(html, /\.modal-mask,#modal-mask\{ padding-top:calc\(var\(--sat\) \+ 14px\); \}/);
});
test('右上角记录面板与菜单面板共用同一顶部锚点', () => {
  assert.match(html, /:root\{ --top-panel-top:calc\(var\(--sat\) \+ 54px\); \}/);
  assert.match(html, /\.game-menu\{ top:var\(--top-panel-top\); \}/);
  assert.match(html, /\.log-panel\{ top:var\(--top-panel-top\); \}/);
});
test('版本与协议：APP v7.4.13，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.13'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
