// Guarda os arquivos do app para abrir rápido. Os dados sempre vêm da planilha (online).
// Ao publicar uma versão nova, aumente o número abaixo.
var VERSAO = 'agenda045-v2';
var ARQUIVOS = ['./', 'index.html', 'css/style.css', 'js/config.js', 'js/core.js', 'js/api.js', 'js/app.js',
  'manifest.webmanifest', 'icons/logo.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) { return c.addAll(ARQUIVOS); }));
  self.skipWaiting();
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSAO; }).map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});
// Rede primeiro (sempre pega a versão mais nova); cache só se estiver sem internet.
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    var copia = r.clone();
    caches.open(VERSAO).then(function (c) { c.put(e.request, copia); });
    return r;
  }).catch(function () { return caches.match(e.request); }));
});
