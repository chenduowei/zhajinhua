// v7.4.21：牌桌菜单可见末行下方双分隔线修复
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('菜单分隔线挂后续可见行顶部，可见末行下方不再贴面板底边成双线', () => {
  assert.match(html, /\.game-menu \.gm-row:not\(\[hidden\]\) ~ \.gm-row:not\(\[hidden\]\)\{ border-top:1px solid var\(--hairline-soft\); \}/);
  assert.doesNotMatch(html, /\.fold-head,\.gm-row,\.seat-row\{ border-bottom:1px solid var\(--hairline-soft\); \}/);
  assert.doesNotMatch(html, /\.gm-row:last-child/);
});

test('根因场景保留：单机/房主隐藏离开行、客人/观战隐藏结束行', () => {
  assert.match(html, /if\(settleRow\) settleRow\.hidden = guestSide;/);
  assert.match(html, /if\(exitRow\) exitRow\.hidden = !guestSide;/);
});

test('版本与协议：APP v7.4.22，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.22'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
