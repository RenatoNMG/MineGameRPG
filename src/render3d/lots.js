import { TILE } from "../core/util.js";
import { WALLS, FLOORS, ROOFS } from "../data/walls.js";
import { sizeOf } from "../data/buildings.js";
import { DOOR } from "../world/Structure.js";
import { shade } from "../rendering/paint.js";
import { Mesh } from "./mesh.js";

/*
 * IMÓVEIS DE PEÇAS — paredes finas no meio do tile, ligadas às vizinhas, com vão de porta e janela de verdade. Cada imóvel tem três malhas:
 * fechado (visto da rua), aberto (paredes baixas, menos as do fundo) e telhado. Só são refeitas quando o imóvel muda (b.ver).
 * As malhas usam coordenadas a partir do canto noroeste do terreno.
 */
export const HIGH = 60; const LOW = 13; const THICK = 9;
const TEX = { log: "log", plain: "plain", board: "board", brick: "brick", panel: "panel", glass: "glass" };
const FTEX = { spots: "spots", board: "board", tile: "tile", weave: "weave", parquet: "parquet" };

/** Portas do imóvel: posição, material e se a passagem corre de leste a oeste. */
export function doorsIn(st, b) {
  const z = sizeOf(b); const out = []; const free = (k) => !st.wall[k] && !st.room[k];
  for (let r = b.r; r < b.r + z.h; r++) for (let c = b.c; c < b.c + z.w; c++) { const k = st.key(c, r); if (st.wall[k] && st.cut[k] === DOOR) out.push({ k, c, r, ns: !(st.wall[k - 1] && st.wall[k + 1]) && !!(st.wall[k - st.cols] || st.wall[k + st.cols]), glass: st.wall[k] === 8, out: { n: free(k - st.cols), s: free(k + st.cols), w: free(k - 1), e: free(k + 1) } }); }
  return out;
}
/** `far`: null para o imóvel fechado, ou o lado (n, s, w, e) que continua alto quando se vê por dentro. */
export function walls(st, b, far) {
  const open = !!far; const step = { n: -st.cols, s: st.cols, w: -1, e: 1 }[far] || 0;
  const g = new Mesh(); const z = sizeOf(b); const W = (k) => st.wall[k];
  for (let r = b.r; r < b.r + z.h; r++) for (let c = b.c; c < b.c + z.w; c++) {
    const k = st.key(c, r); const m = W(k); if (!m) continue; const { look, art } = WALLS[m]; const x = (c - b.c + 0.5) * TILE; const y = (r - b.r + 0.5) * TILE; const tex = TEX[art]; const face = look[1]; const cap = shade(look[0], 0.1); const cut = st.cut[k];
    const n = W(k - st.cols), s = W(k + st.cols), w = W(k - 1), e = W(k + 1); const back = open && !st.wall[k + step] && !st.room[k + step]; const H = !open || back ? HIGH : LOW; const T = THICK / 2;
    const bar = (x0, z0, x1, z1, y0, y1, color = face, t = tex) => { if (x1 - x0 < 0.1 || z1 - z0 < 0.1 || y1 <= y0) return; g.pat(t).box(x0, y0, z0, x1 - x0, y1 - y0, z1 - z0, color, "bt"); g.pat(0).quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], y1 >= H ? cap : shade(face, 0.1), null, [0, 1, 0]); };
    if (cut && (w || e || (!n && !s))) { opening(false); if (n) bar(x - T, y - 16, x + T, y - T, 0, H); if (s) bar(x - T, y + T, x + T, y + 16, 0, H); } else if (cut) { opening(true); if (w) bar(x - 16, y - T, x - T, y + T, 0, H); if (e) bar(x + T, y - T, x + 16, y + T, 0, H); }
    else { bar(x - T, y - T, x + T, y + T, 0, H); if (n) bar(x - T, y - 16, x + T, y - T, 0, H); if (s) bar(x - T, y + T, x + T, y + 16, 0, H); if (w) bar(x - 16, y - T, x - T, y + T, 0, H); if (e) bar(x + T, y - T, x + 16, y + T, 0, H); }
    // Vão de porta ou janela ao longo da parede.
    function opening(ns) {
      const seg = (a, q, y0, y1, color, t, th = T) => (ns ? bar(x - th, y + a, x + th, y + q, y0, y1, color, t) : bar(x + a, y - th, x + q, y + th, y0, y1, color, t)); const wood = "#5a4030";
      if (cut === DOOR) { const top = Math.min(H, 48); seg(-16, -11, 0, H); seg(11, 16, 0, H); if (H > 48) seg(-11, 11, 48, H); seg(-11, -9.4, 0, top, wood, "bark", T + 1); seg(9.4, 11, 0, top, wood, "bark", T + 1); if (H > 48) seg(-11, 11, 46, 48.4, wood, "bark", T + 1); return; }
      seg(-16, -10, 0, H); seg(10, 16, 0, H); seg(-10, 10, 0, Math.min(H, 19)); if (H <= 19) return; seg(-10, 10, 44, H); g.lit(1); seg(-10, 10, 19, 44, "#8fc0d6", "glass", 1); g.lit(0); seg(-11, 11, 17.6, 20, "#cfb88c", "bark", T + 2); seg(-0.8, 0.8, 19, 44, wood, 0, 1.6); seg(-10, 10, 31, 32.6, wood, 0, 1.6);
    }
    // Chão ao pé da parede: cada quarto de tile continua o piso do cômodo ao lado.
    for (const [a, d] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const q = [k + a, k + d * st.cols, k + a + d * st.cols].find((i) => st.room[i] && !st.wall[i]); if (q == null) continue; const f = FLOORS[st.floor[q]]; g.pat(f ? FTEX[f.art] : "spots").quad([x + (a < 0 ? -16 : 0), 0.35, y + (d < 0 ? -16 : 0)], [x + (a < 0 ? 0 : 16), 0.35, y + (d < 0 ? -16 : 0)], [x + (a < 0 ? 0 : 16), 0.35, y + (d < 0 ? 0 : 16)], [x + (a < 0 ? -16 : 0), 0.35, y + (d < 0 ? 0 : 16)], f ? f.look[0] : "#7d6c4b", null, [0, 1, 0]); }
  }
  if (!g.v.length) g.tri([0, -50, 0], [1, -50, 0], [0, -50, 1], "#000000"); return g.done();
}
/** Folha da porta, com a dobradiça na origem. */
export function leaf(glass) { const g = new Mesh(); if (glass) g.pat("glass").box(0, 1, -0.8, 18.6, 44, 1.6, "#a9d0dd", ""); else g.pat("board").box(0, 1, -1, 18.6, 44, 2, "#9a6538", "").pat(0).box(2, 9, -1.4, 14.6, 2, 2.8, "#6a4226", "").box(2, 34, -1.4, 14.6, 2, 2.8, "#6a4226", ""); g.pat(0).box(15, 21, -2.4, 1.8, 2.4, 4.8, "#e8c25c", ""); return g.done(); }

