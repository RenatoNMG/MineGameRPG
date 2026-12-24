import { Society } from "../sim/Society.js";
import { BUILDINGS } from "../data/buildings.js";
import { FURNITURE } from "../data/furniture.js";
import { ITEMS, FOODS } from "../data/items.js";
import { KIND, SHOPS, PLANTS } from "../data/companies.js";
import { RECIPES, MACHINES } from "../data/recipes.js";
import { YEAR_DAYS } from "../sim/time.js";
import { clamp } from "../core/util.js";
import { have, put } from "../sim/bag.js";
import { ADULT, createPerson, births, die, remove } from "../sim/People.js";
import { needsMood, spoilHome } from "../sim/Needs.js";
import { valueOf } from "../sim/Property.js";
import { TRAITS, FAMILIES } from "../data/people.js";
import { levelOf, PROF_IDS } from "../data/professions.js";
import { classesDaily } from "./Classes.js";
import { leave, hire, fire, slotCount, slotsOf, companiesList, assign } from "./Work.js";
import { shut } from "./Books.js";
import { planPlant, margin } from "./Industry.js";
import { isShop, planShop, shopNight, sellTo, onSale, isOpen, costOf } from "./Shops.js";
import { housingDaily, rentsDaily, dreams, ventures, planPrice } from "./Homes.js";

/*
 * CIDADE — a camada de empresas, empregos fixos, classes sociais e imóveis feitos de peças.
 * Herda pessoas, governo e save de Society; as regras próprias moram nos módulos vizinhos, cada um com seu assunto.
 * Só ganha vida quando o povoado descobre salários e atrai moradores: quem manda no relógio é Frontier.
 */
const WANT = { grocery: 26, bakery: 45, snackbar: 45, restaurant: 60, clothing: 55, furniture: 60, electronics: 60, pharmacy: 60, gifts: 85, mechanic: 90, depot: 200 };

export class City extends Society {
  constructor(world, o) {
    super(world, o); this.city = true; this.secondsPerHour = 10; this.pace = 1350; this.idle = 0;
    this.classes = [0, 0, 0, 0, 0, 0, 0, 0]; this.moves = { up: 0, down: 0 }; this.unmet = {}; this.failed = 0; this.retail = 0; this.retailAvg = 0; this.births = 0;
  }
  /** Quem manda corta vagas que não se pagam; quem joga decide sozinho. */
  trimStaff() { for (const b of this.buildings) { if (b.site || this.person(this.bossId(b))?.you) continue; const max = Math.min(b.hire ?? 99, slotsOf(this, b).filter((q) => !q.off).length); while (b.workers.length > Math.max(max, 0)) { const id = b.workers.find((x) => !this.person(x)?.job?.own && !this.person(x)?.you) ?? null; if (id == null) break; this.quit(this.person(id), "corte de vagas"); } } }

