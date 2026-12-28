# João Bosco: A Aventura Canina

Jogo de plataforma 3D em HTML, JavaScript e three.js: 30 fases em 6 mundos, 5 chefões que liberam poderes, fusão com o Zum e modo contra o relógio. É um PWA: instala no celular ou no computador e funciona sem internet depois da primeira abertura.

## Colocar no ar (GitHub Pages)

1. Abra **Settings > Pages** neste repositório.
2. Em **Source**, escolha **Deploy from a branch**.
3. Em **Branch**, escolha **main** e **/ (root)** e salve.

O jogo fica em https://viniciusliniker1-spec.github.io/crash-bosco/

## Rodar no computador

```
python3 -m http.server 8000
```

Abra http://localhost:8000. Abrir o `index.html` direto do disco não funciona.

## Mudou algum arquivo?

Rode `node ferramentas/gerar-sw.mjs` antes do commit. Isso atualiza o `sw.js`, e quem já instalou recebe a versão nova.

## Pastas

| Caminho | O que tem |
| --- | --- |
| `js/game.js` | laço principal, física, câmera, regras e menus |
| `js/levels.js` | peças e roteiro das fases, mundos e poderes |
| `js/themes.js` | céu, luz, chão, inimigos e perigos de cada ambiente |
| `js/build.js`, `js/deco.js` | construção do cenário, céu e vegetação |
| `js/chars.js`, `js/foes.js`, `js/boss.js` | João, inimigos e chefões |
| `js/deaths.js`, `js/fx.js` | animações de morte, partículas, perigos e veículos |
| `js/audio.js`, `js/tex.js`, `js/util.js` | som, texturas e utilidades |
| `js/pwa.js`, `sw.js`, `manifest.webmanifest` | instalação e uso sem internet |
| `assets/`, `vendor/` | imagens, sons, fontes e three.js |

## Créditos

- three.js 0.180 (MIT)
- Fontes Lilita One e Nunito (SIL Open Font License)
- Efeitos sonoros: SFX Kit by Wyzowl (CC0)
