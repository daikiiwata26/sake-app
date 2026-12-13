// SAKE DIPLOMA 学習アプリ Service Worker
// アプリ本体とスプレッドシートの CSV はネット優先（オフライン時はキャッシュ）、CDN はキャッシュ優先
const CACHE = 'sake-app-v3';
const APP_SHELL = ['./', './index.html', './tailwind.css', './manifest.json', './icon.svg', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // アプリ本体とスプレッドシートのデータ：ネット優先（更新がすぐ反映される）
  if (url.origin === self.location.origin || url.hostname.endsWith('google.com') || url.hostname.endsWith('googleusercontent.com')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // CDN（PapaParse）：キャッシュを返しつつ裏で更新
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
