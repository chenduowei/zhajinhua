// v6.9.6 稳健性加固 · 纯逻辑单测
// 从 index.html 以现行标识符切片 / 函数声明抽取源码，在 vm 沙盒里跑：
//   1) reportErr 诊断环形缓冲（30 条上限、截断、全局 error/unhandledrejection 监听、不抛错）
//   2) 客人稳定身份按房号存 localStorage（24h 过期、跨页复用、轮换、过期清理、三级降级、转让随行）
//   3) copyText 共享复制（Clipboard API → textarea + execCommand 兜底，两条都失败返回 false）
//   4) TURN 配置：默认无自有 TURN（PeerJS 公共 TURN 兜底）、注入仅接受 turn/turns、支持 window.ZJH_TURN / localStorage['zjh-turn']
//   5) sw.js 更新确认：安装不自动 skipWaiting、只认 SKIP_WAITING 消息
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

// v7.6.0 注释剥离：原 @*-begin/end 标记已删，改以现行代码标识符为界切片
// （含 begin、不含 end）。
function markedBlock(begin, end) {
  const b = html.indexOf(begin);
  const e = html.indexOf(end, b);
  assert.notEqual(b, -1, `源码缺少标识符：${begin}`);
  assert.notEqual(e, -1, `源码缺少标识符：${end}`);
  return html.slice(b, e);
}

function declaration(source, marker) {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `源码缺少声明：${marker}`);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  assert.fail(`声明未闭合：${marker}`);
}

class FakeStorage {
  constructor(initial) { this.m = new Map(Object.entries(initial || {})); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  key(i) { return Array.from(this.m.keys())[i] ?? null; }
  get length() { return this.m.size; }
}

test('诊断日志（v6.9.6）：__zjhErrLog 环形缓冲只留 30 条，截断超长消息，全局监听接入且绝不抛错', () => {
  const diagSrc = markedBlock('window.__zjhErrLog = window.__zjhErrLog || [];', 'const ENGINE_PHASE');
  const listeners = {};
  const warns = [];
  const win = {
    __zjhErrLog: [],
    console: { warn: (...a) => warns.push(a.join(' ')) },
    addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); },
  };
  const ctx = vm.createContext({ window: win });
  vm.runInContext(diagSrc, ctx);
  assert.ok(Array.isArray(ctx.window.__zjhErrLog), '错误日志缓冲已初始化');
  assert.ok(listeners.error && listeners.error.length === 1, '已注册 window error 监听');
  assert.ok(listeners.unhandledrejection && listeners.unhandledrejection.length === 1, '已注册 unhandledrejection 监听');

  for (let i = 0; i < 40; i++) ctx.reportErr('t' + i, new Error('boom-' + i));
  const log = ctx.window.__zjhErrLog;
  assert.equal(log.length, 30, '环形缓冲最多 30 条');
  assert.equal(log[0].tag, 't10', '超出时丢弃最旧的 10 条');
  assert.equal(log[29].tag, 't39');
  assert.equal(typeof log[0].ts, 'number');
  assert.ok(log[0].msg.includes('boom-10'), 'msg 保留错误信息');
  assert.equal(warns.length, 40, '每次记录走一次 console.warn');

  ctx.reportErr('long', 'x'.repeat(500));
  assert.equal(ctx.window.__zjhErrLog.at(-1).msg.length, 300, 'msg 截断到 300 字符');

  assert.doesNotThrow(() => ctx.reportErr('null', null));
  assert.doesNotThrow(() => ctx.reportErr('plain', { toString() { throw new Error('bad toString'); } }));
  assert.equal(warns.at(-1) !== undefined, true);

  listeners.error[0]({ error: new Error('window-boom') });
  assert.equal(ctx.window.__zjhErrLog.at(-1).tag, 'window');
  assert.ok(ctx.window.__zjhErrLog.at(-1).msg.includes('window-boom'));
  listeners.unhandledrejection[0]({ reason: 'rejected-reason' });
  assert.equal(ctx.window.__zjhErrLog.at(-1).tag, 'promise');
  assert.ok(ctx.window.__zjhErrLog.at(-1).msg.includes('rejected-reason'));
});

// 每次「重开页面」= 新 vm 上下文（内存 Map 清空），共享同一对假 localStorage / sessionStorage
function loadGuestId(storages, opts = {}) {
  const src = markedBlock("const GUEST_ID_KEY = 'zjh-guest-id-';", 'const LAST_JOIN_KEY');
  const reports = [];
  const localStorage = opts.localStorage || storages.localStorage;
  const sessionStorage = opts.sessionStorage || storages.sessionStorage;
  const ctx = vm.createContext({
    localStorage, sessionStorage,
    crypto: webcrypto,
    reportErr: (tag, err) => reports.push({ tag, msg: String(err && err.message || err) }),
  });
  vm.runInContext(src, ctx);
  ctx.reports = reports;
  return ctx;
}

