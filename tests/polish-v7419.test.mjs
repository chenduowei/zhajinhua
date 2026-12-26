// v7.4.19：称号统一生涯口径（阶梯 v7.4.20 起适度加挑战，见 polish-v7420）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('首页称号统一生涯口径：playerLevel 读 Career.data.wins，不读本场', () => {
  assert.match(html, /function playerLevel\(\)\{ return levelForWins\(\(typeof Career !== 'undefined' && Career\.data\) \? Career\.data\.wins : 0\)\.cur\.name; \}/);
  assert.doesNotMatch(html, /playerLevel\(\)\{ return levelForWins\(Game\.stats\.wins\)/);
});



test('版本与协议：APP v7.4.20，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.20'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
