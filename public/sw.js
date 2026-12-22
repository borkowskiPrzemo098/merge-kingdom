// Najpierw sieć dla strony (świeża wersja), najpierw pamięć dla plików z hashem i grafik.
const C = 'merge-kingdom-__BUILD__';
const PRE = __FILES__;
self.addEventListener('install', (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(PRE)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('merge-kingdom-') && n !== C).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.match('./index.html'))); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((r) => r || fetch(e.request)));
});
