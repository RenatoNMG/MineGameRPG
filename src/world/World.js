import { TILE } from "../core/util.js";
import { OBJECTS } from "../data/objects.js";
import { BUILDINGS, sizeOf } from "../data/buildings.js";
import { Structure } from "./Structure.js";
import { T, isSolidTile, isGround } from "./tiles.js";
import { PathFinder } from "./Path.js";

/*
 * WORLD — o terreno: tiles, recursos naturais, colisão e caminhos.
 * Não conhece economia. As construções entram aqui só como obstáculo e lugar.
 */
const BIN = 8 * TILE; // Lado da gaveta que agrupa objetos vizinhos: buscas locais não olham o mapa inteiro.
/** Largura do mundo nos jogos salvos antes de o mapa crescer. */
export const OLD_COLS = 176;
export class World {
  constructor(map) {
    this.cols = map.cols;
    this.rows = map.rows;
    this.width = map.cols * TILE;
    this.height = map.rows * TILE;
    this.tiles = map.tiles;
    this.center = map.center;
    this.clear = 0; // Raio livre em volta da fogueira principal; só vale depois que ela existe.
    this.ridge = map.ridge;
    this.lots = map.lots || []; this.yards = map.yards || [];
    this.objects = []; this.bins = new Map(); this.binW = Math.ceil(this.width / BIN) + 1;
    this.nodes = {};
    this.grid = new Map();
    this.solid = new Uint8Array(this.cols * this.rows);
    this.taken = new Uint8Array(this.cols * this.rows); // Tiles ocupados por construções.
    this.traffic = new Float32Array(this.cols * this.rows);
    this.changed = {}; // Tiles alterados por trilhas e estradas; vão para o save.
    this.gone = [];
    this.nextId = 0;
    this.dirtyTiles = [];
    this.st = new Structure(this);
    for (let k = 0; k < this.solid.length; k++) this.solid[k] = isSolidTile(this.tiles[k]) ? 1 : 0;
    this.home = map.home ?? this.ridge.length;
    for (const o of map.objects) if (o.skip) this.nextId++; else this.add(o.type, o.x, o.y, o);
    this.native = this.nextId; // Daqui para cima, os números são de coisas criadas durante o jogo.
    this.finder = new PathFinder(this);
  }

  tile(c, r) { return c < 0 || r < 0 || c >= this.cols || r >= this.rows ? T.ROCK : this.tiles[r * this.cols + c]; }
  setTile(c, r, t) {
    const k = r * this.cols + c;
    this.tiles[k] = t;
    this.changed[k] = t;
    this.dirtyTiles.push([c, r]);
  }

  /** Um tile é intransponível por terreno, objeto, parede ou móvel. Único lugar que decide isso. */
  fix(k) {
    const v = isSolidTile(this.tiles[k]) || this.grid.get(k)?.length || this.st.blocks(k) ? 1 : 0;
    if (v && !this.solid[k]) this.closed?.(k);
    this.solid[k] = v;
  }

  /* ---------- Objetos ---------- */
  add(type, x, y, extra = {}) {
    const def = OBJECTS[type];
    const o = { ...extra, type, x, y, def, id: this.nextId++, amount: def.amount || 0, dmg: 0, shake: 0 };
    this.insert(o);
    return o;
  }
  insert(o) {
    this.objects.push(o); const q = this.binOf(o); if (!this.bins.has(q)) this.bins.set(q, []); this.bins.get(q).push(o);
    if (o.def.item || o.def.loot) (this.nodes[o.type] ||= []).push(o);
    this.index(o);
  }
  remove(o) {
    for (const k of o.cells) {
      const list = this.grid.get(k);
      const i = list ? list.indexOf(o) : -1;
      if (i >= 0) list.splice(i, 1);
      this.fix(k);
    }
    o.cells = [];
    const i = this.objects.indexOf(o);
    if (i >= 0) this.objects.splice(i, 1);
    const q = this.bins.get(this.binOf(o)); if (q?.includes(o)) q.splice(q.indexOf(o), 1);
    const n = this.nodes[o.type];
    if (n?.includes(o)) n.splice(n.indexOf(o), 1);
  }
  binOf(o) { return Math.floor(o.y / BIN) * this.binW + Math.floor(o.x / BIN); }
  /** Visita os objetos de um retângulo do mundo, em pixels. */
  within(x0, y0, x1, y1, visit) {
    for (let r = Math.max(0, Math.floor(y0 / BIN)); r <= Math.floor(y1 / BIN); r++) for (let c = Math.max(0, Math.floor(x0 / BIN)); c <= Math.min(this.binW - 1, Math.floor(x1 / BIN)); c++) for (const o of this.bins.get(r * this.binW + c) || []) if (o.x >= x0 && o.x <= x1 && o.y >= y0 && o.y <= y1) visit(o);
  }
  box(o) {
    if (o.b) {
      const d = BUILDINGS[o.b.type];
      if (d.flat && d.w === 1 && o.b.done !== false) return { x: o.b.c * TILE + 7, y: o.b.r * TILE + 12, w: TILE - 14, h: TILE - 18 };
      if (d.flat || o.b.done === false) return null;
      return { x: o.b.c * TILE + 3, y: o.b.r * TILE + 14, w: d.w * TILE - 6, h: d.h * TILE - 18 };
    }
    if (!o.def.box) return null;
    const [bx, by, w, h] = o.def.box;
    return { x: o.x + bx, y: o.y + by, w, h };
  }
  index(o) {
    const b = this.box(o);
    o.cells = b ? this.cells(b) : [];
    for (const k of o.cells) { if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(o); this.fix(k); }
  }
  reindex(o) { for (const k of o.cells) { const l = this.grid.get(k); l.splice(l.indexOf(o), 1); this.fix(k); } this.index(o); }

