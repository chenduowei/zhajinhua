// v7.4.20：战绩同步（全模式记账+恒读生涯）/阶梯适度加挑战/换座手牌零缩放
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('生涯全模式记账：不再限单机，观战不记', () => {
  const ended = html.slice(html.indexOf('function onHandEnded(view, silent)'), html.indexOf('function presentResult(view)'));
  assert.doesNotMatch(ended, /Game\.mode==='single'/);
  assert.match(ended, /const handNet = handNetOf\(me\);/);
  assert.match(ended, /Career\.record\(iWin, handNet, \{ leopard: isLeopardHand\(me\) \}\);/);
});

test('首页战绩恒读生涯，不切本场口径', () => {
  assert.match(html, /const net = Career\.data\.net\|0;\s*\n\s*const hands = Career\.data\.hands;\s*\n\s*const wins = Career\.data\.wins;/);
  assert.doesNotMatch(html, /s\.hands > 0 \? s\.profit/);
});

test('称号阶梯适度加挑战：0/2/6/15/35/80 胜，边框铜6/银15/金35/黑金80', () => {
  const ladder = html.match(/const LEVEL_LADDER = \[([\s\S]*?)\];/)[1];
  const rows = [...ladder.matchAll(/\{ min:(\d+), name:'([^']+)' \}/g)].map(m => [Number(m[1]), m[2]]);
  assert.deepEqual(rows, [
    [0, '新手上路'], [2, '初露锋芒'], [6, '渐入佳境'],
    [15, '牌桌老手'], [35, '金花高手'], [80, '金花王者'],
  ]);
  assert.match(html, /return w>=80 \? 'blackgold' : \(w>=35 \? 'gold' : \(w>=15 \? 'silver' : \(w>=6 \? 'bronze' : ''\)\)\);/);
});

test('换座克隆冻结手牌尺寸：逐牌写死计算宽与重叠距', () => {
  assert.match(html, /const srcCards = el\.querySelectorAll\('\.pcard'\), dstCards = node\.querySelectorAll\('\.pcard'\);/);
  assert.match(html, /d\.style\.setProperty\('--w', cs\.width\);/);
  assert.match(html, /d\.style\.marginLeft = cs\.marginLeft;/);
});

test('版本与协议：APP v7.8.12，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.12'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
