// v7.6.3 大道至简三项精简（v7.6.8 精修：结算条与结算页恢复连胜 / 偷池标签，头像角微胶囊仍移除）：
//   1) 头像角「连胜×N」微胶囊保持移除；结算条 rs-streak / rs-steal 与结算页偷池 ×N 恢复（不挡筹码数字）
//   2) 手机端结算条隐藏剩余筹码「余 X」（桌面保留），腾出的位置给连胜 / 偷池
//   3) 庄家「庄」徽章维持原尺寸（手机档 14×14 / 9px）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('头像角微胶囊保持移除；结算条/结算页的连胜与偷池标签已在 v7.6.8 恢复', () => {
  // 赢家头像角微型胶囊：渲染、查询与 CSS 全部保持移除，绝不遮挡筹码数字
  assert.doesNotMatch(html, /streak-badge/);
  assert.doesNotMatch(html, /连胜×\$\{sn\}/);
  // v7.6.8 恢复结算条连胜/偷池与结算页偷池标签
  assert.match(html, /stats:\{streak:0, steals:0, blindSteals:0\}/);
  assert.match(html, /if\(iWin\)\{\s+Game\.stats\.streak\+\+;\s+[\s\S]{0,220}if\(view\.wonByFolds\)\{\s+Game\.stats\.steals = \(Game\.stats\.steals \|\| 0\) \+ 1;\s+if\(!me\.seen\) Game\.stats\.blindSteals = \(Game\.stats\.blindSteals \|\| 0\) \+ 1;/);
  assert.match(html, /function resultStripBadges\(view\)\{/);
  assert.match(html, /const streakRs = \(who >= 0 && view\.phase === 'ended' && stkRaw >= 2\)/);
  assert.match(html, /class="rs-streak">\$\{icon\('flame','sm'\)\}\$\{stkRaw\} 连胜<\/span>/);
  assert.match(html, /class="rs-steal">偷池 ×\$\{Game\.stats\.steals\}<\/span>/);
  assert.match(html, /const badgesRs = resultStripBadges\(view\);/);
  assert.match(html, /\$\{badgesRs\}`;/);
  assert.match(html, /class="result-streak result-steal">偷池 ×\$\{s0\.steals\}<\/span>/);
  // 配套样式在：结算条小胶囊与结算页偷池色
  assert.match(html, /\.result-strip \.rs-streak, \.result-strip \.rs-steal\{[\s\S]{0,260}border-radius:var\(--r-pill\);/);
  assert.match(html, /\.result-strip \.rs-streak\{ color:#ffb35c; background:rgba\(255,140,40,\.14\); border:1px solid rgba\(255,179,92,\.45\); \}/);
  assert.match(html, /\.result-strip \.rs-steal\{ color:#8ee0b0; background:rgba\(60,200,120,\.10\); border:1px solid rgba\(120,220,160,\.35\); \}/);
  assert.match(html, /#modal-mask \.result-hand \.result-streak\.result-steal\{ color:#8ee0b0; \}/);
  // 连胜累计与连胜火焰保留；结算页既有「连胜」胶囊保留
  assert.match(html, /el\.classList\.toggle\('streak-fire', \(streaks\[i\]\|\|0\)>=3\);/);
  assert.match(html, /iWin && s0\.streak>=2 \? `<span class="result-streak">\$\{icon\('flame','sm'\)\}\$\{s0\.streak\} 连胜<\/span>`/);
});

test('手机端结算条隐藏剩余筹码：max-width:640px 下 .rs-remain 为 display:none，桌面仍渲染', () => {
  // JS 仍生成 rs-remain（桌面可见）
  assert.match(html, /const remainRs = meRs && view\.you >= 0 \? `<span class="rs-remain"> · 余 \$\{fmtChips\(meRs\.chips\)\}<\/span>` : '';/);
  // 手机断点隐藏，且不存在后续 display:inline 覆盖
  assert.match(html, /@media \(max-width:640px\)\{\s*\.result-strip \.rs-remain\{ display:none; \}/);
  assert.doesNotMatch(html, /\.result-strip \.rs-remain\{ display:inline; \}/);
  const ruleRe = /\.result-strip \.rs-remain\{ display:(\w+); \}/g;
  const rules = [...html.matchAll(ruleRe)].map((m) => m[1]);
  assert.ok(rules.length >= 1 && rules.every((v) => v === 'none'), `rs-remain 只应隐藏：${JSON.stringify(rules)}`);
  // 隐藏规则位于 max-width:640px 媒体查询内
  const idx = html.indexOf('.result-strip .rs-remain{ display:none; }');
  const mediaIdx = html.lastIndexOf('@media (max-width:640px){', idx);
  assert.ok(mediaIdx > 0 && idx - mediaIdx < 120, '隐藏规则须紧邻 max-width:640px 媒体查询');
});

test('庄家「庄」徽章恢复原尺寸：手机档 14×14 / 9px（top/left -5px），无 PR #113 的放大残留', () => {
  assert.match(html, /\.dealer-badge\{\n        top:-3px; right:-3px; width:13px; height:13px; font-size:8px;/);
  assert.match(html, /\.dealer-badge\{width:16px;height:16px;font-size:10px;top:-7px;left:-7px;right:auto;border-width:1\.5px\}/);
  assert.match(html, /\.seat \.plate \.dealer-badge\{ top:-6px; left:-6px; width:16px; height:16px; font-size:10px; \}/);
  assert.match(html, /\.seat \.plate \.dealer-badge\{ width:14px; height:14px; font-size:9px; top:-5px; left:-5px; \}/);
  assert.doesNotMatch(html, /\.seat \.plate \.dealer-badge\{ width:17px; height:17px; font-size:10\.5px;/);
  assert.doesNotMatch(html, /\.dealer-badge\{width:18px;height:18px;font-size:11px;/);
  assert.doesNotMatch(html, /top:-4px; right:-4px; width:17px; height:17px; font-size:10\.5px;/);
  // 最后一条 .seat .plate .dealer-badge 规约（层叠胜出）就是原尺寸
  const last = html.lastIndexOf('.seat .plate .dealer-badge{');
  assert.match(html.slice(last, last + 120), /width:14px; height:14px; font-size:9px; top:-5px; left:-5px;/);
});

test('版本 v7.6.8：APP_VERSION / 首页按钮 / sw.js VERSION 与缓存名同步，协议保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.8';/);
  assert.match(html, /class="app-version">v7\.6\.8<\/button>/);
  assert.match(sw, /const VERSION = 'v7\.6\.8';/);
  assert.match(sw, /const CACHE = 'zjh-' \+ VERSION;/);
  assert.match(sw, /v7\.6\.8：全场景座位两段间距统一——手牌 ↔ 已下注药丸 6\.2px、已下注药丸 ↔ 名牌胶囊 4\.4px/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0';/);
});
