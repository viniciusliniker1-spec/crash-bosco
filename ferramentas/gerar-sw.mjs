// Gera sw.js com a lista de arquivos e uma versão calculada pelo conteúdo.
// Rode depois de mudar qualquer arquivo do jogo: node ferramentas/gerar-sw.mjs
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..'), lista = d => readdirSync(join(raiz, d)).sort().flatMap(f => { const p = d + '/' + f; return statSync(join(raiz, p)).isDirectory() ? lista(p) : /LICENSE/.test(f) ? [] : [p]; });
const arq = ['index.html', 'manifest.webmanifest', ...['js', 'vendor', 'assets'].flatMap(lista)], h = createHash('sha256'); for (const a of arq) h.update(a).update(readFileSync(join(raiz, a)));
const sw = `// Gerado por ferramentas/gerar-sw.mjs. Não edite à mão.
const VERSAO = 'bosco-${h.digest('hex').slice(0, 12)}';
const ARQUIVOS = ${JSON.stringify(['./', ...arq], null, 1)};
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('bosco-') && n !== VERSAO).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'ativar') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSAO).then(async c => (e.request.mode === 'navigate' ? await c.match('./') : await c.match(e.request, { ignoreSearch: true })) || fetch(e.request)));
});
`;
writeFileSync(join(raiz, 'sw.js'), sw); console.log(arq.length + ' arquivos,', sw.match(/bosco-\w+/)[0]);
