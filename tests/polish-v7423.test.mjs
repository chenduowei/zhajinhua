// v7.4.23：SW 更新不变修复——安装绕过 HTTP 缓存，注册不走 HTTP 缓存查更新
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('sw 安装逐个 fetch shell 且 cache:reload 绕过 HTTP 缓存', () => {
  const install = sw.slice(sw.indexOf("addEventListener('install'"), sw.indexOf("addEventListener('activate'"));
  assert.match(install, /SHELL\.map\(async \(url\)/);
  assert.match(install, /fetch\(url, \{ cache: 'reload' \}\)/);
  assert.match(install, /if \(!res\.ok\) throw/);
  assert.match(install, /cache\.put\(url, res\)/);
  assert.ok(!/\.addAll\(/.test(install), '不再用 addAll 默认取法（会命中 HTTP 缓存旧 index）');
});

test('页面注册 SW 带 updateViaCache:none，更新检查不吃 HTTP 缓存', () => {
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js', \{ scope:'\.\/', updateViaCache:'none' \}\)/);
});

test('版本同步 v7.4.23，协议仍 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.4\.23'/);
  assert.match(sw, /const VERSION = 'v7\.4\.23'/);
  assert.match(html, /PROTO_VERSION = 'v7\.2\.0'/);
});
