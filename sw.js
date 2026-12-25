// Guarda os arquivos do app para abrir mais rápido. Os dados sempre vêm da planilha.
// Também recebe arquivos compartilhados de outros apps (WhatsApp, banco) pelo menu "Compartilhar".
const CACHE = 'mordomo-fiel-v24';
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== 'mf-compartilhado' && k !== 'mf-lembretes').map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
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
  e.respondWith(fetch(e.request, {cache: 'no-cache'}).then((r) => { const c = r.clone(); caches.open(CACHE).then((ca) => ca.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});

// Lembretes: o celular acorda o app de tempos em tempos; se alguma conta vence amanhã ou hoje, avisa (uma vez por dia).
async function avisarContas() {
  const c = await caches.open('mf-lembretes');
  const r = await c.match('./lembretes.json'); if (!r) return;
  const {contas} = await r.json();
  const pad = (n) => String(n).padStart(2, '0'); const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const h = new Date(); const hoje = iso(h); const am = new Date(h); am.setDate(h.getDate() + 1); const amanha = iso(am);
  const ja = await c.match('./avisado.txt'); if (ja && (await ja.text()) === hoje) return;
  const l = (contas || []).filter((x) => x.venc === hoje || x.venc === amanha || x.venc < hoje);
  if (!l.length) return;
  const brl = (v) => v.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
  const quando = (x) => (x.venc < hoje ? 'venceu' : x.venc === hoje ? 'vence hoje' : 'vence amanhã');
  const corpo = l.slice(0, 4).map((x) => x.credor + (x.valor ? ' · ' + brl(x.valor) : '') + ' · ' + quando(x)).join('\n') + (l.length > 4 ? '\n+ ' + (l.length - 4) + ' conta(s)' : '');
  await self.registration.showNotification(l.length === 1 ? 'Conta para pagar' : l.length + ' contas para pagar', {body: corpo, icon: 'img/icon-192.png', badge: 'img/icon-192.png', tag: 'mf-contas'});
  await c.put('./avisado.txt', new Response(hoje));
}
self.addEventListener('periodicsync', (e) => { if (e.tag === 'mf-contas') e.waitUntil(avisarContas().catch(() => {})); });
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then((cs) => { const c = cs.find((x) => 'focus' in x); return c ? c.focus() : self.clients.openWindow(self.registration.scope); }));
});
