// Banla Service Worker — network-first cho tài nguyên cùng domain, cache làm dự phòng khi offline.
// Đổi CACHE mỗi khi muốn xoá sạch cache cũ trên máy khách.
const CACHE = 'banla-v8';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './script.js',
  './effects.css',
  './effects.js',
  './rooms.json'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(ASSETS.map((url) => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k.startsWith('banla-v') && k !== CACHE).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  // Chỉ lưu tài nguyên công khai cùng domain để dùng khi mất mạng.
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.includes('/api/')) return;
  if (/\/(?:admin|quan-tri)(?:\.html)?\/?$|\/banla-admin\.js$/i.test(url.pathname)) return;

  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE);
        const cached = await cache.match(req);
        if (cached) return cached;
        if (req.mode === 'navigate' && /^(?:\/Banla)?\/(?:index\.html)?$/i.test(url.pathname)) {
          const home = await cache.match('./index.html');
          if (home) return home;
        }
        return Response.error();
      })
  );
});
