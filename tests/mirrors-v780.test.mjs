// v7.8.0 双入口一致性核验脚本（scripts/check-mirrors.mjs）单测：
//   · 默认入口地址与 README 两处链接一致；脚本零第三方依赖（只 import node: 内置）
//   · compareMirrors 纯函数：一致 / 仅 Last-Modified 不同不算漂移 / 内容漂移 / 某侧取不到
//   · 本机起两个临时 HTTP 服务真跑 CLI：一致退出 0、漂移退出 1、--json 可解析、
//     请求确实带了 Cache-Control: no-cache（绕过两边 CDN 短缓存）
//   · CloudBase 自动同步模板 docs/deploy-cloudbase.workflow.yml 存在且含三个 Secret 名
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  DEFAULT_ORIGINS, TARGETS, joinUrl, compareMirrors, formatReport, parseArgs,
} from '../scripts/check-mirrors.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const readme = readFileSync(join(root, 'README.md'), 'utf8');
const indexHtml = readFileSync(join(root, 'index.html'), 'utf8');
const swJs = readFileSync(join(root, 'sw.js'), 'utf8');

test('默认入口：GitHub Pages 与腾讯云 CloudBase 两个地址与 README 入口表一致', () => {
  assert.equal(DEFAULT_ORIGINS.pages, 'https://chenduowei.github.io/zhajinhua/');
  assert.equal(DEFAULT_ORIGINS.cloudbase, 'https://zhajinhua-d9g06qyzda75a60a4-1551875811.tcloudbaseapp.com/');
  assert.ok(readme.includes(DEFAULT_ORIGINS.pages), 'README 应含 Pages 入口链接');
  assert.ok(readme.includes(DEFAULT_ORIGINS.cloudbase), 'README 应含 CloudBase 入口链接');
  assert.deepEqual(TARGETS.map((t) => t.file), ['index.html', 'sw.js']);
  assert.equal(joinUrl('https://a.example/sub', 'sw.js'), 'https://a.example/sub/sw.js');
  assert.equal(joinUrl('https://a.example/sub/', 'index.html'), 'https://a.example/sub/index.html');
});

test('版本提取：读 index.html 的 app-version 与 sw.js 的 VERSION，读不到留空', () => {
  const [idx, sw] = TARGETS;
  assert.match(idx.version(indexHtml), /^v\d+\.\d+\.\d+$/);
  assert.equal(idx.version(indexHtml), sw.version(swJs), 'index.html 与 sw.js 版本应一致');
  assert.equal(idx.version('<html>no version</html>'), '');
  assert.equal(sw.version('const X = 1;'), '');
});

