// Construtor de fases. Tudo é descrito num corredor reto (x = lado, y = altura, z = avanço) e depois curvado sobre um trilho.
import * as THREE from 'three';
import { PI, TAU, clamp, lerp, sstep, rng, noise2, noise3 } from './util.js';
import { decoGeo, PLANT, merge } from './deco.js';
const C = c => new THREE.Color(c); export const BK = 26;

export class Track {
  constructor(o = {}) {
    this.o = o; const A = o.turn ?? .5, l = o.lam ?? 62, sl = o.slope ?? 0, u = o.und ?? 1.1, f = o.ph ?? 0; this.z0 = -80; const N = this.N = Math.ceil((o.len || 400) + 260); this.a = new Float32Array(N * 4); let x = 0, z = -80, y = 0;
    for (let i = 0; i < N; i++) { const s = i + this.z0, k = sstep(-10, 40, s), h = k * A * (Math.sin(s / l + f) * .65 + Math.sin(s / (l * 2.3) + f * 2) * .45); this.a.set([x, y + k * u * Math.sin(s / 21 + f), z, h], i * 4); x += Math.sin(h); z += Math.cos(h); if (s > 0) y += sl * k; }
  }
  at(z, q = {}) { const t = clamp(z - this.z0, 0, this.N - 2.001), i = t | 0, f = t - i, a = this.a, o = i * 4; q.x = a[o] + (a[o + 4] - a[o]) * f; q.y = a[o + 1] + (a[o + 5] - a[o + 1]) * f; q.z = a[o + 2] + (a[o + 6] - a[o + 2]) * f; q.h = a[o + 3] + (a[o + 7] - a[o + 3]) * f; q.c = Math.cos(q.h); q.s = Math.sin(q.h); q.p = a[o + 5] - a[o + 1]; return q; }
  w(x, y, z, v) { const q = this.at(z, this.q ||= {}); return v.set(q.x + q.c * x, q.y + y, q.z - q.s * x); }
}
const U = { t: { value: 0 } }; export const time = U.t;
let MATS, TX;
export function materials(tex) {
  if (MATS) return MATS; TX = tex; const M = MATS = {};
  const two = (a, b, bump) => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex[a], bumpMap: tex[a], bumpScale: bump }); m.onBeforeCompile = s => { s.uniforms.map2 = { value: tex[b] }; s.vertexShader = 'attribute float mx; varying float vMx;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMx=mx;'); s.fragmentShader = 'uniform sampler2D map2; varying float vMx;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec3 ta=texture2D(map,vMapUv).rgb, tb=texture2D(map2,vMapUv*.8).rgb; float big=texture2D(map,vMapUv*.13).r; diffuseColor.rgb*=mix(ta,tb,smoothstep(.35,.65,vMx+(ta.r-.5)*.5))*(1.15+big*1.1);'); }; m.customProgramCacheKey = () => 'two' + a + b; return m; };
  M.grass = two('grass', 'path', 2.2); M.plain = two('plain', 'path', 1.4); M.rock = two('rock', 'path', 3); M.ice = two('ice', 'ice', 1); M.path = two('path', 'brick', 3); M.brick = two('brick', 'plain', 3); M.metal = two('metal', 'plain', 2); M.wood = two('wood', 'wood', 2.5); M.bank = two('grass', 'rock', 3); M.bankp = two('plain', 'rock', 3);
  M.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const gain = (m, g) => { const o = m.onBeforeCompile; m.onBeforeCompile = s => { o?.(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `diffuseColor.rgb*=.35+texture2D(map,vMapUv).rgb*${g};`); }; m.customProgramCacheKey = () => 'g' + g + m.type; return m; };
  M.deco = gain(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: tex.plain }), '.85');
  M.plant = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: tex.grass }); M.plant.onBeforeCompile = s => { s.uniforms.t = U.t; s.vertexShader = 'uniform float t;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5; float sw=position.y*position.y*.012+position.y*.03; transformed.x+=sin(t*1.7+ph)*sw; transformed.z+=cos(t*1.3+ph)*sw*.7;'); }; gain(M.plant, '1.35');
  return M;
}
const LIQ_V = 'varying vec2 vU; varying float vD; uniform float t; uniform float cloud; void main(){ vU=uv; vec3 p=position; p.y+=sin(p.x*.35+t*1.4)*.09+cos(p.z*.4+t)*.09; vec4 m=modelViewMatrix*vec4(p,1.); vD=-m.z; gl_Position=projectionMatrix*m; }';
const LIQ_F = `varying vec2 vU; varying float vD; uniform float t,sp,cloud; uniform vec3 a,b,w,fc; uniform vec2 fr; uniform sampler2D n;
void main(){ vec2 u=vU; float k=t*sp; float q=texture2D(n,u*.045+vec2(k*.006,k*.02)).r, r=texture2D(n,u*.07-vec2(k*.012,-k*.013)).g; vec2 d=vec2(q,r)*.35; float e=texture2D(n,u*.11+d+vec2(0.,k*.03)).r, g=texture2D(n,u*.13-d+vec2(k*.01,k*.02)).r;
 float c=1.-abs(e-g)*7.; vec3 col=mix(a,b,smoothstep(.3,.72,q*.6+r*.4+e*.2)); if(cloud>.5) col=mix(col,w,smoothstep(.45,.75,q*.5+e*.5)); else { col+=(w-col)*smoothstep(.72,.98,c)*.6; }
 float f=smoothstep(fr.x,fr.y,vD); col=mix(col,fc,f); gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export class Lv {
  constructor(def, th, tex, q) { this.q = q;
    this.def = def; this.th = th; this.tex = tex; this.M = materials(tex); this.R = rng(def.seed || 7); this.z = 0; this.y = 0; this.W = def.W || 4.2; this.mode = def.mode || 'run'; this.segs = [{ z: -99, mode: this.mode }];
    this.acc = {}; this.sol = []; this.E = { crate: [], foe: [], haz: [], mov: [], bone: [], item: [] }; this.fls = []; this.glows = []; this.dec = {}; this.d = def.d ?? .3; this.group = new THREE.Group(); this.foeI = 0; this.hazI = 0; this.obs = [];
  }
  // ---------- acumuladores de malha ----------
  patch(mat, nu, nv, f, flip) {
    const pts = []; let z0 = 0; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); pts.push(p); if (!i && !j) z0 = p[2]; }
    const b = this.rig ? 'rig' : Math.floor(z0 / BK), A = ((this.acc[b] ||= {})[mat] ||= { p: [], c: [], u: [], m: [], i: [] }), o = A.p.length / 3, v = this.v ||= new THREE.Vector3();
    for (const p of pts) { this.rig ? v.set(p[0], p[1], p[2]) : this.T.w(p[0], p[1], p[2], v); A.p.push(v.x, v.y, v.z); A.c.push(p[3].r, p[3].g, p[3].b); A.u.push(p[4], p[5]); A.m.push(p[6] || 0); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, c = a + nu + 1; flip ? A.i.push(a, a + 1, c, a + 1, c + 1, c) : A.i.push(a, c, a + 1, a + 1, c, c + 1); }
  }
  col(c, x, y, z, k = 1) { const n = 1 + noise3(x * .3, y * .3, z * .3) * .14 + noise3(x * 1.3, y, z * 1.3) * .07; const q = this.tc ||= {}; const r = new THREE.Color(q[c] ||= C(c)).multiplyScalar(n * k); if (this.lit) { const g = this.lit(x, y, z); r.r *= 1 + g * 2.2; r.g *= 1 + g * 1.25; r.b *= 1 + g * .5; } return r; }
  box(mat, x0, x1, y0, y1, z0, z1, c, o = {}) {
    const nz = Math.max(1, Math.ceil((z1 - z0) / (o.step || 2))), s = o.uv ?? .33, c2 = o.top ?? c, K = (x, y, z, k = 1) => this.col(k === 1 ? c2 : c, x, y, z, k), F = o.no || '', dk = y => lerp(o.dk ?? .72, .95, clamp((y - y0) / (y1 - y0)));
    if (!F.includes('t')) this.patch(mat, 1, nz, (a, b) => { const x = lerp(x0, x1, a), z = lerp(z0, z1, b); return [x, y1, z, K(x, y1, z), x * s, z * s]; });
    if (!F.includes('l')) this.patch(mat, nz, 1, (a, b) => { const y = lerp(y0, y1, b), z = lerp(z0, z1, a); return [x1, y, z, K(x1, y, z, dk(y)), z * s, y * s]; }); if (!F.includes('r')) this.patch(mat, nz, 1, (a, b) => { const y = lerp(y0, y1, b), z = lerp(z0, z1, a); return [x0, y, z, K(x0, y, z, dk(y)), z * s, y * s]; }, 1);
    if (!F.includes('f')) this.patch(mat, 1, 1, (a, b) => { const y = lerp(y0, y1, b), x = lerp(x0, x1, a); return [x, y, z0, K(x, y, z0, dk(y)), x * s, y * s]; }); if (!F.includes('b')) this.patch(mat, 1, 1, (a, b) => { const y = lerp(y0, y1, b), x = lerp(x0, x1, a); return [x, y, z1, K(x, y, z1, dk(y)), x * s, y * s]; }, 1);
    if (o.bot) this.patch(mat, 1, nz, (a, b) => { const x = lerp(x0, x1, a), z = lerp(z0, z1, b); return [x, y0, z, K(x, y0, z, .5), x * s, z * s]; }, 1);
  }
  // laje do chão no estilo do tema
  slab(x0, x1, z0, z1, y, dep, o = {}) {
    const f = this.th.floor, L = z1 - z0, w = x1 - x0, nat = f.t === 'nat', cx = (x0 + x1) / 2, jag = nat ? 1 : 0, wide = w > 5.5, bank = o.bank;
    const nx = Math.max(3, Math.ceil(w / 1.05)), nz = Math.max(2, Math.ceil(L / 1.4)), mat = o.mat || f.tex;
    if (nat || f.t === 'ice') this.patch(mat, nx, nz, (a, b) => { let x = lerp(x0, x1, a), z = lerp(z0, z1, b); const ez = Math.min(b, 1 - b) * L, ex = Math.min(a, 1 - a) * w; let yy = y; if (!bank && ex < .1) yy -= .14; if (ez < .1) yy -= .12; const n = noise2(x * .5, z * .3) * .8 + noise2(x * 1.7, z * 1.3) * .35; const mix = wide && o.path !== 0 ? 1 - sstep(1.1, 2.5, Math.abs(x) + n) : clamp(.15 + n * .5); const k = this.col(mix > .5 ? f.b : f.a, x, 0, z, bank && ex < .4 ? .75 : 1); if (mix > .2 && mix < .8) k.copy(this.col(f.a, x, 0, z)).lerp(this.col(f.b, x, 0, z), mix); return [x, yy, z, k, x * .3, z * .3, mix]; });
    else if (f.t === 'brick') { this.patch('path', nx, nz, (a, b) => { const x = lerp(x0, x1, a), z = lerp(z0, z1, b); const rug = this.def.rug && wide && Math.abs(x) < 1.7; return [x, y, z, this.col(rug ? f.b : f.a, x, 0, z, rug ? 1.1 : 1), x * .28, z * .28, rug ? .1 : 0]; }); }
    else this.patch(mat, nx, nz, (a, b) => { const x = lerp(x0, x1, a), z = lerp(z0, z1, b); return [x, y, z, this.col(f.a, x, 0, z), f.t === 'wood' ? z * .25 : x * .25, f.t === 'wood' ? x * .25 : z * .25]; });
    if (!nat && f.t !== 'wood') { const tr = f.t === 'metal' ? 'metal' : 'brick', e = .3; for (const [a, b] of [[z0 - .06, z0 + e], [z1 - e, z1 + .06]]) this.box(tr, x0 - .05, x1 + .05, y - .4, y + .045, a, b, f.s, { top: f.t === 'metal' ? f.b : f.s }); if (!bank) for (const [a, b] of [[x0 - .05, x0 + e], [x1 - e, x1 + .05]]) this.box(tr, a, b, y - .4, y + .04, z0, z1, f.s, { no: 'fb' }); }
    if (f.t === 'metal' && !bank) for (const x of [x0 - .09, x1 + .01]) this.box('glow', x, x + .08, y - .16, y - .06, z0, z1, f.b, { no: 'fb' });
    // laterais
    const rows = nat ? [0, .3, .9, 2, 3.6, 1e3] : [0, .5, 1e3], SM = nat ? (f.tex === 'ice' ? 'ice' : 'rock') : f.t === 'brick' ? 'brick' : f.t === 'wood' ? 'wood' : 'metal', nr = rows.length - 1;
    const side = (n, P, flip) => this.patch(SM, n, nr, (a, b) => { const r = Math.round(b * nr), d = Math.min(rows[r], dep), [x, z, nX, nZ] = P(a); const tp = o.float ? clamp(d / dep) ** 1.5 * Math.min(w, L) * .4 : 0, k = jag ? (r === 0 ? 0 : r === 1 ? .1 : noise3(x * .9 + 3, d * .9, z * .9) * .42 - .12) - tp : -tp * .5; return [x + nX * k, y - d - (nat && r === 0 ? .13 : 0), z + nZ * k, this.col(r <= 1 && nat ? f.a : f.s, x, d, z, lerp(1, .5, clamp(d / 5))), (nX ? z : x) * .3, d * .3, 0]; }, !flip);
    side(nx, a => [lerp(x0, x1, a), z0, 0, -1]); side(nx, a => [lerp(x0, x1, a), z1, 0, 1], 1); if (!bank || bank === 1) side(nz, a => [x0, lerp(z0, z1, a), -1, 0], 1); if (!bank || bank === 2) side(nz, a => [x1, lerp(z0, z1, a), 1, 0]);
  }
  flush(b, out) { const A = this.acc[b]; for (const k in A) { const a = A[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(a.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(a.u, 2)); g.setAttribute('mx', new THREE.Float32BufferAttribute(a.m, 1)); g.setIndex(a.i); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.M[k]); m.receiveShadow = true; m.castShadow = b === 'rig'; out.add(m); } delete this.acc[b]; }
  rigid(w, d, h, o = {}) { this.rig = 1; const l = this.lit; this.lit = null; this.slab(-w / 2, w / 2, -d / 2, d / 2, 0, h, { path: 0, float: 1, ...o }); const f = this.th.floor; if (f.t === 'nat' || 1) this.box(f.t === 'metal' ? 'metal' : 'rock', -w * .28, w * .28, -h - .02, -h, -d * .28, d * .28, f.s, { bot: 1 }); this.rig = 0; this.lit = l; const g = new THREE.Group(); this.flush('rig', g); return g; }
  rbox(mat, w, h, d, c, o) { this.rig = 1; const l = this.lit; this.lit = null; this.box(mat, -w / 2, w / 2, -h / 2, h / 2, -d / 2, d / 2, c, { bot: 1, ...o }); this.rig = 0; this.lit = l; const g = new THREE.Group(); this.flush('rig', g); return g; }
  // ---------- peças de fase ----------
  fl(len, o = {}) { const sd = this.mode === 'side', x0 = o.x0 ?? (sd ? -2 : -this.W), x1 = o.x1 ?? this.W, y = o.y ?? this.y; if (!o.stay) this.lastFl = { z: this.z, len }; this.solid(x0, x1, y - (o.dep ?? 12), y, this.z, this.z + len, { x0, x1, y, z: this.z, len, sd, o }); if (!o.stay) this.z += len; return this; }
  solid(x0, x1, y0, y1, z0, z1, vis) { this.sol.push({ x0, x1, y0, y1, z0, z1 }); if (vis) this.fls.push(vis); }
  gap(n) { this.z += n; return this; }
  seg(m) { this.mode = m; this.segs.push({ z: this.z, mode: m }); }
  modeAt(z) { let r = this.segs[0]; for (const s of this.segs) if (s.z <= z) r = s; return r.mode; }
  crate(k, x, z, y = this.y) { const c = { k, x, y, z }; this.E.crate.push(c); return c; }
  foe(k, x, z, o = {}) { const f = { k, x, y: this.y, z, ...o }; this.E.foe.push(f); return f; }
  nf() { return this.th.foes[this.foeI++ % this.th.foes.length]; }
  nh() { return this.th.haz.length ? this.th.haz[this.hazI++ % this.th.haz.length] : 'roll'; }
  haz(k, x, z, o = {}) { this.E.haz.push({ k, x, y: this.y, z, ...o }); }
  bone(x, y, z) { this.E.bone.push({ x, y, z }); }
  line(z0, z1, x = 0, n = 5, y = this.y + .7, arc = 0, x2 = x) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : .5; this.bone(lerp(x, x2, t), y + Math.sin(t * PI) * arc, lerp(z0, z1, t)); } }
  item(k, x, y, z, o = {}) { this.E.item.push({ k, x, y, z, ...o }); }
  mov(x, z, w, d, o = {}) { this.E.mov.push({ x, y: this.y, z, w, d, ...o }); }
  add(kind, x, y, z, s = 1, r = 0, o = {}) { const b = Math.floor(z / BK); ((this.dec[b] ||= {})[kind] ||= []).push([x, y, z, s, r, o.tx || 0]); }
  // ---------- encostas ----------
  bf(side, z) { // 0..1: presença da encosta neste lado (a do lado da câmera some nas partes de lado)
    if (this.th.bank.t === 'none') return 0; if (side > 0) return 1; let f = 1; const hard = this.th.bank.t === 'wall'; for (let i = 0; i < this.segs.length; i++) { const s = this.segs[i]; if (s.mode !== 'side') continue; const a = s.z, b = this.segs[i + 1]?.z ?? 1e9; if (hard) { if (z > a - 9 && z < b + 7) return 0; } else f = Math.min(f, Math.max(sstep(a - 5, a - 13, z), sstep(b + 3, b + 11, z))); } return f;
  }
  bh(side, z, d) { const b = this.th.bank, f = this.bf(side, z), n = noise2(z * .07 + side * 7, d * .1), m = noise2(z * .3 + side * 3, d * .4); return lerp(-13, (b.h * (.78 + n * .45)) * (1 - Math.exp(-d / 1.5)) + m * .55 * Math.min(d, 1) + d * .1 + (this.raise || 0), f); }
  finish(len) {
    this.len = len; const th = this.th, D = this.def; this.T = new Track({ len: this.z, ...D.trk, ph: D.trk?.ph ?? (D.seed || 1) * 1.7 }); const total = this.z + 40, W = this.W, R = this.R, hill = th.bank.t === 'hill', wall = th.bank.t === 'wall';
    if (wall) { const tz = []; for (let z = 0; z < total; z += 8) tz.push(z + 4); this.lit = (x, y, z) => { const n = ((z % 8) + 8) % 8 - 4, X = Math.abs(x) - W; return .95 * Math.exp(-(n * n * .16 + (y - 3.6) ** 2 * .1 + X * X * .1)); }; }
    for (const f of this.fls) { if (f.o.hide) continue; const full = f.x1 >= W && f.x0 <= -W; const bk = th.bank.t === 'none' ? 0 : f.x1 >= W ? (f.x0 <= -W && this.bf(-1, f.z + f.len / 2) > .5 ? 3 : 1) : 0; this.slab(f.x0, f.x1, f.z, f.z + f.len, f.y, f.o.dep ?? (th.liq && th.bank.t !== 'none' ? 8 : 3.2), { bank: bk, float: th.bank.t === 'none' ? 1 : 0, ...f.o }); }
    if (hill) for (const s of [1, -1]) { const cs = [0, 0, .25, .8, 1.7, 3.2, 5.5, 9, 15, 24]; for (let z = -44; z < total; z += BK) this.patch(th.floor.tex === 'grass' || th.floor.tex === 'rock' ? 'bank' : 'bankp', cs.length - 1, BK / 2, (a, b) => { const i = Math.round(a * (cs.length - 1)), zz = z + b * BK, d = cs[i]; const j = i > 1 ? 0 : 0; let y = i === 0 ? -10 : this.bh(s, zz, d) - (i === 1 ? .1 : 0); if (this.bf(s, zz) < .02) y = -13; const x = s * (W + d + (i > 1 && i < 6 ? noise3(d, zz * .35, s * 5) * .5 : 0)); const e = i < 1 ? 1 : 1 - sstep(1.2, 3.6, d + noise2(zz * .4, s * 9 + d) * 1.6); return [x, y, zz, this.col(e > .5 ? th.bank.r : th.bank.a, x, y, zz, i === 0 ? .4 : i === 1 ? .7 : .85 + Math.min(d, 3) * .06), (d + y) * .22, zz * .22, e]; }, s < 0); }
    if (wall) for (const s of [1, -1]) for (let z = -40; z < total; z += 8) { if (this.bf(s, z + 4) < .5) continue; const H = th.bank.h, x = s * W, mt = th.bank.metal ? 'metal' : 'brick'; this.patch(mt, 4, 8, (a, b) => { const y = lerp(-9, H, b), zz = z + a * 8; return [x, y, zz, this.col(th.bank.a, x, y, zz, lerp(.35, .95, sstep(-4, 3, y)) * lerp(1, .5, sstep(4, H, y))), zz * .24, y * .24]; }, s > 0 ? 1 : 0); const p = s > 0 ? [x - .28, x + .5] : [x - .5, x + .28]; this.box(mt, p[0], p[1], -9, H + .3, z - .45, z + .45, th.bank.r, { uv: .3 }); this.box(mt, s > 0 ? x - .4 : x - 1.6, s > 0 ? x + 1.6 : x + .4, H - .3, H + .5, z, z + 8, th.bank.r, { no: 'fb' }); this.box(mt, s > 0 ? x - .12 : x, s > 0 ? x : x + .12, -.1, .35, z, z + 8, th.bank.r, { no: 'fb' });
      const wk = th.deco.wall[Math.floor(R() * th.deco.wall.length)], main = th.deco.wall[0]; this.add(main, x - s * .05, th.bank.metal ? 1 : 2.8, z + 4, 1, -s * PI / 2); if (wk !== main) { if (wk === 'coluna' || wk === 'estatua') this.add(wk, x + s * .1, wk === 'estatua' ? 4 : 0, z + 1.6, wk === 'estatua' ? .01 : 1, -s * PI / 2); else this.add(wk, x - s * .02, 3.6 + R(), z + 1.9 + R() * 4, 1, -s * PI / 2); } if (s > 0 && !(z / 8 % 3) && this.bf(-1, z) > .5) this.box(mt, -W - .4, W + .4, H - 1, H - .2, z - .45, z + .45, th.bank.r, { bot: 1 }); }
    // decoração
    const pick = L => L[Math.floor(R() * L.length)], dn = (D.dens ?? 1) * (this.q || 1), clear = (x, z) => !this.fls.some(f => z > f.z - .4 && z < f.z + f.len + .4 && x > f.x0 - .2 && x < f.x1 + .2);
    if (th.deco.near.length) for (const f of this.fls) { if (f.o.hide || f.o.bare || f.len < 4) continue; for (let z = f.z + .7; z < f.z + f.len - .6; z += .95 / dn) for (const s of [1, -1]) { if (R() > .62) continue; const e = s > 0 ? f.x1 : f.x0; if (f.sd && s < 0 && R() < .5) continue; this.add(pick(th.deco.near), e - s * (.25 + R() * .75), f.y, z + R() * .4, .7 + R() * .5, R() * TAU, { tx: .25 }); } }
    if (hill) for (let z = -30; z < total; z += 1.5 / dn) for (const s of [1, -1]) { const f = this.bf(s, z); if (f < .97) continue; if (R() < .75) { const d = .5 + R() * 2.6; this.add(pick(th.deco.mid.length ? th.deco.mid : th.deco.near), s * (W + d), this.bh(s, z, d) - .12, z, .8 + R() * .7, R() * TAU); } if (R() < .34) { const d = 3.6 + R() ** 1.4 * 15; this.add(pick(th.deco.far), s * (W + d), this.bh(s, z, d) - .3, z, .85 + R() * .75, R() * TAU); } }
    if (wall && th.deco.far.length) for (let z = 0; z < total; z += 9) for (const s of [1, -1]) this.add(pick(th.deco.far), s * (W + 6 + R() * 12), -4, z, 1.2 + R(), R() * TAU);
    if (th.deco.air) for (let z = -20; z < total + 60; z += 7) for (const s of [1, -1]) if (R() < .72) { const side = this.modeAt(z) === 'side'; this.add(pick(th.deco.air), s * (side && s < 0 ? 60 : 15 + R() * 40), -11 + R() * 14, z, .9 + R() * 1.3, R() * TAU); }
    // líquido
    if (th.liq) { const l = th.liq, w = l.cloud ? 120 : W + 5, ly = D.wy ?? l.y; const mat = new THREE.ShaderMaterial({ vertexShader: LIQ_V, fragmentShader: LIQ_F, uniforms: { t: U.t, sp: { value: l.slow ? .5 : D.wsp ?? 1 }, cloud: { value: l.cloud ? 1 : 0 }, a: { value: C(l.a) }, b: { value: C(l.b).multiplyScalar(l.glow ? 1.5 : 1.1) }, w: { value: C(l.w).multiplyScalar(l.glow ? 1.6 : 1.1) }, fc: { value: C(th.fog[0]) }, fr: { value: new THREE.Vector2(th.fog[1], th.fog[2]) }, n: { value: this.tex.noise } } }); const L = BK * 3; for (let z = -60; z < total + 60; z += L) { const nx = 14, nz = 20, p = [], u = [], I = [], v = new THREE.Vector3(); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = lerp(-w, w, i / nx) - (this.segs.length > 1 && i < 7 && !l.cloud ? (1 - i / 7) * 60 : 0), zz = z + j / nz * L; this.T.w(x, ly, zz, v); p.push(v.x, v.y, v.z); u.push(x, zz); if (i < nx && j < nz) { const a = j * (nx + 1) + i; I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(I); const m = new THREE.Mesh(g, mat); this.group.add(m); (this.liqs ||= []).push(m); } this.liqMat = mat; }
    // fecha baldes
    this.bk = {}; for (const b of new Set([...Object.keys(this.acc), ...Object.keys(this.dec)])) { const g = this.bk[b] = new THREE.Group(); this.group.add(g); if (this.acc[b]) this.flush(b, g); const q = this.dec[b]; if (q) for (const k in q) { const L = q[k], pl = PLANT.has(k), m = new THREE.InstancedMesh(decoGeo(k), pl ? this.M.plant : this.M.deco, L.length), mt = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Euler(), v = new THREE.Vector3(), S = new THREE.Vector3(); L.forEach(([x, y, z, s, r], i) => { this.T.w(x, y, z, v); Q.setFromEuler(Y.set(0, r + this.T.q.h, 0)); m.setMatrixAt(i, mt.compose(v, Q, S.setScalar(s))); }); m.castShadow = !['tufo', 'flor', 'tufoseco', 'tufoescuro'].includes(k); m.receiveShadow = !pl; m.frustumCulled = false; g.add(m); } }
    // índice de colisão
    this.idx = {}; for (const s of this.sol) for (let b = Math.floor((s.z0 - 1) / 8); b <= Math.floor((s.z1 + 1) / 8); b++) (this.idx[b] ||= []).push(s);
    return this;
  }
  near(z) { return this.idx[Math.floor(z / 8)] || []; }
  floorAt(x, y, z, r = 0) { let t = -99; for (const s of this.near(z)) if (x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r && s.y1 <= y + .4 && s.y1 > t) t = s.y1; return t; }
  dispose() { this.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh && !o.userData.keep) o.geometry.dispose(); }); this.liqMat?.dispose(); }
}
// ---------- céu ----------
export function makeSky(th, tex) {
  const g = new THREE.Group(), S = new THREE.Vector3(...th.sun).normalize();
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { t: U.t, a: { value: C(th.sky[0]) }, b: { value: C(th.sky[1]) }, c: { value: C(th.sky[2]) }, s: { value: S }, sc: { value: C(th.sunc) }, cl: { value: th.clouds || 0 }, st: { value: th.stars || 0 }, mo: { value: th.moon || 0 }, pl: { value: th.planet || 0 }, n: { value: tex.noise } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=(projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.)).xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 a,b,c,s,sc; uniform float t,cl,st,mo,pl; uniform sampler2D n; float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){ vec3 r=normalize(d); float y=r.y; vec3 k=mix(c,b,smoothstep(-.02,.28,y)); k=mix(k,a,smoothstep(.2,.85,y));
 if(st>0.){ vec3 q=r*70.; vec3 i=floor(q); float v=h(i); vec3 f=fract(q)-.5; k+=vec3(.9,.95,1.)*step(.985-st*.012,v)*smoothstep(.3,.0,length(f))*smoothstep(-.05,.3,y)*(.6+.4*sin(t*2.+v*90.))*1.5; float nb=texture2D(n,r.xz/(abs(y)+.6)*.3).r; k+=mix(b,c,nb)*smoothstep(.45,.8,nb)*.22*st; }
 float m=max(dot(r,s),0.); vec3 mv=normalize(vec3(-.35,.34,.9)); float md=dot(r,mv);
 if(mo>0.){ float cr=texture2D(n,r.xy*1.6).r; k=mix(k,vec3(1.,.96,.85)*(.8+cr*.35),smoothstep(.9925,.9935,md)); k+=vec3(.6,.6,1.)*pow(max(md,0.),60.)*.5; } else { k+=sc*(pow(m,900.)*3.+pow(m,24.)*.22+pow(m,4.)*.1); }
 if(pl>0.){ vec3 pv=normalize(vec3(-.5,.3,.8)); float pd=dot(r,pv); vec3 o=r-pv*pd; float lit=clamp(dot(normalize(o+pv*.02),normalize(vec3(.8,.6,.1)))*.5+.55,0.,1.); float bd=texture2D(n,vec2(r.y*1.3,r.x*.1)).r; k=mix(k,mix(vec3(.9,.45,.3),vec3(1.,.8,.55),bd)*lit,smoothstep(.976,.9765,pd)); vec2 e=vec2(dot(r,normalize(cross(pv,vec3(.25,1.,0.)))),0.); float ry=dot(r,normalize(vec3(.25,1.,.12)))-dot(pv,normalize(vec3(.25,1.,.12))); float rr=length(vec2(e.x,ry*4.5)); k=mix(k,vec3(1.,.85,.7),smoothstep(.29,.3,rr)*smoothstep(.42,.41,rr)*.6*(pd>.0&&(ry<0.||pd<.976)?1.:0.)*(.7+.3*sin(rr*120.))); }
 if(cl>0.&&y>.0){ vec2 u=r.xz/(y+.13); float q=texture2D(n,u*.075+t*.0011).r*.62+texture2D(n,u*.19-t*.0016).r*.38; float q2=texture2D(n,(u+s.xz*.35)*.075+t*.0011).r*.62+texture2D(n,(u+s.xz*.35)*.19-t*.0016).r*.38; float cv=smoothstep(.5,.66,q)*smoothstep(.0,.16,y)*cl; vec3 cc=mix(mix(b,c,.65)*.92,mix(vec3(1.),c,.25)*1.12,clamp(.62+(q-q2)*5.,0.,1.)); k=mix(k,cc,cv*.92); }
 gl_FragColor=vec4(k,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), m); dome.frustumCulled = false; dome.renderOrder = -10; g.add(dome);
  if (th.mount) th.mount.forEach((c, l) => { const p = [], col = [], I = [], N = 120, R = 300 - l * -40, cc = C(c), fg = C(th.fog[0]); for (let i = 0; i <= N; i++) { const a = i / N * TAU, h = (l ? 46 : 26) * (.45 + Math.abs(noise2(Math.cos(a) * 3 + l * 9, Math.sin(a) * 3)) * 1.2 + Math.abs(noise2(Math.cos(a) * 11 + l * 5, Math.sin(a) * 11)) * .4); p.push(Math.cos(a) * R, -40, Math.sin(a) * R, Math.cos(a) * R, h, Math.sin(a) * R); col.push(fg.r, fg.g, fg.b, cc.r, cc.g, cc.b); if (i < N) { const o = i * 2; I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); q.setIndex(I); const ms = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, depthWrite: false })); ms.renderOrder = -9 + (1 - l); ms.renderOrder = l ? -9 : -8; ms.frustumCulled = false; g.add(ms); });
  return g;
}
