// Keeps the site itself for use without a connection. The texts are kept by js/api.js.
const V = 'site-d705bf5be8', FILES = ['/', '/css/style.css', '/js/app.js', '/js/api.js', '/js/duas.js', '/js/nav.js', '/js/pick.js', '/js/player.js', '/js/privacy.js', '/js/surahs.js', '/js/text.js', '/fonts/hafs.woff2', '/fonts/literata.woff2', '/fonts/literata-ext.woff2', '/fonts/albert.woff2', '/fonts/nastaliq.woff2', '/icons/icon.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('site-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (u.origin !== location.origin || e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') return e.respondWith(fetch(e.request).catch(() => caches.match('/')));
  const kept = () => caches.match(e.request, { ignoreSearch: true });
  if (/^\/(css|js)\//.test(u.pathname)) return e.respondWith(fetch(e.request, { cache: 'no-cache' }).catch(kept)); // newest version first
  e.respondWith(kept().then(r => r || fetch(e.request)));
});
