const CACHE_NAME = 'bomboane-bloc-v32';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './ghicitori.json',
  './icons/logo.svg',
  './icons/castel-puzzle.svg',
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

// Only activate the new Service Worker when the player explicitly clicks "Acceptă și Actualizează"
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

  // Never cache version.json so players always detect new updates live
  if (url.pathname.endsWith('/version.json')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  // Network-first for ghicitori.json so new campaign levels show up right away
  if (url.pathname.endsWith('/ghicitori.json')) {
    event.respondWith(
      fetch(request)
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

  // Cache-first for app shell & assets so players who reject an update stay on their current version
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
