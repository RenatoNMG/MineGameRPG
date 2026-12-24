import { TILE, clamp } from "../core/util.js";
import { sizeOf } from "../data/buildings.js";
import { WALLS, FLOORS, OPENINGS, ROOFS } from "../data/walls.js";
import { FURNITURE, FURN_CATS } from "../data/furniture.js";
import { DOOR, WINDOW } from "../world/Structure.js";
import { pieceCost, refund, lay } from "../sim/Property.js";
import { put, total } from "../sim/bag.js";
import { assign } from "../city/Work.js";
import { bagsNear, lacking, spend } from "../frontier/stores.js";

/*
 * MODO OBRA — o jogador constrói tile a tile dentro do próprio imóvel.
 * Teclado e mouse: aponte e clique (segure para repetir). Controle: analógico ou direcional movem o cursor.
 */
const TABS = [["parede", "Paredes"], ["abertura", "Portas e janelas"], ["piso", "Pisos"], ["comodo", "Cômodo inteiro"], ...Object.entries(FURN_CATS), ["telhado", "Telhado"], ["editar", "Mover e demolir"]];

export class Builder {
  constructor(seat, b) {
    this.seat = seat; this.b = b;
    const z = sizeOf(b); const you = seat.you;
    this.c = clamp(Math.floor(you.x / TILE), b.c, b.c + z.w - 1); this.r = clamp(Math.floor(you.y / TILE), b.r, b.r + z.h - 1);
    this.fx = this.c + 0.5; this.fy = this.r + 0.5;
    this.tab = b.area ? "quarto" : "comodo"; this.pick = {}; this.mat = null; this.anchor = null; this.carry = null; this.spent = 0; this.flip = false;
    this.last = "";
    seat.builder = this; seat.ui.closePanels(); this.refresh();
  }
  get s() { return this.seat.s; }
  get st() { return this.s.world.st; }
  get target() { return { x: this.fx * TILE, y: this.fy * TILE }; }
  /** Só aparecem as abas que já têm alguma peça conhecida. */
  tabs() { const now = this.tab; const list = TABS.filter(([id]) => { this.tab = id; return this.options().length > 0; }); this.tab = now; return list; }

  /** Peças da aba atual que alguém aqui já sabe fazer. */
  options() {
    const { s } = this;
    const mats = (list, t) => list.map((m, i) => m && { id: `${t}${i}`, t, mat: i, name: m.name, goods: t === "wall" ? pieceCost({ t, mat: i }) : m.cost }).filter((o) => o && s.knowsMat(t === "wall" ? "w" : "p", o.mat));
    if (this.tab === "parede" || this.tab === "comodo") return mats(WALLS, "wall");
    if (this.tab === "abertura") return [1, 2].filter((cut) => cut === 1 || s.canMake("pottery")).map((cut) => ({ id: "cut" + cut, t: "cut", cut, name: OPENINGS[cut].name, goods: s.canMake("plank") ? OPENINGS[cut].cost : { wood: 1.5 } }));
    if (this.tab === "piso") return mats(FLOORS, "floor");
    if (this.tab === "telhado") return ROOFS.filter((_, i) => !i || s.techs.has("masonry")).map(([name, color], i) => ({ id: "roof" + i, t: "roof", i, name, color, goods: {} }));
    if (this.tab === "editar") return [{ id: "move", t: "move", name: "Mover móvel", goods: {} }, ...(s.techs.has("currency") ? [{ id: "sell", t: "sell", name: "Vender móvel", goods: {} }] : []), { id: "erase", t: "erase", name: "Demolir", goods: {} }];
    return Object.values(FURNITURE).filter((d) => d.cat === this.tab && s.knowsFurn(d.id)).map((d) => ({ id: d.id, t: "furn", type: d.id, name: d.name, goods: d.goods }));
  }
  tool() { const list = this.options(); return list.find((o) => o.id === this.pick[this.tab]) || list[0] || null; }
  colorOf(o) { return (o.t === "wall" ? WALLS : FLOORS)[o.mat].look[o.t === "wall" ? 1 : 0]; }
  bags() { return bagsNear(this.s, this.seat.you); }
  lack(o) { return lacking(this.bags(), o.goods); }

