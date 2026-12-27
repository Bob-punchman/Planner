const VERSIE = 'planner-v4';
const BESTANDEN = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  // zonder no-cache kan hier een versie van 10 minuten oud in komen
  e.waitUntil(caches.open(VERSIE).then(c => c.addAll(BESTANDEN.map(b => new Request(b, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSIE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function bewaarPagina(r) {
  const c = await caches.open(VERSIE);
  await Promise.all([c.put('./', r.clone()), c.put('index.html', r.clone())]);
}
async function kijkOfNieuw(bewaard) {
  try {
    const r = await fetch('index.html', { cache: 'no-cache', credentials: 'same-origin' });
    if (!r.ok) return;
    const [oud, nieuw] = await Promise.all([bewaard.text(), r.clone().text()]);
    if (oud === nieuw) return;
    await bewaarPagina(r);
    (await self.clients.matchAll({ type: 'window' })).forEach(c => c.postMessage({ planner: 'nieuwe-versie' }));
  } catch (err) {  }
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(caches.match('index.html', { cacheName: VERSIE }).then(bewaard => {
      if (!bewaard) return fetch(e.request);
      e.waitUntil(kijkOfNieuw(bewaard.clone()));
      return bewaard;
    }));
    return;
  }
  e.respondWith(fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }).then(async r => {
    if (r.ok) {
      if (url.pathname.endsWith('/index.html')) await bewaarPagina(r); else (await caches.open(VERSIE)).put(e.request, r.clone());
    }
    return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
