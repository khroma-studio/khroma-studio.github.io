// Guarda os ficheiros da app para abrir depressa; os dados vêm sempre do servidor.
const CACHE = 'andy-zanotty-v83';
const FILES = ['./', 'index.html', 'style.css', 'common.js', 'i18n.js', 'i18n-es.js', 'config.js', 'manifest.webmanifest', 'estudio.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'logo/khroma-branco.png', 'logo/khroma-preto.png', 'logo/carimbo.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Supabase, fontes: sempre da rede
  // rede primeiro (para receber atualizações), cache se estiver sem internet
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
