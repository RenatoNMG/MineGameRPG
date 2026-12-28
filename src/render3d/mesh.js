import { STRIDE } from "./gl.js";
import { layer } from "./patterns.js";
import { shade } from "../rendering/paint.js";
import { hash2 } from "../core/util.js";

/* MODELAGEM — cada modelo é um código curto que empilha caixas, cones, pedras e telhados. Base no chão, frente para o sul (+z). */
const rgb = new Map();
export const hex = (h) => { let v = rgb.get(h); if (!v) { const n = parseInt(h.slice(1, 7), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; rgb.set(h, v); } return v; };
export const unit = (h) => hex(h).map((v) => v / 255);

export class Mesh {
  constructor(flat = false) { this.v = []; this.flat = flat; this.look = 0; this.glow = 0; this.ox = 0; this.oy = 0; this.oz = 0; }
  /** Textura e brilho das próximas peças; `at` muda a origem. */
  pat(id) { this.look = typeof id === "number" ? id : layer(id); return this; }
  lit(k = 1) { this.glow = k; return this; }
  at(x = 0, y = 0, z = 0) { this.ox = x; this.oy = y; this.oz = z; return this; }
  vert(p, n, c, u, w) { this.v.push(p[0] + this.ox, p[1] + this.oy, p[2] + this.oz, n[0], n[1], n[2], this.look, c[0], c[1], c[2], 1 - this.glow, u, w); }
  tri(a, b, c, color, uv = null, out = null) {
    let n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    const l = Math.hypot(...n); if (l < 1e-6) return this; n = n.map((q) => q / l); if (out === "up") n = [0, 1, 0]; else if (out && n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = n.map((q) => -q);
    const k = typeof color === "string" ? hex(color) : color; const ax = Math.abs(n[1]) > 0.7 ? [0, 2] : Math.abs(n[0]) > Math.abs(n[2]) ? [2, 1] : [0, 1];
    [a, b, c].forEach((p, i) => { const q = uv ? uv[i] : [p[ax[0]] / 32, (ax[1] === 1 ? -p[1] : p[ax[1]]) / 32]; this.vert(p, n, k, q[0], q[1]); }); return this;
  }
  quad(a, b, c, d, color, uv = null, out = null) { this.tri(a, b, c, color, uv && [uv[0], uv[1], uv[2]], out); return this.tri(a, c, d, color, uv && [uv[0], uv[2], uv[3]], out); }
  /** Caixa de (x, y, z) com largura, altura e fundo. `open`: faces que não se veem, como "b" (base). */
  box(x, y, z, w, h, d, color, open = "b") {
    const X = x + w; const Y = y + h; const Z = z + d; const f = (id, ...q) => { if (!open.includes(id)) this.quad(q[0], q[1], q[2], q[3], color, null, q[4]); };
    f("t", [x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z], [0, 1, 0]); f("b", [x, y, z], [X, y, z], [X, y, Z], [x, y, Z], [0, -1, 0]); f("s", [x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], [0, 0, 1]); f("n", [x, y, z], [X, y, z], [X, Y, z], [x, Y, z], [0, 0, -1]); f("w", [x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], [-1, 0, 0]); f("e", [X, y, z], [X, y, Z], [X, Y, Z], [X, Y, z], [1, 0, 0]);
    return this;
  }
  /** Caixa centrada em x e z. */
  cube(x, y, z, w, h, d, color, open = "b") { return this.box(x - w / 2, y, z - d / 2, w, h, d, color, open); }
  /** Tronco de cone de raio r0 (baixo) a r1 (cima); r1 = 0 é cone. `turn` gira as faces. */
  cone(x, y, z, r0, r1, h, color, n = 7, turn = 0, top = color) {
    const p = (r, i, yy) => { const a = ((i + turn) / n) * Math.PI * 2; return [x + Math.cos(a) * r, yy, z + Math.sin(a) * r]; };
    for (let i = 0; i < n; i++) { const a = p(r0, i, y); const b = p(r0, i + 1, y); const m = ((i + 0.5 + turn) / n) * Math.PI * 2; const o = [Math.cos(m), 0.01, Math.sin(m)]; if (r1 > 0) { const c = p(r1, i + 1, y + h); const d = p(r1, i, y + h); this.quad(a, b, c, d, color, null, o); this.tri(d, c, [x, y + h, z], top, null, [0, 1, 0]); } else this.tri(a, b, [x, y + h, z], color, null, o); }
    return this;
  }
  /** Barra redonda entre dois pontos. */
  rod(a, b, r, color, n = 5) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d) || 1; const w = d.map((q) => q / l); const s = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u = [w[1] * s[2] - w[2] * s[1], w[2] * s[0] - w[0] * s[2], w[0] * s[1] - w[1] * s[0]]; const k = Math.hypot(...u); u = u.map((q) => q / k); const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const p = (c, i) => { const t = (i / n) * Math.PI * 2; return [0, 1, 2].map((j) => c[j] + (u[j] * Math.cos(t) + v[j] * Math.sin(t)) * r); };
    for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * Math.PI * 2; const o = [0, 1, 2].map((j) => u[j] * Math.cos(t) + v[j] * Math.sin(t)); this.quad(p(a, i), p(a, i + 1), p(b, i + 1), p(b, i), color, null, o); this.tri(p(b, i), p(b, i + 1), b, color, null, w); this.tri(p(a, i), p(a, i + 1), a, color, null, w.map((q) => -q)); }
    return this;
  }
  /** Volume irregular (copa, pedra, moita): esfera facetada e amassada. `rough` de 0 a 1. */
  blob(x, y, z, rx, ry, rz, color, rough = 0.18, seed = 1, rings = 4, segs = 7) {
    const at = (i, j) => { const t = (i / rings) * Math.PI; const f = ((j % segs) / segs + (i % 2) * 0.5 / segs) * Math.PI * 2; const k = 1 + (hash2(i * 7 + seed * 13, i === 0 || i === rings ? 0 : j % segs, seed) - 0.5) * 2 * rough; return [x + Math.sin(t) * Math.cos(f) * rx * k, y + Math.cos(t) * ry * k, z + Math.sin(t) * Math.sin(f) * rz * k]; };
    const o = (...q) => [(q[0][0] + q[1][0] + q[2][0]) / 3 - x, ((q[0][1] + q[1][1] + q[2][1]) / 3 - y) * (rx / ry), (q[0][2] + q[1][2] + q[2][2]) / 3 - z];
    for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = at(i, j); const b = at(i + 1, j); const c = at(i + 1, j + 1); const d = at(i, j + 1); if (i % 2 === 0) { if (i < rings - 1) this.tri(b, c, d, color, null, o(b, c, d)); if (i > 0) this.tri(a, b, d, color, null, o(a, b, d)); } else { if (i < rings - 1) this.tri(a, b, c, color, null, o(a, b, c)); if (i > 0) this.tri(a, c, d, color, null, o(a, c, d)); } }
    return this;
  }
  /** Forma lisa torneada: anéis [y, raio x, raio z, desvio x, desvio z] ligados com sombreado contínuo. `arc`: parte da volta, em voltas. */
  loft(rings, color, segs = 10, from = 0, to = 1) {
    const N = rings.map((q, i) => { const a = rings[Math.max(0, i - 1)]; const b = rings[Math.min(rings.length - 1, i + 1)]; const dy = b[0] - a[0]; const dr = (b[1] + b[2] - a[1] - a[2]) / 2; const l = Math.hypot(dy, dr) || 1; return [dy / l, -dr / l]; });
    const k = typeof color === "string" ? hex(color) : color; const dir = Math.sign(rings[rings.length - 1][0] - rings[0][0]) || 1;
    const put = (i, j) => { const [y, rx, rz, cx = 0, cz = 0] = rings[i]; const t = (from + ((to - from) * j) / segs) * Math.PI * 2; const c = Math.cos(t); const s = Math.sin(t); const [flat, up] = N[i]; let n = [(c * flat * dir * (rz + 0.01)) / Math.max(rx, rz, 0.01), up * dir, (s * flat * dir * (rx + 0.01)) / Math.max(rx, rz, 0.01)]; const l = Math.hypot(...n) || 1; n = n.map((q) => q / l); this.vert([cx + c * rx, y, cz + s * rz], n, k, (j / segs) * 1.6, -y / 32); };
    for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < segs; j++) { if (rings[i][1] > 0.01) { put(i, j); put(i, j + 1); put(i + 1, j); } if (rings[i + 1][1] > 0.01) { put(i, j + 1); put(i + 1, j + 1); put(i + 1, j); } }
    return this;
  }
  /** Esfera lisa. */
  ball(x, y, z, rx, ry, rz, color, rings = 6, segs = 10) { return this.loft(Array.from({ length: rings + 1 }, (_, i) => { const t = (i / rings) * Math.PI; const s = i === 0 || i === rings ? 0 : Math.sin(t); return [y - Math.cos(t) * ry, rx * s, rz * s, x, z]; }), color, segs); }
  /** Telhado de duas águas, com cumeeira ao longo de x e beiral `e`. */
  gable(x, y, z, w, d, h, color, e = 5, side = null) {
    const x0 = x - e; const x1 = x + w + e; const m = z + d / 2; const k = h / (d / 2); const low = y - e * k; const z0 = z - e; const z1 = z + d + e; const t = 3;
    const len = Math.hypot(d / 2 + e, h + e * k) / 32; const u0 = x0 / 32; const u1 = x1 / 32; const uv = [[u0, len], [u1, len], [u1, 0], [u0, 0]];
    this.quad([x0, low, z1], [x1, low, z1], [x1, y + h, m], [x0, y + h, m], color, uv, [0, 1, 1]); this.quad([x0, low, z0], [x1, low, z0], [x1, y + h, m], [x0, y + h, m], color, uv, [0, 1, -1]);
    const dark = typeof color === "string" ? shade(color, -0.35) : color; const old = this.look; this.look = 0;
    this.quad([x0, low - t, z1], [x1, low - t, z1], [x1, low, z1], [x0, low, z1], dark, null, [0, 0, 1]); this.quad([x0, low - t, z0], [x1, low - t, z0], [x1, low, z0], [x0, low, z0], dark, null, [0, 0, -1]);
    for (const [q, s] of [[x0, -1], [x1, 1]]) { this.quad([q, low - t, z1], [q, low, z1], [q, y + h, m], [q, y + h - t, m], dark, null, [s, 0, 0]); this.quad([q, low - t, z0], [q, low, z0], [q, y + h, m], [q, y + h - t, m], dark, null, [s, 0, 0]); }
    this.look = old; if (side) { const o = this.look; this.look = side[1]; for (const [q, s] of [[x, -1], [x + w, 1]]) this.tri([q, y, z], [q, y, z + d], [q, y + h, m], side[0], null, [s, 0, 0]); this.look = o; }
    return this;
  }
  /** Figura de pixels com volume: cada pixel vira um bloco. `depth(x, y)` diz até onde ele avança para a frente. */
  voxels(pix, w, h, s, back, depth, glow = null, sy = s) {
    const on = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : pix[y * w + x]); const D = (x, y) => (on(x, y) ? depth(x, y) : -1e9); const old = this.glow;
    const X = (i) => (i - w / 2) * s; const Y = (j) => (h - j) * sy;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = on(x, y); if (!c) continue; const z = D(x, y); this.glow = glow?.(c) || 0;
      let e = x + 1; if (!(x > 0 && on(x - 1, y) === c && D(x - 1, y) === z)) { while (e < w && on(e, y) === c && D(e, y) === z) e++; this.quad([X(x), Y(y + 1), z], [X(e), Y(y + 1), z], [X(e), Y(y), z], [X(x), Y(y), z], c, null, [0, 0, 1]); if (back != null) this.quad([X(x), Y(y + 1), back], [X(e), Y(y + 1), back], [X(e), Y(y), back], [X(x), Y(y), back], c, null, [0, 0, -1]); }
      const b = back ?? 0; const side = (n, dir) => { const q = Math.max(b, n); if (q >= z) return; if (dir === 0) this.quad([X(x), Y(y), q], [X(x + 1), Y(y), q], [X(x + 1), Y(y), z], [X(x), Y(y), z], c, null, [0, 1, 0]); if (dir === 1) this.quad([X(x), Y(y + 1), q], [X(x), Y(y + 1), z], [X(x), Y(y), z], [X(x), Y(y), q], c, null, [-1, 0, 0]); if (dir === 2) this.quad([X(x + 1), Y(y + 1), q], [X(x + 1), Y(y + 1), z], [X(x + 1), Y(y), z], [X(x + 1), Y(y), q], c, null, [1, 0, 0]); };
      side(D(x, y - 1), 0); side(D(x - 1, y), 1); side(D(x + 1, y), 2);
    }
    this.glow = old; return this;
  }
  done() {
    const n = this.v.length / 13; const buf = new ArrayBuffer(n * STRIDE); const f = new Float32Array(buf); const i8 = new Int8Array(buf); const u8 = new Uint8Array(buf); const { v } = this;
    for (let i = 0; i < n; i++) { const s = i * 13; const o = i * STRIDE; f[o / 4] = v[s]; f[o / 4 + 1] = v[s + 1]; f[o / 4 + 2] = v[s + 2]; for (let k = 0; k < 3; k++) i8[o + 12 + k] = Math.round(v[s + 3 + k] * 127); i8[o + 15] = v[s + 6]; for (let k = 0; k < 3; k++) u8[o + 16 + k] = v[s + 7 + k]; u8[o + 19] = Math.round(v[s + 10] * 255); f[o / 4 + 5] = v[s + 11]; f[o / 4 + 6] = v[s + 12]; }
    return { data: buf, count: n, flat: this.flat };
  }
}
/** Matriz 3×4 de uma instância: posição, giro em y, escala e inclinação em x (`tilt`) ou z (`roll`). */
const M = new Float32Array(12);
export function pose(x, y, z, yaw = 0, sx = 1, sy = sx, sz = sx, tilt = 0, roll = 0) {
  const c = Math.cos(yaw); const s = Math.sin(yaw); const ct = Math.cos(tilt); const st = Math.sin(tilt); const cr = Math.cos(roll); const sr = Math.sin(roll);
  // R = Ry · Rx · Rz
  M[0] = (c * cr + s * st * sr) * sx; M[1] = (-c * sr + s * st * cr) * sy; M[2] = s * ct * sz; M[3] = x;
  M[4] = ct * sr * sx; M[5] = ct * cr * sy; M[6] = -st * sz; M[7] = y;
  M[8] = (-s * cr + c * st * sr) * sx; M[9] = (s * sr + c * st * cr) * sy; M[10] = c * ct * sz; M[11] = z;
  return M;
}