  /* ---------- Quadro ---------- */
  play(dt) {
    const { seat, b } = this; const z = sizeOf(b); const m = seat.input.pointer; const a = seat.input.axis();
    if (m.active && seat.input.device !== "pad") {
      const zoom = seat.renderer.zoom;
      this.c = Math.floor((m.x / zoom + seat.camera.x) / TILE); this.r = Math.floor((m.y / zoom + seat.camera.y) / TILE);
      if (a.x || a.y) { this.fx = clamp(this.fx + a.x * dt * 12, b.c, b.c + z.w); this.fy = clamp(this.fy + a.y * dt * 12, b.r, b.r + z.h); }
    } else {
      if (a.x || a.y) { this.fx = clamp(this.fx + a.x * dt * 8.5, b.c, b.c + z.w - 0.01); this.fy = clamp(this.fy + a.y * dt * 8.5, b.r, b.r + z.h - 0.01); this.c = Math.floor(this.fx); this.r = Math.floor(this.fy); }
    }
    this.c = clamp(this.c, b.c, b.c + z.w - 1); this.r = clamp(this.r, b.r, b.r + z.h - 1);
    const here = `${this.c}:${this.r}`;
    const t = this.tool();
    if (seat.input.held && here !== this.last && t && ["wall", "floor", "erase"].includes(t.t) && this.tab !== "comodo") { this.last = here; this.apply(t, true); }
    // Cômodo: dois cliques nos cantos ou arrastar de um canto ao outro.
    if (this.tab === "comodo" && this.anchor && this.dragging && !seat.input.held && t && (this.c !== this.anchor[0] || this.r !== this.anchor[1])) this.apply(t);
    this.dragging = !!seat.input.held;
    if (!seat.input.held) this.last = "";
  }
  action(name, v) {
    if (name === "escape") { if (this.anchor || this.carry) { if (this.carry) this.drop(); this.anchor = null; } else this.close(); return true; }
    if (name === "act" || name === "interact" || name === "tap") { if (name === "tap" || v === "mouse") this.play(0); const t = this.tool(); if (t) { this.last = `${this.c}:${this.r}`; this.apply(t); if (v === "mouse") this.dragging = true; } return true; }
    if (name === "remove") { this.apply({ t: "erase" }); return true; }
    if (name === "rotate") { this.flip = !this.flip; this.refresh(); return true; }
    if (name === "piece") { const list = this.options(); const i = list.indexOf(list.find((o) => o.id === this.tool()?.id)); this.choose(list[(i + v + list.length) % list.length]?.id); return true; }
    if (name === "tab") { const l = this.tabs(); const i = l.findIndex(([id]) => id === this.tab); this.setTab(l[(i + v + l.length) % l.length][0]); return true; }
    if (name === "cursor") { const z = sizeOf(this.b); this.c = clamp(this.c + v[0], this.b.c, this.b.c + z.w - 1); this.r = clamp(this.r + v[1], this.b.r, this.b.r + z.h - 1); this.fx = this.c + 0.5; this.fy = this.r + 0.5; return true; }
    return ["panel", "eat", "speed", "faster", "drag", "escape-soft"].includes(name);
  }
  setTab(id) { this.tab = id; this.anchor = null; if (this.carry) this.drop(); this.refresh(); }
  choose(id) { this.pick[this.tab] = id; this.refresh(); }
  refresh() { this.seat.ui.tools(this); }
  close() { const { seat } = this; if (this.carry) this.drop(); this.settle(); seat.builder = null; seat.ui.tools(null); if (this.b.workers.length) assign(this.s, this.b); const w = this.s.world; Object.assign(seat.you, w.freeSpot(seat.you.x, seat.you.y)); if (seat.you.home == null && this.b.beds && this.b.owner === seat.you.id && !this.b.biz) { seat.you.home = this.b.id; seat.toast("Agora você mora aqui."); } }

