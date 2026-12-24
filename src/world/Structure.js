import { WALLS, FLOORS, OPENINGS } from "../data/walls.js";
import { FURNITURE } from "../data/furniture.js";
import { sizeOf } from "../data/buildings.js";
import { clamp } from "../core/util.js";

/*
 * ESTRUTURAS — o que se ergue peça a peça: paredes, portas, janelas, pisos e móveis, um por tile.
 * Cada peça pertence a um imóvel (b.lot). Ao mudar, o imóvel recalcula seus cômodos sozinho:
 * espaço cercado por paredes e portas vira cômodo, ganha telhado e um nome conforme os móveis.
 * Não conhece dinheiro nem pessoas.
 */
export const SOLID = 0; export const DOOR = 1; export const WINDOW = 2;
const DIRS = [[0, 1], [-1, 0], [1, 0], [0, -1]];

export class Structure {
  constructor(world) {
    const n = world.cols * world.rows;
    this.w = world; this.cols = world.cols;
    this.wall = new Uint8Array(n); this.cut = new Uint8Array(n); this.floor = new Uint8Array(n);
    this.room = new Uint8Array(n); // 0: ao ar livre; n: cômodo n do imóvel.
    this.furn = new Map(); this.at = new Map(); this.nextId = 1;
  }
  key(c, r) { return r * this.cols + c; }
  blocks(k) { if (this.wall[k] && this.cut[k] !== DOOR) return true; const f = this.at.get(k); return !!f && !FURNITURE[f.type].walk; }
  isWall(c, r) { return !!this.wall[this.key(c, r)]; }

