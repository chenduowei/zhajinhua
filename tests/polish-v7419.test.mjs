// v7.4.19：称号统一生涯口径，阶梯与边框门槛保持原样
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('首页称号统一生涯口径：playerLevel 读 Career.data.wins，不读本场', () => {
  assert.match(html, /function playerLevel\(\)\{ return levelForWins\(\(typeof Career !== 'undefined' && Career\.data\) \? Career\.data\.wins : 0\)\.cur\.name; \}/);
  assert.doesNotMatch(html, /playerLevel\(\)\{ return levelForWins\(Game\.stats\.wins\)/);
});

test('称号阶梯保持原样：0/1/3/6/12/20 胜', () => {
  const ladder = html.match(/const LEVEL_LADDER = \[([\s\S]*?)\];/)[1];
  const rows = [...ladder.matchAll(/\{ min:(\d+), name:'([^']+)' \}/g)].map(m => [Number(m[1]), m[2]]);
  assert.deepEqual(rows, [
    [0, '新手上路'], [1, '初露锋芒'], [3, '渐入佳境'],
    [6, '牌桌老手'], [12, '金花高手'], [20, '金花王者'],
  ]);
});

test('段位边框门槛保持原样：铜3/银6/金12/黑金20', () => {
  assert.match(html, /return w>=20 \? 'blackgold' : \(w>=12 \? 'gold' : \(w>=6 \? 'silver' : \(w>=3 \? 'bronze' : ''\)\)\);/);
});

test('版本与协议：APP v7.4.19，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.19'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
