// Matemática, ruído e primitivas de distância usadas pelo mundo e pelos personagens.
export const PI = Math.PI, TAU = PI * 2;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
export const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const hyp = Math.hypot;
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ s >>> 15, 1 | s); s = s + Math.imul(s ^ s >>> 7, 61 | s) ^ s; return ((s ^ s >>> 14) >>> 0) / 4294967296; }; }

const T = new Float32Array(4096); { const r = rng(77); for (let i = 0; i < 4096; i++) T[i] = r() * 2 - 1; }
const h = (i, j, k) => T[(Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791)) & 4095];
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  x -= i; y -= j; z -= k; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); z = z * z * (3 - 2 * z);
  const a = h(i, j, k), b = h(i + 1, j, k), c = h(i, j + 1, k), d = h(i + 1, j + 1, k);
  const e = h(i, j, k + 1), f = h(i + 1, j, k + 1), g = h(i, j + 1, k + 1), l = h(i + 1, j + 1, k + 1);
  const p = a + (b - a) * x, q = c + (d - c) * x, r = e + (f - e) * x, s = g + (l - g) * x;
  const u = p + (q - p) * y, v = r + (s - r) * y; return u + (v - u) * z;
}
export const noise2 = (x, z) => noise3(x, 7.3, z);

// Superfície a partir de um campo (surface nets). f: Float32Array nx*ny*nz.
export function surfaceNets(f, nx, ny, nz, ox, oy, oz, c, out) {
  const idx = new Int32Array(nx * ny * nz).fill(-1), pos = [], tri = [];
  const X = 1, Y = nx, Z = nx * ny;
  const E = [0, X, 0, Y, 0, Z, X, X + Y, X, X + Z, Y, Y + X, Y, Y + Z, Z, Z + X, Z, Z + Y, X + Y, X + Y + Z, X + Z, X + Y + Z, Y + Z, X + Y + Z];
  const px = o => o === X || o === X + Y || o === X + Z || o === X + Y + Z ? 1 : 0;
  const EP = []; for (let e = 0; e < 24; e++) { const o = E[e]; EP.push(px(o), (o === Y || o === X + Y || o === Y + Z || o === X + Y + Z) ? 1 : 0, o >= Z ? 1 : 0); }
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * Y + k * Z;
    const s = (f[o] < 0) + (f[o + X] < 0) + (f[o + Y] < 0) + (f[o + X + Y] < 0) + (f[o + Z] < 0) + (f[o + X + Z] < 0) + (f[o + Y + Z] < 0) + (f[o + X + Y + Z] < 0);
    if (s === 0 || s === 8) continue;
    let n = 0, x = 0, y = 0, z = 0;
    for (let e = 0; e < 12; e++) {
      const a = f[o + E[e * 2]], b = f[o + E[e * 2 + 1]]; if ((a < 0) === (b < 0)) continue;
      const t = a / (a - b), q = e * 6; n++;
      x += EP[q] + (EP[q + 3] - EP[q]) * t; y += EP[q + 1] + (EP[q + 4] - EP[q + 1]) * t; z += EP[q + 2] + (EP[q + 5] - EP[q + 2]) * t;
    }
    idx[o] = pos.length / 3; pos.push(ox + (i + x / n) * c, oy + (j + y / n) * c, oz + (k + z / n) * c);
  }
  const quad = (a, b, d, e, fl) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; fl ? tri.push(a, b, d, a, d, e) : tri.push(a, d, b, a, e, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + j * Y + k * Z, s = f[o] < 0;
    if (s !== f[o + X] < 0) quad(idx[o - Y - Z], idx[o - Z], idx[o], idx[o - Y], s);
    if (s !== f[o + Y] < 0) quad(idx[o - X - Z], idx[o - X], idx[o], idx[o - Z], s);
    if (s !== f[o + Z] < 0) quad(idx[o - X - Y], idx[o - Y], idx[o], idx[o - X], s);
  }
  out.pos = pos; out.tri = tri; return out;
}
