import { TILE, seeded, hash2 } from "../core/util.js";
import { T } from "./tiles.js";
import { PLACES } from "../data/places.js";
import { OLD, expand, biomeOf, BIOMES } from "./lands.js";

/*
 * O VALE DE ELDOR — onde o jogo começa, gerado de um seed fixo. Ninguém mora aqui no começo.
 * Serra ao norte (com um vale escondido e uma gruta fechada), rio a leste, mata fechada e ruínas além dele, brejo ao sul.
 * Mudar a ordem dos objetos altera os ids do save. Coisa nova entra em lands.js, que só acrescenta no fim da lista.
 */
const px = (c) => (c + 0.5) * TILE;
const base = (r) => (r + 1) * TILE - 4;
export const CAMP = { c: 58, r: 82 };
/** Regiões com nome: a primeira que contém o ponto vale. */
export const REGIONS = [
  { id: "hidden", name: "Vale Escondido", c: 92, r: 7.5, a: 14, b: 4.6 },
  { id: "grotto", name: "Gruta de Cristal", c: 30, r: 7, a: 8, b: 4 },
  { id: "grove", name: "Bosque Ancestral", c: 150, r: 98, a: 10, b: 9 },
  { id: "ruins", name: "Ruínas de Eldor", c: 146, r: 40, a: 16, b: 11 },
  { id: "salt", name: "Salinas", c: 167, r: 66, a: 8, b: 7 },
  { id: "marsh", name: "Brejo do Sul", c: 74, r: 118, a: 22, b: 9 },
  { id: "lake", name: "Lago Manso", c: 26, r: 104, a: 13, b: 9 }
];
const inside = (z, c, r, k = 1) => ((c - z.c) / z.a) ** 2 + ((r - z.r) / z.b) ** 2 < k;
export const riverAt = (r) => 112 + Math.sin(r / 9) * 5 + Math.sin(r / 4) * 1.2;
const ridgeAt = (c) => 17 + Math.sin(c / 7) * 2.6 + Math.sin(c / 2.7) * 1.1;
export function regionOf(c, r) {
  const land = biomeOf(c, r); if (land !== "vale") return BIOMES[land].name; if (c >= OLD.cols || r >= OLD.rows) return "Fronteira do vale";
  const z = REGIONS.find((q) => inside(q, c, r)); if (z) return z.name;
  if (r < ridgeAt(c) + 9) return "Pé da serra"; if (c > riverAt(r) + 3) return "Mata fechada"; if (c < 34) return "Bosque do oeste"; return "Vale de Eldor";
}
/** Ponte quebrada: linhas do rio que viram caminho depois do conserto. */
export const BRIDGE = { r: 78, from: 104, to: 124 };

