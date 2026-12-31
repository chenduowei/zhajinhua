// v7.4.26：牌型与最近动作合并胶囊——同时显示、零新增高度
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('自己看牌后牌型与常驻动作同胶囊显示，不再二选一', () => {
  assert.match(html, /const mergedLabel = handLabelShow && actBubShow;/);
  assert.match(html, /seat-hand-label\$\{mergedLabel \? ' merged' : ''\}/);
  assert.match(html, /\$\{esc\(p\.handLabel\)\}\$\{mergedLabel \? `<span class="hand-action" data-act-bub="\$\{actBubKey\}"> · \$\{esc\(p\.lastAction\)\}<\/span>` : ''\}/);
  assert.doesNotMatch(html, /Game\.bubbles\[seatIdx\]\) \|\| actBubShow \|\| \(isMeSeat && Game\.shownSlotUntil/);
});

test('合并时不另渲染独立动作气泡；无牌型时动作气泡照常', () => {
  assert.match(html, /const bubble = \(actBubShow && !mergedLabel\) \? `<div class="bubble/);
  assert.match(html, /data-act-bub="\$\{actBubKey\}"/);
  assert.match(html, /if\(actBubShow && p\.lastAction\) ariaParts\.push\('最近动作' \+ p\.lastAction\);/);
});

test('合并胶囊沿用原槽位只横向变宽，320 八人不新增高度压底池', () => {
  assert.match(html, /\.seat:has\(\.seat-hand-label\.merged\)\{ z-index:21; \}/);
  assert.match(html, /\.seat-hand-label\.merged\{ max-width:calc\(100vw - 16px\); \}/);
  assert.match(html, /\.seat-hand-label\.merged \.hand-action\{ font-weight:700; opacity:\.88;/);
  assert.doesNotMatch(html, /\.seat-hand-label\.merged\{[^}]*\b(?:top|bottom|height|margin-top):/);
});

test('互动/已亮牌仍短暂占槽，消失后合并胶囊回来；版本协议同步', () => {
  assert.match(html, /Game\.bubbles && Game\.bubbles\[seatIdx\]\) \|\| \(isMeSeat && Game\.shownSlotUntil > Date\.now\(\)\)\) \? ' swapped-out'/);
  assert.match(html, /const actBubShow = !!\(actBubState && actBubState\.show[^;]*!\(isMeSeat && Game\.shownSlotUntil > Date\.now\(\)\)\);/);
  assert.match(html, /const APP_VERSION = 'v7\.6\.10'/);
  assert.match(sw, /const VERSION = 'v7\.6\.10'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
