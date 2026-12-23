import { TILE, seeded, hash2 } from "../core/util.js";
import { T } from "./tiles.js";

/*
 * VALE DE ELDOR — mapa único, gerado de um seed fixo: serra ao norte, rio a leste, lago a sudoeste.
 * Mudar a ordem dos objetos altera os ids do save (aumente SAVE_VERSION se fizer isso).
 */
const px = (c) => (c + 0.5) * TILE;
const base = (r) => (r + 1) * TILE - 4;

export function generateValley() {
  const cols = 104;
  const rows = 78;
  const center = { c: 48, r: 41 };
  const tiles = new Uint8Array(cols * rows);
  const objects = [];
  const used = new Set();
  const rnd = seeded(20261);
  const get = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? T.ROCK : tiles[r * cols + c]);
  const set = (c, r, t) => { if (c >= 0 && r >= 0 && c < cols && r < rows) tiles[r * cols + c] = t; };
  const put = (type, c, r, extra) => { objects.push({ type, x: px(c), y: base(r), ...extra }); used.add(r * cols + c); };
  const free = (c, r) => !used.has(r * cols + c);

  const riverAt = (r) => 77 + Math.sin(r / 9) * 5 + Math.sin(r / 4) * 1.2;
  const ridgeAt = (c) => 8 + Math.sin(c / 7) * 2.6 + Math.sin(c / 2.7) * 1.1;
  const lake = (c, r) => ((c - 20) / 9) ** 2 + ((r - 62) / 5.5) ** 2;

  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const n = hash2(c, r);
    let t = n < 0.08 ? T.FLOWER : n < 0.32 ? T.DARK : T.GRASS;
    const rv = Math.abs(c - riverAt(r));
    if (rv < 2.4 || lake(c, r) < 1) t = T.WATER;
    else if (rv < 3.4 || lake(c, r) < 1.3) t = T.SAND;
    if (r < ridgeAt(c)) t = T.ROCK;
    set(c, r, t);
  }
  // Vau natural: o rio tem passagem a leste da aldeia.
  for (let c = 68; c < 90; c++) if (get(c, 42) === T.WATER || get(c, 42) === T.SAND) { set(c, 42, T.PATH); set(c, 43, T.PATH); }

  const ridge = [];
  for (let c = 24; c < 70; c += 4) { const r = Math.ceil(ridgeAt(c)); ridge.push({ c, r: r + 2 }); }

  const shoals = [];
  for (let r = 14; r < rows - 4; r += 5) { const c = Math.round(riverAt(r)); if (r < 40 || r > 45) shoals.push([c - 1, r]); }
  shoals.push([15, 60], [20, 58], [25, 61], [18, 65], [23, 65]);
  for (const [c, r] of shoals) put("shoal", c, r);

  const near = (c, r) => Math.hypot(c - center.c, (r - center.r) * 1.15);
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    const t = get(c, r);
    if (!free(c, r) || t === T.WATER || t === T.PATH || t === T.ROCK) continue;
    const n = rnd();
    const k = rnd();
    if (t === T.SAND) { if (n < 0.16) put("claypit", c, r); else if (n < 0.36) put("reed", c, r); continue; }
    const edge = c < 3 || r > rows - 4 || c > cols - 4;
    if (edge) { if ((c + r) % 2 === 0) put("tree", c, r, { v: Math.floor(n * 3) }); continue; }
    const d = near(c, r);
    if (d < 5) continue;
    if (get(c, r - 1) === T.ROCK || get(c, r - 2) === T.ROCK || get(c, r - 3) === T.ROCK) {
      if (n < 0.07) put("rock", c, r); else if (n < 0.1) put("copper", c, r); else if (n < 0.13) put("coal", c, r); else if (n < 0.155) put("iron", c, r); else if (n < 0.163) put("crystal", c, r);
      continue;
    }
    const forest = 0.1 + 0.16 * Math.max(0, Math.sin(c / 9 + 1) * Math.cos(r / 8)) + (c < 32 ? 0.08 : 0);
    const open = d < 15 ? 0.22 : d < 21 ? 0.6 : 1;
    if (n < forest * open) { if (free(c - 1, r) && free(c, r - 1)) put("tree", c, r, { v: Math.floor(k * 3) }); } else if (n < 0.262) { if (k < 0.3) put("rock", c, r); } else if (n < 0.285) put("bush", c, r);
    else if (n < 0.297) put("reed", c, r);
    else if (n < 0.305) put("herb", c, r);
    else if (n < 0.311 && d > 14) put("burrow", c, r);
    else if (n < 0.326 && d < 24) put(k < 0.55 ? "branch" : "pebble", c, r);
  }
  put("campfire", center.c, center.r);
  return { cols, rows, tiles, objects, center, ridge };
}