  /* ---------- Aplicar ---------- */
  /** Material sai da mochila e dos seus estoques por perto: nada aparece comprado do nada. */
  pay(goods) {
    if (this.seat.you.rest < 3) return "Você está exausto demais para construir."; const bags = this.bags(); const e = lacking(bags, goods); if (e) return e; spend(bags, goods); return null;
  }
  apply(t, quiet = false) {
    const e = this.act(t);
    if (e) { if (!quiet || e !== this.lastError) this.seat.say(e); this.lastError = e; return; }
    this.lastError = null; this.settle(); this.refresh();
  }
  /** Depois de cada peça: cômodos, caminhos e mapa se atualizam. */
  settle() { this.st.rebuild(this.b); this.s.propertyChanged?.(this.b); this.seat.renderer.refreshMinimap(this.s); }
  act(t) {
    const { st, b, c, r, s, seat } = this; const k = st.key(c, r); const o = st.at.get(k); const you = seat.you;
    const tired = (n) => { you.rest = Math.max(0, you.rest - n); };
    if (t.t === "wall" && this.tab === "comodo") return this.roomTool(t);
    if (t.t === "wall") {
      if (o) return "Há um móvel aqui."; if (st.wall[k] === t.mat && !st.cut[k]) return null;
      const e = this.pay(t.goods); if (e) return e;
      if (st.wall[k]) refund(pieceCost({ t: "wall", mat: st.wall[k] }), you.inv);
      st.setWall(k, t.mat, st.cut[k]); tired(0.35); seat.sfx("build"); s.deed("wall", 1); return null;
    }
    if (t.t === "cut") {
      if (!st.wall[k]) return "Portas e janelas entram em uma parede."; if (st.cut[k] === t.cut) return null;
      const e = this.pay(t.goods); if (e) return e;
      st.setWall(k, st.wall[k], t.cut); tired(0.2); seat.sfx("build"); return null;
    }
    if (t.t === "floor") { if (st.floor[k] === t.mat) return null; const e = this.pay(t.goods); if (e) return e; st.setFloor(k, t.mat); tired(0.08); seat.sfx("pickup"); return null; }
    if (t.t === "furn") {
      if (!st.fits(b, t.type, c, r)) return "Não cabe aqui.";
      const e = this.pay(t.goods); if (e) return e;
      st.put(b, t.type, c, r, { flip: this.flip }); tired(0.3); seat.sfx("build"); seat.count("furniture", 1); return null;
    }
    if (t.t === "roof") { b.roof = t.i; return null; }
    if (t.t === "move") {
      if (this.carry) { const { type, ...x } = this.carry; if (!st.fits(b, type, c, r)) return "Não cabe aqui."; st.put(b, type, c, r, { ...x, flip: this.flip }); this.carry = null; seat.sfx("build"); return null; }
      if (!o) return "Aponte para um móvel."; const { id, c: _, r: __, b: ___, indoor, ...x } = o; this.home = [o.c, o.r]; this.flip = !!o.flip; st.lift(o); this.carry = x; return null;
    }
    if (t.t === "sell") return o ? this.sell(o) : "Aponte para um móvel.";
    if (t.t === "erase") {
      if (o) { this.emptyInto(o); refund(FURNITURE[o.type].goods, you.inv, 0.5 * (1 - (o.wear || 0) * 0.5)); st.lift(o); seat.sfx("breaks"); return null; }
      if (st.wall[k]) { refund(pieceCost({ t: "wall", mat: st.wall[k], cut: s.canMake("plank") ? st.cut[k] : 0 }), you.inv); st.setWall(k, 0); tired(0.15); seat.sfx("breaks"); return null; }
      if (st.floor[k]) { refund(FLOORS[st.floor[k]].cost, you.inv, 0.3); st.setFloor(k, 0); return null; }
      return "Nada para demolir aqui.";
    }
    return null;
  }
  emptyInto(o) { if (o.item && o.n) put(this.b.stock, o.item, o.n); }
  sell(o) {
    const { s, seat } = this; const { you } = seat; const d = FURNITURE[o.type]; if (!seat.act.nearMarket()) return "Venda móveis perto do posto de troca.";
    this.emptyInto(o);
    const bag = {}; refund(d.goods, bag, 0.75 * (1 - (o.wear || 0) * 0.6)); let got = 0;
    for (const id of Object.keys(bag)) got += s.market.sell(bag, id, bag[id]);
    if (got < 0.01) return "Ninguém compra isso agora.";
    this.st.lift(o); you.money += got; s.finance("Venda de móveis", got); seat.sfx("coin"); seat.toast(`${d.name} vendido por ${seat.coins(got)}.`); return null;
  }
  drop() { const { type, ...x } = this.carry; this.st.put(this.b, type, ...this.home, x); this.carry = null; this.settle(); }
  /** Dois cantos e o cômodo sobe: paredes em volta, piso dentro e uma porta. */
  roomTool(t) {
    if (!this.anchor) { this.anchor = [this.c, this.r]; this.seat.toast("Marque o canto oposto."); return null; }
    const [a, d] = this.anchor; const x0 = Math.min(a, this.c); const x1 = Math.max(a, this.c); const y0 = Math.min(d, this.r); const y1 = Math.max(d, this.r);
    if (x1 - x0 < 2 || y1 - y0 < 2) return "O cômodo precisa de pelo menos 3 por 3, contando as paredes.";
    const { st, b } = this; const list = []; const goods = {};
    for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) {
      const k = st.key(c, r); const edge = c === x0 || c === x1 || r === y0 || r === y1;
      if (st.at.get(k)) return "Há um móvel no caminho.";
      if (edge && !st.wall[k]) list.push({ t: "wall", mat: t.mat, c, r }); if (!edge && !st.floor[k]) list.push({ t: "floor", mat: 1, c, r });
    }
    for (const q of list) for (const [id, n] of Object.entries(pieceCost(q))) goods[id] = (goods[id] || 0) + n;
    if (total(goods) && this.seat.you.rest < 8) return "Descanse antes de erguer um cômodo inteiro.";
    const e = this.pay(goods); if (e) return e;
    for (const q of list) lay(this.s, b, q);
    this.seat.you.rest = Math.max(0, this.seat.you.rest - list.length * 0.22); this.s.deed("wall", list.filter((q) => q.t === "wall").length);
    // Se nada liga o cômodo novo ao resto, abre uma porta ao sul.
    const door = list.filter((q) => q.t === "wall" && q.r === y1 && q.c > x0 && q.c < x1); const q = door[Math.floor(door.length / 2)];
    if (q) st.setWall(st.key(q.c, q.r), t.mat, DOOR);
    this.anchor = null; this.seat.sfx("build"); return null;
  }
  /** Prévia para o desenho: tiles e se cabe. */
  ghost() {
    const t = this.tool(); if (!t) return null; const { c, r, st, b } = this;
    if (this.carry) { const d = FURNITURE[this.carry.type]; return { c, r, w: d.w, h: d.h, type: this.carry.type, ok: st.fits(b, this.carry.type, c, r), flip: this.flip }; }
    if (t.t === "furn") { const d = FURNITURE[t.type]; return { c, r, w: d.w, h: d.h, type: t.type, ok: st.fits(b, t.type, c, r), flip: this.flip }; }
    if (this.tab === "comodo" && this.anchor) { const [a, q] = this.anchor; const x = Math.min(a, c); const y = Math.min(q, r); return { c: x, r: y, w: Math.abs(a - c) + 1, h: Math.abs(q - r) + 1, ok: Math.abs(a - c) > 1 && Math.abs(q - r) > 1 }; }
    return { c, r, w: 1, h: 1, ok: t.t === "cut" ? !!st.wall[st.key(c, r)] : true, bad: t.t === "erase" };
  }
}
export { WINDOW };
