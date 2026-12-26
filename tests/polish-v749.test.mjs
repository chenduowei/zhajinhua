// v7.4.9：删「轻点桌面跳过」提示文案，保留轻点桌面跳过功能
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('提示文案/元素/样式/计数清零', () => {
  assert.doesNotMatch(html, /duel-hint|duelHint|轻点桌面跳过<\/div>/);
});

test('轻点桌面跳过功能保留：对决中点桌面 settleDuel，自己牌面除外', () => {
  assert.match(html, /\$\('#table'\)\.addEventListener\('pointerdown', e=>\{/);
  assert.match(html, /if\(!duelActive\(\)\) return;\s*\n\s*if\(e\.target\.closest\('\.seat\.me \.cards'\)\) return;[^\n]*\n\s*settleDuel\(\);/);
  assert.match(html, /function settleDuel\(\)\{ duelFinish\(true\); \}/);
});

test('版本与协议：APP v7.4.18，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.18';/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0';/);
});
