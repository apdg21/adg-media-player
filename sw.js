/* ADG Media Player — app-shell service worker.
   Only same-origin shell assets are cached; media streams and APIs always
   go straight to the network so live content never comes from cache. */
const CACHE = 'adg-shell-v2';
// The deployed app lives at the site root ("/"), not at a file path.
const SHELL = [
  './',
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
    // Network-first so a new build is picked up, app shell as offline fallback.
    // Older installs still launch /adg-media-player.html (a 404 on the deployed
    // worker) — those get the cached shell too, so the app recovers on next open.
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put('./', copy));
          return res;
        }
        const hit = await caches.match('./');
        return hit || res;
      } catch (err) {
        const hit = await caches.match('./');
        return hit || Response.error();
      }
    })());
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
