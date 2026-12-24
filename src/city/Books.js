import { ITEMS } from "../data/items.js";
import { leave, assign, slotsOf, openings, wanted } from "./Work.js";
import { goodsPrice, valueOf } from "../sim/Property.js";
import { FURNITURE } from "../data/furniture.js";
import { have, take, total } from "../sim/bag.js";
import { clamp } from "../core/util.js";

/*
 * CONTABILIDADE — todo dinheiro que entra ou sai de uma empresa passa por `book`, com rótulo e dia.
 * No fim do expediente: vendas, salários, luz, aluguel, juros e, sobrando, o lucro do dono. Faltando por dias, falência.
 */
export const LABELS = { sales: "Vendas", goods: "Mercadorias e insumos", wages: "Salários", power: "Energia", rent: "Aluguel", fix: "Manutenção", tax: "Impostos" };
export function book(b, label, n) { b.till += n; const t = (b.books ||= { today: {}, hist: [] }).today; t[label] = (t[label] || 0) + n; }
export const profitOf = (t) => Object.keys(LABELS).reduce((n, k) => n + (t?.[k] || 0), 0);
export const profitAvg = (b, n = 7) => { const h = (b.books?.hist || []).slice(-n); return h.length ? h.reduce((v, x) => v + profitOf(x), 0) / h.length : 0; };
export const POWER = 0.12; // Preço da energia por unidade de força e hora, pago ao dono da roda ou da usina.
/** Custo da força para esta máquina: de graça quando a fonte é do próprio dono. */
export const billPower = (s, b, d) => (d.drive && s.powerOwner(b) !== s.bossId(b) ? d.power * POWER : 0);

/** Quanto o dono pode e quer pôr do próprio bolso para a empresa não parar. */
export function fund(s, b, n) {
  const o = s.person(s.bossId(b)); if (n <= 0 || o?.you) return;
  if (!o) { b.till += s.gov.pay(n); return; }
  const q = Math.min(n, Math.max(0, o.money - s.unit) * 0.5); o.money -= q; b.till += q; b.put = (b.put || 0) + q;
}
/** Compra insumos: das próprias empresas, das vizinhas (sem atravessador) e, por fim, do atacado. */
export function source(s, b, id, n) {
  let left = n; const boss = s.bossId(b);
  for (const x of s.makers(id)) {
    if (left < 0.05) return n - left; if (x === b) continue;
    const own = s.bossId(x) === boss && boss !== "town"; const unit = own ? 0 : s.market.price(id); let q = Math.min(left, have(x.stock, id)); if (unit) q = Math.min(q, Math.max(0, b.till) / unit); if (q < 0.05) continue;
    take(x.stock, id, q); b.stock[id] = (b.stock[id] || 0) + q; left -= q; s.market.today[id] = (s.market.today[id] || 0) + q;
    if (unit) { book(b, "goods", -unit * q); book(x, "sales", unit * q); s.b2b = (s.b2b || 0) + unit * q; }
  }
  if (left > 0.05) { const r = s.market.buy(b.stock, id, left, Math.max(0, b.till)); if (r.cost) book(b, "goods", -r.cost); left -= r.got; }
  return n - left;
}

