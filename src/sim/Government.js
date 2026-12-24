import { clamp } from "../core/util.js";

/* GOVERNO — cofre, impostos, serviços públicos e banco. Só existe de fato depois da Prefeitura. */
export class Government {
  constructor(s, saved) {
    this.s = s;
    this.cash = 0;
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

  /** Eleição a cada dois anos: vence quem tem mais prestígio. */
  elect() {
    const { s } = this;
    const best = s.people.filter((p) => p.age >= 20).sort((a, b) => b.rep - a.rep)[0];
    if (!best || best.id === this.leader) return;
    this.leader = best.id;
    if (!best.you) this.custom = false;
    s.log(best.you ? "Você foi eleito para governar!" : `${best.name} foi eleito para governar.`, "gov");
  }
  get youRule() { return !!this.s.you && this.leader === this.s.you.id; }
  loanLimit() { const p = this.s.you; return Math.round(Math.max(0, this.s.wealthOf(p) * 0.6) + (p.job?.role ? p.income * 12 : 0)); }
  setTax(v) { this.custom = true; this.tax = clamp(v, 0, 0.35); }
  serialize() { const { s, ...rest } = this; return rest; }
}