  daily() {
    const money = this.money(); this.valueNight(); this.attendance(); housingDaily(this); rentsDaily(this); this.life(); this.loans(); this.govern(); this.trade.daily(); this.world.fadeTraffic();
    this.market.age(this.spoilage()); this.market.border(); this.market.inflate();
    for (const b of this.shops()) shopNight(this, b); for (const b of this.buildings) if (b.lot) spoilHome(this, b);
    classesDaily(this); dreams(this); ventures(this); this.countCache = null; this.shopList = null;
    const paid = this.buildings.filter((b) => b.workers.length && b.wage); const n = paid.reduce((v, b) => v + b.workers.length, 0); if (n) this.wageAvg += (clamp(paid.reduce((v, b) => v + b.wage * b.workers.length, 0) / n * 1.08, this.minWage, 40) - this.wageAvg) * 0.2;
    this.avgJoy = this.people.reduce((v, p) => v + p.joy, 0) / Math.max(1, this.people.length); this.hungry = this.people.filter((p) => p.food < 25).length / Math.max(1, this.people.length);
    this.gdp += (Object.entries(this.outputToday).reduce((v, [id, q]) => v + ITEMS[id].base * q, 0) - this.gdp) * 0.2; this.retailAvg += (this.retail - this.retailAvg) * 0.25; this.retail = 0;
    for (const id of new Set([...Object.keys(this.output), ...Object.keys(this.outputToday)])) this.output[id] = (this.output[id] || 0) * 0.8 + (this.outputToday[id] || 0) * 0.2; this.outputToday = {};
    for (const id of Object.keys(this.unmet)) if ((this.unmet[id] *= 0.85) < 0.05) delete this.unmet[id];
    for (const p of this.people) if (p.you) { p.ledger.push({ d: this.day, ...p.ledgerToday }); if (p.ledger.length > 24) p.ledger.shift(); p.ledgerToday = {}; }
    this.record(money); this.emit("day", {});
  }
  /** Contrato é compromisso: três faltas sem folga e a vaga é de outro. */
  attendance() { for (const p of this.people) { if (!p.you || p.away || !p.job?.role || p.job.own) continue; const d = this.day - 1; if (p.job.since >= d || (d + p.id) % 7 === 0 || p.workedOn === d) continue; p.missed = (p.missed || 0) + 1; if (p.missed >= 3) { (p.fired ||= {})[p.job.b] = this.day + 10; p.missed = 0; fire(this, p, "faltou demais"); } else this.emit("note", { p, text: `Você faltou ao trabalho. Faltas: ${p.missed} de 3.` }); } }
  valueNight() { for (const b of this.buildings) if (b.vacantAt != null && b.biz) b.vacantAt = null; }

  /* ---------- Vida ---------- */
  mood(p) {
    const home = this.building(p.home); const u = this.unit; let j = 24 + (p.food > 40 ? 8 : p.food < 15 ? -22 : 0) + (p.meals || 0) * 2 + (home ? 4 + Math.min(18, home.comfort * 1.7) : -8) + needsMood(p);
    for (const [k, v] of Object.entries(p.joys || {})) if (p.wants[k] > this.t) j += v * 0.45;
    j += Math.min(12, Object.values(p.rel).filter((v) => v > 40).length * 3) + (p.partner ? 5 : 0) + (p.age < ADULT ? 8 : p.job?.role || p.boss != null ? 5 : p.money > 40 * u ? 3 : this.frontier && p.job?.item ? -1 : -7) + (p.prof === p.dream && p.job?.role ? 4 : 0) + Math.min(8, Math.log2(1 + p.money / u) * 1.4);
    j -= (p.sick ? 12 : 0) + (p.cold ? 10 : 0) + this.gov.tax * 60 + (p.unhappy || 0) * 4 + ((p.loan || 0) > p.money + 10 * u ? 5 : 0); j += this.easy || 0; p.unhappy = Math.max(0, (p.unhappy || 0) - 0.4); p.joy += (clamp(j, 0, 100) - p.joy) * 0.25;
  }
  life() {
    const care = this.healthcare();
    for (const p of [...this.people]) {
      if (p.away) continue; p.age += 1 / YEAR_DAYS; p.income = p.income * 0.75 + p.earned * 0.25; p.earned = 0;
      for (const id of FOODS) if (p.inv[id]) put(p.inv, id, -p.inv[id] * (ITEMS[id].spoil || 0) * this.spoilage() * 0.6);
      if (!p.sick && this.rnd() < 0.012 * (TRAITS[p.trait]?.tough || 1) * (1 - care) * (p.health < 50 ? 3 : 1) * (p.hyg < 20 ? 2.5 : 1)) { p.sick = 60; if (p.you) this.emit("sick", { p }); }
      this.mood(p); const old = Math.max(0, p.age - 58 - care * 12); const dies = p.health <= 0 || (old > 0 && this.rnd() < (old / 30) ** 2 * 0.045);
      if (dies) { die(this, p, p.health <= 0 ? (p.food <= 0 ? "de fome" : p.sick ? "de doença" : "de frio") : "de velhice"); continue; }
      if (p.age >= ADULT && !p.adult) { p.adult = true; p.guardian = null; p.cls ??= 1; if (p.bornAt > 0) this.log(`${p.name} ${p.family} chegou à idade de trabalhar.`, "family"); }
      for (const k of Object.keys(p.rel)) { p.rel[k] *= 0.996; if (Math.abs(p.rel[k]) < 1 || !this.person(+k)) delete p.rel[k]; }
    }
   births(this); this.migrate();
  }
  newcomer(o = {}) { const p = createPerson(this, { age: 18 + this.rnd() * 22, money: this.unit * (1.5 + this.rnd() * 3), hyg: 70, fun: 60, cls: 1, adult: true, ...this.arrival(), ...o }); for (const id of PROF_IDS) if (this.rnd() < 0.3) p.xp[id] = Math.max(p.xp[id] || 0, this.rnd() * 60); this.people.push(p); return p; }
  /** Quem parte ou morre deixa contas: dívida sai do bolso, imóveis e empresas passam aos herdeiros. */
  estate(p) {
    if (p.loan) { const q = Math.min(p.money, p.loan); p.money -= q; this.gov.collect(q); p.loan = 0; } const heir = this.person(p.partner) || this.people.find((k) => k.parents.includes(p.id));
    for (const b of this.buildings) { if (b.tenant === p.id) { if (heir) b.tenant = heir.id; else shut(this, b); } if (b.owner === p.id && !heir) { if (b.biz && b.tenant == null) shut(this, b); b.owner = "town"; b.rentOut = undefined; } if (b.site?.payer === p.id) b.site.payer = heir?.id ?? "town"; }
  }

