import { BUILDINGS } from "../data/buildings.js";
import { clamp } from "../core/util.js";
import { MONEY_DAYS } from "./Market.js";

/* GOVERNO — cofre, impostos, emissão de moeda, ajuda aos pobres e banco. */
export const TAX_BY_ERA = [0, 0.03, 0.05, 0.08, 0.1, 0.12];

export class Government {
  constructor(s, saved) {
    this.s = s;
    this.cash = 80;
    this.tax = 0;
    this.custom = false; // true quando o jogador governa e define o imposto.
    this.leader = null;
    this.aid = true;
    this.focus = null;
    this.minted = 0;
    this.incomeToday = 0;
    this.income = 0;
    this.spentToday = 0;
    this.spent = 0;
    if (saved) Object.assign(this, saved);
  }
  collect(n) { this.cash += n; this.incomeToday += n; }
  pay(n) { const q = Math.min(n, Math.max(0, this.cash)); this.cash -= q; this.spentToday += q; return q; }
  /** Moeda nova entra pelo cofre. Emitir além do que a economia produz vira inflação. */
  mint(n) { this.cash += n; this.minted += n; }

  daily(money) {
    const { s } = this;
    const m = s.market;
    this.income += (this.incomeToday - this.income) * 0.2; this.incomeToday = 0;
    this.spent += (this.spentToday - this.spent) * 0.2; this.spentToday = 0;
    if (!this.custom) this.tax = TAX_BY_ERA[s.era - 1] * (s.count("townhall") ? 1 : 0.7);
    const needed = m.volume * MONEY_DAYS * m.level;
    // O mercado precisa de caixa para comprar dos produtores: sem isso a economia inteira para.
    const gap = m.volume * m.level * 1.1 - m.cash;
    if (gap > 0) {
      const q = this.pay(Math.min(gap, Math.max(0, this.cash) * 0.5)); m.cash += q;
      const fresh = m.level < s.anchor ? Math.min(gap - q, needed * 0.05) : 0; m.cash += fresh; this.minted += fresh;
    } else if (money < needed && m.level < s.anchor) this.mint(Math.min(needed - money, needed * 0.05));
    // Mecenato: grandes fortunas financiam a comunidade, ganham prestígio e o dinheiro volta a circular.
    for (const p of s.people) {
      const extra = p.money - 220 * m.level;
      if (p.you || extra <= 0) continue;
      const q = extra * 0.06; p.money -= q; this.collect(q); p.rep += q / m.level / 40;
    }
    // Ajuda: quem passa fome sem dinheiro recebe algumas moedas.
    if (this.aid) for (const p of s.people) if (!p.you && p.age >= 14 && p.money < 4 * m.level && p.food < 45) p.money += this.pay(8 * m.level);
    for (const p of s.people) if (p.bank) {
      if (p.bank.deposit > 0) { const i = Math.min(p.bank.deposit * 0.004, Math.max(0, this.cash)); this.cash -= i; p.bank.deposit += i; }
      if (p.bank.loan > 0) p.bank.loan *= 1.012;
    }
    if (s.count("townhall") && s.day % 32 === 0) this.elect();
  }
  /** Eleição a cada quatro anos: vence quem tem mais prestígio. */
  elect() {
    const { s } = this;
    const best = s.people.filter((p) => p.age >= 20).sort((a, b) => b.rep - a.rep)[0];
    if (!best || best.id === this.leader) return;
    this.leader = best.id;
    if (!best.you) this.custom = false;
    s.log(best.you ? "Você foi eleito para governar!" : `${best.name} foi eleito para governar.`, "gov");
  }
  get youRule() { return !!this.s.you && this.leader === this.s.you.id; }
  loanLimit() { if (this.s.city) { const p = this.s.you; return Math.round(Math.max(0, this.s.wealthOf(p) * 0.6) + (p.job?.role ? p.income * 12 : 0)); } return Math.round(this.s.wealthOf(this.s.you) * 0.8 + 60 * this.s.market.level); }
  payroll(b) { return BUILDINGS[b.type].public ? this.s.wageAvg * 1.15 : 0; }
  setTax(v) { this.custom = true; this.tax = clamp(v, 0, 0.35); }
  serialize() { const { s, ...rest } = this; return rest; }
}
