// Botão "Instalar": coloca o app na tela inicial do celular ou do computador.
(function () {
  let pedido = null;
  const botoes = () => document.querySelectorAll('.fz-instalar');
  const instalado = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedido = e; botoes().forEach((b) => { b.hidden = false; }); });
  window.addEventListener('appinstalled', () => { pedido = null; botoes().forEach((b) => { b.hidden = true; }); });
  botoes().forEach((b) => b.addEventListener('click', async () => { if (!pedido) return; pedido.prompt(); await pedido.userChoice; pedido = null; botoes().forEach((x) => { x.hidden = true; }); }));
  if (!instalado && /iphone|ipad|ipod/i.test(navigator.userAgent)) document.querySelectorAll('.fz-ios').forEach((e) => { e.hidden = false; });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
