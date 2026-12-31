// v7.6.2 点击首页版本号检查更新 + 缓存刷新
//   1) 纯函数（parseSwVersion / compareAppVersion / versionCheckVerdict / versionCheckMessage）
//   2) 版本号按钮的可访问性与样式（button + aria-label、热区 ≥44px、悬停/按压/焦点/减弱动效）
//   3) 在 vm 沙盒里真跑 09 分片 PWA 脚本：同版 / 发现新版 / 已有 waiting / 下载中 / 网络失败 /
//      连点锁 / 本地单文件 / reg.update 未拉起新 SW 的清缓存兜底 / 远端版本号解析失败
//   4) v7.6.2 三处同版 + sw.js 缓存名 zjh-v7.6.2
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

const SCRIPT_START = '/* v7.6.2 点击首页版本号检查更新';
const scriptBegin = html.indexOf(SCRIPT_START);
const scriptEnd = html.indexOf('</script>', scriptBegin);
assert.ok(scriptBegin > 0 && scriptEnd > scriptBegin, 'index.html 缺 v7.6.2 PWA 脚本块');
const pwaScript = html.slice(scriptBegin, scriptEnd);

function pureFns() {
  const b = html.indexOf('function parseSwVersion(text){');
  const e = html.indexOf('(function(){', b);
  assert.ok(b > 0 && e > b, 'index.html 缺版本检查纯函数');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(b, e), ctx);
  return vm.runInContext('({ parseSwVersion, compareAppVersion, versionCheckVerdict, versionCheckMessage })', ctx);
}

function makeWorker(initialState) {
  const w = {
    state: initialState,
    msgs: [],
    listeners: {},
    postMessage(m) { w.msgs.push(m); },
    addEventListener(ev, fn) { (w.listeners[ev] = w.listeners[ev] || []).push(fn); },
    setState(s) { w.state = s; (w.listeners.statechange || []).forEach((fn) => fn()); }
  };
  return w;
}

const realSetTimeout = setTimeout;
const realClearTimeout = clearTimeout;
const flush = (ms = 25) => new Promise((r) => realSetTimeout(r, ms));

// 在 vm 沙盒里真跑 09 分片脚本（window/document/navigator/location/fetch/caches 全用桩）
function loadApp(opts = {}) {
  const toasts = [];
  const loads = [];
  const longTimers = new Map();
  let timerSeq = 0;
  const elements = {};
  function el(id) {
    if (!elements[id]) {
      elements[id] = {
        id, hidden: true, _handlers: {},
        addEventListener(ev, fn) { elements[id]._handlers[ev] = fn; },
        classList: { contains: () => false }
      };
    }
    return elements[id];
  }
  const reg = {
    waiting: null, installing: null, updateCalls: 0,
    _handlers: {},
    addEventListener(ev, fn) { reg._handlers[ev] = fn; },
    update() { reg.updateCalls++; return reg._update ? reg._update() : Promise.resolve(); }
  };
  const swListeners = {};
  const swObj = {
    controller: opts.noController ? null : {},
    registerUrl: null,
    addEventListener(ev, fn) { swListeners[ev] = fn; },
    register(url, o) { swObj.registerUrl = url; swObj.registerOpts = o; if (opts.waitingWorker) reg.waiting = opts.waitingWorker; return Promise.resolve(reg); }
  };
  const loc = { protocol: opts.protocol || 'https:', reloads: 0, reload() { loc.reloads++; } };
  const caches = {
    keys: () => Promise.resolve(['zjh-v7.6.1', 'zjh-v7.6.0', 'other-cache']),
    deleted: [],
    delete(k) { caches.deleted.push(k); return Promise.resolve(true); }
  };
  const fetchCalls = [];
  const fetchStub = (url, init) => {
    fetchCalls.push({ url, init });
    if (opts.fetch) return opts.fetch(url, init);
    return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(opts.swText || '') });
  };
  const ctx = {
    window: { addEventListener: (ev, fn) => { if (ev === 'load') loads.push(fn); } },
    document: { getElementById: (id) => (opts.noDom ? null : el(id)) },
    navigator: { serviceWorker: swObj },
    location: loc,
    APP_VERSION: opts.appVersion || 'v7.6.2',
    toast: (msg) => { toasts.push(String(msg)); },
    reportErr: () => {},
    fetch: opts.noFetch ? undefined : fetchStub,
    caches: opts.noCaches ? undefined : caches,
    AbortController: class { constructor() { this.signal = {}; } abort() {} },
    setTimeout: (fn, ms) => {
      if (ms >= 1000) { const id = ++timerSeq; longTimers.set(id, { fn, ms }); return id; }
      return realSetTimeout(fn, Math.max(2, Math.min(ms, 5)));
    },
    clearTimeout: (id) => {
      if (typeof id === 'number') { longTimers.delete(id); return; }
      realClearTimeout(id);
    },
    setInterval: () => 0,
    clearInterval: () => {},
    Promise, Date, Error, console
  };
  vm.createContext(ctx);
  vm.runInContext(pwaScript, ctx);
  loads.forEach((fn) => fn());
  return { ctx, toasts, elements, reg, swObj, swListeners, loc, caches, fetchCalls, longTimers };
}

