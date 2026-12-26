// v7.4.6 两条（2026-12-26 用户实测）：闷牌倒计时环不明显、
// 比牌弹出提示条与中央提示重复。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const block = html.slice(html.indexOf('v7.4.5 闷牌倒计时环'));

test('闷牌倒计时环同等明显：3px 环带/深色轨道/提亮进度色/加强辉光', () => {
  assert.ok(block.length > 200, '缺 v7.4.6 CSS 块');
  assert.match(block, /\.seat \.plate\.turn-ring::after\{[^}]*inset:-4px; padding:3px;/);
  assert.match(block, /rgba\(0,0,0,\.48\) 0\)/);
  assert.match(block, /drop-shadow\(0 0 6px rgba\(255,215,106,\.55\)\)/);
  assert.match(html, /left > 13 \? '#ffd76a'/);
});

test('比牌弹出提示条删除，只留操作区中央提示且含费用', () => {
  assert.doesNotMatch(html, /cmp-cost/);
  assert.match(html, /点对手头像<\/b>比牌 · \$\{me\.seen \? '看牌价' : '闷牌价'\} <b>\$\{cost\}<\/b>/);
});

test('版本与协议：APP v7.4.12，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.12'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
