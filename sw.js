// Guarda os arquivos do app para abrir mais rápido. Os dados sempre vêm da planilha.
// Também recebe arquivos compartilhados de outros apps (WhatsApp, banco) pelo menu "Compartilhar".
const CACHE = 'mordomo-fiel-v10';
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== 'mf-compartilhado').map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method === 'POST' && u.pathname.endsWith('/compartilhar')) {
    e.respondWith((async () => {
      try {
        const fd = await e.request.formData();
        const arqs = fd.getAll('arquivos').filter((f) => f && typeof f !== 'string');
        const cache = await caches.open('mf-compartilhado');
        for (const k of await cache.keys()) await cache.delete(k);
        let i = 0;
        for (const f of arqs) await cache.put(new Request('./compartilhado/' + (i++)), new Response(f, {headers: {'Content-Type': f.type || 'application/octet-stream', 'X-Nome': encodeURIComponent(f.name || 'arquivo')}}));
      } catch (err) {}
      return Response.redirect(new URL('./?compartilhado=1', self.registration.scope).href, 303);
    })());
    return;
  }
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((ca) => ca.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
