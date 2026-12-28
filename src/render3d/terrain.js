import { TILE, hash2 } from "../core/util.js";
import { T } from "../world/tiles.js";
import { Mesh, pose } from "./mesh.js";
import { GROUND, WATER } from "./patterns.js";

/*
 * TERRENO — o chão pintado do jogo vira relevo: serra facetada, rio rebaixado e margens. Onde se anda continua plano,
 * então colisão e regras não mudam. Dividido em blocos: só o que está à vista é desenhado e só o que mudou é refeito.
 */
const N = 22; const DEEP = 9;
const kindOf = (t) => (t === T.ROCK ? 2 : t === T.WATER ? 1 : 0);
const STONE = [["#77707f", "#6c6575", "#847d8b"], ["#77707f", "#6c6575", "#847d8b"], ["#7d7480", "#736a74", "#8b8089"], ["#8d8b99", "#a5a7b3", "#e8eef2"]];

export class Terrain {
  constructor(engine) { this.e = engine; this.world = null; }
  reset() { for (const k of this.keys || []) this.e.drop(k); this.keys = new Set(); this.stale = new Set(); }
  /** `season` muda a cor da serra; `world` novo refaz tudo. */
  use(world, season) {
    if (this.world === world && this.season === season && this.keys?.size) return;
    this.reset(); this.world = world; this.season = season; this.kinds = Uint8Array.from(world.tiles, kindOf); this.measure();
  }
  /** Distância de cada canto de tile até o terreno aberto mais próximo: quanto mais fundo na serra, mais alto. */
  measure() {
    const { cols, rows } = this.world; const W = cols + 1; const H = rows + 1; const d = (this.depth = new Uint8Array(W * H)); const q = [];
    const rock = (c, r) => c < 0 || r < 0 || c >= cols || r >= rows || this.kinds[r * cols + c] === 2;
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { if (rock(c, r) && rock(c - 1, r) && rock(c, r - 1) && rock(c - 1, r - 1)) d[r * W + c] = 255; else q.push(r * W + c); }
    for (let i = 0; i < q.length; i++) { const k = q[i]; const c = k % W; const r = (k - c) / W; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c + a; const y = r + b; if (x >= 0 && y >= 0 && x < W && y < H && d[y * W + x] > d[k] + 1) { d[y * W + x] = d[k] + 1; q.push(y * W + x); } } }
  }
  /** A encosta que fica entre a câmera e um caminho sobe devagar, para nunca esconder quem anda atrás dela. */
  high(c, r) {
    const { cols } = this.world; const rock = (x, y) => x < 0 || y < 0 || x >= cols || this.kinds[y * cols + x] === 2; let n = 0; while (n < 11 && rock(c, r - 1 - n) && rock(c - 1, r - 1 - n)) n++;
    const d = Math.min(9, this.depth[r * (cols + 1) + c]); return Math.min(24 + d * 19 + hash2(c, r, 61) * (8 + d * 6), 7 + n * 23 + hash2(c, r, 64) * 5);
  }
  /** Altura da serra em um ponto do mundo; zero onde se anda. */
  at(x, z) {
    const { cols, rows } = this.world; const c = Math.floor(x / TILE); const r = Math.floor(z / TILE); if ((c < 0 || c >= cols || r < 0) && r < rows - 14) return 170; if (c < 0 || r < 0 || c >= cols || r >= rows || this.kinds[r * cols + c] !== 2) return 0;
    const u = x / TILE - c; const v = z / TILE - r; return (this.high(c, r) * (1 - u) + this.high(c + 1, r) * u) * (1 - v) + (this.high(c, r + 1) * (1 - u) + this.high(c + 1, r + 1) * u) * v;
  }
  /** Avisado dos tiles repintados: a malha só muda quando um rio ganha ponte ou uma passagem se abre. */
  touch(list) {
    let deep = false; const { cols } = this.world;
    for (const [c, r] of list) { const k = r * cols + c; const n = kindOf(this.world.tiles[k]); if (this.kinds[k] === n) continue; deep ||= n === 2 || this.kinds[k] === 2; this.kinds[k] = n; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) this.stale.add(`g:${Math.floor((c + a) / N)}:${Math.floor((r + b) / N)}`); }
    if (deep) { this.measure(); for (const k of this.keys) this.stale.add(k); }
  }
  draw(v) {
    const w = this.world; const m = pose(0, 0, 0);
    for (let y = Math.max(0, Math.floor(v.y0 / TILE / N)); y <= Math.min(Math.ceil(w.rows / N) - 1, Math.floor(v.y1 / TILE / N)); y++) for (let x = Math.max(0, Math.floor(v.x0 / TILE / N)); x <= Math.min(Math.ceil(w.cols / N) - 1, Math.floor(v.x1 / TILE / N)); x++) {
      const key = `g:${x}:${y}`; if (this.stale.has(key)) { this.e.drop(key); this.stale.delete(key); } this.keys.add(key);
      this.e.batch(key, () => this.block(x, y)).push(m, 1, 1, 1, 1, 0, 0, 0);
    }
    if (v.y1 > w.height - 400) this.e.batch("sea", () => { const g = new Mesh(); g.pat("spots").box(-4000, -8, 0, 8000, 1.6, 4000, "#2f6c90"); return g.done(); }).push(pose(w.width / 2, 0, w.height), 1, 1, 1, 1, 0, 0, 0);
    this.e.batch("far:" + this.season, () => this.far()).push(m, 1, 1, 1, 1, 0, 0, 0);
    this.e.batch("beyond", () => { const g = new Mesh(); g.pat("leaf").box(-4000, -14, -4000, 8000, 1, 8000, "#9fb09a"); return g.done(); }).push(pose(w.width / 2, 0, w.height / 2), ...[[0.42, 0.55, 0.36], [0.36, 0.5, 0.34], [0.6, 0.5, 0.3], [0.95, 1, 1.02]][this.season], 1, 0, 0, 0);
  }
  /** Cordilheira fora do mapa, a oeste, norte e leste: o mundo termina nela, e não no vazio. */
  far() {
    const g = new Mesh(); const { width: W, height: H } = this.world; const S = STONE[this.season]; g.pat("rock"); let n = 0;
    const peak = (x, z, R, h) => { n++; const N = 7; const at = (i, k, y) => { const a = (i % N) / N * 6.283 + n; const q = R * k * (0.8 + hash2(n, i % N, 71) * 0.4); return [x + Math.cos(a) * q, y * (0.86 + hash2(n, i % N, 72) * 0.28), z + Math.sin(a) * q]; }; const top = [x, h, z];
      for (let i = 0; i < N; i++) { const o = [Math.cos((i + 0.5) / N * 6.283 + n), 0.7, Math.sin((i + 0.5) / N * 6.283 + n)]; const a = at(i, 1, -14); const b = at(i + 1, 1, -14); const c = at(i, 0.5, h * 0.52); const d = at(i + 1, 0.5, h * 0.52); a[1] = b[1] = -14; const tone = S[(i + n) % 2]; g.tri(a, b, c, tone, null, o).tri(b, d, c, S[(i + n + 1) % 2], null, o).tri(c, d, top, h > 330 ? "#e6ebf0" : S[2], null, o); } };
    for (let row = 0; row < 4; row++) { const gap = 150 + row * 45; const out = 70 + row * 190; const tall = 150 + row * 105;
      const put = (x, z, side) => { const k = hash2(Math.round(x), Math.round(z), 73); peak(x + (side ? 0 : (k - 0.5) * 90), z + (side ? (k - 0.5) * 90 : 0), gap * (0.62 + k * 0.3), tall * (0.75 + k * 0.6)); };
      for (let z = -out; z < H + 500 - row * 60; z += gap) { put(-out, z, 1); put(W + out, z, 1); } for (let x = -out; x < W + out; x += gap) put(x, -out, 0); }
    return g.done();
  }
  block(bx, by) {
    const g = new Mesh(); const w = this.world; const { cols, rows } = w; const kind = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? 0 : this.kinds[r * cols + c]); const white = [255, 255, 255]; const S = STONE[this.season];
    for (let r = by * N; r < Math.min(rows, (by + 1) * N); r++) for (let c = bx * N; c < Math.min(cols, (bx + 1) * N); c++) {
      const k = kind(c, r); const x = c * TILE; const z = r * TILE; const X = x + TILE; const Z = z + TILE;
      if (k !== 2) {
        // Tiles planos seguidos viram um retângulo só.
        let e = c + 1; const end = Math.min(cols, (bx + 1) * N); while (e < end && kind(e, r) === k) e++; const y = k ? -DEEP + 3 : 0; const E = e * TILE; const u0 = c / cols; const u1 = e / cols; const v0 = r / rows; const v1 = (r + 1) / rows;
        g.pat(k ? WATER : GROUND).quad([x, y, z], [E, y, z], [E, y, Z], [x, y, Z], white, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [0, 1, 0]);
        for (let q = c; q < e; q++) { const a = q * TILE; const b = a + TILE; const bank = (p1, p2, o) => { g.pat("spots").quad([p1[0], -DEEP - 6, p1[1]], [p2[0], -DEEP - 6, p2[1]], [p2[0], 0, p2[1]], [p1[0], 0, p1[1]], "#b39d6d", null, o); };
          if (k === 1) { if (kind(q, r - 1) !== 1) bank([a, z], [b, z], [0, 0, 1]); if (kind(q, r + 1) !== 1) bank([a, Z], [b, Z], [0, 0, -1]); if (kind(q - 1, r) !== 1) bank([a, z], [a, Z], [1, 0, 0]); if (kind(q + 1, r) !== 1) bank([b, z], [b, Z], [-1, 0, 0]); } else if ((r === rows - 1 && !k) || q === 0 || q === cols - 1) { g.pat("spots"); if (r === rows - 1) g.quad([a, -14, Z], [b, -14, Z], [b, 0, Z], [a, 0, Z], "#6a5b3f", null, [0, 0, 1]); } }
        c = e - 1; continue;
      }
      const h = [this.high(c, r), this.high(c + 1, r), this.high(c + 1, r + 1), this.high(c, r + 1)]; const p = [[x, h[0], z], [X, h[1], z], [X, h[2], Z], [x, h[3], Z]]; const tone = S[Math.floor(hash2(c, r, 62) * 3)]; const cap = Math.min(...h) > 120 ? S[2] : tone;
      g.pat("rock"); if (hash2(c, r, 63) < 0.5) { g.tri(p[0], p[1], p[2], cap, null, [0, 1, 0]).tri(p[0], p[2], p[3], tone, null, [0, 1, 0]); } else { g.tri(p[0], p[1], p[3], tone, null, [0, 1, 0]).tri(p[1], p[2], p[3], cap, null, [0, 1, 0]); }
      const side = (a, b, o) => { const mid = [(a[0] + b[0]) / 2 + o[0] * 5, 0, (a[2] + b[2]) / 2 + o[2] * 5]; const top = [mid[0] - o[0] * 5, (a[1] + b[1]) / 2, mid[2] - o[2] * 5]; const f = [a[0], -DEEP, a[2]]; const q = [b[0], -DEEP, b[2]]; mid[1] = top[1] * 0.4; g.tri(f, q, mid, tone, null, o).tri(f, mid, a, S[1], null, o).tri(q, b, mid, S[0], null, o).tri(a, mid, b, tone, null, o); };
      if (kind(c, r + 1) !== 2) side(p[3], p[2], [0, 0, 1]); if (kind(c, r - 1) !== 2) side(p[0], p[1], [0, 0, -1]); if (kind(c - 1, r) !== 2) side(p[0], p[3], [-1, 0, 0]); if (kind(c + 1, r) !== 2) side(p[1], p[2], [1, 0, 0]);
    }
    if (!g.v.length) g.pat(0).tri([0, -50, 0], [1, -50, 0], [0, -50, 1], "#000000");
    return g.done();
  }
}
