// v7.4.17：更多设置去黑底框/联机面板与单机同大小/手牌比例
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const tail = html.slice(html.lastIndexOf('#more-mask .sheet-fold-wrap{ padding-left:0; padding-right:0; }'));
test('更多设置选项无黑色底纹底框：显式去默认外观透明底无边', () => {
  assert.match(tail, /#more-mask \.fold-head\{\s*-webkit-appearance:none; appearance:none;\s*background:transparent; border:0; box-shadow:none; \}/);
});
test('四行间隙统一：wrap 上下内边距撤除', () => {
  assert.match(tail, /#more-mask \.sheet-fold-wrap\{ padding-top:0; padding-bottom:0; \}/);
});
test('联机面板高度按单机行集量测，与单机一致', () => {
  const fn = html.slice(html.indexOf('function syncPanelHeights()'), html.indexOf('const interactBtn'));
  assert.match(fn, /Game\.mode = 'single'; Game\.spectating = false;/);
  assert.match(fn, /Game\.mode = realMode; Game\.spectating = realSpec;/);
});
test('手机手牌比例：牌宽微放大+扇面展开，7-8 人同口径', () => {
  assert.match(tail, /\.seat \.pcard\{ --w:37px; \}/);
  assert.match(tail, /\.seat\.me \.pcard\{ --w:42px; \}/);
  assert.match(tail, /\.seat \.cards \.pcard \+ \.pcard\{ margin-left:-7px; \}/);
  assert.match(tail, /\.table\[data-seats="7"\] \.seat \.pcard,\.table\[data-seats="8"\] \.seat \.pcard\{ --w:29px; \}/);
  assert.match(tail, /\.table\[data-seats="7"\] \.seat\.me \.pcard,\.table\[data-seats="8"\] \.seat\.me \.pcard\{ --w:32px; \}/);
});
test('版本与协议：APP v7.6.10，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.10'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
