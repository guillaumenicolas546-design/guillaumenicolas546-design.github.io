// Service worker : coquille de l'app, HTML en network-first (mises à jour immédiates), médias Drive en réseau d'abord.
const CACHE = 'histoires-v34';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon.svg',
  'choix.js',
  'avatars.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.indexOf("histoires-covers") !== 0).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Les blob: (covers/audio Drive en object URL) et data: ne passent JAMAIS par le cache : toujours réseau.
  if (url.protocol === 'blob:' || url.protocol === 'data:') return;
  // Les appels Google (Drive, OAuth) passent toujours par le réseau.
  if (url.origin.includes('googleapis.com') || url.origin.includes('google.com') || url.origin.includes('gstatic.com')) return;
  if (e.request.method !== 'GET') return;
  // version.txt sert à détecter une mise à jour : toujours réseau, jamais en cache.
  if (url.pathname.endsWith('version.txt')) return;
  // Navigations et HTML : réseau d'abord, cache en repli (hors-ligne).
  if (e.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    e.respondWith(
      fetch(e.request).then((res) => {
        if (res.ok && url.origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => caches.match(e.request).then((h) => h || caches.match('index.html')))
    );
    return;
  }
  // Le reste du même origine : cache-first, puis réseau.
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).then((res) => {
        if (res.ok && url.origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => caches.match('index.html'));
    })
  );
});
