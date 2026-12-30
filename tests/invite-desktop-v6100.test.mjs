// v6.10.0 邀请链接 / 桌面宽屏 / 版本号一键同步
// 邀请纯函数从 index.html 标记块抽取在 vm 沙盒跑行为断言；
// bump 脚本在临时副本上真跑（升版成功、非法/降级拒绝、漏改报错不写盘）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const root = new URL('..', import.meta.url).pathname;

function declaration(source, marker) {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `源码缺少声明：${marker}`);
  const open = source.indexOf('{', start);
  assert.notEqual(open, -1, `声明缺少函数体：${marker}`);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  assert.fail(`声明未闭合：${marker}`);
}

function inviteFns() {
  // v7.6.0 注释剥离后无 @invite 标记块：按现标识符逐个抽取
  const src = [
    'function parseRoomParam(search)',
    'function inviteLinkFor(code, loc)',
    'function stripRoomParam(pathname, search, hash)',
  ].map(m => declaration(html, m)).join('\n');
  const ctx = { URLSearchParams };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return vm.runInContext('({ parseRoomParam, inviteLinkFor, stripRoomParam })', ctx);
}

test('邀请链接：房号参数解析（合法取码，非法/缺失忽略）', () => {
  const { parseRoomParam } = inviteFns();
  assert.equal(parseRoomParam('?room=1234'), '1234');
  assert.equal(parseRoomParam('?x=1&room=0007'), '0007');
  assert.equal(parseRoomParam('?room=123'), null);
  assert.equal(parseRoomParam('?room=12345'), null);
  assert.equal(parseRoomParam('?room=abcd'), null);
  assert.equal(parseRoomParam('?room='), null);
  assert.equal(parseRoomParam(''), null);
  assert.equal(parseRoomParam('?ROOM=1234'), null);
});

test('邀请链接：双渠道域名自动适配，file:// 与非法房号不生成链接', () => {
  const { inviteLinkFor } = inviteFns();
  assert.equal(
    inviteLinkFor('1234', { protocol: 'https:', origin: 'https://chenduowei.github.io', pathname: '/zhajinhua/' }),
    'https://chenduowei.github.io/zhajinhua/?room=1234');
  assert.equal(
    inviteLinkFor('1234', { protocol: 'https:', origin: 'https://zhajinhua-d9g06qyzda75a60a4-1551875811.tcloudbaseapp.com', pathname: '/' }),
    'https://zhajinhua-d9g06qyzda75a60a4-1551875811.tcloudbaseapp.com/?room=1234');
  assert.equal(inviteLinkFor('1234', { protocol: 'file:', origin: 'null', pathname: '/tmp/index.html' }), null);
  assert.equal(inviteLinkFor('12', { protocol: 'https:', origin: 'https://a.b', pathname: '/' }), null);
  // 密码绝不进链接：生成结果只含 room 一个参数
  const link = inviteLinkFor('1234', { protocol: 'https:', origin: 'https://a.b', pathname: '/zhajinhua/' });
  assert.deepEqual([...new URL(link).searchParams.keys()], ['room']);
});

test('邀请链接：清理参数只删 room，其余参数与锚点保留', () => {
  const { stripRoomParam } = inviteFns();
  assert.equal(stripRoomParam('/zhajinhua/', '?room=1234', ''), '/zhajinhua/');
  assert.equal(stripRoomParam('/zhajinhua/', '?room=1234&x=1', '#top'), '/zhajinhua/?x=1#top');
  assert.equal(stripRoomParam('/', '?x=1', ''), '/?x=1');
});

