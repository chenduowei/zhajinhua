// v7.6.2 点击首页版本号检查更新 + 缓存刷新（v7.8.12 与「刷新更新」合一为同一枚极简状态按钮）
//   1) 纯函数（parseSwVersion / compareAppVersion / versionCheckVerdict / versionCheckMessage）
//   2) 版本号按钮的可访问性与样式（button + aria-label、热区 ≥44px、tabular-nums、状态点与微环、按压微缩、减弱动效）
//   3) 在 vm 沙盒里真跑 09 分片 PWA 脚本：同版 / 发现新版 / 已有 waiting / 下载中 / 网络失败 /
//      连点锁 / 本地单文件 / reg.update 未拉起新 SW 的清缓存兜底 / 后台就绪即 update-ready / 关闭提示
//   4) 首页由版本号承担更新提示（浮动条在首页隐藏）；三处同版 + sw.js 缓存名 zjh-v7.8.12
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

const SCRIPT_START = '/* v7.6.2 点击首页版本号检查更新';
const scriptBegin = html.indexOf(SCRIPT_START);
const scriptEnd = html.indexOf('</script>', scriptBegin);
assert.ok(scriptBegin > 0 && scriptEnd > scriptBegin, 'index.html 缺 v7.8.12 PWA 脚本块');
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
        id, hidden: true, textContent: '', className: '', _handlers: {},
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
    APP_VERSION: opts.appVersion || 'v7.8.12',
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

const SW_SAME = "/* 炸金花 · 轻量 Service Worker（v7.8.12） */\nconst VERSION = 'v7.8.12';\nconst CACHE = 'zjh-' + VERSION;";
const SW_NEWER = "/* 炸金花 · 轻量 Service Worker（v7.8.13） */\nconst VERSION = 'v7.8.13';\nconst CACHE = 'zjh-' + VERSION;";

test('parseSwVersion：单/双引号、多空格与换行都能解析，缺失/非字符串返回空串', () => {
  const { parseSwVersion } = pureFns();
  assert.equal(parseSwVersion(SW_SAME), 'v7.8.12');
  assert.equal(parseSwVersion('const VERSION = "v9.1.0";'), 'v9.1.0');
  assert.equal(parseSwVersion("\n  const   VERSION='v7.10.3' ;\n"), 'v7.10.3');
  assert.equal(parseSwVersion('// 没有版本号'), '');
  assert.equal(parseSwVersion(''), '');
  assert.equal(parseSwVersion(null), '');
  assert.equal(parseSwVersion(undefined), '');
  // 真 sw.js 里只认 VERSION 常量，不认头注释里的（v7.8.12）
  assert.equal(parseSwVersion(sw), 'v7.8.12');
});

test('compareAppVersion / versionCheckVerdict：按数字比较，远端更新才判 newer', () => {
  const { compareAppVersion, versionCheckVerdict } = pureFns();
  assert.equal(compareAppVersion('v7.8.12', 'v7.8.12'), 0);
  assert.equal(compareAppVersion('v7.8.12', 'v7.8.13'), -1);
  assert.equal(compareAppVersion('v7.8.12', 'v7.10.0'), -1, '数字比较不是字符串比较');
  assert.equal(compareAppVersion('v7.8.12', 'v7.5.99'), 1);
  assert.equal(compareAppVersion('v8.0.0', 'v7.9.9'), 1);
  assert.equal(compareAppVersion('7.8.11', 'v7.8.11'), 0, '无 v 前缀同样可比');
  assert.equal(compareAppVersion('abc', 'v7.8.12'), 0, '非法版本号不判更大');

  assert.equal(versionCheckVerdict('v7.8.12', SW_SAME), 'same');
  assert.equal(versionCheckVerdict('v7.8.12', SW_NEWER), 'newer');
  assert.equal(versionCheckVerdict('v7.8.12', "const VERSION = 'v7.6.1';"), 'same', '远端更旧时本地已领先，按最新处理');
  assert.equal(versionCheckVerdict('v7.8.12', 'no version here'), 'unknown');
});

