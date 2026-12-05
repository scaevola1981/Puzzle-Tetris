const CACHE_NAME = 'bomboane-bloc-v27';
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
  './audio/sunet-spargere-1-linie.wav',
  './audio/sunet-spargere-doua-linii.wav',
  './audio/trecere-nivel-urmator.wav',
  './audio/ratare-cerinte-nivel.wav',
  './audio/voce/Combo_mutare.mp3.m4a',
  './audio/voce/nivel_nou.mp3.m4a',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).then(() => self.skipWaiting())
  );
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

  // Network-first for HTML navigations and ghicitori.json so updates appear immediately on iOS PWA
  const isHtmlOrRiddles =
    request.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('/ghicitori.json');

  if (isHtmlOrRiddles) {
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

  // Cache-first with background update for hashed JS/CSS/icons/audio assets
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