export function roof(st, b, snow) {
  const g = new Mesh(); const z = sizeOf(b); const [name, base] = ROOFS[b.roof ?? 1]; const tone = name === "Palha" ? "#a28c5c" : base; const color = snow ? shade(tone, 0.68) : tone; const flat = name === "Laje" || name === "Zinco"; const tex = name === "Palha" ? "straw" : name === "Zinco" ? "zinc" : name === "Laje" ? "plain" : "shingle";
  const on = (x, y) => { if (x < 0 || y < 0 || x >= z.w || y >= z.h) return false; const k = st.key(b.c + x, b.r + y); return !!(st.wall[k] || st.room[k]); };
  let top = z.h; let low = -1; for (let y = 0; y < z.h; y++) for (let x = 0; x < z.w; x++) if (on(x, y)) { top = Math.min(top, y); low = Math.max(low, y); }
  const z0 = top * TILE; const z1 = (low + 1) * TILE; const mid = (z0 + z1) / 2; const half = Math.max(16, (z1 - z0) / 2); const rise = flat ? 0 : Math.min(half * 0.62, 58); const E = HIGH + (flat ? 5 : -2);
  const at = (v) => E + rise * Math.max(0, 1 - Math.abs(v - mid) / half); const edge = shade(color, -0.4); const gable = (() => { for (let i = 0; i < z.w * z.h; i++) { const k = st.key(b.c + (i % z.w), b.r + Math.floor(i / z.w)); if (st.wall[k]) return WALLS[st.wall[k]]; } return WALLS[1]; })();
  for (let y = 0; y < z.h; y++) for (let x = 0; x < z.w; x++) {
    if (!on(x, y)) continue; const X = x * TILE; const Z = y * TILE; const cuts = [Z, Z + TILE]; if (!flat && mid > Z && mid < Z + TILE) cuts.splice(1, 0, mid);
    const l = !on(x - 1, y); const r = !on(x + 1, y); const n = !on(x, y - 1); const s = !on(x, y + 1); const xa = X - (l ? 3 : 0); const xb = X + TILE + (r ? 3 : 0);
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i]; const q = cuts[i + 1]; const ya = at(a); const yb = at(q); const up = [0, 1, yb < ya ? 0.5 : -0.5]; const L = Math.hypot(1, rise / half);
      g.pat(tex).quad([xa, ya, a], [xb, ya, a], [xb, yb, q], [xa, yb, q], color, [[xa / 32, ((a > mid ? 1 : -1) * (a - mid) * L) / 32], [xb / 32, ((a > mid ? 1 : -1) * (a - mid) * L) / 32], [xb / 32, ((q > mid ? 1 : -1) * (q - mid) * L) / 32], [xa / 32, ((q > mid ? 1 : -1) * (q - mid) * L) / 32]], up);
      g.pat(0); if (l) g.quad([xa, ya, a], [xa, yb, q], [xa, yb - 4, q], [xa, ya - 4, a], edge, null, [-1, 0, 0]); if (r) g.quad([xb, ya, a], [xb, yb, q], [xb, yb - 4, q], [xb, ya - 4, a], edge, null, [1, 0, 0]);
      if (!flat) { g.pat(TEX[gable.art]); const y0 = HIGH - 3; if (l) g.quad([X + 11, y0, a], [X + 11, y0, q], [X + 11, yb, q], [X + 11, ya, a], gable.look[1], null, [-1, 0, 0]); if (r) g.quad([X + 21, y0, a], [X + 21, y0, q], [X + 21, yb, q], [X + 21, ya, a], gable.look[1], null, [1, 0, 0]); }
    }
    g.pat(0); const lip = flat ? 9 : 4; const skirt = (v, d) => { const ya = at(v); const drop = ya > HIGH + 6 ? ya - HIGH + 3 : lip; g.quad([xa, ya, v + d * 3], [xb, ya, v + d * 3], [xb, ya - drop, v + d * 3], [xa, ya - drop, v + d * 3], drop > lip ? gable.look[1] : edge, null, [0, 0, d]); g.pat(tex).quad([xa, ya, v], [xb, ya, v], [xb, ya, v + d * 3], [xa, ya, v + d * 3], color, null, [0, 1, 0]).pat(0); };
    if (n) skirt(Z, -1); if (s) skirt(Z + TILE, 1);
    if (flat && (x * 7 + y * 3) % 11 === 0) g.pat("panel").cube(X + 16, E, Z + 16, 18, 8, 14, "#8b96a0").pat("glass").cube(X + 16, E + 8, Z + 16, 15, 1, 11, "#a9d9ea");
  }
  if (!g.v.length) g.tri([0, -50, 0], [1, -50, 0], [0, -50, 1], "#000000"); return g.done();
}