const SW_SAME = "/* 炸金花 · 轻量 Service Worker（v7.6.2） */\nconst VERSION = 'v7.6.2';\nconst CACHE = 'zjh-' + VERSION;";
const SW_NEWER = "/* 炸金花 · 轻量 Service Worker（v7.6.3） */\nconst VERSION = 'v7.6.3';\nconst CACHE = 'zjh-' + VERSION;";

test('parseSwVersion：单/双引号、多空格与换行都能解析，缺失/非字符串返回空串', () => {
  const { parseSwVersion } = pureFns();
  assert.equal(parseSwVersion(SW_SAME), 'v7.6.2');
  assert.equal(parseSwVersion('const VERSION = "v9.1.0";'), 'v9.1.0');
  assert.equal(parseSwVersion("\n  const   VERSION='v7.10.3' ;\n"), 'v7.10.3');
  assert.equal(parseSwVersion('// 没有版本号'), '');
  assert.equal(parseSwVersion(''), '');
  assert.equal(parseSwVersion(null), '');
  assert.equal(parseSwVersion(undefined), '');
  // 真 sw.js 里只认 VERSION 常量，不认头注释里的（v7.6.2）
  assert.equal(parseSwVersion(sw), 'v7.6.2');
});

test('compareAppVersion / versionCheckVerdict：按数字比较，远端更新才判 newer', () => {
  const { compareAppVersion, versionCheckVerdict } = pureFns();
  assert.equal(compareAppVersion('v7.6.2', 'v7.6.2'), 0);
  assert.equal(compareAppVersion('v7.6.2', 'v7.6.3'), -1);
  assert.equal(compareAppVersion('v7.6.2', 'v7.10.0'), -1, '数字比较不是字符串比较');
  assert.equal(compareAppVersion('v7.6.2', 'v7.5.99'), 1);
  assert.equal(compareAppVersion('v8.0.0', 'v7.9.9'), 1);
  assert.equal(compareAppVersion('7.6.2', 'v7.6.2'), 0, '无 v 前缀同样可比');
  assert.equal(compareAppVersion('abc', 'v7.6.2'), 0, '非法版本号不判更大');

  assert.equal(versionCheckVerdict('v7.6.2', SW_SAME), 'same');
  assert.equal(versionCheckVerdict('v7.6.2', SW_NEWER), 'newer');
  assert.equal(versionCheckVerdict('v7.6.2', "const VERSION = 'v7.6.1';"), 'same', '远端更旧时本地已领先，按最新处理');
  assert.equal(versionCheckVerdict('v7.6.2', 'no version here'), 'unknown');
});