test('脚本零第三方依赖：只 import node: 内置与自身', () => {
  const src = readFileSync(join(root, 'scripts/check-mirrors.mjs'), 'utf8');
  const imports = [...src.matchAll(/^import .* from '([^']+)';/gm)].map((m) => m[1]);
  assert.ok(imports.length > 0);
  for (const mod of imports) assert.ok(mod.startsWith('node:'), `只允许 node: 内置模块，发现 ${mod}`);
  assert.ok(!/\brequire\(/.test(src), '不应使用 require');
});

test('compareMirrors：SHA-256 一致即一致；只差 Last-Modified 不算漂移', () => {
  const ok = (lm) => ({ ok: true, status: 200, bytes: 10, sha256: 'a'.repeat(64), lastModified: lm, version: 'v7.8.0', error: '' });
  const r1 = compareMirrors(DEFAULT_ORIGINS, {
    pages: { 'index.html': ok('Thu, 01 Jan 2027 00:00:00 GMT'), 'sw.js': ok('') },
    cloudbase: { 'index.html': ok('Thu, 01 Jan 2027 00:00:00 GMT'), 'sw.js': ok('') },
  });
  assert.equal(r1.drifted.length, 0);
  assert.equal(r1.reachable, true);
  assert.match(formatReport(r1), /✓ 双入口一致/);
  const r2 = compareMirrors(DEFAULT_ORIGINS, {
    pages: { 'index.html': ok('Thu, 01 Jan 2027 00:00:00 GMT'), 'sw.js': ok('a') },
    cloudbase: { 'index.html': ok('Fri, 01 Jan 2027 00:05:00 GMT'), 'sw.js': ok('b') },
  });
  assert.equal(r2.drifted.length, 0, 'Last-Modified 不同只是上传时间不同，不算漂移');
  assert.ok(r2.files.every((f) => f.stampOnly), '应标记仅时间戳不同');
  assert.match(formatReport(r2), /Last-Modified 不同只是两次上传时间不同/);
});

test('compareMirrors：内容漂移列出 SHA / 字节 / 版本差异；某侧取不到判漂移且不可达', () => {
  const good = { ok: true, status: 200, bytes: 100, sha256: 'a'.repeat(64), lastModified: '', version: 'v7.8.0', error: '' };
  const old = { ok: true, status: 200, bytes: 90, sha256: 'b'.repeat(64), lastModified: '', version: 'v7.6.0', error: '' };
  const bad = { ok: false, status: 404, bytes: 0, sha256: '', lastModified: '', version: '', error: 'HTTP 404' };
  const r = compareMirrors(DEFAULT_ORIGINS, {
    pages: { 'index.html': good, 'sw.js': good },
    cloudbase: { 'index.html': old, 'sw.js': bad },
  });
  assert.deepEqual(r.drifted, ['index.html', 'sw.js']);
  assert.equal(r.reachable, false);
  const idx = r.files.find((f) => f.file === 'index.html');
  assert.ok(idx.reasons.some((x) => x.includes('SHA-256 不同')));
  assert.ok(idx.reasons.some((x) => x.includes('CloudBase 比 Pages 少 10 字节')));
  assert.ok(idx.reasons.some((x) => x.includes('v7.8.0 ≠ v7.6.0')));
  const sw = r.files.find((f) => f.file === 'sw.js');
  assert.ok(sw.reasons.some((x) => x.includes('CloudBase 取不到（HTTP 404）')));
  const out = formatReport(r);
  assert.match(out, /✗ index\.html 漂移/);
  assert.match(out, /✗ sw\.js 漂移/);
  assert.match(out, /有入口本次没取到文件/);
});

test('parseArgs：默认参数、自定义入口、--json、--timeout 与非法参数报错', () => {
  const d = parseArgs([]);
  assert.equal(d.pages, DEFAULT_ORIGINS.pages);
  assert.equal(d.cloudbase, DEFAULT_ORIGINS.cloudbase);
  assert.equal(d.json, false);
  assert.equal(d.timeoutMs, 15000);
  const c = parseArgs(['--pages', 'http://127.0.0.1:1/', '--cloudbase', 'http://127.0.0.1:2/', '--json', '--timeout', '3000']);
  assert.deepEqual(c, { pages: 'http://127.0.0.1:1/', cloudbase: 'http://127.0.0.1:2/', json: true, timeoutMs: 3000, help: false });
  assert.throws(() => parseArgs(['--pages', 'ftp://x']), /http\(s\)/);
  assert.throws(() => parseArgs(['--nope']), /未知参数/);
  assert.throws(() => parseArgs(['--pages']), /需要一个值/);
});

function serve(files, seen) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      seen.push({ url: req.url, cacheControl: req.headers['cache-control'] || '', pragma: req.headers['pragma'] || '' });
      const key = req.url.split('?')[0].replace(/^\//, '');
      const body = files[key];
      if (body == null) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
      res.writeHead(200, {
        'content-type': key.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8',
        'last-modified': files.__lm || 'Thu, 01 Jan 2027 00:00:00 GMT',
      });
      res.end(body);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, origin: `http://127.0.0.1:${srv.address().port}/` }));
  });
}

function runCli(args) {
  return new Promise((resolve) => {
    execFile(process.execPath, [join(root, 'scripts/check-mirrors.mjs'), ...args], { cwd: root, timeout: 20000 }, (err, stdout, stderr) => {
      resolve({ code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, stdout: String(stdout), stderr: String(stderr) });
    });
  });
}

