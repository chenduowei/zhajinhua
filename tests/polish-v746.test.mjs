// v7.4.6 两条：决胜提示常驻至下一局、全弹窗顶部避刘海
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('决胜判定药丸常驻：落定不清除，新局首帧清除', () => {
  assert.match(html, /v7\.4\.6 用户定：决胜判定药丸常驻/);
  assert.doesNotMatch(html, /判定拍已公布，落定后顶部横幅撤下/);
  assert.match(html, /function hideCompareBannerForNewHand\(\)\{\s*hideDuelVisuals\(true\); hideDuelStrip\(\);\s*clearVerdictPill\(\);/);
});
test('全弹窗顶部安全区避刘海', () => {
  assert.match(html, /\.modal-mask\{ padding-top:calc\(14px \+ env\(safe-area-inset-top, 0px\)\); \}/);
  assert.match(html, /\.modal\{ max-height:calc\(100dvh - 28px - env\(safe-area-inset-top, 0px\) - env\(safe-area-inset-bottom, 0px\)\); \}/);
});
test('版本与协议', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.16'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