  /* ---------- Banco e prefeitura ---------- */
  creditOf(p) { return p.you ? this.gov.loanLimit() : Math.max(0, this.wealthOf(p) * 0.6 + p.income * 25 - (p.loan || 0)); }
  borrow(p, n) { const q = Math.min(n, this.creditOf(p)); if (q <= 0) return 0; p.loan = (p.loan || 0) + q; p.money += q; this.gov.cash -= q; return q; }
  loans() {
    // Quem joga paga parcelas do banco todo dia; nove atrasos seguidos e um imóvel vai a leilão.
    for (const p of this.people) if (p.you && !p.away && p.bank?.loan > 0) {
      const a = p.bank; a.loan *= 1.006; const due = Math.min(a.loan, Math.max(0.5, a.loan * 0.015)); let q = Math.min(due, p.money); p.money -= q; const r = Math.min(due - q, a.deposit); a.deposit -= r; q += r; a.loan -= q; this.gov.collect(q); this.finance("Parcela do banco", -q, p); if (a.loan < 0.05) a.loan = 0;
      a.late = q < due * 0.5 ? (a.late || 0) + 1 : 0; if (a.late > 2) this.emit("note", { p, text: `Parcela atrasada: ${a.late} de 9 dias.` });
      if (a.late > 8) { const b = this.buildings.filter((x) => x.owner === p.id).sort((x, y) => valueOf(this, x) - valueOf(this, y))[0]; a.late = 0; if (b) { a.loan = Math.max(0, a.loan - valueOf(this, b)); this.log(`O banco tomou ${this.nameOf(b).toLowerCase()} de ${p.name} por dívida.`, "bad"); if (b.biz) shut(this, b); b.owner = "town"; b.rentOut = undefined; } else a.loan *= 0.5; }
    }
    for (const p of this.adults()) if (p.loan > 0) {
      p.loan *= 1.003; const due = Math.max(0.5, p.loan * 0.015); const q = Math.min(p.loan, p.money > 60 * this.unit ? p.loan * 0.1 : Math.min(due, p.money * 0.6)); p.loan -= q; p.money -= q; this.gov.collect(q); p.behind = q < due * 0.5 ? (p.behind || 0) + 1 : 0; if (p.loan < 0.5) p.loan = 0;
      if (p.behind > 9) { const b = this.buildings.filter((x) => x.owner === p.id).sort((x, y) => valueOf(this, x) - valueOf(this, y))[0]; if (b) { if (b.biz) shut(this, b); b.owner = "town"; b.rentOut = undefined; p.loan = Math.max(0, p.loan - valueOf(this, b)); this.log(`O banco tomou um imóvel de ${p.name} por dívida.`, "bad"); } else p.loan *= 0.5; p.behind = 0; p.joy -= 10; }
    }
  }
  pay(who, n, label) { const o = this.person(who); if (o) { o.money += n; o.earned += n * 0.5; if (o.you) this.finance(label, n, o); } else this.gov.collect(n); }

