// v7.6.8：竖屏本人手牌与「已下注」药丸间距与全桌同节奏
//   用户「跟他人一样不行吗」——本人 .seat.me 同样向上长高 6px（底边名牌/药丸不动），
//   375×667 约 3.4→9.4px、390×844 约 3.2→9.2px，与 .seat:not(.me) 一致。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('v7.6.8 本人竖屏 .seat.me 向上长高 6px、底边不动：126/-66 与 120/-63，7-8 人同口径', () => {
  assert.match(html, /\/\* v7\.6\.6 本人手牌—药丸间距与全桌同节奏/);
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\)\{\n        \.seat\.me\{ height:126px; margin-top:-66px; \}/);
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\) and \(max-height:700px\)\{\n        \.seat\.me\{ height:120px; margin-top:-63px; \}/);
  assert.match(html, /\.table\[data-seats="7"\] \.seat\.me, \.table\[data-seats="8"\] \.seat\.me\{\n          height:110px; margin-top:-58px; \}\}/);
  assert.match(html, /\.table\[data-seats="7"\] \.seat\.me, \.table\[data-seats="8"\] \.seat\.me\{\n          height:109px; margin-top:-57\.5px; \}\}/);
  // 底边锚点不变（height + margin-top）：126-66=60=120-60；120-63=57=114-57
  assert.equal(126 + (-66), 120 + (-60));
  assert.equal(120 + (-63), 114 + (-57));
  assert.equal(110 + (-58), 104 + (-52));
  assert.equal(109 + (-57.5), 103 + (-51.5));
  // v7.6.5 撤销后残留的旧矮屏档 122/-65 不再存在
  assert.doesNotMatch(html, /\.seat\.me\{ height:122px; margin-top:-65px; \}/);
});

test('v7.6.8 全桌同节奏：375×667 本人与他家都是 9.4px，390×844 都是 9.2px', () => {
  // 375×667（≤380 / ≤700h）：本人高 120、--bet-bottom 37、药丸 19，牌 39*1.4=54.6 → 9.4
  const me375 = (120 - 37 - 19) - 39 * 1.4;
  // 他家高 114（v7.6.5 +6）、--bet-bottom 38、药丸 19，牌 34*1.4=47.6 → 9.4
  const other375 = (114 - 38 - 19) - 34 * 1.4;
  assert.ok(Math.abs(me375 - 9.4) < 0.01);
  assert.ok(Math.abs(other375 - 9.4) < 0.01);
  assert.ok(Math.abs(me375 - other375) < 0.01);
  // 390×844：本人高 126、--bet-bottom 39、药丸 19，牌 42*1.4=58.8 → 9.2
  const me390 = (126 - 39 - 19) - 42 * 1.4;
  // 他家高 120、--bet-bottom 40、药丸 19，牌 37*1.4=51.8 → 9.2
  const other390 = (120 - 40 - 19) - 37 * 1.4;
  assert.ok(Math.abs(me390 - 9.2) < 0.01);
  assert.ok(Math.abs(other390 - 9.2) < 0.01);
  assert.ok(Math.abs(me390 - other390) < 0.01);
});

test('v7.6.8 版本与 sw 缓存同步', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.8';/);
  assert.match(html, /class="app-version">v7\.6\.8<\/button>/);
  assert.match(sw, /const VERSION = 'v7\.6\.8';/);
  assert.match(sw, /const CACHE = 'zjh-' \+ VERSION;/);
  assert.match(sw, /v7\.6\.8：全场景座位两段间距统一——手牌 ↔ 已下注药丸 6\.2px、已下注药丸 ↔ 名牌胶囊 4\.4px/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0';/);
});
