// v7.4.31：申请入座成功提示精简，大道至简
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('本人入座成功只提示一句「已入座」', () => {
  assert.equal((html.match(/toast\('已入座'\)/g) || []).length, 2);
  assert.doesNotMatch(html, /已入座，下一局开始发牌|已入座，等房主开始/);
});

test('局中批准排队只提示「下一局入座」，全桌同口径', () => {
  assert.match(html, /msg:'下一局入座'/);
  assert.match(html, /roomToastAll\(sp\.name \+ ' 下一局入座', sp\.conn\)/);
  assert.doesNotMatch(html, /房主已批准，下一局自动入座|已获批准，下一局入座|已批准，下一局自动入座/);
});

test('全桌入座提示精简，版本 v7.4.36 / 协议 v7.2.0', () => {
  assert.match(html, /roomToastAll\(sp\.name \+ ' 已入座', sp\.conn\)/);
  assert.match(html, /roomToastAll\(name \+ ' 已入座', conn\)/);
  assert.doesNotMatch(html, /已入座，下一局发牌/);
  assert.match(html, /const APP_VERSION = 'v7\.4\.36'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
  assert.match(sw, /const VERSION = 'v7\.4\.36'/);
});
