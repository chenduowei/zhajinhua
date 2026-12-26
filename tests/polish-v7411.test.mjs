// v7.4.11（2026-12-26 用户实测）：创建页小横线下滑关闭、
// 编辑头像/加入房间打开不自动弹输入法、已下药丸图标换结算底池同款。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('创建房间 sheet 挂下滑拖拽关闭，与加入/更多同口径', () => {
  assert.match(html, /initSheetDrag\('#create-mask', \(\)=>closeCreateSheet\(\)\);/);
  assert.match(html, /initSheetDrag\('#join-mask', \(\)=>closeJoinSheet\(\)\);/);
  assert.match(html, /initSheetDrag\('#more-mask', closeMore\);/);
  assert.match(html, /function closeCreateSheet\(instant\)\{/);
  assert.match(html, /createMaskEl\.addEventListener\('click', e=>\{ if\(e\.target === createMaskEl\) closeCreateSheet\(\); \}\);/);
});

test('打开编辑头像/加入房间不自动弹系统输入法', () => {
  const join = html.slice(html.indexOf('function openJoinSheet()'), html.indexOf('function otpCellEls()'));
  assert.doesNotMatch(join, /\.focus\(/);
  const wedit = html.slice(html.indexOf("$('#btn-wedit')"), html.indexOf("$('#inp-wname').addEventListener('input'"));
  assert.doesNotMatch(wedit, /\.focus\(/);
});

test('已下药丸小图标与结算页底池总额前同款 coin', () => {
  assert.match(html, /const BET_COIN_HTML = '<svg class="ic sm bet-coin" aria-hidden="true"><use href="#i-coin"\/><\/svg>';/);
  assert.match(html, /底池总额<\/span><span class="rl-v gt">\$\{icon\('coin','sm'\)\}/);
  assert.doesNotMatch(html, /bet-coin::before|bet-coin::after/);
});

test('更多设置重设计：四行命名简单合理、历史并入战绩、偏好分组', () => {
  for (const t of ['单机对局','我的战绩','偏好设置','玩法速览'])
    assert.match(html, new RegExp(`<span class="fold-title">${t}</span>`));
  assert.doesNotMatch(html, /<span class="fold-title">(单机设置|我的|设置)<\/span>/);
  const mine = html.slice(html.indexOf('id="fold-mine"'), html.indexOf('id="fold-settings"'));
  assert.match(mine, /id="session-history-wrap"/);
  assert.match(html, /<p class="pref-group">声音与反馈<\/p>/);
  assert.match(html, /<p class="pref-group">外观<\/p>/);
});

test('版本 v7.4.16 / 协议 v7.2.0 不动', () => {
  assert.match(html, /class="app-version">v7\.4\.16</);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
