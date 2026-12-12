const CACHE_NAME = 'portal-digital-ppds-v3';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './logo.svg',
  './icon-192.png',
  './icon-512.png'
];
const OPTIONAL_ASSETS = [
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://cdn.jsdelivr.net/npm/chart.js'
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then(async c => {
      await Promise.allSettled(CORE_ASSETS.map(url => c.add(url)));
      Promise.allSettled(OPTIONAL_ASSETS.map(url => c.add(url)));
    })
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(ks =>
      Promise.all(ks.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  const url = new URL(e.request.url);
  if (url.hostname.includes('script.google.com') || url.hostname.includes('tile.openstreetmap.org')) return;

  const isSameOrigin = url.origin === self.location.origin;
  const isTrustedCdn = url.hostname === 'unpkg.com' || url.hostname === 'cdn.jsdelivr.net';
  if (!isSameOrigin && !isTrustedCdn) return;

  if (e.request.mode === 'navigate') {
    e.respondWith(
      caches.match('./index.html').then(cached => {
        const net = fetch(e.request).then(res => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(c => c.put('./index.html', clone));
          }
          return res;
        }).catch(() => cached);
        return cached || net;
      })
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) {
        if (isTrustedCdn) {
          fetch(e.request).then(res => {
            if (res && res.ok) {
              caches.open(CACHE_NAME).then(c => c.put(e.request, res.clone()));
            }
          }).catch(() => {});
        }
        return cached;
      }

      return fetch(e.request).then(res => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
        }
        return res;
      });
    })
  );
});

self.addEventListener('message', e => {
  if (e.data?.type === 'NOTIFY') {
    self.registration.showNotification(e.data.title || 'Pengingat PPDS', {
      body: e.data.body || '',
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      tag: e.data.tag || 'ppds-reminder'
    });
  }
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
      for (const c of cs) if ('focus' in c) return c.focus();
      if (clients.openWindow) return clients.openWindow('./');
    })
  );
});