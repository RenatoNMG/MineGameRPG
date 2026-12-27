import { hash2 } from "../core/util.js";

/* TEXTURAS — desenhos em cinza de 16×16 (um tile), multiplicados pela cor de cada peça. Camada 0: liso. 100: chão pintado. 101: água. */
export const LAYERS = ["flat", "log", "board", "brick", "plain", "panel", "glass", "shingle", "straw", "zinc", "leaf", "bark", "rock", "spots", "tile", "weave", "parquet"];
export const layer = (id) => { const i = LAYERS.indexOf(id); return i < 0 ? 0 : i; };
export const GROUND = 100; export const WATER = 101;

const n = (x, y, k) => hash2(x & 15, y & 15, k);
const ART = {
  flat: () => 0.8,
  log: (x, y) => (y % 4 === 0 ? 0.56 : y % 4 === 1 ? 0.88 : 0.8 - n(x >> 2, y, 1) * 0.1),
  board: (x, y) => (x % 4 === 0 ? 0.6 : 0.8 - n(x >> 2, 3, 2) * 0.1 - (n(x, y >> 2, 3) < 0.12 ? 0.1 : 0)),
  brick: (x, y) => { const row = y >> 2; return y % 4 === 0 || (x + (row % 2 ? 4 : 0)) % 8 === 0 ? 0.6 : 0.82 - n((x + (row % 2 ? 4 : 0)) >> 3, row, 4) * 0.16; },
  plain: (x, y) => 0.82 - n(x, y, 5) * 0.07,
  panel: (x, y) => (x === 0 || y === 0 ? 0.62 : (x === 3 || x === 12) && (y === 3 || y === 12) ? 0.66 : 0.8 - n(x, y, 6) * 0.05),
  glass: (x, y) => (x === 0 || y === 0 ? 0.6 : (x + y) % 16 < 3 ? 0.96 : 0.8),
  shingle: (x, y) => { const row = y >> 2; return y % 4 === 3 ? 0.55 : (x + (row % 2 ? 2 : 0)) % 4 === 0 ? 0.66 : 0.84 - n((x + (row % 2 ? 2 : 0)) >> 2, row, 7) * 0.16; },
  straw: (x, y) => (y % 5 === 4 ? 0.6 : 0.86 - n(x, y >> 2, 8) * 0.24),
  zinc: (x) => (x % 4 === 0 ? 0.62 : x % 4 === 1 ? 0.9 : 0.8),
  leaf: (x, y) => { const v = n(x >> 1, y >> 1, 9); return v < 0.25 ? 0.66 : v > 0.82 ? 0.98 : 0.8; },
  bark: (x, y) => 0.8 - n(x, y >> 2, 10) * 0.24,
  rock: (x, y) => 0.84 - n(x >> 1, y >> 1, 11) * 0.12 - n(x, y, 12) * 0.06,
  spots: (x, y) => (n(x >> 1, y, 13) < 0.12 ? 0.68 : 0.8),
  tile: (x, y) => (x % 8 === 7 || y % 8 === 7 ? 0.68 : 0.82),
  weave: (x, y) => (y % 2 === 0 && (x + y) % 4 === 0 ? 0.68 : 0.8),
  parquet: (x, y) => (y % 4 === 0 || (x + (y % 8 < 4 ? 4 : 0)) % 8 === 0 ? 0.64 : 0.8)
};
export const patternImages = (size) => LAYERS.map((id) => { const d = new Uint8Array(size * size * 4); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = Math.round(ART[id](x, y) * 255); d.set([v, v, v, 255], (y * size + x) * 4); } return d; });
