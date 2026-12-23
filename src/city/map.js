import { TILE, seeded, hash2 } from "../core/util.js";
import { T } from "../world/tiles.js";

/*
 * MAPA DA CIDADE DE ELDOR — ruas em grade, lotes numerados e campo em volta, sempre iguais (seed fixo).
 * Cada lote dá frente (sul) para uma rua. `zone` define preço do terreno e o que combina ali.
 * Mudar a ordem dos objetos ou dos lotes invalida saves: aumente a versão em core/Save.js.
 */
export const ZONES = {
  ind: { name: "Distrito industrial", land: 420 }, shop: { name: "Centro comercial", land: 360 }, pub: { name: "Centro cívico", land: 300 },
  poor: { name: "Vila Baixa", land: 90 }, work: { name: "Bairro dos Operários", land: 150 }, mid: { name: "Jardim do Vale", land: 260 }, rich: { name: "Alto da Serra", land: 720 }
};
/** Faixas de lotes de oeste a leste: [bairro, largura, quantidade]. Entre as colunas passam avenidas. */
const COLS = [[12, 34], [48, 36], [86, 36]];
const STRIPS = [
  { r: 15, h: 13, cols: [["ind", 16, 2], ["ind", 17, 2], ["rich", 17, 2]] },
  { r: 31, h: 11, cols: [["ind", 16, 2], ["shop", 11, 3], ["rich", 17, 2]] },
  { r: 45, h: 10, cols: [["poor", 8, 3], ["pub", 8, 3, 1], ["mid", 11, 3]] },
  { r: 58, h: 10, cols: [["poor", 7, 4], ["shop", 11, 3], ["mid", 11, 3]] },
  { r: 71, h: 9, cols: [["poor", 7, 4], ["shop", 11, 3], ["work", 8, 4]] },
  { r: 84, h: 12, cols: [["ind", 16, 2], ["shop", 11, 3], ["ind", 17, 2]] }
];
const px = (c) => (c + 0.5) * TILE; const base = (r) => (r + 1) * TILE - 4;

export function generateCity() {
  const cols = 142; const rows = 114; const center = { c: 78, r: 51 };
  const tiles = new Uint8Array(cols * rows); const objects = []; const used = new Set(); const rnd = seeded(77031);
  const get = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? T.ROCK : tiles[r * cols + c]);
  const set = (c, r, t) => { if (c >= 0 && r >= 0 && c < cols && r < rows) tiles[r * cols + c] = t; };
  const put = (type, c, r, x) => { objects.push({ type, x: px(c), y: base(r), ...x }); used.add(r * cols + c); };
  const riverAt = (r) => 131 + Math.sin(r / 9) * 3; const ridgeAt = (c) => 7 + Math.sin(c / 7) * 1.8 + Math.sin(c / 2.7);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const n = hash2(c, r); let t = n < 0.05 ? T.FLOWER : n < 0.26 ? T.DARK : T.GRASS;
    const v = Math.abs(c - riverAt(r)); if (v < 2.6) t = T.WATER; else if (v < 3.8) t = T.SAND;
    if (r < ridgeAt(c)) t = T.ROCK;
    set(c, r, t);
  }
  const keep = new Set(); const hold = (c, r, w, h) => { for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) keep.add(y * cols + x); };
  const road = (c, r, w, h) => { for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if (get(x, y) !== T.ROCK) set(x, y, T.ROAD); hold(c - 1, r - 1, w + 2, h + 2); };
  const lots = [];
  for (const s of STRIPS) {
    s.cols.forEach(([zone, w, n, tight], i) => { const [c0, room] = COLS[i]; const gap = tight || (n > 1 ? Math.min(3, Math.floor((room - w * n) / (n - 1))) : 0); const left = tight ? c0 : c0 + Math.floor((room - w * n - gap * (n - 1)) / 2); for (let k = 0; k < n; k++) { lots.push({ c: left + k * (w + gap), r: s.r, w, h: s.h, zone }); hold(left + k * (w + gap) - 1, s.r - 1, w + 2, s.h + 2); } });
    road(10, s.r + s.h, 114, 2);
  }
  for (const c of [10, 46, 84, 122]) road(c, 28, 2, 70);
  // Do centro ao campo, à serra e à estrada de fora.
  road(46, 98, 2, 8); road(84, 98, 2, 8); road(10, 106, 114, 1); road(0, 56, 10, 1); road(46, 11, 2, 17); road(20, 11, 66, 1); road(84, 11, 2, 17);
  // Áreas de trabalho a céu aberto: [tipo, coluna, linha].
  const yards = [["farm", 14, 100], ["farm", 22, 100], ["farm", 30, 100], ["farm", 52, 100], ["pasture", 60, 100], ["forestry", 92, 100], ["mine", 26, 8], ["mine", 58, 8], ["power", 114, 100], ["plaza", 77, 48]];
  for (const [, c, r] of yards) hold(c - 1, r - 1, 6, 7);
  hold(center.c - 6, center.r - 6, 13, 11);
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    const k = r * cols + c; const t = get(c, r); const n = rnd(); const v = rnd();
    if (used.has(k) || t === T.WATER && n > 0.02 || t === T.ROCK || t === T.ROAD) continue;
    if (t === T.WATER) { put("shoal", c, r); continue; }
    if (t === T.SAND) { if (n < 0.12) put("claypit", c, r); else if (n < 0.3) put("reed", c, r); continue; }
    if (keep.has(k)) continue;
    const town = c > 9 && c < 125 && r > 13 && r < 99;
    if (get(c, r - 1) === T.ROCK || get(c, r - 2) === T.ROCK) { if (n < 0.16) put("rock", c, r); else if (n < 0.2) put("copper", c, r); else if (n < 0.24) put("coal", c, r); else if (n < 0.27) put("iron", c, r); else if (n < 0.28) put("crystal", c, r); continue; }
    if (town) { if (n < 0.1 && !used.has(k - 1)) put("tree", c, r, { v: Math.floor(v * 3) }); else if (n < 0.16) put("bush", c, r); else if (n < 0.2) put(v < 0.6 ? "branch" : "pebble", c, r); continue; }
    if (n < 0.2) { if (!used.has(k - 1) && !used.has(k - cols)) put("tree", c, r, { v: Math.floor(v * 3) }); } else if (n < 0.215) put("rock", c, r); else if (n < 0.24) put("bush", c, r); else if (n < 0.255) put("reed", c, r); else if (n < 0.268) put("herb", c, r); else if (n < 0.276) put("burrow", c, r); else if (n < 0.3) put(v < 0.55 ? "branch" : "pebble", c, r);
  }
  return { cols, rows, tiles, objects, center, ridge: [{ c: 30, r: 10 }], lots, yards };
}
