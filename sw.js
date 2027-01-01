// Offline shell. Bump VERSION on every release so phones pick up the new files.
const VERSION = 'upsc-2027-01-01c';
const SHELL = ['./', 'index.html', 'styles.css', 'manifest.webmanifest',
  'js/app.js', 'js/store.js', 'js/plan.js', 'js/elo.js', 'js/questions.js',
  'data/questions.json', 'data/analysis.json', 'data/syllabus.json', 'data/pyq-polity.json', 'config.js',
  'icons/navy-192.png', 'icons/navy-512.png', 'icons/navy-apple-touch.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;   // the Google Sheet sync goes straight to the network
  const fresh = /\/data\/|config\.js$/.test(url.pathname);
  if (fresh) {   // network first: questions and config change
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res; })
      .catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  // stale-while-revalidate: instant start, updates next launch
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => {
    const net = fetch(req.url, { cache: 'no-cache' }).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; }).catch(() => hit);
    return hit || net;
  }));
});