/** O mundo inteiro: o vale, gerado como sempre foi, e as terras novas em volta. */
export const generateWilds = () => expand(valley(), riverAt);
function valley() {
  const { cols, rows } = OLD; const center = { ...CAMP };
  const tiles = new Uint8Array(cols * rows); const objects = []; const used = new Set(); const rnd = seeded(70531);
  const get = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? T.ROCK : tiles[r * cols + c]);
  const set = (c, r, t) => { if (c >= 0 && r >= 0 && c < cols && r < rows) tiles[r * cols + c] = t; };
  const free = (c, r) => !used.has(r * cols + c);
  const put = (type, c, r, extra) => { objects.push({ type, x: px(c), y: base(r), ...extra }); used.add(r * cols + c); };
  const Z = Object.fromEntries(REGIONS.map((z) => [z.id, z]));

  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const n = hash2(c, r); let t = n < 0.08 ? T.FLOWER : n < 0.32 ? T.DARK : T.GRASS;
    const rv = Math.abs(c - riverAt(r)); const lake = inside({ ...Z.lake, a: 10, b: 6 }, c, r); const shore = inside({ ...Z.lake, a: 11.6, b: 7.3 }, c, r);
    if (c > riverAt(r) + 4 && n > 0.2 && n < 0.62) t = T.DARK;
    if (inside(Z.salt, c, r)) t = T.SAND;
    if (inside(Z.marsh, c, r)) { const m = Math.sin(c / 2.3) * Math.cos(r / 1.9) + hash2(c, r, 3) * 0.7; t = m > 0.95 ? T.WATER : m > 0.55 ? T.SAND : T.DARK; }
    if (rv < 2.4 || lake) t = T.WATER; else if (rv < 3.4 || shore) t = T.SAND;
    if (r < ridgeAt(c)) t = T.ROCK;
    if (inside(Z.hidden, c, r) || inside(Z.grotto, c, r)) t = n < 0.4 ? T.DARK : T.GRASS;
    set(c, r, t);
  }
  // Passagens fechadas por entulho: só abrem com a ferramenta certa.
  const gate = (c0, type, z) => { for (let r = Math.round(z.r + z.b) - 1; r <= Math.ceil(ridgeAt(c0)) + 1; r++) for (let c = c0; c < c0 + 2; c++) if (get(c, r) === T.ROCK || r > z.r + z.b) { set(c, r, T.PATH); if (r < ridgeAt(c)) put(type, c, r); else used.add(r * cols + c); } };
  gate(92, "rubble", Z.hidden); gate(30, "boulder", Z.grotto);
  // Vau natural, muito ao sul. No meio do mapa, só os restos de uma ponte.
  for (let c = BRIDGE.from - 6; c < BRIDGE.to + 6; c++) for (const r of [122, 123]) if (get(c, r) === T.WATER || get(c, r) === T.SAND) set(c, r, T.PATH);

  const ridge = []; for (let c = 26; c < 104; c += 4) ridge.push({ c, r: Math.ceil(ridgeAt(c)) + 2 }); for (let c = 124; c < 168; c += 5) ridge.push({ c, r: Math.ceil(ridgeAt(c)) + 2 });

  for (const p of PLACES) if (!p.far) { put("site", p.c, p.r, { site: p.id }); for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) used.add((p.r + y) * cols + p.c + x); }
  // Ruínas: restos de paredes de uma cidade esquecida.
  for (const [c, r, w, h] of [[134, 33, 8, 6], [146, 32, 7, 5], [154, 40, 8, 7], [135, 44, 7, 6], [146, 46, 6, 5]]) for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) { const edge = x === c || y === r || x === c + w - 1 || y === r + h - 1; if (edge && hash2(x, y, 9) < 0.62 && free(x, y)) put("ruinwall", x, y); else if (!edge && hash2(x, y, 5) < 0.5) set(x, y, T.PATH); }
  // Cerca viva de espinhos em volta do bosque ancestral.
  for (let r = 84; r < 114; r++) for (let c = 134; c < 166; c++) { const q = ((c - Z.grove.c) / 11.5) ** 2 + ((r - Z.grove.r) / 10.5) ** 2; if (q > 0.8 && q < 1.16 && free(c, r)) put("thicket", c, r); }

  for (let r = 24; r < rows - 4; r += 5) { const c = Math.round(riverAt(r)); if (Math.abs(r - 78) > 3 && r < 118) put("shoal", c - 1, r); }
  for (const [c, r] of [[20, 101], [26, 99], [31, 103], [22, 107], [29, 108]]) put("shoal", c, r);

  const near = (c, r) => Math.hypot(c - center.c, (r - center.r) * 1.15);
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    const t = get(c, r); if (!free(c, r) || t === T.WATER || t === T.PATH || t === T.ROCK) continue;
    const n = rnd(); const k = rnd(); const v = { v: Math.floor(k * 3) };
    if (inside(Z.hidden, c, r)) { if (n < 0.07) put("tin", c, r); else if (n < 0.13) put("herb", c, r); else if (n < 0.2) put("tree", c, r, v); else if (n < 0.24) put("burrow", c, r); else if (n < 0.27) put("crystal", c, r); continue; }
    if (inside(Z.grotto, c, r)) { if (n < 0.13) put("crystal", c, r); else if (n < 0.24) put("rock", c, r); else if (n < 0.3) put("tin", c, r); continue; }
    if (inside(Z.salt, c, r)) { if (n < 0.1) put("salt", c, r); else if (n < 0.2) put("sandpit", c, r); continue; }
    if (inside(Z.grove, c, r)) { if (n < 0.16) put("oldtree", c, r); else if (n < 0.24) put("herb", c, r); else if (n < 0.3) put("bush", c, r); continue; }
    if (inside(Z.marsh, c, r)) { if (n < 0.08) put("claypit", c, r); else if (n < 0.24) put("reed", c, r); else if (n < 0.29) put("rubbertree", c, r); else if (n < 0.33) put("herb", c, r); continue; }
    if (t === T.SAND) { if (n < 0.12) put("claypit", c, r); else if (n < 0.24) put("sandpit", c, r); else if (n < 0.4) put("reed", c, r); continue; }
    if (c < 3 || r > rows - 4 || c > cols - 4) { if ((c + r) % 2 === 0) put("tree", c, r, v); continue; }
    if (inside(Z.ruins, c, r)) { if (n < 0.05) put("tree", c, r, v); else if (n < 0.09) put("bush", c, r); else if (n < 0.11) put("pebble", c, r); continue; }
    const d = near(c, r); if (d < 5) continue; const east = c > riverAt(r);
    if ([1, 2, 3].some((y) => get(c, r - y) === T.ROCK)) {
      if (n < 0.08) put("rock", c, r); else if (n < 0.13) put("copper", c, r); else if (n < 0.175) put("coal", c, r); else if (n < 0.225 && (c > 74 || c < 26)) put("iron", c, r); else if (east && n < 0.245) put("tin", c, r);
      continue;
    }
    const forest = east ? 0.34 : 0.1 + 0.16 * Math.max(0, Math.sin(c / 9 + 1) * Math.cos(r / 8)) + (c < 34 ? 0.12 : 0); const open = d < 15 ? 0.25 : d < 21 ? 0.6 : 1; const f = forest * open;
    if (n < f) { if (free(c - 1, r) && free(c, r - 1)) put(east && k < 0.05 ? "oldtree" : "tree", c, r, v); continue; }
    const m = (n - f) / (1 - f); // O resto do sorteio: quanto mais aberto, mais variado.
    if (m < 0.012) put("rock", c, r); else if (m < 0.036) put("bush", c, r); else if (m < 0.05) put("reed", c, r); else if (m < 0.058) put("herb", c, r); else if (m < 0.066 && d > 12) put("burrow", c, r); else if (m < (d < 26 ? 0.09 : 0.072)) put(k < 0.55 ? "branch" : "pebble", c, r);
  }
  return { tiles, objects, center, ridge, used };
}