  cells(b) {
    const list = [];
    for (let r = Math.floor(b.y / TILE); r <= Math.floor((b.y + b.h - 0.01) / TILE); r++) for (let c = Math.floor(b.x / TILE); c <= Math.floor((b.x + b.w - 0.01) / TILE); c++) list.push(r * this.cols + c);
    return list;
  }

  /* ---------- Recursos naturais ---------- */
  nearestNode(type, x, y, skip = null, max = 1500) {
    let best = null;
    let bd = max;
    if (!this.nodes[type]?.length) return null; const c0 = Math.floor(x / BIN); const r0 = Math.floor(y / BIN);
    // Anéis de gavetas: para quando nada mais longe pode ganhar do que já se achou.
    for (let k = 0; (k - 1) * BIN < bd; k++) for (let r = r0 - k; r <= r0 + k; r++) for (let c = c0 - k; c <= c0 + k; c += r === r0 - k || r === r0 + k || !k ? 1 : k * 2) {
      if (c < 0 || c >= this.binW) continue; const list = this.bins.get(r * this.binW + c); if (!list) continue;
      for (const o of list) { if (o.type !== type || skip?.has(o.id)) continue; const d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; best = o; } }
    }
    return best;
  }
  /** Tira até `want` do nó; o que se esgota some e volta depois de alguns dias. */
  harvest(o, want, t) {
    if (!o || o.amount <= 0) return 0;
    const n = o.amount - want < 0.35 ? o.amount : want; // Restos mínimos saem no último golpe: senão o recurso nunca se renovaria.
    o.amount -= n;
    if (o.amount <= 0.01) { this.remove(o); this.gone.push({ o, at: o.def.once ? -2 : t + o.def.regrow * 24 }); }
    return n;
  }
  regrow(t) {
    for (let i = this.gone.length - 1; i >= 0; i--) {
      const { o, at } = this.gone[i];
      if (at < 0 || t < at) continue;
      const k = Math.floor((o.y - 6) / TILE) * this.cols + Math.floor(o.x / TILE);
      if (this.taken[k] || this.tiles[k] === T.ROAD || (o.def.box && this.tiles[k] === T.PATH)) continue;
      o.amount = o.def.amount; o.dmg = 0;
      this.insert(o);
      this.gone.splice(i, 1);
    }
  }

  /* ---------- Construções ---------- */
  canPlace(type, c, r, size = null) {
    const d = size ? { ...BUILDINGS[type], ...size } : BUILDINGS[type];
    if (c < 3 || r < 3 || c + d.w > this.cols - 3 || r + d.h > this.rows - 3) return false;
    for (let y = r - 1; y <= r + d.h; y++) for (let x = c - 1; x <= c + d.w; x++) {
      const k = y * this.cols + x;
      if (this.taken[k]) return false;
      const inside = x >= c && x < c + d.w && y >= r && y < r + d.h;
      if (inside && (isSolidTile(this.tiles[k]) || this.tiles[k] === T.ROAD)) return false;
      if (y === r + d.h && isSolidTile(this.tiles[k])) return false;
    }
    const cx = c + d.w / 2;
    const cy = r + d.h / 2;
    if (Math.hypot(cx - this.center.c, (cy - this.center.r) * 1.2) < this.clear) return false; // A fogueira fica livre.
    if (d.near === "water" && !this.byWater(c, r, d)) return false;
    if (d.near === "ridge" && !this.ridge.some((q) => Math.hypot(q.c - cx, q.r - cy) < 7)) return false;
    return true;
  }

  byWater(c, r, d) { for (let y = r - 2; y < r + d.h + 2; y++) for (let x = c - 2; x < c + d.w + 2; x++) if (this.tile(x, y) === T.WATER) return true; return false; }

  place(b) {
    const d = { ...BUILDINGS[b.type], ...sizeOf(b) };
    for (let y = b.r; y < b.r + d.h; y++) for (let x = b.c; x < b.c + d.w; x++) { const k = y * this.cols + x; this.taken[k] = 1; if (this.tiles[k] === T.ROCK) { this.tiles[k] = T.GRASS; this.fix(k); } /* Obra antiga onde hoje há montanha. */ }
    const area = { x: b.c * TILE - 4, y: b.r * TILE, w: d.w * TILE + 8, h: d.h * TILE + 10 };
    for (const o of [...this.objects]) if ((o.def.item || o.def.loot) && o.x > area.x && o.x < area.x + area.w && o.y - 6 > area.y && o.y - 6 < area.y + area.h) { this.remove(o); this.gone.push({ o, at: -1 }); }
    if (b.lot) return null; // Imóvel feito de peças: as paredes é que ocupam o lugar.
    const obj = this.add("building", (b.c + d.w / 2) * TILE, d.flat ? b.r * TILE + 8 : (b.r + d.h) * TILE - 4, { b });
    return obj;
  }
  objectOf(b) { return this.objects.find((o) => o.b === b); }
  unplace(b) {
    const d = sizeOf(b);
    if (b.lot) this.st.clear(b);
    for (let y = b.r; y < b.r + d.h; y++) for (let x = b.c; x < b.c + d.w; x++) this.taken[y * this.cols + x] = 0;
    const o = this.objectOf(b);
    if (o) this.remove(o);
  }

  /** Procura lugar em espiral a partir do centro (ou da serra, para minas). */
  findSite(type, rnd = Math.random) {
    const d = BUILDINGS[type];
    const from = d.near === "ridge" ? this.ridge[Math.floor(rnd() * this.home)] : this.center;
    const min = d.near ? 0 : d.group === "Campo" ? 11 : 5;
    for (let rad = min; rad < 40; rad += 1) {
      const start = rnd() * 6.28;
      const n = 10 + rad * 2;
      for (let i = 0; i < n; i++) {
        const a = start + (i / n) * Math.PI * 2;
        const c = Math.round(from.c + Math.cos(a) * rad - d.w / 2);
        const r = Math.round(from.r + Math.sin(a) * rad * 0.8 - d.h / 2);
        if (this.canPlace(type, c, r) && this.finder.find(this.center.c, this.center.r + 2, c + Math.floor(d.w / 2), r + d.h, 0)) return { c, r };
      }
    }
    return null;
  }

  /* ---------- Colisão do jogador e dos animais ---------- */
  hitsObject(b) {
    for (const k of this.cells(b)) for (const o of this.grid.get(k) || []) {
      const q = this.box(o);
      if (q && b.x < q.x + q.w && b.x + b.w > q.x && b.y < q.y + q.h && b.y + b.h > q.y) return o;
    }
    return null;
  }
  blocked(x, y, hw = 9, hh = 6) {
    const b = { x: x - hw, y: y - hh, w: hw * 2, h: hh * 2 };
    if (b.x < 0 || b.y < 0 || b.x + b.w > this.width || b.y + b.h > this.height) return true;
    return this.cells(b).some((k) => isSolidTile(this.tiles[k]) || this.st.blocks(k)) || !!this.hitsObject(b);
  }
  /** Move eixo por eixo em passos curtos, para deslizar em paredes sem atravessá-las. */
  move(body, dx, dy) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8));
    let hit = false;
    for (let i = 0; i < steps; i++) {
      const nx = body.x + dx / steps;
      const ny = body.y + dy / steps;
      if (!this.blocked(nx, body.y, body.hw, body.hh)) body.x = nx; else hit = true;
      if (!this.blocked(body.x, ny, body.hw, body.hh)) body.y = ny; else hit = true;
    }
    return !hit;
  }
  freeSpot(x, y, hw = 10, hh = 7) {
    if (!this.blocked(x, y, hw, hh)) return { x, y };
    for (let d = 12; d < 500; d += 12) for (let a = 0; a < 12; a++) {
      const px = x + Math.cos((a * Math.PI) / 6) * d;
      const py = y + Math.sin((a * Math.PI) / 6) * d;
      if (!this.blocked(px, py, hw, hh)) return { x: px, y: py };
    }
    return { x, y };
  }

  /* ---------- Trilhas ---------- */
  /** Quem passa muito pelo mesmo lugar abre caminho. */
  tread(k) {
    if ((this.traffic[k] += 1) < 46) return;
    this.traffic[k] = 0;
    if (isGround(this.tiles[k]) && !this.taken[k]) this.setTile(k % this.cols, Math.floor(k / this.cols), T.PATH);
  }
  fadeTraffic() { for (let i = 0; i < this.traffic.length; i++) this.traffic[i] *= 0.86; }

  serialize() { return { cols: this.cols, changed: this.changed, gone: this.gone.map(({ o, at }) => [o.id, Math.round(at)]), st: this.st.serialize() }; }
  restore(s) {
    // Jogos salvos antes de o mapa crescer contam os tiles pela largura antiga.
    const cols = s.cols || OLD_COLS; const at = (k) => (cols === this.cols ? +k : Math.floor(k / cols) * this.cols + (k % cols));
    for (const [k, t] of Object.entries(s.changed)) { this.tiles[at(k)] = t; this.changed[at(k)] = t; this.fix(at(k)); }
    this.st.restore(cols === this.cols || !s.st ? s.st : { ...s.st, cells: s.st.cells.map((v, i) => (i % 3 ? v : at(v))) });
    const byId = new Map(this.objects.map((o) => [o.id, o]));
    for (const [id, at] of s.gone) { const o = byId.get(id); if (o) { this.remove(o); this.gone.push({ o, at }); } }
  }
}
