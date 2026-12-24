import { FURNITURE } from "../data/furniture.js";
import { DOOR, WINDOW } from "../world/Structure.js";
import { sizeOf } from "../data/buildings.js";
import { clamp } from "../core/util.js";

/*
 * PLANTAS — desenham casas, lojas e fábricas em coordenadas do lote e devolvem uma lista de peças.
 * Quem constrói (NPC ou a fundação da cidade) só segue a lista. `Plan.from` lê um imóvel pronto para reformá-lo.
 * Nenhum móvel é aceito se trancar um cômodo ou ficar sem ter de onde ser usado.
 */
export class Plan {
  constructor(w, h, rnd) { Object.assign(this, { w, h, rnd, wall: new Uint8Array(w * h), cut: new Uint8Array(w * h), floor: new Uint8Array(w * h), items: [], rooms: [] }); this.occ = Array(w * h).fill(null); }
  static from(st, b, rnd) {
    const z = sizeOf(b); const p = new Plan(z.w, z.h, rnd);
    for (let y = 0; y < z.h; y++) for (let x = 0; x < z.w; x++) { const k = st.key(b.c + x, b.r + y); const i = y * z.w + x; p.wall[i] = st.wall[k]; p.cut[i] = st.cut[k]; p.floor[i] = st.floor[k]; }
    for (const o of b.furn) p.mark({ type: o.type, x: o.c - b.c, y: o.r - b.r, old: o });
    p.rooms = b.rooms.map((m) => { const xs = m.tiles.map((k) => (k % st.cols) - b.c); const ys = m.tiles.map((k) => Math.floor(k / st.cols) - b.r); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1, kind: m.kind }; });
    p.old = { wall: p.wall.slice(), cut: p.cut.slice(), floor: p.floor.slice() };
    return p;
  }
  i(x, y) { return y * this.w + x; }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }

  /** Cômodo com `w` por `h` livres; as paredes em volta aproveitam as que já existem. */
  room(x, y, w, h, wall, floor, kind) {
    if (x < 1 || y < 1 || x + w > this.w - 1 || y + h > this.h - 1) return null;
    for (let r = y - 1; r <= y + h; r++) for (let c = x - 1; c <= x + w; c++) { const i = this.i(c, r); const edge = r < y || c < x || r === y + h || c === x + w; if (edge) { if (!this.wall[i]) this.wall[i] = wall; } else { this.wall[i] = 0; this.cut[i] = 0; this.floor[i] = floor; } }
    const m = { x, y, w, h, kind }; this.rooms.push(m); return m;
  }
  open(x, y, kind = DOOR) { const i = this.i(x, y); if (this.wall[i]) this.cut[i] = kind; }
  /** Janelas na parede de cima ou de baixo, longe das portas. */
  windows(m, every = 3) { for (const y of [m.y - 1, m.y + m.h]) { const out = y < m.y ? y - 1 : y + 1; for (let x = m.x + 1; x < m.x + m.w; x += every) { const i = this.i(x, y); if (this.wall[i] && !this.cut[i] && !this.cut[i - 1] && !this.cut[i + 1] && (!this.inside(x, out) || (!this.wall[this.i(x, out)] && !this.floor[this.i(x, out)]))) this.cut[i] = WINDOW; } } }

  cells(type, x, y) { const d = FURNITURE[type]; const out = []; for (let r = 0; r < d.h; r++) for (let c = 0; c < d.w; c++) out.push(this.inside(x + c, y + r) ? this.i(x + c, y + r) : -1); return out; }
  mark(o) { for (const i of this.cells(o.type, o.x, o.y)) this.occ[i] = o; this.items.push(o); }
  unmark(o) { for (const i of this.cells(o.type, o.x, o.y)) this.occ[i] = null; this.items.splice(this.items.indexOf(o), 1); }
  free(i) { return (!this.wall[i] || this.cut[i] === DOOR) && (!this.occ[i] || FURNITURE[this.occ[i].type].walk); }
  beside(i) { const x = i % this.w; const out = []; if (x) out.push(i - 1); if (x < this.w - 1) out.push(i + 1); if (i >= this.w) out.push(i - this.w); if (i + this.w < this.w * this.h) out.push(i + this.w); return out; }
  /** Da calçada chega-se a todo cômodo, porta e móvel? */
  ok() {
    const seen = new Uint8Array(this.w * this.h); const stack = [];
    for (let x = 0; x < this.w; x++) { const i = this.i(x, this.h - 1); if (this.free(i)) { seen[i] = 1; stack.push(i); } }
    while (stack.length) for (const q of this.beside(stack.pop())) if (!seen[q] && this.free(q)) { seen[q] = 1; stack.push(q); }
    for (let i = 0; i < seen.length; i++) if (this.floor[i] && this.free(i) && !seen[i]) return false;
    return this.items.every((o) => { const own = this.cells(o.type, o.x, o.y); return (FURNITURE[o.type].walk && own.some((i) => seen[i])) || own.some((i) => this.beside(i).some((q) => seen[q] && !own.includes(q) && !this.cut[q])); });
  }
  put(type, x, y) {
    const cells = this.cells(type, x, y); const d = FURNITURE[type];
    if (cells.some((i) => i < 0 || this.wall[i] || !this.floor[i] || this.occ[i])) return null;
    if (!d.walk && cells.some((i) => this.beside(i).some((q) => this.cut[q] === DOOR))) return null;
    const o = { type, x, y }; this.mark(o);
    if (d.walk && !d.on) return o;
    if (this.ok()) return o; this.unmark(o); return null;
  }
  /** Procura lugar em um cômodo. pref: back (parede do fundo), side, mid, front, aisle (corredores). */
  furnish(m, type, pref = "back") {
    const d = FURNITURE[type]; const list = [];
    for (let y = m.y; y <= m.y + m.h - d.h; y++) for (let x = m.x; x <= m.x + m.w - d.w; x++) {
      const back = y - m.y; const front = m.y + m.h - d.h - y; const side = Math.min(x - m.x, m.x + m.w - d.w - x);
      const v = pref === "back" ? back * 10 + side * 0.4 : pref === "side" ? side * 10 + back : pref === "mid" ? -Math.min(back, front, side + 1) * 6 + Math.abs(front - back) : pref === "front" ? front * 10 + side : (y - m.y) % 2 * 60 + back * 2 + side * 0.2;
      list.push([v + this.rnd() * (pref === "aisle" ? 0.1 : 1.2), x, y]);
    }
    list.sort((a, b) => a[0] - b[0]);
    for (const [, x, y] of list.slice(0, 40)) { const o = this.put(type, x, y); if (o) return o; }
    return null;
  }

  /** Lista de peças em coordenadas do mundo: piso, paredes e, por fim, móveis. Em reforma, só o que mudou. */
  pieces(b) {
    const out = []; const old = this.old;
    for (let i = 0; i < this.wall.length; i++) if (this.floor[i] && !(old && old.floor[i] === this.floor[i])) out.push({ t: "floor", mat: this.floor[i], c: b.c + (i % this.w), r: b.r + Math.floor(i / this.w) });
    for (let i = 0; i < this.wall.length; i++) { if (old && old.wall[i] === this.wall[i] && old.cut[i] === this.cut[i]) continue; if (this.wall[i] || old?.wall[i]) out.push({ t: "wall", mat: this.wall[i], cut: this.cut[i], c: b.c + (i % this.w), r: b.r + Math.floor(i / this.w) }); }
    for (const o of this.items) if (!o.old) out.push({ t: "furn", type: o.type, c: b.c + o.x, r: b.r + o.y });
    return out;
  }
}

