// v7.4.8→v7.4.17：谁胜统一顶部常驻，结算条只报局数与我的净额
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('结算条只报局数与我的净额，不报赢家牌型平分（v7.4.26 桌面补余筹）', () => {
  const block = html.slice(html.indexOf('v7.4.13 结算条只显示'), html.indexOf("const showBtn = $('#rs-show');"));
  assert.match(block, /第 \$\{view\.handId\} 局\$\{myNetRs != null \? ' · 你 '/);
  assert.doesNotMatch(block, /w\.name|w\.handLabel|家平分|pillResident|extraRs/);
});
test('无决胜药丸的局谁胜也上顶部常驻，信息不丢', () => {
  assert.match(html, /function endPillHTML\(view\)/);
  assert.match(html, /showVerdictPill\(endPillHTML\(view\), true, 'end:' \+ view\.handId\)/);
});
test('决胜药丸落点同步刷新已出现的结算条', () => {
  assert.match(html, /if\(final && Game\.view && Game\.view\.phase==='ended' && Game\.resultStripHand===Game\.view\.handId\)\s*\n\s*showResultStrip\(Game\.view\);/);
});
test('版本与协议：APP v7.4.28，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.28'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
