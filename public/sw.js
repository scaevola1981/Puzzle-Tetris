const CACHE_NAME = 'bomboane-bloc-v44';
const STATIC_ASSETS = [
  './manifest.json',
  './ghicitori.json',
  './icons/logo.svg',
  './icons/castel-puzzle.svg',
  './icons/palat-cristale-puzzle.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './audio/muzica.mp3',
  './audio/spargere-o-linie-V2.wav',
  './audio/sunet-spargere-doua-linii.wav',
  './audio/trecere-nivel-urmator.wav',
  './audio/ratare-cerinte-nivel.wav',
  './audio/voce/Combo_mutare.mp3.m4a',
  './audio/voce/nivel_nou.mp3.m4a',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache version.json so update checks are always live
  if (url.pathname.endsWith('/version.json')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  // Network-first (no-cache) for HTML navigations & ghicitori.json so index.html NEVER points to a deleted 404 JS hash!
  const isHtmlOrRiddles =
    request.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('/ghicitori.json');

  if (isHtmlOrRiddles) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Cache-first for immutable hashed JS/CSS & static media assets
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      });
    })
  );
});
