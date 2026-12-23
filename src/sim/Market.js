import { ITEMS, ITEM_IDS } from "../data/items.js";
import { BUILDINGS } from "../data/buildings.js";
import { clamp } from "../core/util.js";
import { have, put, take } from "./bag.js";

/** Dias de comércio que o dinheiro em circulação costuma cobrir. */
export const MONEY_DAYS = 8;

/*
 * MERCADO — estoque e caixa finitos. O preço nasce de três forças:
 *   referência (insumos + trabalho) × escassez (estoque diante da procura) × nível de preços (dinheiro em circulação).
 * Quem vende recebe abaixo do preço e quem compra paga acima: a margem vira renda da comunidade.
 */
export class Market {
  constructor(s, saved) {
    this.s = s;
    this.stock = {};
    this.demand = {}; // Média de procura por dia, incluindo quem não conseguiu comprar.
    this.today = {};
    this.past = {}; // Preços dos últimos dias, por item.
    this.last = {}; // Preço de ontem, para mostrar tendência.
    this.cash = 160;
    this.level = 1;
    this.volume = 60; // Média do valor real negociado por dia.
    this.traded = 0;
    if (saved) Object.assign(this, saved);
    for (const id of ITEM_IDS) this.demand[id] ??= 0;
  }

  target(id) { return 3 + this.demand[id] * (ITEMS[id].spoil > 0.1 ? 2 : 3.5); }
  /** Preço médio atual; `extra` simula um estoque diferente. */
  price(id, extra = 0) {
    const ratio = this.target(id) / (Math.max(0, have(this.stock, id) + extra) + 1);
    return ITEMS[id].base * this.level * clamp(ratio ** 0.55, 0.12, 4);
  }
  spread() { return Math.max(0.05, 0.18 + this.s.buildings.reduce((n, b) => n + (b.done ? BUILDINGS[b.type].spread || 0 : 0), 0)); }
  liquidity() { return clamp(this.cash / (this.volume * this.level * 0.5 + 1), 0.35, 1); }
  ask(id, extra = 0) { return this.price(id, extra) * (1 + this.spread()); }
  bid(id, extra = 0) { return this.price(id, extra) * (1 - this.spread()) * this.liquidity() * (1 - this.duty()); }
  /** Imposto embutido em cada venda ao mercado. */
  duty() { return this.s.gov.tax; }

  /** Quanto o mercado ainda aceita: ninguém estoca sem fim o que não tem saída. */
  room(id) { return Math.max(0, this.target(id) * 4 + 8 - have(this.stock, id)); }

  /** Vende `n` ao mercado e devolve quanto o vendedor recebeu. O preço cai a cada lote. */
  sell(from, id, n, deal = 1) {
    let paid = 0;
    let left = Math.min(n, have(from, id), this.room(id));
    while (left > 1e-6) {
      const lot = Math.min(left, Math.max(1, this.target(id) / 6));
      const unit = Math.min(this.price(id) * 0.98, this.bid(id, lot / 2) * deal);
      if (unit * lot > this.cash) break;
      take(from, id, lot); put(this.stock, id, lot);
      const tax = (unit * lot * this.duty()) / (1 - this.duty());
      this.cash -= unit * lot;
      const t = Math.min(tax, this.cash); this.cash -= t; this.s.gov.collect(t);
      paid += unit * lot;
      this.traded += lot * ITEMS[id].base;
      left -= lot;
    }
    return paid;
  }

  /** Compra até `n`, limitado ao estoque e ao dinheiro. Devolve { got, cost }. Procura não atendida também conta. */
  buy(into, id, n, budget, deal = 1) {
    this.today[id] = (this.today[id] || 0) + n;
    let got = 0;
    let cost = 0;
    let left = Math.min(n, have(this.stock, id));
    while (left > 1e-6) {
      let lot = Math.min(left, Math.max(1, this.target(id) / 6));
      const unit = Math.max(this.price(id) * 1.02, this.ask(id, -lot / 2) * deal);
      if (cost + unit * lot > budget) lot = (budget - cost) / unit;
      if (lot < 0.02) break;
      take(this.stock, id, lot); put(into, id, lot);
      got += lot; cost += unit * lot;
      this.cash += unit * lot;
      this.traded += lot * ITEMS[id].base;
      left -= lot;
    }
    return { got, cost };
  }
  /** Registra que alguém queria comprar e não havia: é o que faz o preço subir e atrair produtores. */
  want(id, n) { this.today[id] = (this.today[id] || 0) + n; }

  /** Inflação: dinheiro total diante do que se negocia. */
  daily(money, spoil) { this.age(spoil); this.inflate(money); }
  /** Um dia de prateleira: guarda preços, atualiza a procura e deixa estragar o que estraga. */
  age(spoil) {
    for (const id of ITEM_IDS) {
      this.last[id] = this.price(id);
      const past = (this.past[id] ||= []); past.push(+this.last[id].toFixed(2)); if (past.length > 32) past.shift();
      this.demand[id] += ((this.today[id] || 0) - this.demand[id]) * 0.16;
      if (ITEMS[id].spoil) put(this.stock, id, -have(this.stock, id) * ITEMS[id].spoil * spoil);
    }
    this.today = {};
  }
  inflate(money) {
    this.volume += (Math.max(30, this.traded) - this.volume) * 0.08;
    this.traded = 0;
    const goal = clamp(money / (this.volume * MONEY_DAYS), 0.4, 12);
    this.level *= clamp(goal / this.level, 0.985, 1.02);
    const spare = this.cash - this.volume * this.level * 1.3;
    if (spare > 0) { this.cash -= spare * 0.4; this.s.gov.collect(spare * 0.4); }
  }
  /** Índice de preços de uma cesta básica (100 = começo do jogo). */
  index() {
    const basket = ["berry", "fish", "meat", "wood", "grain", "bread", "toolStone", "clothes"];
    return (basket.reduce((n, id) => n + this.price(id) / ITEMS[id].base, 0) / basket.length) * 100;
  }
  serialize() { const { past, stock, demand, today, last, cash, level, volume, traded } = this; return { past, stock, demand, today, last, cash, level, volume, traded }; }
}