/* ---------- Gosto ---------- */
/** Materiais por estilo, do mais barato ao mais caro: [parede, piso, telhado]. */
export const STYLES = {
  rustico: { name: "rústico", steps: [[1, 1, 0], [1, 2, 0], [3, 2, 3], [7, 6, 2], [7, 6, 2]] },
  classico: { name: "clássico", steps: [[2, 1, 0], [4, 2, 1], [4, 3, 1], [5, 6, 6], [5, 7, 6]] },
  colorido: { name: "alegre", steps: [[1, 1, 0], [3, 2, 4], [3, 5, 3], [5, 5, 4], [5, 6, 4]] },
  moderno: { name: "moderno", steps: [[2, 1, 5], [3, 4, 5], [6, 3, 7], [6, 6, 7], [8, 7, 7]] }
};
export const STYLE_IDS = Object.keys(STYLES);

/* ---------- Casas ---------- */
/** Cabana de um cômodo só: cabe em qualquer lote e é o que uma pessoa sozinha dá conta de erguer. */
export function cabinPlan(lot, { beds = 2, style = "rustico", rnd }) {
  const [wall, floor, roof] = STYLES[style].steps[0]; const w = clamp(4 + Math.ceil(beds / 2), 5, lot.w - 2); const h = clamp(lot.h - 4, 3, 4); const p = new Plan(lot.w, lot.h, rnd);
  const x = 1 + Math.floor(rnd() * (lot.w - 1 - w)); const m = p.room(x, lot.h - 2 - h, w, h, wall, floor, "sala"); if (!m) return null; p.open(m.x + 1 + Math.floor(rnd() * (w - 2)), m.y + h); p.windows(m, 3);
  for (let i = 0; i < Math.min(beds, 4); i++) p.furnish(m, "bed1"); for (const t of ["stove0", "box", "basin"]) p.furnish(m, t); p.furnish(m, "table", "mid"); p.furnish(m, "chair", "mid");
  return p.items.some((o) => FURNITURE[o.type].beds) ? { plan: p, roof } : null;
}
/** `tier` 0 a 4; `beds` é quantas pessoas vão morar. Devolve { plan, roof }. */
export function homePlan(lot, { beds = 2, tier = 1, style = "rustico", rnd, full = false, hobby = "tv" }) {
  if (lot.h < 9) return cabinPlan(lot, { beds, style, rnd });
  const [wall, floor, roof] = STYLES[style].steps[tier]; const iw = lot.w - 2;
  for (let shrink = 0; shrink < 4; shrink++) {
    const p = new Plan(lot.w, lot.h, rnd);
    const width = Math.max(5, Math.min(iw, [5, 6 + Math.floor(rnd() * 2), 8 + Math.floor(rnd() * 3), 11 + Math.floor(rnd() * 3), 13 + Math.floor(rnd() * 3)][tier]) - shrink);
    const rooms = Math.max(1, Math.min(Math.ceil(beds / 2), Math.floor((width - 2) / 3))); const bath = tier > 2 ? 3 : 2;
    const deep = lot.h - 4; const d1 = tier > 2 && deep > 7 ? 4 : 3; const d2 = Math.max(2, Math.min(tier > 2 ? 4 : 3, deep - d1));
    const x0 = 1 + Math.floor(rnd() * (iw - width + 1)); const top = lot.h - 1 - (d1 + d2 + 3) + 1; const flip = rnd() < 0.5;
    // Fundos: quartos e banheiro. Frente: sala e, nas maiores, cozinha separada (às vezes recuada, formando um L).
    let left = width - bath - rooms; const back = []; for (let i = 0; i < rooms; i++) { const w = Math.floor(left / (rooms - i)); left -= w; back.push(["quarto", w]); } back.splice(Math.floor(rnd() * (back.length + 1)), 0, ["banho", bath]); if (flip) back.reverse();
    const south = top + d1 + 1; const split = width >= 9 ? Math.floor(width * 0.42) : 0;
    const living = p.room(flip && split ? x0 + split + 1 : x0, south, width - (split ? split + 1 : 0), d2, wall, floor, "sala");
    const cook = split ? p.room(flip ? x0 : x0 + width - split, south, split, d2 - (rnd() < 0.5 && d2 > 2 ? 1 : 0), wall, tier > 1 ? 3 : floor, "cozinha") : living;
    let x = x0; const made = []; let bad = !living || !cook;
    for (const [kind, w] of back) { const m = p.room(x, top, w, d1, wall, kind === "banho" ? (tier ? 8 : 1) : floor, kind); if (!m || w < 2) { bad = true; break; } made.push(m); x += w + 1; }
    if (bad) continue;
    for (const m of made) { let dx = m.x + Math.floor(m.w / 2); if (p.wall[p.i(dx, south)]) dx = dx > m.x ? dx - 1 : dx + 1; p.open(dx, south - 1); }
    if (split) p.open(flip ? living.x - 1 : living.x + living.w, south + Math.min(1, cook.h - 1));
    p.open(living.x + Math.floor(living.w / 2), south + d2);
    for (const m of p.rooms) p.windows(m, 3);
    if (!p.ok()) continue;
    const bedrooms = made.filter((m) => m.kind === "quarto"); const wc = made.find((m) => m.kind === "banho");
    const bed = ["mat", "bed1", "bed1", "bed2", "bed2"][tier]; const wide = ["bed1", "bed1", "bedD", "bedD", "bedL"][tier];
    let need = beds; let failed = false;
    if (beds > 1 && tier > 1 && p.furnish(bedrooms[0], wide)) need -= 2;
    for (let i = 0; need > 0 && i < 12; i++) if (p.furnish(bedrooms[(i + (tier > 1 ? 1 : 0)) % bedrooms.length], bed)) need--; else if (i > 9) failed = true;
    if (failed && shrink < 3) continue;
    p.furnish(wc, tier ? "toilet" : "basin"); p.furnish(wc, tier > 3 ? "bath" : tier ? "shower" : "toilet");
    p.furnish(cook, tier > 1 ? (tier > 3 ? "stove2" : "stove1") : "stove0"); p.furnish(cook, tier > 1 ? (tier > 3 ? "fridge2" : "fridge1") : "box"); if (tier > 1) p.furnish(cook, "sink");
    p.furnish(cook, tier > 3 ? "tableL" : "table", "mid"); p.furnish(cook, "chair", "mid");
    if (full) for (const t of EXTRAS(tier, hobby)) p.furnish(["wardrobe1", "wardrobe2"].includes(t) ? bedrooms[0] : t === "washer" ? wc : living, t, t.startsWith("sofa") || t === "rug" ? "mid" : t === "plant" || t === "lamp" ? "side" : "back");
    if (p.items.filter((o) => FURNITURE[o.type].beds).length) return { plan: p, roof };
  }
  return null;
}
export const HOBBY = { tv: ["radio", "tv1", "tv2"], jogos: ["radio", "console", "console"], leitura: ["books", "books", "books"], musica: ["radio", "radio", "piano"], computador: ["radio", "computer", "computer"], arte: ["plant", "painting", "statue"] };
const EXTRAS = (tier, hobby) => [["lamp"], ["lamp", HOBBY[hobby][0], "wardrobe1"], ["lamp", HOBBY[hobby][1], "sofa1", "wardrobe1", "plant"], ["lamp", HOBBY[hobby][2], "tv1", "sofa1", "books", "wardrobe1", "plant", "rug", "washer"], ["lamp", HOBBY[hobby][2], "tv2", "sofa2", "computer", "wardrobe2", "painting", "rug", "aquarium", "washer", "statue"]][tier];

