// v7.4.26：桌面六条——结算手牌对齐居中/结算条补余筹/打字气泡一行/
// 短语钮居中/顶部药丸自适应宽/7-8 人三件套收紧
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('桌面结算名单手牌与顶部赢家手牌同宽同隙同中心', () => {
  assert.match(html, /@media \(min-width:641px\)\{\s*\.sd-row\{ grid-template-columns:26px minmax\(147\.5px,1fr\) 111px 46px minmax\(66\.5px,1fr\) 54px; \}/);
  assert.match(html, /\.sd-cards\{ gap:6px; justify-content:center; \}/);
});

test('桌面结算条补余筹新信息，不复制顶部（手机 v7.4.26 起也显示）', () => {
  assert.match(html, /const remainRs = meRs && view\.you >= 0 \? `<span class="rs-remain"> · 余 \$\{fmtChips\(meRs\.chips\)\}<\/span>` : '';/);
  assert.match(html, /@media \(max-width:640px\)\{\s*\.result-strip \.rs-remain\{ display:inline; \}/);
  assert.ok(html.lastIndexOf('.result-strip .rs-remain{ display:inline; }') > html.lastIndexOf('.result-strip .rs-remain{ display:none; }'), '手机 inline 为最终覆盖');
});

test('桌面打字气泡 15 字一行不折行', () => {
  assert.match(html, /\.seat \.bubble\.chat\{ max-width:calc\(15\.5em \+ 1\.2rem\); \}/);
});

test('桌面短语钮文字上下居中、与表情钮同高', () => {
  assert.match(html, /\.interact-tray \.phrase-btn\{\s*display:inline-flex; align-items:center; justify-content:center;\s*height:28px; min-height:28px; padding:1px 10px 0; line-height:1; \}/);
});

test('桌面顶部比牌药丸按文字自适应宽', () => {
  assert.match(html, /\.duel-pill\{ flex:0 1 auto; width:fit-content; \}/);
});

test('桌面 7-8 人三件套收紧保呼吸；版本协议同步', () => {
  assert.match(html, /@media \(min-width:1024px\)\{\s*\.table\[data-seats="7"\] \.seat,\.table\[data-seats="8"\] \.seat\{\s*height:132px; margin-top:-66px; --bet-bottom:46px; \}/);
  assert.match(html, /\.table\[data-seats="8"\] \.seat\.me\{\s*height:150px; margin-top:-75px; --bet-bottom:48px; \}/);
  assert.match(html, /@media \(min-width:1600px\)\{\s*\.table\[data-seats="7"\] \.seat,\.table\[data-seats="8"\] \.seat\{\s*height:140px; margin-top:-70px; --bet-bottom:49px; \}/);
  assert.match(html, /const APP_VERSION = 'v7\.6\.0'/);
  assert.match(sw, /const VERSION = 'v7\.6\.0'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