test('CLI 真跑：两入口逐字节相同 → 退出 0，且请求带 Cache-Control: no-cache', async () => {
  const seenA = [], seenB = [];
  const a = await serve({ 'index.html': indexHtml, 'sw.js': swJs }, seenA);
  const b = await serve({ 'index.html': indexHtml, 'sw.js': swJs }, seenB);
  try {
    const r = await runCli(['--pages', a.origin, '--cloudbase', b.origin]);
    assert.equal(r.code, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /✓ 双入口一致/);
    assert.match(r.stdout, new RegExp(TARGETS[0].version(indexHtml).replace('.', '\\.')));
    assert.equal(seenA.length, 2, 'Pages 侧应请求 index.html 与 sw.js 各一次');
    assert.equal(seenB.length, 2);
    for (const s of [...seenA, ...seenB]) {
      assert.match(s.cacheControl, /no-cache/i, `${s.url} 应带 Cache-Control: no-cache`);
      assert.match(s.pragma, /no-cache/i, `${s.url} 应带 Pragma: no-cache`);
    }
  } finally { a.srv.close(); b.srv.close(); }
});

test('CLI 真跑：CloudBase 落后一版 → 退出 1，--json 给出漂移明细；一侧 404 → 退出 2', async () => {
  const oldSw = swJs.replace(/const VERSION = '[^']+';/, "const VERSION = 'v7.0.0';");
  const seen = [];
  const a = await serve({ 'index.html': indexHtml, 'sw.js': swJs }, seen);
  const b = await serve({ 'index.html': indexHtml, 'sw.js': oldSw }, seen);
  const c = await serve({ 'index.html': indexHtml }, seen); // 缺 sw.js
  try {
    const r = await runCli(['--pages', a.origin, '--cloudbase', b.origin, '--json']);
    assert.equal(r.code, 1, r.stdout + r.stderr);
    const j = JSON.parse(r.stdout);
    assert.deepEqual(j.drifted, ['sw.js']);
    assert.equal(j.files.find((f) => f.file === 'index.html').drift, false);
    assert.equal(j.files.find((f) => f.file === 'sw.js').pages.version, TARGETS[1].version(swJs));
    assert.equal(j.files.find((f) => f.file === 'sw.js').cloudbase.version, 'v7.0.0');

    const r2 = await runCli(['--pages', a.origin, '--cloudbase', c.origin]);
    assert.equal(r2.code, 2, r2.stdout + r2.stderr);
    assert.match(r2.stdout, /有入口本次没取到文件/);
  } finally { a.srv.close(); b.srv.close(); c.srv.close(); }
});

test('CloudBase 自动同步模板：docs/deploy-cloudbase.workflow.yml 存在，含三个 Secret 与静态文件清单', () => {
  const yml = readFileSync(join(root, 'docs/deploy-cloudbase.workflow.yml'), 'utf8');
  for (const k of ['TCB_ENV_ID', 'TCB_SECRET_ID', 'TCB_SECRET_KEY']) {
    assert.ok(yml.includes(`secrets.${k}`), `模板应引用 secrets.${k}`);
    assert.ok(yml.includes(k), `模板应说明 ${k}`);
  }
  for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'icon-180-v3.png', 'icon-192-v3.png', 'icon-512-v3.png', 'icon-maskable-512-v3.png']) {
    assert.ok(yml.includes(f), `模板同步清单应包含 ${f}`);
  }
  assert.ok(yml.includes('node scripts/build.mjs --check'), '部署前应校验单文件产物与 src 一致');
  assert.ok(yml.includes('tcb hosting deploy ./dist'), '应调用 CloudBase 静态托管部署命令');
  assert.ok(!/^on:\s*$/m.test(yml) || yml.includes('branches: [main]'), '应只在 main 上触发');
  assert.ok(yml.includes('workflow_dispatch'), '应支持手动触发');
});
