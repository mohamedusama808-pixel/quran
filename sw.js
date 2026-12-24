/* مصحف service worker — offline first */
const V = 'mushaf-v21';
const CORE = [
  './', 'index.html', 'app.css', 'app.js', 'manifest.webmanifest', 'licences.html',
  'data/quran.js', 'data/pages.js', 'data/topics.js',
  'fonts/OldMadina-Regular.woff2', 'fonts/OldMadina-OFL.txt', 'fonts/AmiriQuran-Regular.ttf',
  'fonts/ScheherazadeNew-Regular.ttf', 'fonts/ScheherazadeNew-OFL.txt',
  'fonts/ScheherazadeNew-Regular.woff2', 'fonts/AmiriQuran-Regular.woff2', 'icons/icon-192.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
/* A new worker means a new build. After it takes over, tell every open page which version
   is now live so the page can reload itself once and land on the new files instead of the
   ones the previous worker is still serving from its cache. The page owns the reload, so it
   can refuse while a sheet or the tafsir card is open and wait for a quiet moment. */
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .then(cs => cs.forEach(c => { try { c.postMessage({ type: 'sw-activated', v: V }); } catch (err) {} }))
  );
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  /* tafsir ayat come from the Quranpedia API: cache-first, so an ayah read once
     stays readable offline; everything else stays same-origin only */
  if (url.hostname === 'api.quranpedia.net') {
    e.respondWith(caches.open('tafsir-v1').then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && res.ok) c.put(req, res.clone()).catch(() => {});
      return res;
    }))));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(V).then(c => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match('index.html')))
  );
});
