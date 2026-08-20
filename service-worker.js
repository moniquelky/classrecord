const CACHE = 'sports-tracker-v1';
const SHELL = [
  './',
  './index.html',
  './css/styles.css',
  './js/icons.js',
  './js/db.js',
  './js/app.js',
  './js/config.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

// App shell: cache-first. Supabase API calls: always network (never cached),
// so data is never served stale.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // let Supabase/CDN calls pass straight through
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});