test('versionCheckMessage：按钮文案逐字对齐（克制、有人味）', () => {
  const { versionCheckMessage } = pureFns();
  assert.equal(versionCheckMessage('idle', 'v7.8.12'), 'v7.8.12');
  assert.equal(versionCheckMessage('checking', 'v7.8.12'), '正在检查…');
  assert.equal(versionCheckMessage('installing', 'v7.8.12'), '正在下载新版…');
  assert.equal(versionCheckMessage('newer', 'v7.8.12', 'v7.8.13'), '发现新版 v7.8.13 · 正在更新…');
  assert.equal(versionCheckMessage('updating', 'v7.8.12'), '正在换新…');
  assert.equal(versionCheckMessage('ready', 'v7.8.12', 'v7.8.13'), '发现新版 v7.8.13 · 点此更新');
  assert.equal(versionCheckMessage('ready', 'v7.8.12'), '发现新版 · 点此更新');
  assert.equal(versionCheckMessage('same', 'v7.8.12'), '已是最新 v7.8.12 ✓');
  assert.equal(versionCheckMessage('local', 'v7.8.12'), '已是最新 v7.8.12 ✓');
  assert.equal(versionCheckMessage('fail', 'v7.8.12'), '网络开小差了，点我重试');
  assert.equal(versionCheckMessage('unknown-kind', 'v7.8.12'), '');
});

