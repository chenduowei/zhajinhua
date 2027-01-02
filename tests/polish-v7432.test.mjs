// v7.4.32：站起转观战后再申请入座，本人视角提示只留短句
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('本人站起转观战只提示「已转观战」，不收第三人称重复', () => {
  assert.match(html, /toast\('已转观战'\)/);
  assert.match(html, /roomToastAll\(p\.name \+ ' 已转观战（筹码 ' \+ bank\.chips \+ ' 保留）', conn\)/);
  assert.doesNotMatch(html, /已转观战，筹码 .*保留，再入座恢复/);
});

test('本人再申请入座只提示「已申请」，成功同口径短句', () => {
  assert.match(html, /Game\.hostConn\.send\(\{t:MSG\.ROOM_REQ, kind:'spec-join'\}\);\s+toast\('已申请'\)/);
  assert.doesNotMatch(html, /已申请入座，等房主批准/);
  assert.match(html, /toast\('已入座'\)/);
  assert.match(html, /msg:'下一局入座'/);
});

test('版本 v7.8.13 / 协议 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.13'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
  assert.match(sw, /const VERSION = 'v7\.8\.13'/);
});
