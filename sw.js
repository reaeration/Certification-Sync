// CertSync PWA Service Worker (Network-First HTML Auto-Update + Offline Cache Fallback)
const CACHE_NAME = 'certsync-pwa-v1';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './Certification-Sync.html',
  './manifest.json',
  './icon-180.png',
  './icon-192.png',
  './icon-192-maskable.png',
  './icon-512.png',
  './icon-512-maskable.png'
];

self.addEventListener('install', function (event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_ASSETS).catch(function () {});
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (k) {
          if (k !== CACHE_NAME) return caches.delete(k);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const isHtmlNav = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');

  if (isHtmlNav) {
    // Network-First for HTML so GitHub Pages updates reflect immediately without reinstalling!
    event.respondWith(
      fetch(req).then(function (networkRes) {
        const clone = networkRes.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(req, clone); });
        return networkRes;
      }).catch(function () {
        return caches.match(req).then(function (cached) {
          return cached || caches.match('./index.html');
        });
      })
    );
    return;
  }

  // Stale-While-Revalidate for icons, manifest, and CDN scripts
  event.respondWith(
    caches.match(req).then(function (cached) {
      const fetched = fetch(req).then(function (networkRes) {
        if (networkRes && networkRes.status === 200) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, clone); });
        }
        return networkRes;
      }).catch(function () {
        return cached;
      });
      return cached || fetched;
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (var i = 0; i < clientList.length; i++) {
        var client = clientList[i];
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});
