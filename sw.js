/* ADG Media Player — app-shell service worker.
   Only same-origin shell assets are cached; media streams and APIs always
   go straight to the network so live content never comes from cache. */
const CACHE = 'adg-shell-v1';
const SHELL = [
  './adg-media-player.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never touch CDNs/streams/APIs

  if (req.mode === 'navigate') {
    // Network-first so a new build is picked up, cached shell as offline fallback.
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put('./adg-media-player.html', copy));
          return res;
        })
        .catch(() => caches.match('./adg-media-player.html'))
    );
    return;
  }

  if (/\.(png|webmanifest)$/.test(url.pathname)) {
    // Cache-first for static shell assets.
    event.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(cache => cache.put(req, copy));
        return res;
      }))
    );
  }
});
