// v7.4.6 两条（2026-12-26 用户实测）：闷牌倒计时环不明显、
// 比牌弹出提示条与中央提示重复。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离：锚点改现行标识符——末次倒计时环覆盖规则（细环定版）
const block = html.slice(html.lastIndexOf('.seat .plate.turn-ring::after,.seat.me .plate.turn-ring::after'));

test('闷牌倒计时环同等明显：现行细环 2px/深色轨道/提亮进度色/辉光', () => {
  assert.ok(block.length > 200, '缺倒计时环 CSS 块');
  // 末次覆盖：自己/他人同选择器细环（不再是旧 3px 粗环）
  assert.match(block, /^\.seat \.plate\.turn-ring::after,\.seat\.me \.plate\.turn-ring::after\{\s*inset:-2px; padding:2px;/);
  assert.match(block, /drop-shadow\(0 0 3px rgba\(255,215,106,\.38\)\)/);
  // 轨道/进度色由统一口径块提供（细环只覆盖粗细与辉光）
  assert.match(html, /\.seat \.plate\.turn-ring::after,\.seat\.me \.plate\.turn-ring::after\{[\s\S]{0,200}var\(--ring-c,#ffd76a\)[\s\S]{0,120}rgba\(0,0,0,\.48\) 0\)/);
  assert.match(html, /left > 13 \? '#ffd76a'/);
});

test('比牌弹出提示条删除，只留操作区中央提示且含费用', () => {
  assert.doesNotMatch(html, /cmp-cost/);
  assert.match(html, /点对手头像<\/b>比牌 · \$\{me\.seen \? '看牌价' : '闷牌价'\} <b>\$\{cost\}<\/b>/);
});

test('版本与协议：APP v7.8.11，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.11'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
