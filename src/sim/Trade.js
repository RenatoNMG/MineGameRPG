import { COMMUNITIES } from "../data/communities.js";
import { ITEMS, ITEM_IDS } from "../data/items.js";
import { have, put, take, total } from "./bag.js";

/* COMÉRCIO ENTRE COMUNIDADES — cada vizinha tem preços e caixa próprios; caravanas levam dias. */
export class Trade {
  constructor(s, saved) {
    this.s = s;
    this.places = COMMUNITIES.map((d) => ({ id: d.id, cash: 220, pop: d.pop, glut: {}, seen: 0 }));
    this.caravans = [];
    this.exports = 0; this.imports = 0;
    if (saved) Object.assign(this, saved);
  }
  get open() { return this.s.techs.has("commerce"); }
  def(id) { return COMMUNITIES.find((d) => d.id === id); }
  days(id) { return this.s.techs.has("rail") ? 1 : this.def(id).days; }
  capacity() { return this.s.techs.has("rail") ? 180 : 60; }
  /** Preço lá fora. glut > 0: já receberam muito; glut < 0: já venderam muito. */
  price(place, id) {
    const d = this.def(place.id);
    const f = d.cheap[id] || d.dear[id] || (ITEMS[id].cat === "good" ? 1.35 : 1.05);
    // Lá fora os preços não seguem a nossa inflação: se tudo encarece aqui, importar compensa e o dinheiro sai.
    return ITEMS[id].base * f * this.s.anchor * Math.exp(-(place.glut[id] || 0) / (10 + place.pop));
  }
  sells(place, id) { return !!this.def(place.id).cheap[id]; }
  canTrade(id) { return this.s.canMake(id); }

  /** Parte levando `cargo` do dono e uma lista de compras; volta com dinheiro e mercadoria. */
  send(owner, placeId, cargo, order, purse) {
    const c = { owner, place: placeId, cargo, order, purse, at: this.s.t + (this.days(placeId) * 24) / 2, back: this.s.t + this.days(placeId) * 24, leg: 0, from: this.s.t };
    this.caravans.push(c);
    this.s.emit("caravan", { c });
    return c;
  }
  tick() {
    const { s } = this;
    for (const c of [...this.caravans]) {
      if (c.leg === 0 && s.t >= c.at) { c.leg = 1; this.deal(c); }
      if (s.t < c.back) continue;
      this.caravans.splice(this.caravans.indexOf(c), 1);
      const o = s.person(c.owner);
      const name = this.def(c.place).name;
      if (o) {
        o.money += c.purse;
        for (const [id, q] of Object.entries(c.cargo)) put(o.inv, id, q);
        if (o.you) { s.finance("Caravanas", c.sold - c.bought, o); s.log(`Sua caravana voltou de ${name}: vendeu ${Math.round(c.sold)} e comprou ${Math.round(c.bought)}.`, "trade"); s.emit("caravanBack", { c }); }
      } else {
        for (const [id, q] of Object.entries(c.cargo)) put(s.market.stock, id, q);
        s.market.cash += c.purse;
      }
    }
  }
  deal(c) {
    const place = this.places.find((p) => p.id === c.place);
    c.sold = 0; c.bought = 0;
    for (const [id, q] of Object.entries(c.cargo)) for (let left = q; left > 0.01;) {
      const n = Math.min(1, left);
      const v = this.price(place, id) * 0.94 * n;
      if (place.cash < v) break;
      take(c.cargo, id, n); place.cash -= v; c.purse += v; c.sold += v; place.glut[id] = (place.glut[id] || 0) + n; left -= n;
    }
    for (const [id, q] of Object.entries(c.order)) for (let left = q; left > 0.01 && total(c.cargo) < this.capacity();) {
      const n = Math.min(1, left);
      const v = this.price(place, id) * 1.06 * n;
      if (c.purse < v) break;
      put(c.cargo, id, n); place.cash += v; c.purse -= v; c.bought += v; place.glut[id] = (place.glut[id] || 0) - n; left -= n;
    }
    this.exports += c.sold; this.imports += c.bought;
    const o = this.s.person(c.owner);
    if (o) { o.xp.comerciante = (o.xp.comerciante || 0) + (c.sold + c.bought) / this.s.market.level / 14; }
  }

  daily() {
    const { s } = this;
    for (const p of this.places) {
      p.cash += (170 + p.pop * 9) * s.anchor * 0.045 - Math.max(0, p.cash - 1100 * s.anchor) * 0.1;
      p.pop = Math.min(80, p.pop * 1.0025);
      for (const k of Object.keys(p.glut)) { p.glut[k] *= 0.86; if (Math.abs(p.glut[k]) < 0.1) delete p.glut[k]; }
    }
    if (this.open && s.day % 2 === 0 && !this.caravans.some((c) => c.owner === "town")) this.townCaravan();
  }
  /** O mercado exporta o que sobra e importa o que falta, quando a diferença de preço compensa. */
  townCaravan() {
    const m = this.s.market;
    let best = null;
    for (const place of this.places) {
      const cargo = []; const order = [];
      for (const id of ITEM_IDS) {
        if (!this.canTrade(id)) continue;
        const spare = have(m.stock, id) - m.target(id) * 0.8;
        const gain = this.price(place, id) * 0.94 - m.price(id);
        if (spare > 2 && gain > 0) cargo.push([gain * Math.min(spare, 15), id, Math.min(spare, 15)]);
        const lack = m.target(id) * 1.5 - have(m.stock, id);
        const save = m.price(id) - this.price(place, id) * 1.06;
        if (this.sells(place, id) && lack > 1 && save > 0) order.push([save * Math.min(lack, 20), id, Math.min(lack, 20)]);
      }
      const v = [...cargo, ...order].reduce((n, x) => n + x[0], 0);
      if (v > (best?.v || 6 * m.level)) best = { v, place, cargo: cargo.sort((a, b) => b[0] - a[0]).slice(0, 4), order: order.sort((a, b) => b[0] - a[0]).slice(0, 4) };
    }
    if (!best) return;
    const cargo = {};
    for (const [, id, q] of best.cargo) put(cargo, id, take(m.stock, id, q));
    const purse = Math.min(m.cash * 0.25, best.order.reduce((n, [, id, q]) => n + this.price(best.place, id) * q * 1.2, 0));
    m.cash -= purse;
    this.send("town", best.place.id, cargo, Object.fromEntries(best.order.map(([, id, q]) => [id, q])), purse);
  }
  serialize() { const { places, caravans, exports, imports } = this; return { places, caravans, exports, imports }; }
}
