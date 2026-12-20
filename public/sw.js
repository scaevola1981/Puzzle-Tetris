const CACHE_NAME = 'bomboane-bloc-v53';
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
  './audio/muzica_candy.mp3',
  './audio/muzica_cristal.mp3',
  './audio/muzica_chill.mp3',
  './audio/spargere-o-linie-V2.wav',
  './audio/sunet-spargere-doua-linii.wav',
  './audio/trecere-nivel-urmator.wav',
  './audio/ratare-cerinte-nivel.wav',
  './audio/voce/linie_1.mp3',
  './audio/voce/linie_2.mp3',
  './audio/voce/linie_3.mp3',
  './audio/voce/linie_4.mp3',
  './audio/voce/explozie_culoare.mp3',
  './audio/voce/tabla_curata.mp3',
  './audio/voce/dulce.mp3',
  './audio/voce/delicios.mp3',
  './audio/voce/divin.mp3',
  './audio/voce/fantastic.mp3',
  './audio/voce/amestecare.mp3',
  './audio/voce/victorie_normal.mp3',
  './audio/voce/victorie_perfect.mp3',
  './audio/voce/victorie_1v1.mp3',
  './audio/voce/presiune_mutari.mp3',
  './audio/voce/final_mutari.mp3',
  './audio/voce/capcana_trimisa.mp3',
  './audio/voce/capcana_primita.mp3',
  './audio/voce/funny_1.mp3',
  './audio/voce/funny_2.mp3',
  './audio/voce/funny_3.mp3',
  './audio/voce/funny_4.mp3',
  './audio/voce/funny_victorie.mp3',
  './audio/voce/funny_presiune.mp3',
  './audio/voce/funny_gameover.mp3',
  './audio/voce/funny_shuffle.mp3',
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
