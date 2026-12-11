const CACHE_NAME = 'ipad-notes-studio-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './sql_ipad_notes.html',
  './notes-manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const requestUrl = new URL(request.url);
      const refreshRequest = requestUrl.searchParams.has('refresh');
      const fallbackUrl = new URL(request.url);
      fallbackUrl.search = '';
      const cacheKey = refreshRequest ? fallbackUrl.href : request;
      if (!refreshRequest) {
        const cached = await caches.match(cacheKey);
        if (cached) return cached;
      }

      try {
        const response = await fetch(request);
        if (response.ok) {
          const copy = response.clone();
          await caches.open(CACHE_NAME).then(cache => cache.put(cacheKey, copy));
        }
        return response;
      } catch {
        const stale = await caches.match(cacheKey);
        if (stale) return stale;
        if (request.mode === 'navigate') return caches.match('./index.html');
        return new Response('Offline and this resource is not cached.', {
          status: 503,
          statusText: 'Offline',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })()
  );
});