  /* ---------- Empresas ---------- */
  bossId(b) { return b.tenant ?? b.owner; }
  shops() { if (this.shopList && this.shopList.t === this.t) return this.shopList.l; const l = this.buildings.filter(isShop); this.shopList = { t: this.t, l }; return l; }
  makers(id) { return this.buildings.filter((b) => (!isShop(b) || b.machines?.length || b.biz.kind === "depot") && have(b.stock, id) > 0.05 && !b.site && (b.recipe ? !Object.keys(RECIPES.find((r) => r.id === b.recipe).in).includes(id) : (b.machines || []).every((o) => !(RECIPES.find((r) => r.id === o.recipe)?.in[id])))); }
  wageFor(b, p, q) { return (b.wage || this.wageAvg) * (1 + 0.06 * levelOf(p.xp[q?.prof])) * (q?.role === "gerente" ? 1.4 : 1); }
  leaseOf(b) { return b.lease ?? Math.max(1, (valueOf(this, b) + this.zoneLand(b)) / 190); }
  startBiz(b, kind, boss) {
    b.biz = { kind, since: this.day, prices: {}, markup: 1.5, sold: {}, today: {}, miss: {}, guests: 0, lost: 0, fame: 0, plan: 1 }; b.books = { today: {}, hist: [] }; b.trouble = 0; b.wage = b.wage || this.wageAvg; b.use = true; b.last = kind; this.shopList = null;
    if (!b.lot || !b.furn) this.world.st.rebuild(b); if (isShop(b)) planShop(this, b); else planPlant(this, b); if (boss && !boss.you) { if (!boss.job?.own) hire(this, boss, b); if (boss.job) boss.job.own = true; this.log(`${boss.name} abriu as portas: ${this.nameOf(b)}.`, "build"); } this.emit("site", { b });
  }
  quit(p, why) { leave(this, p, why); }
  payNow(p, b) { const q = Math.min(p.owed, Math.max(0, b.till)); b.till -= q; p.money += q; p.earned += q; p.owed = 0; if (p.you) this.finance("Salário", q, p); }
  miss(id, n) { this.unmet[id] = (this.unmet[id] || 0) + n * 0.15; }
  sellTo(b, p, id, n, bag) { return sellTo(this, b, p, id, n, bag); }
  canBuyAt(b, id) { return !SHOPS[b.biz.kind].serve && isOpenDay(this, b) && onSale(b, id) > 0.05; }
  /** Oportunidades: comércio que falta para a população e fábricas cujo produto está caro. */
  demandByKind() {
    const have = {}; for (const b of this.buildings) { const k = b.biz?.kind || b.site?.biz; if (k) have[k] = (have[k] || 0) + 1; } const out = []; const u = this.unit;
    for (const [k, per] of Object.entries(WANT)) { const miss = SHOPS[k].items.reduce((n, id) => n + (this.unmet[id] || 0) * ITEMS[id].base, 0) / u; out.push([k, clamp(this.people.length / per, 0, 5) - (have[k] || 0) + clamp(miss / 4, 0, 1)]); }
    this.planned ||= {}; for (const k of Object.keys(PLANTS)) { const types = PLANTS[k].list.map((x) => x[0]); const list = RECIPES.filter((r) => this.knows(r) && (MACHINES[r.id] || []).some((t) => types.includes(t))); const top = list.map((r) => margin(this, r, 6 / r.h)).sort((x, y) => y - x).slice(0, 2).reduce((n, x) => n + x, 0) / 2; out.push([k, top * 1.7 / this.wageAvg - 1.1 - (have[k] || 0) * 0.5 + (have[k] ? 0 : 0.5)]); }
    return out.sort((x, y) => y[1] - x[1]);
  }

