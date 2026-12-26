// v7.4.19：称号统一生涯口径/阶梯拉长加挑战/段位边框同步新门槛
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('首页称号统一生涯口径：playerLevel 读 Career.data.wins，不读本场', () => {
  assert.match(html, /function playerLevel\(\)\{ return levelForWins\(\(typeof Career !== 'undefined' && Career\.data\) \? Career\.data\.wins : 0\)\.cur\.name; \}/);
  assert.doesNotMatch(html, /playerLevel\(\)\{ return levelForWins\(Game\.stats\.wins\)/);
});

test('称号阶梯拉长：0/3/10/25/50/100/200 胜，新增金花宗师', () => {
  const ladder = html.match(/const LEVEL_LADDER = \[([\s\S]*?)\];/)[1];
  const rows = [...ladder.matchAll(/\{ min:(\d+), name:'([^']+)' \}/g)].map(m => [Number(m[1]), m[2]]);
  assert.deepEqual(rows, [
    [0, '新手上路'], [3, '初露锋芒'], [10, '渐入佳境'], [25, '牌桌老手'],
    [50, '金花高手'], [100, '金花宗师'], [200, '金花王者'],
  ]);
});

test('段位边框门槛同步新阶梯：铜10/银25/金50/黑金100', () => {
  assert.match(html, /return w>=100 \? 'blackgold' : \(w>=50 \? 'gold' : \(w>=25 \? 'silver' : \(w>=10 \? 'bronze' : ''\)\)\);/);
});

test('老用户说明：胜场不清零、按新阶梯重新判定', () => {
  assert.match(html, /老用户胜场数据原样保留、不清零，按新阶梯重新判定称号/);
});

test('版本与协议：APP v7.4.19，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.19'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
