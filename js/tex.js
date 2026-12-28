// Texturas pintadas por código (tons de cinza, coloridas depois por cada mundo).
import * as THREE from 'three';
import { clamp, sstep, rng, lerp } from './util.js';
const S = 256;
function pnoise(seed) { // ruído periódico
  const r = rng(seed), g = new Float32Array(65536); for (let i = 0; i < 65536; i++) g[i] = r();
  return (x, y, p) => { x *= p; y *= p; let i = Math.floor(x), j = Math.floor(y); x -= i; y -= j; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); const m = a => ((a % p) + p) % p; const q = (a, b) => g[(m(a) + m(b) * 256 + p * 13) & 65535]; return lerp(lerp(q(i, j), q(i + 1, j), x), lerp(q(i, j + 1), q(i + 1, j + 1), x), y); };
}
function voro(seed, n) { // voronoi periódico: devolve [d1, d2, id]
  const r = rng(seed), P = []; for (let i = 0; i < n * n; i++) P.push([r(), r(), r()]);
  return (x, y) => { x *= n; y *= n; const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9, id = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const p = P[((i + u + n) % n) + ((j + v + n) % n) * n]; const d = Math.hypot(i + u + .15 + p[0] * .7 - x, j + v + .15 + p[1] * .7 - y); if (d < a) { b = a; a = d; id = p[2]; } else if (d < b) b = d; } return [a, b, id]; };
}
function make(fn, aniso) {
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = fn(x / S, y / S), o = (x + y * S) * 4; const a = Array.isArray(v) ? v : [v, v, v]; for (let c = 0; c < 3; c++) d[o + c] = clamp(a[c]) * 255; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
export function makeTextures(aniso = 4) {
  const n = pnoise(5), n2 = pnoise(9), v6 = voro(3, 6), v4 = voro(8, 4), v9 = voro(4, 9), T = {};
  const fbm = (x, y, p) => n(x, y, p) * .5 + n2(x, y, p * 2) * .28 + n(x, y, p * 4) * .22;
  T.grass = make((x, y) => { // pinceladas curtas de grama
    const w = fbm(x, y, 6); let b = 0; const s = n(x + w * .04, y, 48) * .6 + n2(x, y, 96) * .4; const st = n(x + n2(x, y, 8) * .03, y * .25 + .1, 64); b = .5 + (w - .5) * .5 + (s - .5) * .32 + (st - .5) * .3; return b; }, aniso);
  T.rock = make((x, y) => { // blocos facetados com rachaduras
    const wx = x + (n(x, y, 6) - .5) * .09, wy = y + (n2(x, y, 6) - .5) * .09; const a = v4(((wx % 1) + 1) % 1, ((wy % 1) + 1) % 1), c = v9(((wx % 1) + 1) % 1, ((wy % 1) + 1) % 1);
    const cr = sstep(.0, .16, a[1] - a[0]), c2 = sstep(0, .13, c[1] - c[0]); return (.38 + a[2] * .26 + (fbm(x, y, 8) - .5) * .38 + c[2] * .1 - a[0] * .1) * (.5 + .5 * cr) * (.8 + .2 * c2) + .1; }, aniso);
  T.path = make((x, y) => { const wx = ((x + (n(x, y, 5) - .5) * .05) % 1 + 1) % 1, wy = ((y + (n2(x, y, 5) - .5) * .05) % 1 + 1) % 1; const a = v6(wx, wy), e = a[1] - a[0]; const cr = sstep(.03, .2, e); return (.5 + a[2] * .28 + (fbm(x, y, 12) - .5) * .3 + sstep(.2, .5, e) * .1) * (.42 + .58 * cr); }, aniso);
  T.brick = make((x, y) => { const R = 6, C = 4; let j = Math.floor(y * R), u = x * C + (j % 2) * .5, i = Math.floor(u); const fx = u - i, fy = y * R - j; const id = Math.abs(Math.sin((i % C) * 12.9 + j * 78.2) * 43758.5) % 1; const w = (fbm(x, y, 10) - .5); const ex = Math.min(fx, 1 - fx) * 1.5, ey = Math.min(fy, 1 - fy); const m = sstep(.03, .14, Math.min(ex, ey) + w * .1); const lit = (fy > .72 ? .1 : 0) * m; return (.55 + id * .22 + w * .42 + lit) * (.45 + .55 * m); }, aniso);
  T.roof = make((x, y) => { const R = 6, C = 6; const j = Math.floor(y * R), u = x * C + (j % 2) * .5, i = Math.floor(u); const fx = u - i - .5, fy = y * R - j; const id = Math.abs(Math.sin((i % C) * 45.9 + j * 18.2) * 4758.5) % 1; const c = fy - (.1 + fx * fx * 1.1); const e = sstep(0, .14, c); return (.45 + id * .25 + (1 - fy) * .25 + (fbm(x, y, 9) - .5) * .25) * (.42 + .58 * e); }, aniso);
  T.wood = make((x, y) => { const C = 4, i = Math.floor(x * C), fx = x * C - i; const id = Math.abs(Math.sin(i * 41.7) * 958.5) % 1; const g = n(x, y * .12 + id, 40) * .5 + n2(x, y * .25 + id, 80) * .3 + n(x, y, 7) * .2; return (.42 + id * .2 + (g - .5) * .7) * (.45 + .55 * sstep(.0, .1, Math.min(fx, 1 - fx))); }, aniso);
  T.plain = make((x, y) => .82 + (fbm(x, y, 8) - .5) * .35, aniso);
  T.noise = make((x, y) => [fbm(x, y, 4), fbm(y, x, 8), n(x, y, 32)], aniso);
  return T;
}
// Texturas extras do jogo
export function moreTextures(T, aniso = 4) {
  const n = pnoise(21), n2 = pnoise(22), v = voro(6, 5);
  T.metal = make((x, y) => { const R = 2, u = x * R % 1, w = y * R % 1, e = Math.min(u, 1 - u, w, 1 - w), b = Math.hypot(Math.abs(u - .5) - .38, Math.abs(w - .5) - .38); return (.6 + (n(x, y * .2, 40) - .5) * .12 + (n2(x, y, 6) - .5) * .2 + (e > .03 && e < .05 ? .14 : 0) + (b < .035 ? .25 : b < .05 ? -.2 : 0)) * (.35 + .65 * sstep(.0, .03, e)); }, aniso);
  T.ice = make((x, y) => { const a = v(((x + (n(x, y, 5) - .5) * .1) % 1 + 1) % 1, ((y + (n2(x, y, 5) - .5) * .1) % 1 + 1) % 1), e = a[1] - a[0]; return .62 + a[2] * .16 + (n(x, y, 10) - .5) * .16 + (1 - sstep(0, .07, e)) * .3; }, aniso);
  return T;
}
const W = 128;
// rosto do João em desenho, 128x128, centro em (64,64)
function drawFace(g) {
  const e = (x, y, a, b, c, r = 0, l = 3.5) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fillStyle = c; g.fill(); if (l) { g.lineWidth = l; g.strokeStyle = '#2b1206'; g.stroke(); } };
  e(25, 50, 14, 27, '#7a3a18', .45); e(103, 50, 14, 27, '#7a3a18', -.45); e(27, 53, 7, 17, '#e08a78', .45, 0); e(101, 53, 7, 17, '#e08a78', -.45, 0);
  g.fillStyle = '#7a3a18'; g.strokeStyle = '#2b1206'; g.lineWidth = 3; g.beginPath(); g.moveTo(52, 32); g.lineTo(50, 12); g.lineTo(60, 22); g.lineTo(68, 8); g.lineTo(71, 23); g.lineTo(82, 15); g.lineTo(77, 33); g.closePath(); g.stroke(); g.fill();
  e(64, 60, 36, 35, '#c56e2e'); e(64, 86, 30, 22, '#f2ba74', 0, 3); e(64, 97, 15, 13, '#6a1018', 0, 3); e(64, 104, 10, 9, '#f45f78', 0, 0); e(64, 81, 27, 13, '#f2ba74', 0, 0);
  e(49, 52, 13, 17, '#fff', 0, 3); e(79, 52, 13, 17, '#fff', 0, 3); e(53, 55, 6.5, 8.5, '#1a0c0a', 0, 0); e(75, 55, 6.5, 8.5, '#1a0c0a', 0, 0); e(55, 51, 2.4, 2.8, '#fff', 0, 0); e(77, 51, 2.4, 2.8, '#fff', 0, 0); e(64, 74, 12, 8.5, '#160c10', 0, 0); e(60, 71, 4, 2.2, '#fff9', 0, 0);
  g.lineWidth = 4.5; g.lineCap = 'round'; g.strokeStyle = '#4a200c'; g.beginPath(); g.moveTo(37, 31); g.quadraticCurveTo(46, 25, 54, 30); g.moveTo(74, 30); g.quadraticCurveTo(82, 25, 91, 31); g.stroke();
}
function drawZum(g) { const q = (d, c) => { const p = new Path2D(d); g.lineWidth = 4; g.strokeStyle = '#08302c'; g.stroke(p); g.fillStyle = c; g.fill(p); }; q('M58 62Q30 60 14 20 52 22 72 52Z', '#c8fff4'); q('M50 78 18 104 40 100 44 114 66 88Z', '#0f8f84'); q('M48 74Q58 50 82 46 90 34 100 42 104 50 96 56 92 86 62 94 46 90 48 74Z', '#18c8b4'); q('M78 60Q92 60 94 56 92 76 74 82Z', '#ff5a8a'); q('M99 44 124 38 101 51Z', '#40282e'); q('M66 60Q58 26 84 8 92 36 80 58Z', '#eafffa'); g.fillStyle = '#100810'; g.beginPath(); g.arc(93, 46, 3.6, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(94.200, 44.800, 1.300, 0, 7); g.fill(); }
export function faceTex() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.scale(2, 2); drawFace(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export const CRATES = { w: ['#c98d45', ''], q: ['#c98d45', '?'], p: ['#d49a4c', 'osso'], a: ['#d49a4c', 'seta'], A: ['#8fa0b8', 'seta'], t: ['#c2402e', '3'], n: ['#3fa83a', 'raio'], s: ['#8fa0b8', '!'], c: ['#e0b040', 'C'], l: ['#d49a4c', 'cara'], z: ['#3aa0c8', 'asa'], r: ['#9a7a5a', 'pata'], i: ['#7f8ca4', ''], T: ['#e8c040', '-2'] };
export function crateTex(k, lit) {
  const [base, sy] = CRATES[k], c = document.createElement('canvas'); c.width = c.height = W * 2; const g = c.getContext('2d'); g.scale(2, 2); const r = rng(k.charCodeAt(0));
  const metal = 'Ais'.includes(k); g.fillStyle = base; g.fillRect(0, 0, W, W);
  if (metal) { g.fillStyle = '#0002'; for (let i = 0; i < 40; i++) g.fillRect(0, r() * W, W, 1); } else { for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(60,25,5,${.05 + r() * .22})`; g.fillRect(i * 32, 0, 32, W); g.fillStyle = '#3a1804'; g.fillRect(i * 32 - 1, 0, 2.5, W); for (let j = 0; j < 9; j++) { g.fillStyle = r() < .5 ? '#5a2a0a33' : '#ffe0a022'; g.fillRect(i * 32 + r() * 30, 0, 1 + r() * 2, W); } } }
  g.lineWidth = 5; g.strokeStyle = '#2b1206'; g.fillStyle = lit ? '#fff' : '#ffe07a'; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 84px "Lilita One",Arial Black,sans-serif';
  const P = d => { const p = new Path2D(d); g.stroke(p); g.fill(p); };
  if (sy === 'seta') P('M64 20 100 60H80V106H48V60H28Z'); else if (sy === 'osso') { g.translate(64, 64); g.rotate(-.6); P('M-24-9H24A13 13 0 1 1 42 0 13 13 0 1 1 24 9H-24A13 13 0 1 1-42 0 13 13 0 1 1-24-9Z'); } else if (sy === 'raio') { P('M74 14 34 72H60L50 114 96 52H68Z'); } else if (sy === 'cara') { g.fillStyle = '#ffd870'; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill(); drawFace(g); } else if (sy === 'pata') { const e = (x, y, a, b) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.stroke(); g.fill(); }; e(64, 82, 24, 19); e(34, 56, 9, 13); e(53, 38, 9, 13); e(76, 38, 9, 13); e(95, 56, 9, 13); } else if (sy === 'asa') { drawZum(g); } else if (sy) { g.strokeText(sy, 64, 70); g.fillText(sy, 64, 70); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
