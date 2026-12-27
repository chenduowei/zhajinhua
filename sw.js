/* 炸金花 · 轻量 Service Worker（v7.4.20）
 * v7.4.20：战绩同步/阶梯适度加挑战/换座手牌零缩放；
 *         SHELL 去重（首页只缓存 ./index.html 一份），命中缓存不再后台覆盖版本缓存。
 *
 * 只在 HTTP/HTTPS 部署环境注册（index.html 里按 location.protocol 判断），
 * 双击本地单文件（file://）时根本不会走到这里——单文件离线玩法零影响。
 *
 * 策略：缓存优先（版本化 app shell）
 *   1. 打开页面直接用当前 VERSION 的缓存秒开（断网也能开）；
 *   2. 命中缓存不向网络回源、也不写缓存——发新版靠 VERSION 变化安装新 SW，
 *      新 SW 先停在 waiting，等页面顶部「刷新更新」由玩家点击后再接管；
 *   3. VERSION 变化时 activate 清掉所有 zjh- 旧缓存。
 * 更新确认（v6.9.6）：安装完成不自动 skipWaiting——新版先停在 waiting，
 * 由页面顶部「刷新更新」细条在玩家点击后 postMessage({ type:'SKIP_WAITING' })
 * 才接管并刷新，避免对局中途被强刷。首次安装（无旧 SW）照常直接生效。
 * SHELL 共 6 个同源文件：./index.html（只缓存一次；导航到 ./、./?room=…
 * 与 ./index.html 都命中这同一份）、manifest 与 4 个图标（只供安装到主屏幕用）。
 * 跨域请求（PeerJS 信令走 WebSocket，不经过 fetch）一律不拦、不缓存。
 *
 * 改版时只改 VERSION 一处，与 index.html / README / CHANGELOG 同一版本号。
 */
const VERSION = 'v7.4.20';
const CACHE = 'zjh-' + VERSION;
const SHELL = ['./index.html', './manifest.webmanifest', './icon-180-v3.png', './icon-192-v3.png', './icon-512-v3.png', './icon-maskable-512-v3.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL))
  );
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
