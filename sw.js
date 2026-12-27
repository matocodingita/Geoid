const CACHE = 'geoid-beta-1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'stats.js', 'icon.svg', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (new URL(e.request.url).origin === location.origin)
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
