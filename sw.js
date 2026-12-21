/* 炸金花 · 轻量 Service Worker（v5.6.4）
 *
 * 只在 HTTP/HTTPS 部署环境注册（index.html 里按 location.protocol 判断），
 * 双击本地单文件（file://）时根本不会走到这里——单文件离线玩法零影响。
 *
 * 策略：缓存优先 + 后台更新（stale-while-revalidate 的保守版）
 *   1. 打开页面先用缓存秒开（断网也能开），同时后台向网络取同一份资源；
 *   2. 取到新版就写回缓存，下次打开即新版；
 *   3. VERSION 变化时 activate 清掉所有 zjh- 旧缓存。
 * 缓存只有四个同源文件（app shell）：./ 与 ./index.html 是同一份游戏、
 * manifest 与 icon 只供安装到主屏幕使用。跨域请求（PeerJS 信令走 WebSocket，
 * 不经过 fetch）一律不拦、不缓存。
 *
 * 改版时只改 VERSION 一处，与 index.html / README / CHANGELOG 同一版本号。
 */
const VERSION = 'v6.3.3';
const CACHE = 'zjh-' + VERSION;
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('zjh-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    const network = fetch(req).then((res) => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (hit) {
      e.waitUntil(network.catch(() => {})); // 后台更新，不等它
      return hit;
    }
    const res = await network;
    if (res) return res;
    // 断网且未缓存（例如第一次就断网）：导航请求回落到缓存的首页，其余交给浏览器
    if (req.mode === 'navigate') {
      const fallback = await cache.match('./index.html') || await cache.match('./');
      if (fallback) return fallback;
    }
    return Response.error();
  })());
});
