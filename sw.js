// Service worker: app abre offline; código novo entra na próxima abertura.
const CACHE = 'nb-v2.0.2';
const ARQS = ['./', 'index.html', 'css/app.css', 'manifest.json', 'js/app.js', 'js/config.js', 'js/util.js', 'js/store.js', 'js/rules.js', 'js/google.js', 'js/ui.js', 'js/parse-whatsapp.js',
  'js/modules/comum.js', 'js/modules/hoje.js', 'js/modules/agenda.js', 'js/modules/lote.js', 'js/modules/planner.js', 'js/modules/viagens.js', 'js/modules/viagem.js', 'js/modules/dinheiro.js', 'js/fin/bridge.js', 'financas/index.html', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQS))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Rede primeiro (pega atualização), cache se estiver offline
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(cc => cc.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
