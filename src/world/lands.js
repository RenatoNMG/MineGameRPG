import { TILE, seeded, hash2 } from "../core/util.js";
import { T, isSolidTile } from "./tiles.js";
import { PLACES } from "../data/places.js";

/*
 * TERRAS NOVAS — o mundo além do vale, a leste e ao sul: neve, savana, deserto, selva, campos dourados, praia, mar e vulcão.
 * O vale antigo é gerado antes e entra aqui intacto (mesmos objetos, mesma ordem), para os jogos salvos continuarem valendo.
 */
export const COLS = 256; export const ROWS = 192;
/** Tamanho do vale antigo. */
export const OLD = { cols: 176, rows: 132 };
const VOLCANO = { c: 231, r: 157, a: 20, b: 15 };
const PEAKS = [[201, 20, 9, 4.5], [229, 27, 10, 5], [246, 12, 7, 5], [213, 41, 7, 2.8], [187, 34, 4, 3], [VOLCANO.c, VOLCANO.r - 1, 8, 5.4], [207, 106, 5, 2.4], [243, 119, 5, 3], [192, 132, 4, 2]];
const PONDS = [[214, 119, 4.2, 2.4], [45, 160, 6, 3.2], [22, 148, 4, 2.4], [196, 86, 5, 2.6], [150, 160, 5, 2.6], [222, 47, 5, 2.4]];
const ISLE = { c: 62, r: 187, a: 6.5, b: 2.8 };
const coast = (c) => 178 + Math.sin(c / 11) * 2.4 + Math.sin(c / 4.3) * 1.1;
const oval = (c, r, q) => ((c - q[0]) / q[2]) ** 2 + ((r - q[1]) / q[3]) ** 2;

export const BIOMES = {
  vale: { name: "Vale de Eldor" }, snow: { name: "Tundra Branca", tile: T.SNOW, cold: 1.2 }, savanna: { name: "Savana do Sol", tile: T.DRY }, desert: { name: "Deserto de Ossos", tile: T.DUNE, hot: 1 }, jungle: { name: "Selva do Sul", tile: T.LUSH },
  gold: { name: "Campos Dourados", tile: T.GOLD }, beach: { name: "Praia Longa", tile: T.SAND }, sea: { name: "Mar do Sul", tile: T.WATER }, ash: { name: "Terras de Cinza", tile: T.ASH, hot: 0.6 }
};
/** Em que bioma cai este tile. As fronteiras ondulam, para o mapa não ter linhas retas. */
export function biomeOf(c, r) {
  if (c < OLD.cols && r < OLD.rows) return "vale";
  const x = c + Math.sin(r / 6) * 3 + Math.sin(r / 2.3); const y = r + Math.sin(c / 7) * 3 + Math.sin(c / 2.9); const sea = coast(c);
  if (r > sea) return ((c - ISLE.c) / ISLE.a) ** 2 + ((r - ISLE.r) / ISLE.b) ** 2 < 1 ? "beach" : "sea"; if (r > sea - 4.5) return "beach";
  if (x < OLD.cols + 3 && y < OLD.rows + 3) return "vale";
  if (((x - VOLCANO.c) / VOLCANO.a) ** 2 + ((y - VOLCANO.r) / VOLCANO.b) ** 2 < 1) return "ash";
  if (c >= OLD.cols && y < 146) return y < 54 ? "snow" : y < 98 ? "savanna" : "desert";
  return x < 88 ? "jungle" : x < 184 ? "gold" : "savanna";
}
/** Estação que se sente num ponto do mundo: na tundra é sempre inverno, no deserto e na selva ele nunca chega. */
const ALWAYS = { snow: 3, savanna: 1, desert: 1, jungle: 1, ash: 1, beach: 1, sea: 1, gold: 2 };
export const climateAt = (x, y, season) => ALWAYS[biomeOf(Math.floor(x / TILE), Math.floor(y / TILE))] ?? season;
/** O que nasce em cada terra: [tipo, chance, extra]. */
const GROWS = {
  snow: [["tree", 0.1, { v: 2, s: 3 }], ["rock", 0.014], ["pebble", 0.012], ["branch", 0.014], ["burrow", 0.009], ["bush", 0.008], ["herb", 0.005], ["crystal", 0.003], ["icerock", 0.012]],
  savanna: [["acacia", 0.03], ["baobab", 0.0045], ["reed", 0.05], ["burrow", 0.014], ["branch", 0.02], ["pebble", 0.012], ["bush", 0.012], ["rock", 0.01], ["hive", 0.005], ["claypit", 0.006]],
  desert: [["cactus", 0.03], ["rock", 0.012], ["sandpit", 0.014], ["pebble", 0.016], ["bones", 0.008], ["salt", 0.006], ["deadtree", 0.007], ["branch", 0.006]],
  jungle: [["kapok", 0.1], ["palm", 0.03], ["fern", 0.09], ["rubbertree", 0.012], ["mushroom", 0.02], ["herb", 0.02], ["bush", 0.022], ["burrow", 0.008], ["hive", 0.007], ["branch", 0.016], ["reed", 0.02], ["claypit", 0.006]],
  gold: [["tree", 0.075, { s: 2 }], ["mushroom", 0.024], ["hive", 0.009], ["bush", 0.02], ["branch", 0.02], ["pebble", 0.014], ["burrow", 0.012], ["herb", 0.01], ["rock", 0.012], ["reed", 0.022]],
  beach: [["palm", 0.045], ["shell", 0.06], ["branch", 0.02], ["pebble", 0.01], ["reed", 0.02], ["sandpit", 0.02]],
  ash: [["obsidian", 0.028], ["coal", 0.02], ["iron", 0.02], ["rock", 0.02], ["deadtree", 0.024], ["pebble", 0.012], ["lava", 0.008], ["crystal", 0.004]]
};
/** O vale antigo também ficou mais farto. */
const EXTRA = [["mushroom", 0.011], ["branch", 0.011], ["pebble", 0.008], ["bush", 0.004], ["herb", 0.004], ["hive", 0.0022], ["reed", 0.004]];
/** Baús: [c, r, quanto vale]. O primeiro fica à vista de quem acorda; os outros premiam quem anda. */
const CHESTS = [[63, 86, 0], [48, 88, 0], [71, 74, 0], [57, 66, 1], [40, 82, 1], [84, 88, 1], [31, 73, 1], [92, 66, 1], [17, 90, 1], [70, 104, 1], [54, 112, 1], [100, 92, 1], [12, 60, 1], [82, 45, 1], [50, 42, 1], [132, 72, 2], [148, 82, 2], [130, 100, 2], [166, 96, 2], [140, 58, 2], [168, 32, 2],
  [190, 24, 3], [216, 14, 3], [240, 38, 3], [186, 48, 2], [184, 72, 2], [222, 72, 2], [246, 88, 3], [202, 96, 2], [188, 116, 2], [232, 108, 3], [250, 138, 3], [214, 136, 3], [30, 142, 2], [62, 148, 1], [12, 166, 2], [72, 168, 2], [28, 176, 2], [104, 140, 1], [122, 158, 1], [140, 142, 1], [166, 150, 2], [172, 172, 2], [92, 176, 1], [130, 177, 1], [62, 188, 3], [200, 176, 2], [244, 168, 3], [216, 150, 3], [248, 178, 3]];
