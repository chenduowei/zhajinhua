/* 炸金花 · 轻量 Service Worker（v7.8.4）
 * v7.8.4：四项打磨 · 打字气泡换行改 word-break:normal + overflow-wrap:anywhere、.spec-bubble 窄屏居中换行不截断；.seat .bubble 散落覆盖合并为唯一基础规则（零级联漂移）；Voice.attachStream 复用 AudioFX.ensure() 的 AudioContext 且清理不 close 共享 ctx；宽短横屏 fine-pointer 844×390 首页与结算条收进视口（coarse .rotate-lock 不动）；刷新缓存。
 *
 * 只在 HTTP/HTTPS 部署环境注册（index.html 里按 location.protocol 判断），
 * 双击本地单文件（file://）时根本不会走到这里——单文件离线玩法零影响。
 *
 * 策略：缓存优先（版本化 app shell）
 *   1. 打开页面直接用当前 VERSION 的缓存秒开（断网也能开）；
 *   2. 命中缓存不向网络回源、也不写缓存——发新版靠 VERSION 变化安装新 SW，
 *      新 SW 先停在 waiting，等页面底部版本号（首页）或「点此更新」浮动条由玩家点击后再接管；
 *   3. VERSION 变化时 activate 清掉所有 zjh- 旧缓存。
 * 更新确认（v6.9.6）：安装完成不自动 skipWaiting——新版先停在 waiting，
 * 由首页版本号 / 顶部「点此更新」细条在玩家点击后 postMessage({ type:'SKIP_WAITING' })
 * 才接管并刷新，避免对局中途被强刷。首次安装（无旧 SW）照常直接生效。
 * SHELL 共 6 个同源文件：./index.html（只缓存一次；导航到 ./、./?room=…
 * 与 ./index.html 都命中这同一份）、manifest 与 4 个图标（只供安装到主屏幕用）。
 * 跨域请求（PeerJS 信令走 WebSocket，不经过 fetch）一律不拦、不缓存。
 *
 * 改版时只改 VERSION 一处，与 index.html / README / CHANGELOG 同一版本号。
 */
const VERSION = 'v7.8.4';
const CACHE = 'zjh-' + VERSION;
const SHELL = ['./index.html', './manifest.webmanifest', './icon-180-v3.png', './icon-192-v3.png', './icon-512-v3.png', './icon-maskable-512-v3.png'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    /* 必须绕过 HTTP 缓存（cache:'reload'）：Pages 给 index.html 设了
       max-age=600，发版后 10 分钟内安装的新 SW 若用 addAll 默认取法，
       会把 HTTP 缓存里的旧版 index 装进新版缓存——点「刷新更新」后
       仍是旧版且不再有更新提示（v7.4.22 实测复现）。 */
    await Promise.all(SHELL.map(async (url) => {
      const res = await fetch(url, { cache: 'reload' });
      if (!res.ok) throw new Error('shell fetch failed: ' + url);
      await cache.put(url, res);
    }));
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('zjh-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* 页面「刷新更新」按钮发来的切换指令：只认 SKIP_WAITING，其它消息忽略 */
self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // 首页导航（./、./?room=…、./index.html）统一命中缓存的 ./index.html 一份
    const shellNav = req.mode === 'navigate' && (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html'));
    const hit = shellNav
      ? await cache.match('./index.html', { ignoreSearch: true })
      : await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;                       // 命中即返回：不回源、不覆盖版本缓存
    const res = await fetch(req).catch(() => null);
    if (res) return res;
    // 断网且未缓存（例如第一次就断网）：导航请求回落到缓存的首页，其余交给浏览器
    if (req.mode === 'navigate') {
      const fallback = await cache.match('./index.html');
      if (fallback) return fallback;
    }
    return Response.error();
  })());
});
