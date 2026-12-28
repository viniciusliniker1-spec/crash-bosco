// Gerado por ferramentas/gerar-sw.mjs. Não edite à mão.
const VERSAO = 'bosco-9e957258182c';
const ARQUIVOS = [
 "./",
 "index.html",
 "manifest.webmanifest",
 "js/audio.js",
 "js/boss.js",
 "js/build.js",
 "js/chars.js",
 "js/deaths.js",
 "js/deco.js",
 "js/foes.js",
 "js/fx.js",
 "js/game.js",
 "js/levels.js",
 "js/pwa.js",
 "js/tex.js",
 "js/themes.js",
 "js/util.js",
 "vendor/three.core.min.js",
 "vendor/three.module.min.js",
 "assets/fontes/lilita-one-latin-400-normal.woff2",
 "assets/fontes/lilita-one-latin-ext-400-normal.woff2",
 "assets/fontes/nunito-latin-700-normal.woff2",
 "assets/fontes/nunito-latin-900-normal.woff2",
 "assets/icones/apple-touch-icon.png",
 "assets/icones/favicon-64.png",
 "assets/icones/icone-192.png",
 "assets/icones/icone-512.png",
 "assets/icones/icone-mascara-192.png",
 "assets/icones/icone-mascara-512.png",
 "assets/joao.jpg",
 "assets/logo.webp",
 "assets/sons.wav"
];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('bosco-') && n !== VERSAO).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'ativar') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSAO).then(async c => (e.request.mode === 'navigate' ? await c.match('./') : await c.match(e.request, { ignoreSearch: true })) || fetch(e.request)));
});