/* ---------- Trabalho ---------- */
/** Salão na frente, estoque e escritório atrás. `list`: [móvel, quantidade, preferência]. */
export function workPlan(lot, { list, tier = 1, rnd, size = 1, office = false }) {
  const [wall, floor, roof] = [[1, 4, 0], [4, 4, 5], [6, 3, 7], [8, 3, 7]][tier]; const iw = Math.max(6, Math.floor((lot.w - 2) * size)); const deep = lot.h - 4;
  const p = new Plan(lot.w, lot.h, rnd); const d1 = 2; const d2 = Math.min(deep - d1, 7); const x0 = 1 + Math.floor((lot.w - 2 - iw) / 2); const top = lot.h - 1 - (d1 + d2 + 3) + 1; const ow = office ? 4 : 0;
  const hall = p.room(x0, top + d1 + 1, iw, d2, wall, floor, "salão"); const stock = p.room(x0, top, iw - (ow ? ow + 1 : 0), d1, wall, 4, "estoque"); const desk = ow ? p.room(x0 + iw - ow, top, ow, d1, wall, 2, "escritório") : null;
  p.open(stock.x + Math.floor(stock.w / 2), hall.y - 1); if (desk) p.open(desk.x + 1, hall.y - 1);
  p.open(hall.x + Math.floor(hall.w / 2), hall.y + d2); for (const m of p.rooms) p.windows(m, 3);
  p.furnish(stock, "crate"); if (tier > 1) p.furnish(stock, "pallet"); if (desk) p.furnish(desk, "deskM");
  for (const [type, n, pref] of list) for (let i = 0; i < n; i++) p.furnish(hall, type, pref || "back");
  return { plan: p, roof };
}

