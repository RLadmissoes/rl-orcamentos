/* RL Orçamentos — service worker: guarda o APLICATIVO para uso offline.
   Os DADOS ficam no IndexedDB e nunca são tocados aqui. */
const VERSION = 'rl-orc-1.0.12';
const FILES = ['./', 'index.html', 'acesso.js', 'auth.js', 'app.css', 'engine.js', 'match.js', 'search.js', 'verify.js', 'rules.js', 'app2.js', 'app3.js', 'app4.js', 'xlsx.js', 'importers.js', 'store.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('rl-orc-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (new URL(e.request.url).pathname.endsWith('/acesso.js')) { /* lista de acesso: sempre a mais nova da internet; sem internet, a guardada */
    const live = new URL(e.request.url).searchParams.has('t'); /* conferência do login: sem internet tem que falhar (não usar a cópia guardada) */
    e.respondWith(fetch(e.request, { cache: 'no-store' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(ca => ca.put('acesso.js', c)); } return r; }).catch(err => { if (live) throw err; return caches.match('acesso.js', { ignoreSearch: true }); }));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() => caches.match('index.html'))));
});
