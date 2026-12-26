// v7.4.11 桌面底部操作区收紧：按钮行 56→44 与按钮严丝合缝、坞底内距回 7px
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('桌面按钮行与44px按钮同高、坞底内距7px', () => {
  assert.match(html, /@media \(min-width:641px\)\{\s*#action-btns\{ min-height:44px; \}\s*\.actionbar\{ padding-bottom:calc\(7px \+ var\(--sab\) \* \.55\); \}/);
});
test('手机按钮槽位94px不动', () => {
  assert.match(html, /@media \(max-width:640px\)\{ #action-btns\{ min-height:94px; \} \}/);
});
test('版本与协议：APP v7.4.11，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.11'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