  /* ---------- Lugares ---------- */
  peopleIn(b) { return this.people.filter((p) => p.home === b.id); }
  adultsIn(b) { return this.people.reduce((n, p) => n + (p.home === b.id && p.age >= ADULT ? 1 : 0), 0); }
  moveHome(p, b) { let room = this.vacancy(b); for (const q of [p, ...this.people.filter((k) => k !== p && (k.id === p.partner || (k.age < ADULT && (k.guardian === p.id || (p.partner && k.guardian === p.partner)))))]) { if (q.home === b.id) continue; if (room-- <= 0 && b.owner !== p.id) break; q.home = b.id; q.bed = null; if (q.mode === "home" || q.mode === "sleep") q.mode = ""; } }
  wealthOf(p) {
    let v = p.money + (p.bank ? p.bank.deposit - p.bank.loan : 0) - (p.loan || 0); for (const [id, q] of Object.entries(p.inv)) v += ITEMS[id].base * q * 0.7;
    for (const b of this.buildings) { if (this.bossId(b) === p.id) { v += Math.max(0, b.till); if (b.biz) for (const [id, q] of Object.entries(b.stock)) v += ITEMS[id].base * q * 0.6; } if (b.owner === p.id) v += b.lot ? valueOf(this, b) * 0.85 : (b.price || 900) * 0.8; } return v;
  }
  nameOf(b) {
    if (!b.lot) return BUILDINGS[b.type].name;
    if (b.site) return `Obra: ${{ home: "casa nova", extend: "ampliação", restyle: "reforma", work: KIND(b.site.biz)?.name || "comércio" }[b.site.what] || "imóvel"}`;
    if (b.biz) { if (b.biz.name) return b.biz.name; const o = this.person(this.bossId(b)); return `${KIND(b.biz.kind).name}${o ? ` ${o.you ? "de " + o.name : o.family}` : ""}`; }
    if (b.use) return b.area ? `Ponto vago (${KIND(b.last)?.name || "comércio"})` : `Terreno: ${this.zoneName(b)}`; if (!b.area) return `Terreno em ${this.zoneName(b)}`;
    const o = this.person(b.owner); return o ? (o.id === this.youId ? "Sua casa" : `Casa de ${o.name} ${o.family}`) : b.beds > 3 ? "Pensão" : "Casa para alugar";
  }
  signOf(b) { if (!b.biz) return null; const k = KIND(b.biz.kind); const c = ["#a5473a", "#3d7a5a", "#3f5f9a", "#b0762c", "#7a4a86", "#2f7f86"]; return { sign: k.sign, awning: SHOPS[b.biz.kind] ? c[b.id % c.length] : null }; }
  labelOf(o, b) { const d = FURNITURE[o.type]; if (d.cap && o.item && o.n > 0.05) return `${ITEMS[o.item].name} (${d.name.toLowerCase()})`; if (o.broken) return `${d.name}: quebrada`; return null; }
  costOf(id) { return costOf(this, id); }

  serialize() { const { classes, moves, unmet, failed, retailAvg, idle } = this; return { ...super.serialize(), classes, moves, unmet, failed, retailAvg, idle }; }
  static restore(world, d, on) { const s = super.restore(world, d, on); s.shopList = null; for (const b of s.buildings) if (b.workers.length) assign(s, b); return s; }
}
const isOpenDay = (s, b) => isOpen(s, b) || (b.biz.open !== false && b.workers.length > 0);
export { companiesList, planPrice };
