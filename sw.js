// Garde l'application sur l'appareil pour qu'elle s'ouvre sans connexion, et télécharge une nouvelle version quand la page le demande.
const CACHE = 'balmon-app-1', FICHIERS = ["./", "index.html", "config.js", "firebase-app-compat.js", "firebase-auth-compat.js", "firebase-firestore-compat.js", "manifest.webmanifest", "icone-192-v2.png", "icone-512-v2.png"];
const frais = u => fetch(new Request(u, { cache: 'reload' }));
const CHEMINS = FICHIERS.map(f => new URL(f, self.registration.scope).pathname);
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.all(FICHIERS.map(u => frais(u).then(r => { if (!r.ok) throw new Error(u); return c.put(u, r); }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !CHEMINS.includes(u.pathname)) return; // seuls les fichiers de l'application sont servis depuis l'appareil : Firebase et version.json passent toujours par le réseau
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
self.addEventListener('message', e => {
  const d = e.data || {}; if (d.type !== 'maj') return;
  e.waitUntil((async () => {
    try {
      const page = await frais('index.html'); if (!page.ok) throw new Error('page');
      const texte = await page.clone().text(); if (d.v && texte.indexOf('BALMON_VERSION = "' + d.v + '"') < 0) { e.source.postMessage('maj-tot'); return; } // l'hébergeur sert encore l'ancienne page
      const autres = await Promise.all(FICHIERS.filter(u => u !== './' && u !== 'index.html').map(u => frais(u).then(r => { if (!r.ok) throw new Error(u); return [u, r]; })));
      const c = await caches.open(CACHE); await c.put('index.html', page.clone()); await c.put('./', page); for (const [u, r] of autres) await c.put(u, r);
      e.source.postMessage('maj-ok');
    } catch (x) { e.source.postMessage('maj-ko ' + ((x && x.message) || '')); }
  })());
});
