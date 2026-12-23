import { Market } from "../sim/Market.js";
import { ITEMS, ITEM_IDS } from "../data/items.js";
import { have, put } from "../sim/bag.js";
import { clamp } from "../core/util.js";

/*
 * ATACADO DA CIDADE — onde produtores entregam e lojas compram. A cidade é aberta ao resto do país:
 * falta muito, importa caro; sobra muito, exporta barato. Isso prende os preços a uma faixa e dispensa emitir moeda.
 */
const FLOAT = [2500, 6000]; // Caixa mínimo e máximo do atacado: a diferença acerta com o banco da cidade.
export class CityMarket extends Market {
  constructor(s, saved) { super(s, saved); if (!saved) { this.cash = 4000; this.volume = 600; this.trade = { in: 0, out: 0 }; } this.level = 1; }
  price(id, extra = 0) { return ITEMS[id].base * clamp((this.target(id) / (Math.max(0, have(this.stock, id) + extra) + 1)) ** 0.42, 0.5, 1.8); }
  target(id) { return 2 + (ITEMS[id].food ? 70 : 240) / ITEMS[id].base + this.demand[id] * 3; }
  spread() { return 0.05; }
  duty() { return 0; } // Aqui o imposto incide no varejo e no lucro das empresas.
  liquidity() { return 1; }
  room(id) { return Math.max(0, this.target(id) * 12 + 60 - have(this.stock, id)); }
  /** Navios e caminhões de fora: cada madrugada corrige parte da falta e leva parte da sobra. */
  border() {
    const t = { in: 0, out: 0 };
    for (const id of ITEM_IDS) {
      if (["snack", "dish", "meal"].includes(id)) continue;
      const goal = this.target(id); const n = have(this.stock, id);
      if (n < goal * 0.6) { const q = (goal * 0.6 - n) * 0.6; put(this.stock, id, q); t.in += q * ITEMS[id].base * 1.3; } else if (n > goal * 1.5) { const q = (n - goal * 1.5) * 0.5; put(this.stock, id, -q); t.out += q * ITEMS[id].base * 0.74; }
    }
    this.cash += t.out - t.in; this.trade = { in: this.trade.in * 0.8 + t.in * 0.2, out: this.trade.out * 0.8 + t.out * 0.2 };
    if (this.cash < FLOAT[0]) { this.s.gov.minted += FLOAT[0] - this.cash; this.cash = FLOAT[0]; }
    if (this.cash > FLOAT[1]) { this.s.gov.collect(this.cash - FLOAT[1]); this.cash = FLOAT[1]; }
  }
  inflate() { this.volume += (Math.max(100, this.traded) - this.volume) * 0.1; this.traded = 0; this.level = 1; }
  serialize() { return { ...super.serialize(), trade: this.trade }; }
}
