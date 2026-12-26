// v7.4.17：更多设置四行对齐（单机对局不再多吃一层面板内边距）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('单机对局 wrap 左右内边距撤除，四行标题行内边距统一', () => {
  assert.match(html, /#more-mask \.sheet-fold-wrap\{ padding-left:0; padding-right:0; \}/);
  assert.match(html, /#more-mask \.fold-head\{ padding-left:16px; padding-right:16px; \}/);
  assert.match(html, /@media \(max-width:640px\)\{\s*\n\s*#more-mask \.fold-head\{ padding-left:13px; padding-right:13px; \}/);
});
test('展开区内边距同口径补回', () => {
  assert.match(html, /#more-mask \.sheet-fold-wrap \.fold-inner\{ padding:0 16px 16px; \}/);
  assert.match(html, /#more-mask \.sheet-fold-wrap \.fold-inner\{ padding:0 13px 13px; \}/);
});
test('版本与协议：APP v7.4.19，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.19'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