test('客人身份持久化（v6.9.6）：按房号存 localStorage 24h，重开页面复用同一 token，过期/损坏自动换新', () => {
  const localStorage = new FakeStorage({ 'zjh-guest-id-9999': JSON.stringify({ t: 'a'.repeat(32), exp: Date.now() - 1000 }), 'zjh-guest-id-0000': '{bad' });
  const sessionStorage = new FakeStorage({ 'zjh-guest-id': 'f'.repeat(32) });
  const page1 = loadGuestId({ localStorage, sessionStorage });
  assert.equal(localStorage.getItem('zjh-guest-id-9999'), null, '启动清理过期旧键');
  assert.equal(localStorage.getItem('zjh-guest-id-0000'), null, '启动清理损坏旧键');
  assert.equal(sessionStorage.getItem('zjh-guest-id'), null, '启动清理旧 sessionStorage 键');

  const t1 = page1.guestToken('1234');
  assert.match(t1, /^[0-9a-f]{32}$/, '保留 32 位 hex 格式');
  const rec = JSON.parse(localStorage.getItem('zjh-guest-id-1234'));
  assert.equal(rec.t, t1);
  assert.ok(rec.exp > Date.now() + 23 * 3600 * 1000 && rec.exp <= Date.now() + 24 * 3600 * 1000 + 1000, '24 小时过期');
  assert.equal(page1.guestToken('1234'), t1, '同页面同房号复用');
  const t2 = page1.guestToken('5678');
  assert.match(t2, /^[0-9a-f]{32}$/);
  assert.notEqual(t2, t1, '不同房号各自独立身份');

  // 模拟手机划掉标签 / 微信重开新页：内存清空，只剩 localStorage
  const page2 = loadGuestId({ localStorage, sessionStorage });
  assert.equal(page2.guestToken('1234'), t1, '重开新页面仍能拿回原 token（回原座位）');
  assert.equal(page2.guestToken('5678'), t2);

  // 过期 token 自动换新并覆盖
  localStorage.setItem('zjh-guest-id-1234', JSON.stringify({ t: 'b'.repeat(32), exp: Date.now() - 1 }));
  const page3 = loadGuestId({ localStorage, sessionStorage });
  const t3 = page3.guestToken('1234');
  assert.notEqual(t3, 'b'.repeat(32), '过期 token 不再使用');
  assert.match(t3, /^[0-9a-f]{32}$/);
  assert.equal(JSON.parse(localStorage.getItem('zjh-guest-id-1234')).t, t3, '新 token 写回');

  // 显式轮换：旧 token 失效
  const rotated = page3.rotateGuestToken('1234');
  assert.notEqual(rotated, t3, '轮换生成新 token');
  assert.equal(page3.guestToken('1234'), rotated);
  assert.equal(JSON.parse(localStorage.getItem('zjh-guest-id-1234')).t, rotated);

  // 房主转让换房号：原 token 随行到新房号键下
  page3.adoptGuestToken('1234', '4321');
  assert.equal(page3.guestToken('4321'), rotated, '转让后新房号键下是同一个 token');
});

test('客人身份降级（v6.9.6）：localStorage 不可用 → sessionStorage → 内存，均不抛错', () => {
  const throwing = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); }, removeItem() { throw new Error('denied'); }, key() { throw new Error('denied'); }, get length() { throw new Error('denied'); } };
  // 1) localStorage 抛错，sessionStorage 可用
  const session = new FakeStorage();
  const pageS = loadGuestId({ localStorage: throwing, sessionStorage: session });
  const ts = pageS.guestToken('2468');
  assert.match(ts, /^[0-9a-f]{32}$/);
  assert.equal(JSON.parse(session.getItem('zjh-guest-id-2468')).t, ts, '降级存 sessionStorage');
  const pageS2 = loadGuestId({ localStorage: throwing, sessionStorage: session });
  assert.equal(pageS2.guestToken('2468'), ts, 'sessionStorage 可读回');

  // 2) 两者都抛错，内存兜底（同页面稳定，新页面丢失）
  const pageM = loadGuestId({ localStorage: throwing, sessionStorage: throwing });
  const tm = pageM.guestToken('1357');
  assert.match(tm, /^[0-9a-f]{32}$/);
  assert.equal(pageM.guestToken('1357'), tm, '内存兜底同页面稳定');
  const pageM2 = loadGuestId({ localStorage: throwing, sessionStorage: throwing });
  assert.notEqual(pageM2.guestToken('1357'), tm, '内存兜底换页不保留');
});