export function closeDay(s, b) {
  const boss = s.person(s.bossId(b)); const pub = s.isPublic(b);
  let owed = 0; for (const id of b.workers) { const p = s.person(id); if (p) owed += p.owed; }
  const source = b.kwh ? s.powerOwner(b) : null; const bill = b.kwh && source !== s.bossId(b) ? b.kwh * POWER : 0; const rent = b.tenant != null ? s.leaseOf(b) : 0;
  if (!pub && b.till < owed + bill + rent) fund(s, b, owed + bill + rent - b.till);
  for (const id of [...b.workers]) {
    const p = s.person(id); if (!p) continue; if (p.owed <= 0.01) continue;
    const self = !pub && p === boss && !p.you; const q = pub ? s.publicPay(p.owed, b) : Math.min(p.owed, Math.max(0, b.till - (self ? s.unit * 1.5 : 0))); // O dono só tira o seu depois do capital de giro.
    if (!pub) book(b, "wages", -q); p.money += q; p.earned += q; if (p.you && q) s.finance("Salário", q, p);
    p.unpaid = !self && q < p.owed * 0.7 ? (p.unpaid || 0) + 1 : 0; p.owed = 0;
  }
  if (pub) { b.kwh = 0; return; }
  if (bill) { const q = Math.min(bill, Math.max(0, b.till)); book(b, "power", -q); s.pay(source, q, "Energia vendida"); } b.kwh = 0;
  if (rent) { const q = Math.min(rent, Math.max(0, b.till)); book(b, "rent", -q); s.pay(b.owner, q, "Aluguéis"); b.late = q < rent * 0.5 ? (b.late || 0) + 1 : 0; }
  // Imposto só sobre o que sobrou no dia.
  const t = b.books?.today || {}; const gain = profitOf(t); if (gain > 0) { const q = Math.min(b.till, gain * s.gov.tax); book(b, "tax", -q); s.gov.collect(q); }
  const cost = -["goods", "wages", "power", "rent", "fix"].reduce((n, k) => n + (t[k] || 0), 0); b.cost = (b.cost ?? cost) * 0.8 + cost * 0.2;
  const books = (b.books ||= { today: {}, hist: [] }); books.hist.push({ d: s.day, ...t }); if (books.hist.length > 21) books.hist.shift(); books.today = {};
  b.profit = profitAvg(b);
  // Dono NPC deixa capital de giro para alguns dias e retira o resto. Quem joga decide o que fazer com o caixa.
  if (!boss?.you) { const keep = b.cost * 4 + s.unit * 2; if (b.till > keep) { const q = (b.till - keep) * 0.6; b.till -= q; if (boss) { boss.money += q; boss.earned += q; } else s.gov.collect(q); } }
  const broke = b.workers.some((id) => (s.person(id)?.unpaid || 0) > 0) || (b.late || 0) > 2 || (b.till < s.unit * 0.3 && b.profit < 0);
  b.trouble = broke ? (b.trouble || 0) + 1 : Math.max(0, (b.trouble || 0) - 1);
  if (b.trouble >= (boss?.you ? 6 : 5) && b.biz) bankrupt(s, b);
}

export function bankrupt(s, b) {
  const boss = s.person(s.bossId(b)); const name = s.nameOf(b);
  s.log(`${name} faliu${boss ? `: era de ${boss.name}` : ""}.`, "bad"); s.failed = (s.failed || 0) + 1; b.flop = { d: s.day, k: b.biz.kind };
  shut(s, b); if (boss) { boss.rep = Math.max(0, boss.rep - 3); boss.failed = s.day; if (boss.you) s.emit("bankrupt", { p: boss, name }); }
}
/** Fecha as portas: a equipe sai, o estoque vai ao atacado e o imóvel fica vago. */
export function shut(s, b) {
  const boss = s.bossId(b); for (const id of [...b.workers]) { const p = s.person(id); if (p) leave(s, p, "a empresa fechou"); }
  for (const o of b.furn || []) if (o.n) { b.stock[o.item] = (b.stock[o.item] || 0) + o.n; o.n = 0; o.item = null; }
  for (const id of Object.keys(b.stock)) b.till += s.market.sell(b.stock, id, b.stock[id]); b.stock = {};
  s.pay(boss, Math.max(0, b.till), "Encerramento de empresa"); b.till = 0; b.last = b.biz?.kind; b.biz = null; b.books = null; b.trouble = 0; b.late = 0; b.put = 0; b.tenant = null; b.posts = {}; b.profit = 0; b.cost = null; b.vacantAt = s.day;
}

/** Patrões ajustam o salário ao mercado de trabalho e ao que a hora de cada um rende. */
export function wagePolicy(s, b, worth) {
  if (s.person(s.bossId(b))?.you) return; const floor = s.minWage; const top = Math.max(floor, worth * 0.72);
  b.wage ||= s.wageAvg; b.wage = openings(s, b) ? b.wage * 1.05 + 0.04 : b.wage * (s.idle > 0.15 ? 0.99 : 1); if ((b.profit || 0) < -s.unit * 0.3) b.wage *= 0.94; if (b.biz && !b.workers.length) b.wage = Math.max(b.wage, s.wageAvg); /* Porta fechada custa mais que um salário na média. */ b.wage = clamp(b.wage, floor, top);
}
export const partsCost = (s, o) => goodsPrice(s, FURNITURE[o.type].goods) * 0.18 + 1;
/** Conserto: peças do atacado (ou equipamento industrial em estoque) devolvem a máquina ao estado de nova. */
export function repair(s, b, o, purse = null) {
  const cost = partsCost(s, o) * Math.max(0.2, o.wear || 0);
  if (have(b.stock, "equip") >= 0.1) take(b.stock, "equip", 0.1); else if (purse) { if (purse.money < cost) return "Sem dinheiro para o conserto."; purse.money -= cost; s.gov.collect(cost * 0.2); s.market.cash += cost * 0.8; } else { if (b.till < cost) return "O caixa não cobre o conserto."; book(b, "fix", -cost); s.market.cash += cost; }
  o.wear = 0; o.broken = false; return null;
}
export { assign, slotsOf, wanted, total, valueOf, ITEMS };