/** Veios ao pé das montanhas novas. */
const LODES = [["rock", 0.16], ["coal", 0.08], ["copper", 0.08], ["iron", 0.09], ["tin", 0.06], ["crystal", 0.03]];

export function expand(old, riverAt) {
  const cols = COLS; const rows = ROWS; const tiles = new Uint8Array(cols * rows); const used = new Set(); const rnd = seeded(91207); const objects = old.objects; const ridge = [...old.ridge];
  const get = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? T.ROCK : tiles[r * cols + c]); const free = (c, r) => !used.has(r * cols + c);
  const put = (type, c, r, extra) => { objects.push({ type, x: (c + 0.5) * TILE, y: (r + 1) * TILE - 4, ...extra }); used.add(r * cols + c); };
  for (const k of old.used) used.add(Math.floor(k / OLD.cols) * cols + (k % OLD.cols));
  // A cerca de árvores que fechava o mundo no leste e no sul não existe mais: guarda o número, mas não nasce.
  for (const o of objects) { const c = Math.floor(o.x / TILE); const r = Math.floor((o.y - 6) / TILE); if (o.type === "tree" && c >= 3 && (r > OLD.rows - 4 || c > OLD.cols - 4)) { o.skip = true; used.delete(r * cols + c); } }

  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let t; const n = hash2(c, r); if (c < OLD.cols && r < OLD.rows) { tiles[r * cols + c] = old.tiles[r * OLD.cols + c]; continue; }
    const b = biomeOf(c, r); t = b === "vale" ? (n < 0.08 ? T.FLOWER : n < 0.32 ? T.DARK : T.GRASS) : BIOMES[b].tile; if (b === "gold" && n < 0.13) t = T.FLOWER; if (b === "savanna" && n < 0.05) t = T.SAND; if (b === "sea" && c > 58 && c < 61 && r < ISLE.r) t = T.SAND;
    if (r >= OLD.rows && b !== "sea" && c < OLD.cols) { const v = Math.abs(c - riverAt(r)); if (v < 2.4) t = T.WATER; else if (v < 3.4) t = T.SAND; }
    const pond = Math.min(...PONDS.map((q) => oval(c, r, q))); if (pond < 1) t = T.WATER; else if (pond < 1.7 && b !== "snow" && b !== "jungle") t = T.SAND;
    if (PEAKS.some((q) => oval(c + Math.sin(r * 1.3) * 0.6, r + Math.sin(c / 1.7) * 0.5, q) < 1)) t = T.ROCK;
    if (r < 5 + Math.sin(c / 5) * 1.6 + Math.sin(c / 2.1) || (c > cols - 4 + Math.sin(r / 5) * 1.2 && b !== "sea")) t = T.ROCK;
    tiles[r * cols + c] = t;
  }
  // Vaus de areia no rio do sul: sem eles, metade das terras novas dependeria da ponte.
  for (const f of [149, 169]) for (let c = 100; c < 126; c++) for (const r of [f, f + 1]) if (get(c, r) === T.WATER || get(c, r) === T.SAND) tiles[r * cols + c] = T.PATH;
  for (const [c, r, a, b] of PEAKS) for (const x of [-0.6, 0, 0.6]) { const q = Math.round(c + a * x); let y = Math.round(r); while (get(q, y) === T.ROCK) y++; ridge.push({ c: q, r: y + 2 }); }

  for (const p of PLACES) if (p.far) { put("site", p.c, p.r, { site: p.id }); for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const k = (p.r + y) * cols + p.c + x; used.add(k); if (isSolidTile(tiles[k])) tiles[k] = BIOMES[biomeOf(p.c + x, p.r + y)].tile === T.WATER ? T.SAND : BIOMES[biomeOf(p.c + x, p.r + y)].tile ?? T.GRASS; } }
  // Muros engolidos pela selva, em volta do templo.
  for (const [c, r, w, h] of [[30, 152, 7, 5], [48, 152, 6, 5], [31, 164, 6, 5]]) for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if ((x === c || y === r || x === c + w - 1 || y === r + h - 1) && hash2(x, y, 9) < 0.55 && free(x, y) && !isSolidTile(get(x, y))) put("ruinwall", x, y);
  for (let r = 134; r < 176; r += 5) if (Math.abs(r - 149) > 2 && Math.abs(r - 169) > 2) put("shoal", Math.round(riverAt(r)) - 1, r);
  for (let c = 8; c < cols - 6; c += 7) { const r = Math.ceil(coast(c)) + 1; if (get(c, r) === T.WATER) put("shoal", c, r); }
  for (const [c, r] of PONDS) if (get(c, r) === T.WATER) put("shoal", c, r);
  for (const [c, r, tier] of CHESTS) { let done = false; for (let k = 0; k < 7 && !done; k++) for (let i = 0; i < 8 && !done; i++) { const x = Math.round(c + Math.cos(i * 0.785) * k); const y = Math.round(r + Math.sin(i * 0.785) * k); if (free(x, y) && !isSolidTile(get(x, y)) && get(x, y) !== T.PATH) { put("chest", x, y, { tier }); done = true; } } }

  const roll = (list, n) => { for (const q of list) if ((n -= q[1]) < 0) return q; return null; };
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    const t = get(c, r); if (!free(c, r) || t === T.WATER || t === T.PATH || t === T.ROCK) continue; const n = rnd(); const k = rnd(); const base = { v: Math.floor(k * 3) }; const inOld = c < OLD.cols && r < OLD.rows;
    if (inOld) { if (r > OLD.rows - 4 || c > OLD.cols - 4) { if (n < 0.16) put("tree", c, r, base); } else if (t !== T.SAND && Math.hypot(c - 58, (r - 82) * 1.15) > 6) { const q = roll(EXTRA, n); if (q) put(q[0], c, r); } continue; }
    if (c < 3) { if ((c + r) % 2 === 0) put(biomeOf(c, r) === "jungle" ? "kapok" : "tree", c, r, base); continue; }
    const b = biomeOf(c, r); if ([1, 2].some((y) => get(c, r - y) === T.ROCK) && r > 5) { const q = roll(LODES, n); if (q) { put(q[0], c, r); continue; } }
    if (b === "vale") { if (n < 0.12) put("tree", c, r, base); else { const q = roll(EXTRA, (n - 0.12) / 2); if (q) put(q[0], c, r); } continue; }
    if (t === T.SAND && b !== "beach") { if (n < 0.1) put("reed", c, r); else if (n < 0.17) put(b === "desert" || b === "jungle" ? "palm" : "claypit", c, r); continue; }
    const q = roll(GROWS[b] || [], n); if (q && (n > 0.12 || (free(c - 1, r) && free(c, r - 1)))) put(q[0], c, r, { ...base, ...q[2] });
  }
  // O mundo acaba em montanha a oeste e a leste (a serra fecha o norte e o mar fecha o sul). Vem por último: o sorteio dos objetos não pode mudar.
  for (let r = 0; r < rows; r++) for (const c of [0, 1, 2, 3, 4, 5, cols - 7, cols - 6, cols - 5, cols - 4, cols - 3, cols - 2, cols - 1]) { const deep = c < 9 ? c : cols - 1 - c; if (biomeOf(c, r) !== "sea" && deep < 4 + Math.sin(r / 4.7 + c) * 0.9 + Math.sin(r / 1.9) * 0.8) tiles[r * cols + c] = T.ROCK; }
  for (const o of objects) { const c = Math.floor(o.x / TILE); if ((c < 7 || c > cols - 8) && get(c, Math.floor((o.y - 6) / TILE)) === T.ROCK) o.skip = true; }
  return { cols, rows, tiles, objects, center: old.center, ridge, home: old.ridge.length };
}