test('versionCheckMessage：各状态提示文案逐字对齐需求', () => {
  const { versionCheckMessage } = pureFns();
  assert.equal(versionCheckMessage('checking', 'v7.6.2'), '正在检查更新…');
  assert.equal(versionCheckMessage('installing', 'v7.6.2'), '发现新版本，正在下载…');
  assert.equal(versionCheckMessage('newer', 'v7.6.2', 'v7.6.3'), '发现新版本 v7.6.3，正在更新…');
  assert.equal(versionCheckMessage('updating', 'v7.6.2'), '正在更新到新版本…');
  assert.equal(versionCheckMessage('same', 'v7.6.2'), '当前已是最新版（v7.6.2）✓');
  assert.equal(versionCheckMessage('local', 'v7.6.2'), '当前已是最新版（v7.6.2）');
  assert.equal(versionCheckMessage('fail', 'v7.6.2'), '检查失败，请检查网络后重试');
  assert.equal(versionCheckMessage('unknown-kind', 'v7.6.2'), '');
});

test('首页版本号是可点按钮：保留 .app-version 选择器，aria-label、热区 ≥44px、悬停/焦点/减弱动效齐全', () => {
  assert.match(html, /<button type="button" id="app-version" aria-label="检查更新" title="点击检查更新" class="app-version">v7\.6\.2<\/button>/);
  assert.doesNotMatch(html, /<p class="app-version">/, '旧 <p> 标签已换成按钮');
  // 外观沿用原 .app-version 色/字号/字距/透明度，只加按钮复位与可点反馈
  assert.match(html, /\.app-version\{ position:relative; display:inline-block; max-width:100%; min-height:0; margin:10px 0 2px; padding:0; background:transparent; border:0; font-family:inherit; font-weight:inherit; line-height:1\.5; text-align:center; font-size:var\(--fs-12\); color:var\(--ink-dim\); opacity:\.5; letter-spacing:\.12em; cursor:pointer;/);
  assert.match(html, /\.app-version::after\{ content:''; position:absolute; inset:-14px -16px; \}/, '透明热区外扩（12px×1.5=18px 高 + 28px = 46px ≥ 44px）');
  assert.match(html, /\.app-version:active\{ opacity:\.92; color:var\(--gold-bright\); \}/);
  assert.match(html, /@media \(hover:hover\)\{\s+\.app-version:hover\{ opacity:\.82; color:var\(--champagne\); \}\}/);
  assert.match(html, /#screen-home \.app-version:focus-visible\{ outline:2px solid var\(--gold-bright\); outline-offset:4px; border-radius:6px; \}/);
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)\{\s+\.app-version\{ transition:none; \}\}/);
  // 首页原有响应式 margin-top 规则仍挂在这个类上（选择器未失效）
  assert.match(html, /#screen-home \.app-version\{ margin-top:26px; \}/);
});

test('接线：连点锁 + 拉 sw.js?t= 不走 HTTP 缓存 + 复用顶部更新条的 SKIP_WAITING 流程', () => {
  assert.match(html, /if\(vbtn\) vbtn\.addEventListener\('click', checkForUpdates\)/);
  assert.match(html, /function checkForUpdates\(\)\{\s+if\(checking\) return;\s+checking = true;/);
  assert.match(html, /fetch\('\.\/sw\.js\?t=' \+ Date\.now\(\), opts\)/);
  assert.match(html, /var opts = \{ cache: 'no-store' \}/);
  assert.match(html, /if\(swReg && swReg\.waiting\) return Promise\.resolve\(activateWaiting\(swReg\.waiting\)\)/);
  assert.match(html, /barBtn\.addEventListener\('click', applyUpdate\)/, '顶部「刷新更新」与版本号检查共用 applyUpdate');
  assert.match(html, /if\(waiting\)\{ try\{ waiting\.postMessage\(\{ type:'SKIP_WAITING' \}\); \}catch\(e\)\{ reportErr\('sw', e\); \} \}/);
  assert.match(html, /if\(inOnlineGame\(\)\)\{ bar\.hidden = true; showUpdateBar\(waiting\); return; \}/, '对局中不强制刷新');
  assert.match(html, /Service Worker 仅在|if\(\(location\.protocol === 'http:' \|\| location\.protocol === 'https:'\) && 'serviceWorker' in navigator\)\{/);
});

test('vm 真跑：远端同版 → 提示「当前已是最新版（v7.6.2）✓」，不触发 reg.update', async () => {
  const app = loadApp({ swText: SW_SAME });
  await flush();
  app.elements['app-version']._handlers.click();
  await flush();
  assert.equal(app.toasts[0], '正在检查更新…');
  assert.equal(app.toasts[app.toasts.length - 1], '当前已是最新版（v7.6.2）✓');
  assert.equal(app.fetchCalls.length, 1);
  assert.match(app.fetchCalls[0].url, /^\.\/sw\.js\?t=\d+$/);
  assert.equal(app.fetchCalls[0].init.cache, 'no-store');
  assert.equal(app.reg.updateCalls, 0);
  assert.equal(app.loc.reloads, 0);
});

test('vm 真跑：远端发现新版 → 提示新版本号，reg.update 装新 SW，installed 后 SKIP_WAITING 接管', async () => {
  const app = loadApp({ swText: SW_NEWER });
  const worker = makeWorker('installing');
  app.reg._update = () => { app.reg.installing = worker; return Promise.resolve(); };
  await flush();
  app.elements['app-version']._handlers.click();
  await flush(40);
  assert.equal(app.toasts[0], '正在检查更新…');
  assert.ok(app.toasts.includes('发现新版本 v7.6.3，正在更新…'), '提示远端版本号: ' + JSON.stringify(app.toasts));
  assert.ok(app.toasts.includes('发现新版本，正在下载…'), '安装中提示: ' + JSON.stringify(app.toasts));
  assert.equal(app.reg.updateCalls, 1);
  assert.equal(worker.msgs.length, 0, '还没装完不抢跑');
  worker.setState('installed');
  await flush(40);
  assert.ok(app.toasts.includes('正在更新到新版本…'), '接管提示: ' + JSON.stringify(app.toasts));
  assert.equal(worker.msgs.length, 1);
  assert.equal(worker.msgs[0].type, 'SKIP_WAITING');
  assert.equal(app.elements['sw-update'].hidden, false, '顶部更新条也亮起');
  assert.equal(app.loc.reloads, 0, '等 controllerchange 或 1.5s 兜底再刷新');
  // 触发兜底计时器 → 只刷新一次
  for (const t of app.longTimers.values()) t.fn();
  assert.equal(app.loc.reloads, 1);
});

test('vm 真跑：已有 waiting（新 SW 早装好）→ 直接走更新接管，不再拉远端 sw.js', async () => {
  const app = loadApp({ swText: SW_SAME });
  const waitingWorker = makeWorker('installed');
  await flush();
  // 模拟注册时已有 waiting：register 解析后再把它挂上，再让用户点版本号
  app.reg.waiting = waitingWorker;
  app.elements['app-version']._handlers.click();
  await flush();
  assert.ok(app.toasts.includes('正在更新到新版本…'), JSON.stringify(app.toasts));
  assert.equal(waitingWorker.msgs.length, 1);
  assert.equal(waitingWorker.msgs[0].type, 'SKIP_WAITING');
  assert.equal(app.fetchCalls.length, 0, '已有 waiting 不需要再比对远端');
});

test('vm 真跑：页面载入时注册已带 waiting → 更新条直接亮起，点版本号即接管', async () => {
  const w = makeWorker('installed');
  const app = loadApp({ swText: SW_SAME, waitingWorker: w });
  await flush();
  assert.equal(app.swObj.registerUrl, './sw.js');
  assert.equal(app.swObj.registerOpts.scope, './');
  assert.equal(app.swObj.registerOpts.updateViaCache, 'none');
  // 载入时已有 waiting 且有旧控制者：顶部更新条亮起
  assert.equal(app.elements['sw-update'].hidden, false, '页面载入时已有 waiting 也亮条');
  app.elements['app-version']._handlers.click();
  await flush();
  assert.equal(w.msgs.length, 1);
  assert.equal(w.msgs[0].type, 'SKIP_WAITING');
  assert.equal(app.fetchCalls.length, 0, '已有 waiting 不再拉远端 sw.js');
});

test('vm 真跑：网络失败 → 提示检查失败不崩溃，锁释放后可再点', async () => {
  let calls = 0;
  const app = loadApp({
    fetch: () => { calls++; return Promise.reject(new Error('offline')); }
  });
  await flush();
  app.elements['app-version']._handlers.click();
  await flush();
  assert.equal(app.toasts[app.toasts.length - 1], '检查失败，请检查网络后重试');
  assert.equal(app.loc.reloads, 0);
  // 再点一次仍能发起检查（checking 已释放）
  app.elements['app-version']._handlers.click();
  await flush();
  assert.equal(calls, 2);
  assert.equal(app.toasts.filter((t) => t === '检查失败，请检查网络后重试').length, 2);
});

test('vm 真跑：远程 sw.js 里没有 VERSION → 走失败提示', async () => {
  const app = loadApp({ swText: '/* broken */ self.addEventListener("install", () => {});' });
  await flush();
  app.elements['app-version']._handlers.click();
  await flush();
  assert.equal(app.toasts[app.toasts.length - 1], '检查失败，请检查网络后重试');
  assert.equal(app.reg.updateCalls, 0);
});

test('vm 真跑：连点两次只检查一次（checking 锁）', async () => {
  let resolveFetch;
  const app = loadApp({
    fetch: () => new Promise((r) => { resolveFetch = r; })
  });
  await flush();
  const click = app.elements['app-version']._handlers.click;
  click();
  click();
  click();
  assert.equal(app.toasts.filter((t) => t === '正在检查更新…').length, 1);
  assert.equal(app.fetchCalls.length, 1);
  resolveFetch({ ok: true, status: 200, text: () => Promise.resolve(SW_SAME) });
  await flush();
  assert.equal(app.toasts.filter((t) => t === '当前已是最新版（v7.6.2）✓').length, 1);
});

test('vm 真跑：本地单文件 file:// → 不查远端，直接提示当前已是最新版', async () => {
  const app = loadApp({ protocol: 'file:', swText: SW_NEWER });
  await flush();
  app.elements['app-version']._handlers.click();
  await flush(40);
  assert.equal(app.toasts[0], '正在检查更新…');
  assert.equal(app.toasts[app.toasts.length - 1], '当前已是最新版（v7.6.2）');
  assert.equal(app.fetchCalls.length, 0);
  assert.equal(app.swObj.registerUrl, null, 'file:// 不注册 SW');
});

test('vm 真跑：远端有新版但 reg.update 没拉起新 SW → 清掉 zjh- 旧缓存后刷新兜底', async () => {
  const app = loadApp({ swText: SW_NEWER });
  await flush();
  app.elements['app-version']._handlers.click();
  await flush(120);
  assert.equal(app.reg.updateCalls, 1);
  assert.deepEqual(app.caches.deleted.sort(), ['zjh-v7.6.0', 'zjh-v7.6.1'], '只清 zjh- 版本缓存，不碰其他缓存');
  assert.equal(app.loc.reloads, 1);
  assert.equal(app.toasts[app.toasts.length - 1], '正在更新到新版本…');
});

test('v7.6.2 三处同版：APP_VERSION / 首页按钮文本 / sw.js VERSION 与缓存名', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.2';/);
  assert.match(html, /class="app-version">v7\.6\.2<\/button>/);
  assert.match(sw, /const VERSION = 'v7\.6\.2';/);
  assert.match(sw, /const CACHE = 'zjh-' \+ VERSION;/);
  assert.match(sw, /v7\.6\.2：点击首页版本号检查更新/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0';/, '协议版本不动');
});