/* ---------- Reformas ---------- */
/** Mais um quarto encostado na casa, dentro do lote. Devolve as peças novas ou null. */
export function extendPlan(st, b, rnd, type = "bed1") {
  const base = Plan.from(st, b, rnd);
  for (const m of base.rooms) for (const side of rnd() < 0.5 ? [-1, 1] : [1, -1]) for (const [w, h] of [[4, 4], [3, 4], [3, 3], [2, 3], [2, 2]]) {
    const x = side < 0 ? m.x - 1 - w : m.x + m.w + 1; const y = m.y; if (x < 1 || x + w > b.w - 1 || y + h > b.h - 2) continue;
    let clear = true; for (let r = y; r < y + h && clear; r++) for (let c = x; c < x + w; c++) if (base.floor[base.i(c, r)] || base.wall[base.i(c, r)] || base.occ[base.i(c, r)]) { clear = false; break; }
    if (!clear) continue;
    const p = Plan.from(st, b, rnd); const near = p.i(side < 0 ? m.x - 1 : m.x + m.w, m.y); const n = p.room(x, y, w, h, p.wall[near] || 3, p.floor[p.i(m.x, m.y)] || 2, "quarto"); if (!n) continue;
    for (let r = y; r < y + Math.min(h, m.h); r++) { p.open(side < 0 ? m.x - 1 : m.x + m.w, r); if (p.ok() && p.furnish(n, type)) { p.windows(n); return p.pieces(b); } p.cut[p.i(side < 0 ? m.x - 1 : m.x + m.w, r)] = 0; }
  }
  return null;
}
/** Lugar para um móvel novo em um imóvel pronto. */
export function spotFor(st, b, type, rnd) {
  const p = Plan.from(st, b, rnd); const d = FURNITURE[type];
  const want = d.sleep || (d.dress && type !== "washer") ? /Quarto|Dorm/ : d.hyg || type === "washer" ? /Banheiro/ : d.cook || d.food || type === "sink" ? /ozinha/ : /Sala|Loja|Produção/;
  const rooms = [...p.rooms].sort((x, y) => (want.test(y.kind) ? 100 : 0) + y.w * y.h * 0.1 - (want.test(x.kind) ? 100 : 0) - x.w * x.h * 0.1);
  for (const m of rooms) { const o = p.furnish(m, type, type.startsWith("sofa") || type === "rug" || d.dine ? "mid" : d.cap ? "aisle" : "back"); if (o) return [b.c + o.x, b.r + o.y]; }
  return null;
}
export { clamp };
