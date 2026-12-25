const CACHE_NAME = 'krikbuzz-pwa-v1';
const STATIC_ASSETS = [
  '/',
  '/match/demo',
  '/manifest.json',
  '/images/krikBuzzIcon.png',
  '/images/cricket-stadium-bg.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => { })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Network-first with cache fallback for pages, static assets, and match/balls GETs
  const isCacheableApi =
    url.pathname.startsWith('/api/matches') && !url.pathname.includes('/chat');
  const isSameOrigin = url.origin === self.location.origin;

  if (!isSameOrigin && !isCacheableApi) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => { });
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          return caches.match('/match/demo') || caches.match('/');
        }
        return new Response(
          JSON.stringify({ error: { code: 'OFFLINE', message: 'Offline' } }),
          { status: 503, headers: { 'Content-Type': 'application/json' } }
        );
      })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      if (clients.length > 0) {
        return clients[0].focus();
      }
      return self.clients.openWindow('/match/demo');
    })
  );
});