test('首页版本号是可点按钮：保留 id/aria-label/热区 ≥44px，新增加状态点与微环、tabular-nums、按压微缩', () => {
  assert.match(html, /<button type="button" id="app-version" aria-label="检查更新" title="点击检查更新" class="app-version">v7\.8\.12<\/button>/);
  assert.doesNotMatch(html, /<p class="app-version">/, '旧 <p> 标签已换成按钮');
  // 基础外观：安静、等宽数字、不换行、有按压与颜色过渡
  assert.match(html, /\.app-version\{ position:relative; display:inline-block; max-width:100%; min-height:0; margin:10px 0 2px; padding:0; background:transparent; border:0; font-family:inherit; font-weight:inherit; line-height:1\.5; text-align:center; font-size:var\(--fs-12\); color:var\(--ink-dim\); opacity:\.5; letter-spacing:\.12em; font-variant-numeric:tabular-nums; white-space:nowrap; cursor:pointer; touch-action:manipulation;/);
  assert.match(html, /\.app-version::after\{ content:''; position:absolute; inset:-14px -16px; \}/, '透明热区外扩（12px×1.5=18px 高 + 28px = 46px ≥ 44px）');
  assert.match(html, /\.app-version::before\{ content:''; position:absolute; left:-10px; top:50%; width:5px; height:5px; margin-top:-2\.5px; border-radius:50%; background:var\(--champagne\); opacity:0;/);
  assert.match(html, /\.app-version:active\{ opacity:\.92; color:var\(--gold-bright\); transform:scale\(\.97\); \}/);
  // 状态类：检查 / 最新 / 更新中 / 发现新版 / 失败
  assert.match(html, /\.app-version\.is-checking, \.app-version\.is-updating\{ opacity:\.82; color:var\(--champagne\); \}/);
  assert.match(html, /\.app-version\.is-checking::before, \.app-version\.is-updating::before\{[^}]*border:1\.5px solid rgba\(246,227,174,\.26\); border-top-color:var\(--champagne\); animation:av-spin \.8s linear infinite; \}/);
  assert.match(html, /\.app-version\.is-update-ready\{ opacity:\.9; color:var\(--champagne\); \}/);
  assert.match(html, /\.app-version\.is-update-ready::before\{[^}]*animation:av-breathe 2\.4s var\(--ease-io\) infinite; \}/);
  assert.match(html, /\.app-version\.is-fresh\{ opacity:\.84; color:#a9d9b6; \}/);
  assert.match(html, /\.app-version\.is-error\{ opacity:\.8; color:#e8b4ac; \}/);
  assert.match(html, /@keyframes av-spin\{ to\{ transform:rotate\(360deg\); \} \}/);
  assert.match(html, /@keyframes av-breathe\{ 0%,100%\{ opacity:\.4; transform:scale\(\.78\); \} 50%\{ opacity:1; transform:scale\(1\.12\); \} \}/);
  // 悬停、键盘焦点、减弱动效
  assert.match(html, /@media \(hover:hover\)\{\s+\.app-version:hover\{ opacity:\.82; color:var\(--champagne\); \}\s+\.app-version\.is-update-ready:hover\{ opacity:1; \}\}/);
  assert.match(html, /#screen-home \.app-version:focus-visible\{ outline:2px solid var\(--gold-bright\); outline-offset:4px; border-radius:6px; \}/);
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)\{\s+\.app-version\{ transition:none; \}\s+\.app-version::before\{ transition:none; animation:none !important; \}\s+\.app-version:active\{ transform:none; \}/);
  // 首页原有响应式 margin-top 规则仍挂在这个类上（选择器未失效）
  assert.match(html, /#screen-home \.app-version\{ margin-top:26px; \}/);
});

test('版本号与刷新更新合一：首页隐藏浮动更新条，由底部版本号承担「发现新版 · 点此更新」', () => {
  assert.match(html, /body:has\(#screen-home\.active\) \.sw-update\{ display:none !important; \}/, '首页不再叠一条浮动更新条');
  assert.match(html, /<span class="sw-update-text">发现新版<\/span>/);
  assert.match(html, /<button type="button" id="sw-update-btn" title="对局中可打完本局再刷新">点此更新<\/button>/);
  assert.match(html, /if\(inOnlineGame\(\)\)\{ bar\.hidden = true; showUpdateBar\(waiting\); return; \}/, '联机对局中不打断');
  assert.match(html, /if\(barX\) barX\.addEventListener\('click', function\(\)\{ dismissed = true; if\(bar\) bar\.hidden = true; if\(vbtn && vKind === 'ready'\) setVersionState\('idle'\); \}/, '关闭提示后版本号回到安静态');
  assert.match(html, /body:has\(#screen-home\.active\):has\(#sw-update:not\(\[hidden\]\)\) \.toast-stack\{\s*top:calc\(env\(safe-area-inset-top,0px\) \+ 50px\); \}\}/, '首页浮动条虽隐藏，移动端 toast 不被顶下去');
});

test('接线：连点锁 + 拉 sw.js?t= 不走 HTTP 缓存 + 共用 applyUpdate 的 SKIP_WAITING 流程', () => {
  assert.match(html, /if\(vbtn\) vbtn\.addEventListener\('click', checkForUpdates\)/);
  assert.match(html, /function checkForUpdates\(\)\{\s+if\(checking\) return;\s+checking = true;\s+setVersionState\('checking'\);/);
  assert.match(html, /fetch\('\.\/sw\.js\?t=' \+ Date\.now\(\), opts\)/);
  assert.match(html, /var opts = \{ cache: 'no-store' \}/);
  assert.match(html, /if\(swReg && swReg\.waiting\) return Promise\.resolve\(activateWaiting\(swReg\.waiting\)\)/);
  assert.match(html, /barBtn\.addEventListener\('click', applyUpdate\)/, '浮动条「点此更新」与版本号检查共用 applyUpdate');
  assert.match(html, /if\(waiting\)\{ try\{ waiting\.postMessage\(\{ type:'SKIP_WAITING' \}\); \}catch\(e\)\{ reportErr\('sw', e\); \} \}/);
  assert.match(html, /if\(inOnlineGame\(\)\)\{ bar\.hidden = true; showUpdateBar\(waiting\); return; \}/, '对局中不强制刷新');
  assert.match(html, /if\(\(location\.protocol === 'http:' \|\| location\.protocol === 'https:'\) && 'serviceWorker' in navigator\)\{/);
});

test('vm 真跑：远端同版 → 按钮原位显示「已是最新 v7.8.12 ✓」，再悄悄回到 v7.8.12，不触发 reg.update', async () => {
  const app = loadApp({ swText: SW_SAME });
  await flush();
  const btn = app.elements['app-version'];
  assert.equal(btn.textContent, 'v7.8.12');
  assert.equal(btn.className, 'app-version');
  btn._handlers.click();
  assert.equal(btn.textContent, '正在检查…');
  assert.equal(btn.className, 'app-version is-checking');
  await flush();
  assert.equal(btn.textContent, '已是最新 v7.8.12 ✓');
  assert.equal(btn.className, 'app-version is-fresh');
  assert.equal(app.fetchCalls.length, 1);
  assert.match(app.fetchCalls[0].url, /^\.\/sw\.js\?t=\d+$/);
  assert.equal(app.fetchCalls[0].init.cache, 'no-store');
  assert.equal(app.reg.updateCalls, 0);
  assert.equal(app.loc.reloads, 0);
  assert.equal(app.toasts.length, 0, '不再用 toast 打扰，就地反馈即可');
  // 2 秒后柔和回到安静的 v7.8.12
  const t = [...app.longTimers.values()].find((x) => x.ms === 2000);
  assert.ok(t, '应有 2s 回位计时器');
  t.fn();
  assert.equal(btn.textContent, 'v7.8.12');
  assert.equal(btn.className, 'app-version');
});

test('vm 真跑：远端发现新版 → 按钮显示新版本号，reg.update 装新 SW，installed 后「正在换新…」并 SKIP_WAITING 接管', async () => {
  const app = loadApp({ swText: SW_NEWER });
  const worker = makeWorker('installing');
  app.reg._update = () => { app.reg.installing = worker; return Promise.resolve(); };
  const btn = app.elements['app-version'];
  await flush();
  btn._handlers.click();
  assert.equal(btn.textContent, '正在检查…');
  await flush(40);
  assert.ok(app.elements['app-version'].textContent.includes('发现新版 v7.8.13 · 正在更新…') || app.elements['app-version'].textContent === '正在下载新版…', '按钮进入更新中: ' + btn.textContent + ' / ' + btn.className);
  assert.equal(app.reg.updateCalls, 1);
  assert.equal(worker.msgs.length, 0, '还没装完不抢跑');
  worker.setState('installed');
  await flush(40);
  assert.equal(btn.textContent, '正在换新…', '接管时按钮显示正在换新');
  assert.ok(btn.className.includes('is-updating'));
  assert.equal(worker.msgs.length, 1);
  assert.equal(worker.msgs[0].type, 'SKIP_WAITING');
  assert.equal(app.elements['sw-update'].hidden, false, '浮动更新条也亮起（首页由 CSS 隐藏）');
  assert.equal(app.loc.reloads, 0, '等 controllerchange 或 1.5s 兜底再刷新');
  // 触发 1.5s 兜底计时器 → 只刷新一次
  for (const t of [...app.longTimers.values()]) if (t.ms === 1500) t.fn();
  assert.equal(app.loc.reloads, 1);
});

test('vm 真跑：已有 waiting（新 SW 早装好）→ 页面载入即 update-ready，点版本号直接接管，不再拉远端 sw.js', async () => {
  const app = loadApp({ swText: SW_SAME });
  const waitingWorker = makeWorker('installed');
  await flush();
  // 模拟注册时已有 waiting：register 解析后再把它挂上，再让用户点版本号
  app.reg.waiting = waitingWorker;
  // 走 showUpdateBar 的入口：重新载入真实路径见下一条；这里直接用版本号检查的 waiting 分支
  app.elements['app-version']._handlers.click();
  await flush();
  assert.equal(app.elements['app-version'].textContent, '正在换新…');
  assert.equal(waitingWorker.msgs.length, 1);
  assert.equal(waitingWorker.msgs[0].type, 'SKIP_WAITING');
  assert.equal(app.fetchCalls.length, 0, '已有 waiting 不需要再比对远端');
});

test('vm 真跑：页面载入时注册已带 waiting → 首页版本号直接呼吸提示「发现新版 · 点此更新」，点一下即更新', async () => {
  const w = makeWorker('installed');
  const app = loadApp({ swText: SW_SAME, waitingWorker: w });
  await flush();
  assert.equal(app.swObj.registerUrl, './sw.js');
  assert.equal(app.swObj.registerOpts.scope, './');
  assert.equal(app.swObj.registerOpts.updateViaCache, 'none');
  const btn = app.elements['app-version'];
  assert.equal(btn.textContent, '发现新版 · 点此更新');
  assert.equal(btn.className, 'app-version is-update-ready');
  assert.equal(app.elements['sw-update'].hidden, false, '浮动条仍亮（首页由 CSS 隐藏，对局页可见）');
  btn._handlers.click();
  await flush();
  assert.equal(btn.textContent, '正在换新…');
  assert.equal(w.msgs.length, 1);
  assert.equal(w.msgs[0].type, 'SKIP_WAITING');
  assert.equal(app.fetchCalls.length, 0, '已有 waiting 不再拉远端 sw.js');
  assert.equal(app.loc.reloads, 0);
});

test('vm 真跑：后台静默装好新 SW（updatefound → installed）→ 版本号自动进入 update-ready；点关闭提示则回到安静态', async () => {
  const app = loadApp({ swText: SW_SAME });
  await flush();
  const w = makeWorker('installing');
  app.reg.installing = w;
  app.reg._handlers.updatefound();
  await flush();
  w.setState('installed');
  const btn = app.elements['app-version'];
  assert.equal(btn.textContent, '发现新版 · 点此更新');
  assert.equal(btn.className, 'app-version is-update-ready');
  // 点 × 关闭提示：浮动条收起，版本号回到安静态
  app.elements['sw-update-x']._handlers.click();
  assert.equal(app.elements['sw-update'].hidden, true);
  assert.equal(btn.textContent, 'v7.8.12');
  assert.equal(btn.className, 'app-version');
});

test('vm 真跑：网络失败 → 按钮显示「网络开小差了，点我重试」，锁释放后可再点，稍后回位', async () => {
  let calls = 0;
  const app = loadApp({
    fetch: () => { calls++; return Promise.reject(new Error('offline')); }
  });
  const btn = app.elements['app-version'];
  await flush();
  btn._handlers.click();
  await flush();
  assert.equal(btn.textContent, '网络开小差了，点我重试');
  assert.equal(btn.className, 'app-version is-error');
  assert.equal(app.loc.reloads, 0);
  const t = [...app.longTimers.values()].find((x) => x.ms === 2800);
  assert.ok(t, '失败提示应有 2.8s 回位计时器');
  // 再点一次仍能发起检查（checking 已释放），并重新进入检查态
  btn._handlers.click();
  assert.equal(btn.textContent, '正在检查…');
  await flush();
  assert.equal(calls, 2);
  t.fn();
  assert.equal(btn.textContent, 'v7.8.12');
});

test('vm 真跑：远程 sw.js 里没有 VERSION → 走失败提示', async () => {
  const app = loadApp({ swText: '/* broken */ self.addEventListener("install", () => {});' });
  await flush();
  app.elements['app-version']._handlers.click();
  await flush();
  assert.equal(app.elements['app-version'].textContent, '网络开小差了，点我重试');
  assert.equal(app.reg.updateCalls, 0);
});

test('vm 真跑：连点三次只检查一次（checking 锁）', async () => {
  let resolveFetch;
  const app = loadApp({
    fetch: () => new Promise((r) => { resolveFetch = r; })
  });
  await flush();
  const btn = app.elements['app-version'];
  const click = btn._handlers.click;
  click();
  click();
  click();
  assert.equal(btn.textContent, '正在检查…');
  assert.equal(app.fetchCalls.length, 1);
  resolveFetch({ ok: true, status: 200, text: () => Promise.resolve(SW_SAME) });
  await flush();
  assert.equal(btn.textContent, '已是最新 v7.8.12 ✓');
});

test('vm 真跑：本地单文件 file:// → 不查远端，直接显示「已是最新 v7.8.12 ✓」', async () => {
  const app = loadApp({ protocol: 'file:', swText: SW_NEWER });
  await flush();
  const btn = app.elements['app-version'];
  btn._handlers.click();
  assert.equal(btn.textContent, '正在检查…');
  await flush(40);
  assert.equal(btn.textContent, '已是最新 v7.8.12 ✓');
  assert.equal(btn.className, 'app-version is-fresh');
  assert.equal(app.fetchCalls.length, 0);
  assert.equal(app.swObj.registerUrl, null, 'file:// 不注册 SW');
});

test('vm 真跑：远端有新版但 reg.update 没拉起新 SW → 清掉 zjh- 旧缓存后刷新兜底（按钮显示正在换新）', async () => {
  const app = loadApp({ swText: SW_NEWER });
  await flush();
  app.elements['app-version']._handlers.click();
  await flush(120);
  assert.equal(app.reg.updateCalls, 1);
  assert.deepEqual(app.caches.deleted.sort(), ['zjh-v7.6.0', 'zjh-v7.6.1'], '只清 zjh- 版本缓存，不碰其他缓存');
  assert.equal(app.loc.reloads, 1);
  assert.equal(app.elements['app-version'].textContent, '正在换新…');
});

test('v7.8.12 三处同版：APP_VERSION / 首页按钮文本 / sw.js VERSION 与缓存名', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.12';/);
  assert.match(html, /class="app-version">v7\.8\.12<\/button>/);
  assert.match(sw, /const VERSION = 'v7\.8\.12';/);
  assert.match(sw, /const CACHE = 'zjh-' \+ VERSION;/);
  assert.match(sw, /v7\.8\.12：长按看牌（280ms）/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0';/, '协议版本不动');
});
