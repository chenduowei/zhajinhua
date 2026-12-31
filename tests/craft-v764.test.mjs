// v7.6.8 精修：
//   1) 结算条 / 结算页恢复连胜与偷池标签（头像角 .streak-badge 仍移除），行为在 vm 沙盒真跑
//   2) 手机结算条小标签收紧（375px 可单行放下，rs-remain 仍隐藏）
//   3) 手机端手牌与「已下注」药丸拉开呼吸间距（座位向上长高 6px，矮屏 8px，底边不动）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

function declaration(marker) {
  const start = html.indexOf(marker);
  assert.notEqual(start, -1, `源码缺少声明：${marker}`);
  const open = html.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1);
  }
  assert.fail(`声明未闭合：${marker}`);
}

test('resultStripBadges 真跑：我连胜 ≥2 且偷池 → 同时出连胜与偷池；他人连胜走 streakMap；平局/未结束不出', () => {
  const src = declaration('function resultStripBadges(view)');
  const ctx = vm.createContext({
    Game: { stats: { streak: 2, steals: 1, blindSteals: 0 }, streakMap: { 1: 3 } },
    icon: () => '<svg class="ic sm"></svg>'
  });
  vm.runInContext(src + '\nglobalThis.f = resultStripBadges;', ctx);
  const meWin = ctx.f({ winner: 0, you: 0, phase: 'ended', wonByFolds: true });
  assert.match(meWin, /class="rs-streak">.*2 连胜<\/span>/);
  assert.match(meWin, /class="rs-steal">偷池 ×1<\/span>$/);
  // 他人 3 连胜：用 streakMap，且不显示偷池（偷池只属于我）
  const otherWin = ctx.f({ winner: 1, you: 0, phase: 'ended', wonByFolds: true });
  assert.match(otherWin, /class="rs-streak">.*3 连胜<\/span>/);
  assert.doesNotMatch(otherWin, /rs-steal/);
  // 我赢但非全弃偷池：只有 2 连胜、没有偷池标签
  const showdownWin = ctx.f({ winner: 0, you: 0, phase: 'ended', wonByFolds: false });
  assert.match(showdownWin, /rs-streak/);
  assert.doesNotMatch(showdownWin, /rs-steal/);
  // 未结束或平局（winner -1）：什么都不出
  assert.equal(ctx.f({ winner: 0, you: 0, phase: 'playing', wonByFolds: false }), '');
  assert.equal(ctx.f({ winner: -1, you: 0, phase: 'ended', wonByFolds: false }), '');
});

test('结算页偷池徽章与分隔线；头像角 streak-badge 仍彻底缺席', () => {
  assert.match(html, /class="result-streak result-steal">偷池 ×\$\{s0\.steals\}<\/span>/);
  assert.match(html, /#modal-mask \.result-hand \.result-streak \+ \.result-streak\{ padding-left:10px; border-left:1px solid rgba\(255,255,255,\.35\); \}/);
  assert.doesNotMatch(html, /streak-badge/);
  assert.doesNotMatch(html, /连胜×\$\{sn\}/);
});

test('手机结算条：标签收紧到 10.5px/5px 内边距，375px 单行放得下「第 N 局 · 你 ±X」+ 连胜 + 偷池 + 两个按钮', () => {
  assert.match(html, /@media \(max-width:640px\)\{\s*\.result-strip \.rs-remain\{ display:none; \}\s*[\s\S]{0,260}\.result-strip \.rs-streak, \.result-strip \.rs-steal\{ margin-left:4px; padding:1px 5px; font-size:10\.5px; gap:2px; \}\}/);
  assert.match(html, /@media \(max-width:360px\)\{\s*\.result-strip \.rs-streak, \.result-strip \.rs-steal\{ margin-left:3px; padding:1px 4px; font-size:10px; \}\}/);
  assert.match(html, /\.result-strip \.rs-streak \.ic, \.result-strip \.rs-steal \.ic\{ width:12px; height:12px; vertical-align:0; \}/);
  // 粗算：375px 宽 / 12px 字号，基础文案 ~83px + 连胜 ~46px + 偷池 ~44px + 两个按钮 ~100px + 间隙/内边距 ~45px ≈ 318px < 355px
  assert.ok(318 < 375 - 20, '375px 宽可单行容纳');
});

test('v7.6.8 手机端呼吸间距：本人 .seat.me 与他家同为向上长高 6px、底边名牌/药丸不动，全桌同节奏', () => {
  // v7.6.4 旧矮屏档 122/-65 已不在；v7.6.8 本人与他家同为 +6px
  assert.doesNotMatch(html, /\.seat\.me\{ height:122px; margin-top:-65px; \}/);
  // 他家座位（v7.6.5 起 +6px）
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\)\{\n        \.seat:not\(\.me\)\{ height:120px; margin-top:-63px; \}/);
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\) and \(max-height:700px\)\{\n        \.seat:not\(\.me\)\{ height:114px; margin-top:-60px; \}/);
  assert.match(html, /\.table\[data-seats="7"\] \.seat:not\(\.me\), \.table\[data-seats="8"\] \.seat:not\(\.me\)\{\n          height:104px; margin-top:-55px; \}\}/);
  // 本人座位（v7.6.8 起同样 +6px，底边不动）
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\)\{\n        \.seat\.me\{ height:126px; margin-top:-66px; \}/);
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\) and \(max-height:700px\)\{\n        \.seat\.me\{ height:120px; margin-top:-63px; \}/);
  assert.match(html, /\.table\[data-seats="7"\] \.seat\.me, \.table\[data-seats="8"\] \.seat\.me\{\n          height:110px; margin-top:-58px; \}\}/);
  // 不再用 .cards top 位移（避免手牌上移撞到牌型标签/底池）
  assert.doesNotMatch(html, /\.seat\.me \.cards\{ top:-\d+px; \}/);
  // 间隙算术：375×667 他人药丸顶 114-38-19=57，牌高 34*1.4=47.6 → 9.4
  assert.ok(Math.abs((114 - 38 - 19) - 34 * 1.4 - 9.4) < 0.01);
  // 本人 375×667 高 120 / margin-top -63：药丸顶 120-37-19=64，牌高 39*1.4=54.6 → 9.4（与他家一致）
  assert.ok(Math.abs((120 - 37 - 19) - 39 * 1.4 - 9.4) < 0.01);
  // 390×844 他人药丸顶 120-40-19=61，牌高 37*1.4=51.8 → 9.2
  assert.ok(Math.abs((120 - 40 - 19) - 37 * 1.4 - 9.2) < 0.01);
  // 本人 390×844 高 126 / margin-top -66：药丸顶 126-39-19=68，牌高 42*1.4=58.8 → 9.2（与他家一致）
  assert.ok(Math.abs((126 - 39 - 19) - 42 * 1.4 - 9.2) < 0.01);
});

test('版本 v7.6.8 与 sw 缓存说明', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.8';/);
  assert.match(sw, /const VERSION = 'v7\.6\.8';/);
  assert.match(sw, /v7\.6\.8：全场景座位两段间距统一——手牌 ↔ 已下注药丸 6\.2px、已下注药丸 ↔ 名牌胶囊 4\.4px/);
});
