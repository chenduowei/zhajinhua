// v7.4.28：房主点站起转观战只提示一条，按钮文案改「站起转观战」
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('房主转观战不再预弹 toast，统一走带上下文的转让流程', () => {
  assert.match(html, /id="btn-to-spec"[^>]*>.*?<span class="gm-label">站起转观战<\/span>/);
  assert.doesNotMatch(html, /toast\('房主转观战需先转让房主'\); openTransferPicker\(\)/);
  assert.equal((html.match(/openTransferPicker\('to-spec'\)/g) || []).length, 3); // v7.4.30 房主局末自动转让多一处
  assert.match(html, /function openTransferPicker\(context\)/);
  assert.match(html, /const forSpec = context==='to-spec'/);
});

test('局中、等待确认、无接任者与转让弹窗均只呈现一条合并提示', () => {
  assert.match(html, /房主转观战需先转让房主，局中不能转让，打完这局再说/);
  assert.match(html, /房主转观战需先转让房主，已有一份转让邀请在等待对方确认/);
  assert.match(html, /房主转观战需先转让房主，但没有在线真人可接任/);
  assert.match(html, /\(forSpec \? '房主转观战需先转让房主。' : ''\)/);
});

test('版本同步，协议不变', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.34'/);
  assert.match(sw, /const VERSION = 'v7\.4\.34'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
