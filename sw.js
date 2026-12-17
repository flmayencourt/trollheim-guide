const CACHE_NAME = 'trollheim-guide-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/logo.png',
  './css/styles.css',
  './js/app.js',
  './js/db.js',
  './js/gemini.js',
  './js/utils.js',
  './js/ui/chat.js',
  './js/ui/map.js',
  './js/ui/craft.js',
  './js/ui/patches.js',
  './js/ui/settings.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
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
  if (event.request.method !== 'GET') return;
  if (event.request.url.includes('generativelanguage.googleapis.com')) return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
