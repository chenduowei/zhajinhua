// v7.3.0 审计清单一版收完（2026-12-26 夜审计 9 条，用户批准按建议方案）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('横屏首页压缩标题区+可滚动兜底', () => {
  assert.match(html, /@media \(orientation:landscape\) and \(max-height:520px\)/);
  assert.match(html, /#screen-home\{\s*height:100dvh; min-height:0; overflow-y:auto;/);
  assert.match(html, /#screen-home \.logo-cards\{ height:44px;/);
});

test('横屏 7-8 人单注圈数移顶栏、桌心只留底池', () => {
  assert.match(html, /id="pill-stake"/);
  assert.match(html, /#screen-game:has\(\.table\[data-seats="8"\]\) #pill-stake\{ display:inline-flex; \}/);
  assert.match(html, /#screen-game:has\(\.table\[data-seats="8"\]\) \.stake-line\{ display:none; \}/);
  assert.match(html, /ps\.textContent = \$\('#stake-line'\)\.textContent/);
  assert.match(html, /8:\[\[50,82\],\[8,74\],\[6,42\],\[22,16\],\[50,13\],\[78,16\],\[94,42\],\[92,74\]\]/);
});

test('热区透明外扩到 44px、视觉不变', () => {
  assert.match(html, /\.toast-item \.toast-x::after\{ inset:-11px; \}/);
  assert.match(html, /\.seat-remove::after\{ inset:-9px; \}/);
  assert.match(html, /\.result-strip \.btn::after\{ content:""; position:absolute; inset:-2px 0; \}/);
  assert.match(html, /\.emoji-btn::after\{ inset:-7px; \}/);
  assert.match(html, /\.phrase-btn::after\{ inset:-9px 0; \}/);
});

test('320 档 7-8 人两侧内收保庄家徽', () => {
  assert.match(html, /@media \(max-width:340px\) and \(orientation:portrait\)/);
  assert.match(html, /\.seat\.pos-edge-l\{ margin-left:-41px; \}/);
  assert.match(html, /\.seat\.pos-edge-r\{ margin-left:-53px; \}/);
});

test('互动托盘打开牌桌上移不压自己名牌', () => {
  assert.match(html, /#screen-game:has\(#interact-tray:not\(\[hidden\]\)\) \.table-wrap\{ transform:translateY\(-58px\); \}/);
});

test('结算弹窗开收起结算条', () => {
  assert.match(html, /#screen-game:has\(~ #modal-mask\.open\) #result-strip\{ visibility:hidden; \}/);
});

test('聊天空面板按内容收缩', () => {
  assert.match(html, /chat-empty-state/);
  assert.match(html, /还没有人发言<\/b>，点「互动」聊一句。/);
  assert.ok(!html.includes('弃牌和观战也能发言'));
});

test('菜单换座位/结束本场图标贴切', () => {
  assert.match(html, /<symbol id="i-swap"/);
  assert.match(html, /<symbol id="i-door"/);
  assert.match(html, /id="btn-swap"[^>]*><svg class="ic" aria-hidden="true"><use href="#i-swap"\/>/);
  assert.match(html, /id="btn-settle"[^>]*><svg class="ic" aria-hidden="true"><use href="#i-flag"\/>/); // v7.3.6 结束=旗帜、离开=门
  assert.match(html, /id="btn-exit"[^>]*><svg class="ic" aria-hidden="true"><use href="#i-door"\/>/);
});

test('版本与协议：APP v7.4.10，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.10'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
