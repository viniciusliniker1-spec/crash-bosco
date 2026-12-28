// Instalação, uso sem internet, atualização e tela sempre acesa.
{
  const $ = i => document.getElementById(i); let convite = null, reg = null, jogou = false, recarregou = false;
  const instalado = () => matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const aviso = (t, p) => { const e = $('pwa'); e.querySelector('h2').textContent = t; e.querySelector('p').textContent = p; e.hidden = false; e.querySelector('button').onclick = () => e.hidden = true; };
  // botão Instalar na tela inicial
  function botao() {
    const m = $('tbtn'); $('binst')?.remove(); if (!m?.children.length || instalado() || !(convite || ios)) return; const b = document.createElement('button'); b.id = 'binst'; b.textContent = 'Instalar'; b.className = 'b2'; m.append(b);
    b.onclick = async () => { if (convite) { convite.prompt(); await convite.userChoice; convite = null; botao(); } else aviso('Instalar no iPhone', 'No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início.'); };
  }
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; botao(); }); addEventListener('appinstalled', () => { convite = null; botao(); navigator.storage?.persist?.().catch(() => { }); });
  // versão nova: só troca na tela inicial, nunca no meio de uma fase
  const trocar = () => { if (reg?.waiting && (!jogou || window.G?.st === 'title')) reg.waiting.postMessage('ativar'); };
  addEventListener('bosco:inicio', () => { botao(); trocar(); });
  document.addEventListener('click', e => { if (e.target.closest?.('#tbtn button:not(#binst)')) jogou = true; }, true);
  if ('serviceWorker' in navigator) {
    const tinha = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha && !recarregou) { recarregou = true; location.reload(); } });
    addEventListener('load', async () => { try { reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); const olha = w => w?.addEventListener('statechange', () => w.state === 'installed' && trocar()); olha(reg.installing); reg.addEventListener('updatefound', () => olha(reg.installing)); trocar(); reg.update().catch(() => { }); document.addEventListener('visibilitychange', () => document.hidden || reg.update().catch(() => { })); } catch (e) { console.warn('Sem modo offline:', e); } });
  }
  // não deixa a tela apagar durante o jogo
  let trava = null; const acende = async () => { if (document.hidden || trava) return; try { trava = await navigator.wakeLock?.request('screen'); trava?.addEventListener('release', () => trava = null); } catch { trava = null; } }; addEventListener('pointerdown', acende); addEventListener('keydown', acende); document.addEventListener('visibilitychange', acende);
}
