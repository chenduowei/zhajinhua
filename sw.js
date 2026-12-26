/* 炸金花 · 轻量 Service Worker（v7.4.3）
 * v7.4.3：主屏幕图标改全透明底（用户定「我想要透明的」），全图标再真换
 *         新文件名 -v3（iOS 按 URL 缓存图标，同名换内容删掉重加仍取旧图），
 *         SHELL 清单同步新名；缓存策略与更新确认逻辑同 v6.9.6，无变化。
 *
 * 只在 HTTP/HTTPS 部署环境注册（index.html 里按 location.protocol 判断），
 * 双击本地单文件（file://）时根本不会走到这里——单文件离线玩法零影响。
 *
 * 策略：缓存优先 + 后台更新（stale-while-revalidate 的保守版）
 *   1. 打开页面先用缓存秒开（断网也能开），同时后台向网络取同一份资源；
 *   2. 取到新版就写回缓存，下次打开即新版；
 *   3. VERSION 变化时 activate 清掉所有 zjh- 旧缓存。
 * 更新确认（v6.9.6）：安装完成不自动 skipWaiting——新版先停在 waiting，
 * 由页面顶部「刷新更新」细条在玩家点击后 postMessage({ type:'SKIP_WAITING' })
 * 才接管并刷新，避免对局中途被强刷。首次安装（无旧 SW）照常直接生效。
 * 缓存只有四个同源文件（app shell）：./ 与 ./index.html 是同一份游戏、
 * manifest 与 icon 只供安装到主屏幕使用。跨域请求（PeerJS 信令走 WebSocket，
 * 不经过 fetch）一律不拦、不缓存。
 *
 * 改版时只改 VERSION 一处，与 index.html / README / CHANGELOG 同一版本号。
 */
const VERSION = 'v7.4.3';
const CACHE = 'zjh-' + VERSION;
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-180-v3.png', './icon-192-v3.png', './icon-512-v3.png', './icon-maskable-512-v3.png'];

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
