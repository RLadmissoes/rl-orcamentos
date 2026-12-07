/* RL Orçamentos — service worker: guarda o APLICATIVO para uso offline.
   Os DADOS ficam no IndexedDB e nunca são tocados aqui. */
const VERSION = 'rl-orc-1.0.5';
const FILES = ['./', 'index.html', 'app.css', 'engine.js', 'match.js', 'search.js', 'verify.js', 'rules.js', 'app2.js', 'app3.js', 'xlsx.js', 'importers.js', 'store.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('rl-orc-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() => caches.match('index.html'))));
});
