import { CityMarket } from "../city/Market.js";
import { ITEMS, ITEM_IDS } from "../data/items.js";
import { have, put } from "../sim/bag.js";
import { clamp, TILE } from "../core/util.js";
import { levelOf } from "../data/professions.js";
import { PLACES } from "../data/places.js";

/*
 * COMÉRCIO DE FRONTEIRA — nenhum dinheiro nasce aqui: ele vem de fora, no bolso de mascates, e em pouca quantidade.
 * No começo só há um viajante de tempos em tempos. Com o posto de troca, o movimento é diário, mas limitado ao tamanho do povoado.
 */
const EVERY = 6; // Dias entre visitas do mascate.
export class FrontierMarket extends CityMarket {
  constructor(s, saved) { super(s, saved); if (!saved) { this.cash = 0; this.volume = 30; } }
  get fixed() { return this.s.count("market") + this.s.count("hall") > 0; }
  get present() { return this.fixed || !!this.s.trader; }
  target(id) { return 3 + (ITEMS[id].food ? 22 : 46) / ITEMS[id].base + this.demand[id] * 2.5; }
  price(id, extra = 0) { return ITEMS[id].base * clamp((this.target(id) / (Math.max(0, have(this.stock, id) + extra) + 1)) ** 0.42, 0.35, 1.7); }
  spread() { return this.s.count("hall") ? 0.15 : this.fixed ? 0.24 : 0.38; }
  room(id) { return this.present ? Math.max(0, this.target(id) * 3 + 6 - have(this.stock, id)) : 0; }
  sell(from, id, n, deal = 1) { return this.present ? super.sell(from, id, n, deal) : 0; }
  buy(into, id, n, budget, deal = 1) { if (!this.present) { this.want(id, n * 0.3); return { got: 0, cost: 0 }; } return super.buy(into, id, n, budget, deal); }
  /** Quanto de dinheiro de fora os mascates trazem por dia, no máximo. */
  get inflow() { const { s } = this; return this.fixed ? (22 + s.people.length * 7) * (s.count("hall") ? 1.5 : 1) * (s.techs.has("commerce") ? 1.35 : 1) : 0; }
  /** Todo dia levam parte da sobra e trazem um pouco do que falta, só entre o que o povo daqui conhece. */
  border() {
    if (!this.fixed) return; const t = { in: 0, out: 0 }; const cap = this.inflow;
    for (const id of ITEM_IDS) {
      const goal = this.target(id); const n = have(this.stock, id); const v = ITEMS[id].base;
      if (n > goal * 1.1) { const q = Math.min((n - goal * 1.1) * 0.45, Math.max(0, cap - t.out) / (v * 0.8)); put(this.stock, id, -q); t.out += q * v * 0.8; } else if (n < goal * 0.45 && this.s.canMake(id)) { const q = Math.min((goal * 0.45 - n) * 0.35, Math.max(0, this.cash * 0.3 - t.in) / (v * 1.3)); if (q > 0) { put(this.stock, id, q); t.in += q * v * 1.3; } }
    }
    const goal = 50 + cap * 2.2; this.cash += t.out - t.in; if (this.cash < goal) this.cash += Math.min(cap * 0.5, goal - this.cash); else this.cash -= (this.cash - goal) * 0.25;
    this.trade = { in: this.trade.in * 0.8 + t.in * 0.2, out: this.trade.out * 0.8 + t.out * 0.2 };
  }
}

/** Chegada e partida do mascate. Ele só acha quem mantém um fogo aceso. */
export function traderDaily(s) {
  const m = s.market; const q = s.trader;
  if (q && s.t >= q.until) { s.trader = null; if (!m.fixed) { m.cash = 0; m.stock = {}; } s.log("O mascate seguiu viagem.", "trade"); }
  if (s.trader || m.fixed || s.day < 4 || s.t < (s.nextTrader || 0) || !s.fires?.some((b) => b.fuel > 0)) return;
  const spot = s.campSpot(3); if (!spot) return; s.nextTrader = s.t + (EVERY + Math.floor(s.rnd() * 2)) * 24;
  s.trader = { x: spot[0], y: spot[1], until: s.t + 34, look: Math.floor(s.rnd() * 4), met: false };
  m.cash = 45 + Math.min(80, s.day * 1.6) + s.rnd() * 20; m.stock = {}; const goods = ITEM_IDS.filter((id) => ITEMS[id].cat !== "equip" && !["snack", "dish", "meal"].includes(id) && s.canMake(id) && ITEMS[id].base < 14).sort(() => s.rnd() - 0.5).slice(0, 7); for (const id of goods) m.stock[id] = Math.round(1 + (12 + s.rnd() * 14) / ITEMS[id].base);
  // Conversa de estrada: às vezes ele sabe de um lugar que você não conhece.
  const secret = PLACES.filter((p) => !s.known[p.id]); if (secret.length && s.rnd() < 0.6) s.trader.rumor = secret[Math.floor(s.rnd() * secret.length)].id;
  s.log("Um mascate viu a fumaça e parou junto ao seu fogo.", "trade"); s.emit("trader", {});
}
export const traderNear = (s, p) => !!s.trader && Math.hypot(s.trader.x - p.x, s.trader.y - p.y) < 110;
export const haggle = (p) => 0.012 * levelOf(p.xp.comerciante);
export { TILE };