function loadCopyText({ navigator, execCommand, createElement } = {}) {
  const src = declaration(html, 'function copyText(text)');
  const reports = [];
  const tas = [];
  const ctx = vm.createContext({
    navigator: navigator || {},
    document: {
      createElement: () => {
        if (createElement) return createElement();
        const ta = {
          value: '', style: {}, removed: false,
          setAttribute() {}, focus() {}, select() {}, setSelectionRange() {},
          remove() { this.removed = true; },
        };
        tas.push(ta);
        return ta;
      },
      body: { appendChild() {} },
      execCommand: (cmd) => cmd === 'copy' ? execCommand() : false,
    },
    reportErr: (tag, err) => reports.push({ tag, msg: String(err && err.message || err) }),
  });
  vm.runInContext(src, ctx);
  return { copyText: ctx.copyText, reports, tas };
}

test('复制兜底（v6.9.6）：Clipboard API 成功即用；被拒或不存在时走隐藏 textarea + execCommand，返回是否成功', async () => {
  // 1) Clipboard API 成功：不走兜底、不写日志
  {
    let wrote = '';
    let fallbackTouched = false;
    const { copyText, reports, tas } = loadCopyText({
      navigator: { clipboard: { writeText: (t) => { wrote = t; return Promise.resolve(); } } },
      execCommand: () => { fallbackTouched = true; return true; },
    });
    assert.equal(await copyText('邀请内容'), true);
    assert.equal(wrote, '邀请内容');
    assert.equal(fallbackTouched, false, 'Clipboard API 成功时不应走 execCommand');
    assert.equal(tas.length, 0);
    assert.equal(reports.length, 0);
  }
  // 2) Clipboard API 被拒（微信内置浏览器等）→ execCommand 兜底成功
  {
    const { copyText, reports, tas } = loadCopyText({
      navigator: { clipboard: { writeText: () => Promise.reject(new Error('NotAllowedError')) } },
      execCommand: () => true,
    });
    assert.equal(await copyText('完整邀请文案'), true, '被拒后兜底成功');
    assert.ok(reports.some(r => r.tag === 'clipboard'), '被拒异常写入诊断日志');
    assert.equal(tas.length, 1);
    assert.equal(tas[0].value, '完整邀请文案', '隐藏 textarea 拿到完整文案');
    assert.equal(tas[0].removed, true, '复制完移除临时节点');
  }
  // 3) 无 Clipboard API：execCommand 成功 / 返回 false
  {
    let ex = true;
    const { copyText, reports, tas } = loadCopyText({ navigator: {}, execCommand: () => ex });
    assert.equal(await copyText('邀请文案'), true, '无 Clipboard API 时走 execCommand 成功');
    assert.equal(tas.length, 1);
    assert.equal(tas[0].value, '邀请文案');
    assert.equal(tas[0].removed, true);
    ex = false;
    reports.length = 0;
    assert.equal(await copyText('再一次'), false, '两种方式都失败返回 false');
    assert.ok(reports.some(r => r.tag === 'clipboard' && r.msg.includes('execCommand copy returned false')));
  }
  // 4) execCommand 抛错：返回 false，不抛
  {
    const { copyText, reports } = loadCopyText({
      navigator: {},
      execCommand: () => { throw new Error('exec failed'); },
    });
    assert.equal(await copyText('x'), false);
    assert.ok(reports.some(r => r.tag === 'clipboard' && r.msg.includes('exec failed')));
  }
});

function loadTurnConfig(windowObj, localStorageObj) {
  const reports = [];
  const ctx = vm.createContext({
    window: windowObj || {},
    localStorage: localStorageObj || new FakeStorage(),
    reportErr: (tag, err) => reports.push({ tag, msg: String(err && err.message || err) }),
  });
  vm.runInContext(markedBlock('const PEER_HOSTS =', 'const AVATAR_COLORS'), ctx);
  vm.runInContext('globalThis.__api = { peerConfig, extraTurnServers };', ctx);
  return { api: ctx.__api, reports, ctx };
}