  /* ---------- Peças ---------- */
  setWall(k, mat, cut = SOLID) { this.wall[k] = mat; this.cut[k] = mat ? cut : 0; this.touch(k); }
  setFloor(k, mat) { this.floor[k] = mat; this.w.dirtyTiles.push([k % this.cols, Math.floor(k / this.cols)]); }
  touch(k) { this.w.fix(k); }
  tilesOf(type, c, r) { const d = FURNITURE[type]; const out = []; for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) out.push(this.key(c + x, r + y)); return out; }
  /** Só cabe em tile livre: sem parede, sem outro móvel e dentro do imóvel. */
  fits(b, type, c, r, ignore = null) {
    const d = FURNITURE[type]; const z = sizeOf(b);
    if (c < b.c || r < b.r || c + d.w > b.c + z.w || r + d.h > b.r + z.h) return false;
    return this.tilesOf(type, c, r).every((k) => !this.wall[k] && (!this.at.get(k) || this.at.get(k) === ignore));
  }
  put(b, type, c, r, extra = {}) {
    const o = { id: this.nextId++, type, c, r, b: b.id, wear: 0, ...extra };
    this.furn.set(o.id, o);
    for (const k of this.tilesOf(type, c, r)) { this.at.set(k, o); this.touch(k); }
    return o;
  }
  lift(o) { for (const k of this.tilesOf(o.type, o.c, o.r)) if (this.at.get(k) === o) { this.at.delete(k); this.touch(k); } this.furn.delete(o.id); }
  furnitureOf(b) { return b.furn || []; }
  inside(b, k) { const z = sizeOf(b); const c = k % this.cols; const r = Math.floor(k / this.cols); return c >= b.c && r >= b.r && c < b.c + z.w && r < b.r + z.h; }

  /** Lugar livre ao lado do móvel, de onde se usa. */
  spot(o) {
    const d = FURNITURE[o.type]; const cand = [];
    for (let x = 0; x < d.w; x++) { cand.push([o.c + x, o.r + d.h]); cand.push([o.c + x, o.r - 1]); }
    for (let y = 0; y < d.h; y++) { cand.push([o.c - 1, o.r + y]); cand.push([o.c + d.w, o.r + y]); }
    if (d.walk) cand.unshift([o.c, o.r]);
    return cand.find(([c, r]) => !this.w.solid[this.key(c, r)] && !this.wall[this.key(c, r)]) || cand.find(([c, r]) => !this.w.solid[this.key(c, r)]) || null;
  }

  /* ---------- Cômodos ---------- */
  rebuild(b) {
    const z = sizeOf(b); const { cols } = this;
    const seen = new Set(); b.rooms = []; b.ver = (b.ver || 0) + 1;
    b.furn = [...this.furn.values()].filter((o) => o.b === b.id);
    const idx = (c, r) => this.key(c, r);
    for (let r = b.r; r < b.r + z.h; r++) for (let c = b.c; c < b.c + z.w; c++) this.room[idx(c, r)] = 0;
    for (let r = b.r; r < b.r + z.h; r++) for (let c = b.c; c < b.c + z.w; c++) {
      const k0 = idx(c, r);
      if (seen.has(k0) || this.wall[k0]) continue;
      const tiles = []; const stack = [k0]; let open = false; seen.add(k0);
      while (stack.length) {
        const k = stack.pop(); tiles.push(k);
        const x = k % cols; const y = (k - x) / cols;
        for (const [a, d] of DIRS) {
          const nx = x + a; const ny = y + d; const q = idx(nx, ny);
          if (nx < b.c || ny < b.r || nx >= b.c + z.w || ny >= b.r + z.h) { open = true; continue; }
          if (this.wall[q] || seen.has(q)) continue;
          seen.add(q); stack.push(q);
        }
      }
      if (open || b.rooms.length > 60) continue;
      b.rooms.push({ tiles, n: b.rooms.length + 1 });
      for (const k of tiles) this.room[k] = b.rooms.length;
    }
    for (const o of b.furn) { o.indoor = this.room[idx(o.c, o.r)]; }
    for (const m of b.rooms) this.describe(b, m);
    const inside = b.furn.filter((o) => o.indoor);
    const sum = (f, list = inside) => list.reduce((n, o) => n + (FURNITURE[o.type][f] || 0), 0);
    b.beds = sum("beds"); b.store = (b.furn || []).reduce((n, o) => n + (FURNITURE[o.type].store || 0), 0) + 40; /* Caixote também serve ao ar livre. */ b.machines = inside.filter((o) => FURNITURE[o.type].machine);
    b.area = b.rooms.reduce((n, m) => n + m.tiles.length, 0);
    b.comfort = b.area ? b.rooms.reduce((n, m) => n + m.quality * m.tiles.length, 0) / b.area : 0;
    b.watts = sum("watts") + sum("power");
    b.doors = this.doorsOf(b);
    return b;
  }
  describe(b, m) {
    const list = b.furn.filter((o) => o.indoor === m.n).map((o) => FURNITURE[o.type]);
    const has = (f) => list.some((d) => d[f]);
    m.kind = has("machine") ? "Produção" : has("kitchen") ? "Cozinha industrial" : has("cap") || has("counter") ? "Loja" : has("office") ? "Escritório" : has("store") ? "Estoque" : has("sleep") ? (list.filter((d) => d.sleep).length > 2 ? "Dormitório" : "Quarto") : list.some((d) => d.id === "shower" || d.id === "bath" || d.wc || d.id === "basin") ? "Banheiro" : has("cook") || has("food") ? (has("sit") ? "Sala e cozinha" : "Cozinha") : has("sit") || has("fun") ? "Sala" : has("dine") ? "Sala de jantar" : "Cômodo";
    const beauty = list.reduce((n, d) => n + (d.beauty || 0), 0);
    const floor = m.tiles.reduce((n, k) => n + (FLOORS[this.floor[k]]?.tier ?? -1), 0) / m.tiles.length;
    let wall = 0; let walls = 0; let win = 0;
    for (const k of m.tiles) for (const [a, d] of DIRS) { const q = k + a + d * this.cols; if (this.wall[q]) { wall += WALLS[this.wall[q]].tier; walls++; if (this.cut[q] === WINDOW) win++; } }
    const roomy = clamp((m.tiles.length - 4) / 10, -0.5, 1.5);
    m.quality = clamp(1 + floor * 1.1 + (walls ? wall / walls : 0) * 0.9 + Math.min(4, (beauty / m.tiles.length) * 6) + roomy + Math.min(1, win * 0.35) + (has("light") ? 0.5 : 0), 0, 14);
    m.size = m.tiles.length;
  }
  roomAt(b, k) { return b.rooms?.[this.room[k] - 1] || null; }
  /** Portas que dão para fora. */
  doorsOf(b) {
    const out = []; const z = sizeOf(b);
    for (let r = b.r; r < b.r + z.h; r++) for (let c = b.c; c < b.c + z.w; c++) {
      const k = this.key(c, r);
      if (!this.wall[k] || this.cut[k] !== DOOR) continue;
      for (const [a, d] of DIRS) { const q = this.key(c + a, r + d); if (!this.wall[q] && !this.room[q] && !this.w.solid[q]) { out.push([c, r, c + a, r + d]); break; } }
    }
    return out;
  }
  /** Todos os cômodos se alcançam a partir da rua, e todo móvel tem de onde ser usado? */
  check(b) {
    if (!b.rooms.length) return "Nenhum cômodo fechado ainda.";
    if (!b.doors.length) return "Falta uma porta para a rua.";
    const z = sizeOf(b); const { cols } = this; const seen = new Set(); const stack = b.doors.map(([c, r]) => this.key(c, r)); for (const k of stack) seen.add(k);
    while (stack.length) { const k = stack.pop(); const x = k % cols; const y = (k - x) / cols; for (const [a, d] of DIRS) { const nx = x + a; const ny = y + d; const q = this.key(nx, ny); if (nx < b.c || ny < b.r || nx >= b.c + z.w || ny >= b.r + z.h || seen.has(q) || this.w.solid[q]) continue; seen.add(q); stack.push(q); } }
    const lost = b.rooms.find((m) => !m.tiles.some((k) => seen.has(k)));
    if (lost) return `Não há como entrar em: ${lost.kind.toLowerCase()}.`;
    const stuck = b.furn.find((o) => { const q = this.spot(o); return !q || (o.indoor && !seen.has(this.key(...q))); });
    return stuck ? `Ninguém alcança: ${FURNITURE[stuck.type].name.toLowerCase()}.` : null;
  }

  clear(b) {
    const z = sizeOf(b);
    for (const o of [...this.furn.values()]) if (o.b === b.id) this.lift(o);
    for (let r = b.r; r < b.r + z.h; r++) for (let c = b.c; c < b.c + z.w; c++) { const k = this.key(c, r); if (this.wall[k]) this.setWall(k, 0); if (this.floor[k]) this.setFloor(k, 0); this.room[k] = 0; }
    b.rooms = []; b.furn = []; b.doors = []; b.beds = 0;
  }

  /** Só os tiles ocupados vão para o save: [tile, parede, abertura, piso]. */
  serialize() {
    const cells = [];
    for (let k = 0; k < this.wall.length; k++) if (this.wall[k] || this.floor[k]) cells.push(k, this.wall[k] * 4 + this.cut[k], this.floor[k]);
    return { cells, furn: [...this.furn.values()].map(({ indoor, user, ...o }) => o), nextId: this.nextId };
  }
  restore(d) {
    if (!d) return;
    for (let i = 0; i < d.cells.length; i += 3) { const k = d.cells[i]; this.wall[k] = d.cells[i + 1] >> 2; this.cut[k] = d.cells[i + 1] & 3; this.floor[k] = d.cells[i + 2]; this.w.fix(k); }
    for (const o of d.furn) { this.furn.set(o.id, o); for (const k of this.tilesOf(o.type, o.c, o.r)) { this.at.set(k, o); this.w.fix(k); } }
    this.nextId = d.nextId;
  }
}
/** Materiais de uma peça. */
export const wallCost = (mat, cut = 0) => { const out = { ...WALLS[mat].cost }; if (cut) for (const [id, q] of Object.entries(OPENINGS[cut].cost)) out[id] = (out[id] || 0) + q; return out; };
