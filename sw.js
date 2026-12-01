// Offline support. The page and libraries: network first (so updates show at once), cached copy when offline.
// Big files that never change (Earth images, star data, Stellarium engine): cache first.
// Live data (/api/*, weather): always the network, never cached here.
const CACHE = 'gvmg-public-v2';
const STATIC = /\/(assets|swe|icons)\//;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET') return;
  if (u.origin === location.origin && u.pathname !== '/' && !u.pathname.startsWith('/lp/') && !u.pathname.startsWith('/icons/')) return;
  if (u.hostname.endsWith('open-meteo.com')) return;
  const sameOrigin = u.origin === location.origin, cdn = u.hostname === 'cdn.jsdelivr.net';
  if (!sameOrigin && !cdn) return;
  if ((sameOrigin && STATIC.test(u.pathname)) || cdn) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req); if (hit) return hit;
      const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r;
    }));
    return;
  }
  e.respondWith(fetch(req).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return r;
  }).catch(() => caches.match(req).then(h => h || caches.match('./'))));
});