test('TURN 配置（v6.9.6）：默认无自有 TURN、国内 STUN 优先+PeerJS 公共 TURN 兜底；运行时/本地注入仅接受 turn/turns', () => {
  // 1) 默认：内置 4 个 STUN + PeerJS 公共 TURN 兜底不变
  {
    const { api } = loadTurnConfig({}, new FakeStorage());
    const servers = api.peerConfig().config.iceServers;
    assert.equal(servers.length, 5);
    assert.equal(servers[0].urls, 'stun:stun.miwifi.com:3478');
    assert.equal(servers[1].urls, 'stun:stun.qq.com:3478');
    assert.ok(servers[4].urls.includes('turn:eu-0.turn.peerjs.com:3478'), 'PeerJS 公共 TURN 仍在最后兜底');
    assert.equal(api.extraTurnServers().length, 0, '默认无自有 TURN');
  }
  // 2) window.ZJH_TURN 注入：自有 TURN 排最前，stun/非法项过滤，缺省无凭证也可
  {
    const win = { ZJH_TURN: [
      { urls: 'turn:relay.example.cn:3478', username: 'u1', credential: 'c1' },
      { urls: 'stun:not-a-turn.example' },
      { urls: ['turns:relay2.example.cn:5349', 'http://bad'] },
      null,
    ] };
    const { api } = loadTurnConfig(win, new FakeStorage());
    const servers = api.peerConfig().config.iceServers;
    assert.equal(servers.length, 7, '注入了 2 条合法 TURN（1 条单地址 + 1 条数组）');
    assert.equal(servers[0].urls, 'turn:relay.example.cn:3478');
    assert.equal(servers[0].username, 'u1');
    assert.equal(servers[0].credential, 'c1');
    assert.equal(servers[1].urls, 'turns:relay2.example.cn:5349', '单条合法地址归一为字符串，非法 http 过滤掉');
    assert.ok(!servers.some(s => JSON.stringify(s.urls).includes('not-a-turn')), '非 turn 地址被过滤');
  }
  // 3) localStorage['zjh-turn'] 本地注入
  {
    const ls = new FakeStorage({ 'zjh-turn': JSON.stringify([{ urls: ['turn:a.example.cn:1', 'turn:b.example.cn:1'] }]) });
    const { api } = loadTurnConfig({}, ls);
    const servers = api.peerConfig().config.iceServers;
    assert.equal(servers.length, 6);
    assert.deepEqual(Array.from(servers[0].urls), ['turn:a.example.cn:1', 'turn:b.example.cn:1']);
    assert.equal(servers[0].username, undefined);
  }
  // 4) 坏 JSON 不抛错、写日志、回落默认
  {
    const ls = new FakeStorage({ 'zjh-turn': '{broken' });
    const { api, reports } = loadTurnConfig({}, ls);
    assert.equal(api.peerConfig().config.iceServers.length, 5);
    assert.ok(reports.some(r => r.tag === 'turn-config'));
  }
});

test('PWA 更新确认（v6.9.6）：sw.js 安装不自动 skipWaiting，只认页面发来的 SKIP_WAITING', () => {
  const appVer = (html.match(/const APP_VERSION = '(v[\d.]+)'/) || [])[1];
  assert.ok(appVer, 'index.html 含 APP_VERSION');
  assert.ok(sw.includes("const VERSION = '" + appVer + "'"), 'sw.js 版本号与发版同步（APP_VERSION=' + appVer + '）');
  assert.match(sw, /self\.addEventListener\('message'/, 'sw.js 监听页面消息');
  assert.match(sw, /e\.data\.type === 'SKIP_WAITING'\) self\.skipWaiting\(\)/, '只认 SKIP_WAITING 才接管');
  const installBlock = sw.slice(sw.indexOf("self.addEventListener('install'"), sw.indexOf("self.addEventListener('activate'"));
  assert.ok(!/skipWaiting\(\)/.test(installBlock), 'install 里不再自动 skipWaiting');
  assert.match(installBlock, /fetch\(url, \{ cache: 'reload' \}\)/, '安装绕过 HTTP 缓存取 shell（v7.4.23）');
  assert.match(installBlock, /cache\.put\(url, res\)/, '安装仍会缓存 app shell');
  assert.match(sw, /const SHELL = \['\.\/index\.html'/, 'SHELL 首页只缓存 ./index.html 一份（不再重复列 ./）');
  assert.ok(!/const SHELL = \[[^\]]*'\.\/'/.test(sw), 'SHELL 不含重复的 ./ 条目');
  const fetchBlock = sw.slice(sw.indexOf("self.addEventListener('fetch'"));
  assert.ok(!/cache\.put\(/.test(fetchBlock), '命中缓存不再后台 fetch + cache.put 覆盖版本缓存');
  assert.match(fetchBlock, /cache\.match\('\.\/index\.html', \{ ignoreSearch: true \}\)/, '首页导航（./、./?room=…）统一命中缓存的 ./index.html');
  assert.match(html, /reg\.waiting && navigator\.serviceWorker\.controller\) showUpdateBar/, '页面载入时已有 waiting 也亮条');
  assert.match(html, /updatefound/, '页面监听 updatefound');
  assert.match(html, /controllerchange/, '页面监听 controllerchange 后刷新');
});