test('邀请链接：大厅按钮、自动填房号、入座清参数均已接线', () => {
  assert.ok(html.includes('id="btn-copy-invite"'), '大厅缺复制邀请链接按钮');
  assert.ok(html.includes('applyInviteParam();'), '初始化未处理邀请参数');
  assert.ok((html.match(/clearInviteParam\(\);/g) || []).length >= 2, '入座/建房后未清参数');
  assert.ok(!/room=[^'"]*pwd|pwd[^'"]*\?room=/.test(html), '密码不得进邀请链接');
});

test('桌面宽屏：≥1280/≥1600 两档放大在位，手机档未被覆盖', () => {
  assert.ok(html.includes('@media (min-width:1280px){\n        .table{ width:min(84vw,1320px,calc((100dvh - 190px) * 1.62)); aspect-ratio:1.62/1; }'));
  assert.ok(html.includes('@media (min-width:1600px){\n        .table{ width:min(86vw,1480px,calc((100dvh - 180px) * 1.68)); aspect-ratio:1.68/1; }'));
  assert.ok(html.includes('.seat .pcard{ --w:62px; }'));
  assert.ok(html.includes('.seat.me .pcard{ --w:72px; }'));
  // 手机竖屏座位坐标与牌宽仍在（未被宽屏档误伤）
  assert.ok(html.includes('@media (max-width:640px) and (orientation:portrait){'));
});

// ---- bump-version.mjs：临时副本真跑 ----
const BUMP_FILES = ['index.html', 'README.md', 'ROADMAP.md', 'sw.js',
  'scripts/check.mjs', 'scripts/bump-version.mjs', 'tests/flip-sync-v697.test.mjs'];

function tempCopy() {
  const dir = mkdtempSync(join(tmpdir(), 'zjh-bump-'));
  for (const f of BUMP_FILES) {
    mkdirSync(join(dir, f, '..'), { recursive: true });
    copyFileSync(join(root, f), join(dir, f));
  }
  return dir;
}
function runBump(dir, arg) {
  try {
    const out = execFileSync('node', [join(dir, 'scripts/bump-version.mjs'), ...(arg ? [arg] : [])],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { code: 0, out };
  } catch (e) {
    return { code: e.status, out: String(e.stdout || '') + String(e.stderr || '') };
  }
}
function currentVersion(dir) {
  return readFileSync(join(dir, 'scripts/check.mjs'), 'utf8').match(/^const VERSION = '(v[\d.]+)';/m)[1];
}

test('bump 脚本：升版后 14 处版本号一致，PROTO_VERSION 不动', () => {
  const dir = tempCopy();
  try {
    const cur = currentVersion(dir);
    const [a, b] = cur.slice(1).split('.').map(Number);
    const next = `v${a}.${b + 1}.0`;
    const r = runBump(dir, next);
    assert.equal(r.code, 0, r.out);
    assert.ok(r.out.includes('共同步 14 处'), r.out);
    const idx = readFileSync(join(dir, 'index.html'), 'utf8');
    assert.ok(idx.includes(`const APP_VERSION = '${next}'`));
    assert.ok(idx.includes(`class="app-version">${next}<`));
    assert.ok(idx.includes("const PROTO_VERSION = 'v7.2.0'"), 'PROTO_VERSION 不得被 bump');
    assert.ok(readFileSync(join(dir, 'sw.js'), 'utf8').includes(`const VERSION = '${next}'`));
    assert.ok(readFileSync(join(dir, 'README.md'), 'utf8').includes(`当前版本 **${next}**`));
    assert.ok(readFileSync(join(dir, 'ROADMAP.md'), 'utf8').includes(`当前版本为 ${next}。`));
    assert.equal(currentVersion(dir), next);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('bump 脚本：非法格式、同版、降级一律拒绝且不写盘', () => {
  const dir = tempCopy();
  try {
    const cur = currentVersion(dir);
    for (const bad of ['6.11.0', 'v6.11', 'vx.y.z', '', cur, 'v1.0.0']) {
      const r = runBump(dir, bad || undefined);
      assert.notEqual(r.code, 0, `应拒绝：${bad}`);
      assert.equal(currentVersion(dir), cur, `拒绝后不得写盘：${bad}`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('bump 脚本：任一处对不上报错退出、一个文件都不写', () => {
  const dir = tempCopy();
  try {
    const cur = currentVersion(dir);
    // 破坏一处：README 当前版本改成别的号
    const readmePath = join(dir, 'README.md');
    writeFileSync(readmePath, readFileSync(readmePath, 'utf8').replace(`当前版本 **${cur}**`, '当前版本 **v0.0.1**'));
    const [a, b] = cur.slice(1).split('.').map(Number);
    const r = runBump(dir, `v${a}.${b + 1}.0`);
    assert.notEqual(r.code, 0, r.out);
    assert.equal(currentVersion(dir), cur, '校验失败时 check.mjs 不得被写');
    assert.ok(readFileSync(join(dir, 'index.html'), 'utf8').includes(`const APP_VERSION = '${cur}'`),
      '校验失败时 index.html 不得被写');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
