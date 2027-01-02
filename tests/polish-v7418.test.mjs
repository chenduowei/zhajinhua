// v7.4.18：手机手牌与已下药丸零挤压（创建页分隔线用户定不加）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const tail = html.slice(html.lastIndexOf('.seat{ height:114px; margin-top:-57px; }'));
test('创建页不加分隔线：set-row 现形态只有 gap，无 border 分隔线', () => {
  assert.match(html, /#more-mask \.set-row,#create-mask \.set-row\{ gap:10px; \}/);
  assert.doesNotMatch(html, /#create-mask \.set-row\{[^}]*border/);
});
test('手机座位舱加高：手牌—药丸间距还回，7-8 人同口径', () => {
  assert.match(tail, /\.seat\{ height:114px; margin-top:-57px; \}/);
  assert.match(tail, /\.seat\.me\{ height:120px; margin-top:-60px; \}/);
  assert.match(tail, /data-seats="8"\] \.seat\{\s*height:98px/);
  assert.match(tail, /data-seats="8"\] \.seat\.me\{\s*height:104px/);
});
test('矮屏药丸上移：药丸—胶囊间距同步还回', () => {
  assert.match(tail, /max-height:700px\)\{\s*\.seat\{ height:108px; margin-top:-54px; --bet-bottom:37px; \}/);
  assert.match(tail, /\.seat\.me\{ height:114px; margin-top:-57px; --bet-bottom:36px; \}/);
});
test('版本与协议：APP v7.8.11，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.11'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
