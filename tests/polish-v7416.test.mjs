// v7.4.17：首页头像去光圈/编辑胶囊收窄，编辑页面不动
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const homeBlock = html.slice(html.lastIndexOf('#screen-home .home-main-row .id-card{'));
test('首页头像无光圈：最终口径 border none 且无外扩环阴影', () => {
  const avatar = homeBlock.slice(homeBlock.indexOf('.id-card .avatar{'), homeBlock.indexOf('.id-edit{'));
  assert.match(avatar, /border:none;/);
  assert.doesNotMatch(avatar, /0 0 0 3px/);
});
test('编辑胶囊收窄：左右内边距 12px，高仍 44 触控档', () => {
  assert.match(homeBlock, /\.home-main-row \.id-edit\{[\s\S]*?height:var\(--home-inner-h\); min-height:var\(--home-inner-h\); padding:0 12px;/);
});
test('版本与协议：APP v7.4.17，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.17'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
