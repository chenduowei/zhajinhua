// v7.0.8 比牌提示条零位移：桌面/横屏悬浮覆盖坞首行提示区（不进文档流），
// 手机悬浮单行；同类动态条审计——观战条悬浮占操作行槽位、手机结算补码条
// 悬浮覆盖且操作行保留占位。位移几何由无头浏览器实测（四档 Δ 全 0），
// 本文件守接线不回退到文档流。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离后版本块注释已删：以该块首条规则为锚（观战条悬浮定位），其后即原 v7.0.8 块
const blockStart = html.indexOf('.follow-bar{\n        position:absolute; left:50%; transform:translateX(-50%); z-index:6;');
assert.notEqual(blockStart, -1, '缺 v7.0.8 CSS 块（观战条悬浮规则）');
const block = html.slice(blockStart);
assert.ok(block.length > 1000, '缺 v7.0.8 CSS 块');

test('比牌弹出费用条已删（v7.4.6 与中央提示重复），只留中央一行含费用', () => {
  assert.doesNotMatch(html, /cmp-cost/);
  assert.match(html, /点对手头像<\/b>比牌 · \$\{me\.seen \? '看牌价' : '闷牌价'\} <b>\$\{cost\}<\/b>/);
});

test('观战视角条悬浮占操作行槽位，单行横滚，结算条呈现时让位', () => {
  assert.match(block, /\.follow-bar\{\s*position:absolute; left:50%; transform:translateX\(-50%\); z-index:6;/);
  assert.match(block, /height:56px; margin:0;/);
  assert.match(block, /\.follow-bar \.fb-btns\{\s*flex:1; min-width:0; flex-wrap:nowrap; overflow-x:auto;/);
  assert.match(block, /\.actionbar:has\(#result-strip:not\(\[hidden\]\)\) \.follow-bar\{ display:none !important; \}/);
});

test('手机结算补码条悬浮覆盖，操作行槽位保留占位，容器穿透', () => {
  assert.match(block, /\.actionbar:has\(#result-strip\.has-rebuy:not\(\[hidden\]\)\) #action-btns\{\s*display:flex !important; visibility:hidden;/);
  assert.match(block, /\.result-strip\.has-rebuy\{\s*position:absolute; left:50%; transform:translateX\(-50%\); z-index:6;/);
  assert.match(block, /pointer-events:none;/);
  assert.match(block, /\.result-strip\.has-rebuy \.rs-btns\{[^}]*pointer-events:auto;/);
});
