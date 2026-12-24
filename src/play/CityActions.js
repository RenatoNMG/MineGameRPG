import { TILE, clamp } from "../core/util.js";
import { BUILDINGS, sizeOf } from "../data/buildings.js";
import { FURNITURE } from "../data/furniture.js";
import { ITEMS, FOODS } from "../data/items.js";
import { KIND, SHOPS, PLANTS, ROLES } from "../data/companies.js";
import { recipeById } from "../data/recipes.js";
import { valueOf } from "../sim/Property.js";
import { have, put, take, total } from "../sim/bag.js";
import { bond, ADULT } from "../sim/People.js";
import { levelOf } from "../data/professions.js";
import { accepts, hire, leave, fire, slotsOf, postOf, openings, assign, companiesList, appeal } from "../city/Work.js";
import { shiftOf, dayOff, doShift } from "../city/Citizens.js";
import { isShop, isOpen, onSale, priceOf, wares, costOf, sellTo, dineOut, useGood, arrange, fill, shelves } from "../city/Shops.js";
import { source, book, repair, shut, partsCost } from "../city/Books.js";
import { sellOut, SHIFT, recipesFor, roomOf } from "../city/Industry.js";
import { priceTag, rentOf, openSite, workSite, planPrice, isHome } from "../city/Homes.js";
import { homePlan, workPlan } from "../city/Plan.js";
import { Actions } from "./Actions.js";
import { lotAt } from "./furnishing.js";

/*
 * AÇÕES NA CIDADE — bicos, emprego, moradia, imóveis e empresas do jogador.
 * Nada aqui cria dinheiro: tudo passa pelo caixa da prefeitura, das empresas ou das pessoas, com as regras dos NPCs.
 * Devolve texto quando a ação é recusada e null quando deu certo.
 */
const GIGS_A_DAY = 3;
export const GIGS = {
  sweep: { name: "Varrer a praça", hours: 1.5, rest: 3, prof: "construtor", rate: 0.75 },
  unload: { name: "Descarregar caminhões", hours: 3, rest: 5, prof: "construtor", rate: 1 },
  clerk: { name: "Organizar arquivos", hours: 2, rest: 1.5, prof: "administrador", rate: 0.9, level: 1 }
};

export class CityActions extends Actions {
  carry() { return super.carry() + (this.hasCar ? 240 : 0); }
  get hasCar() { return this.you.wants.car > this.s.t; }
  get driving() { return this.hasCar && this.onRoad; }
  /** De carro, o asfalto rende quase o dobro. */
  pace(road) { this.onRoad = road === 12; return this.driving ? 1.85 : 1; }

  /* ---------- Onde estou ---------- */
  gap(b) { const z = sizeOf(b); const { you } = this; return Math.hypot(clamp(you.x, b.c * TILE, (b.c + z.w) * TILE) - you.x, clamp(you.y, b.r * TILE, (b.r + z.h) * TILE) - you.y); }
  near(b) { return !!b && this.gap(b) < 100; }
  get hall() { return this.s.buildings.find((b) => b.done && (b.type === "market" || b.type === "hall")); }
  get townhall() { return this.s.buildings.find((b) => b.done && b.type === "townhall"); }
  /** Junto a um computador ou mesa de escritório próprios dá para cuidar de tudo à distância. */
  atDesk() { const { s, you } = this; const b = lotAt(s, you.x, you.y); return !!b && (you.home === b.id || s.bossId(b) === you.id) && (b.furn || []).some((o) => (FURNITURE[o.type].pc || FURNITURE[o.type].office) && Math.hypot((o.c + 0.5) * TILE - you.x, (o.r + 0.5) * TILE - you.y) < 100); }
  nearMarket() { return this.near(this.hall) || (this.s.techs.has("telecom") && this.atDesk()); }
  inTouch(b) { return this.near(b) || this.near(this.hall) || this.atDesk() || this.s.techs.has("telecom"); }
  canManage(b) { return this.near(b) || this.atDesk() || this.s.techs.has("telecom"); }
  mine(b) { return !!b && this.s.bossId(b) === this.you.id; }
  firms() { return companiesList(this.s, this.you); }
  mark(b) { this.you.mark = this.you.mark === b.id ? null : b.id; if (this.you.mark) { this.g.ui.closePanels(); this.g.toast("Lugar marcado: siga a seta."); } return null; }

  pay(n, label) { const { you, s } = this; if (you.money < n - 0.01) return `Você precisa de ${this.g.coins(n)}.`; you.money -= n; s.finance(label, -n); return null; }

  /* ---------- Comida ---------- */
  /** Aponta a seta para a loja aberta mais perto com comida que cabe no bolso. */
  findFood() {
    const { s, you, g } = this; const can = (b, id) => ITEMS[id].food && onSale(b, id) >= 1 && priceOf(s, b, id) <= you.money;
    const list = s.shops().filter((x) => wares(x).some((id) => can(x, id))).sort((x, y) => this.gap(x) - this.gap(y));
    const b = list.find((x) => isOpen(s, x)); if (b) { you.mark = b.id; g.toast(`${s.nameOf(b)} vende comida: siga a seta.`); return true; }
    const later = list.find((x) => shiftOf(x)[0] > s.hour && x.workers.some((id) => { const p = s.person(id); return p?.job?.role === "atendente" && !p.sick && !dayOff(s, p); }));
    if (!later) return false; you.mark = later.id; g.toast(`${s.nameOf(later)} vende comida e abre às ${clock(shiftOf(later)[0])}. Siga a seta.`); return true;
  }
  /** Pedido do jogador: sem comida na mochila, mostra onde comprar. */
  askEat() {
    const { you } = this; if (you.food > 93 || FOODS.some((id) => you.inv[id] > 0.01)) return this.eat();
    return this.findFood() ? null : you.money < 1 ? "Você não tem comida. Colha frutas, pesque ou cace." : "Você não tem comida, e nenhuma loja aberta tem algo que caiba no seu bolso.";
  }

  /* ---------- Bicos ---------- */
  gigsLeft() { const { you, s } = this; return you.gigDay === s.day ? Math.max(0, GIGS_A_DAY - you.gigs) : GIGS_A_DAY; }
  usedGig() { const { you, s } = this; if (you.gigDay !== s.day) { you.gigDay = s.day; you.gigs = 0; } you.gigs++; }
  gigPay(q) { return q.hours * this.s.wageAvg * q.rate; }
  gig(_, d) {
    const { s, you, g } = this; const q = GIGS[d.id]; if (!q) return "Bico desconhecido.";
    if (!this.near(this.townhall)) return "Os bicos são distribuídos na Prefeitura."; if (this.gigsLeft() < 1) return "Acabaram os bicos de hoje. Volte amanhã.";
    if (s.hour < 6 || s.hour > 20) return "A Prefeitura distribui bicos das 6h às 20h."; if (you.rest < 12) return "Descanse antes."; if (q.level && levelOf(you.xp[q.prof]) < q.level) return "Este bico pede experiência como administrador.";
    g.ui.closePanels(); this.usedGig();
    g.pass(q.hours, () => { const v = s.gov.pay(this.gigPay(q)); you.money += v; you.earned += v; s.finance("Bicos", v); you.xp[q.prof] = (you.xp[q.prof] || 0) + q.hours; you.rep += 0.2; g.count("odd", 1); g.sfx("coin"); g.toast(`${q.name}: ${g.coins(v)}.`); if (!g.tally.bought) this.findFood(); }, (h) => { you.rest = Math.max(0, you.rest - (q.rest / q.hours) * h); return you.rest > 2; }, false, q.name);
    return null;
  }
  /** Entrega: leva um pacote de verdade a um endereço, dentro do prazo. */
  parcel() {
    const { s, you, g } = this; if (!this.near(this.townhall)) return "As entregas saem da Prefeitura."; if (you.parcel) return "Você já leva um pacote."; if (this.gigsLeft() < 1) return "Acabaram os bicos de hoje.";
    const far = (b) => Math.hypot(b.c - this.townhall.c, b.r - this.townhall.r); const list = s.buildings.filter((b) => b.area && b.doors?.length && b.owner !== you.id && far(b) > 8); const b = list[Math.floor(s.rnd() * list.length)]; if (!b) return "Nenhum pacote hoje.";
    this.usedGig(); const pay = s.wageAvg * (0.9 + far(b) / 28); you.parcel = { to: b.id, pay, until: s.t + 2.5 + far(b) / 30 }; you.mark = b.id; g.ui.closePanels(); g.toast(`Leve o pacote até ${s.nameOf(b)}. Siga a seta.`); return null;
  }
  deliver(b) {
    const { s, you, g } = this; const q = you.parcel; if (!q || q.to !== b.id) return "Este pacote não é daqui."; if (!this.near(b)) return "Chegue mais perto.";
    const late = s.t > q.until; const v = s.gov.pay(q.pay * (late ? 0.4 : 1)); you.parcel = null; you.mark = null; you.money += v; you.earned += v; s.finance("Bicos", v); you.xp.comerciante = (you.xp.comerciante || 0) + 0.8; g.count("odd", 1); g.sfx("coin"); g.toast(late ? `Chegou atrasado: só ${g.coins(v)}.` : `Entregue: ${g.coins(v)}.`); return null;
  }

  /* ---------- Emprego ---------- */
  apply(b) {
    const { s, you, g } = this; if (!b) return "Este lugar fechou."; if (this.mine(b)) return "A empresa é sua: ajude quando quiser."; if (!this.inTouch(b)) return "Candidate-se no local ou no posto de troca.";
    const e = accepts(s, you, b); if (e) return e; if (!hire(s, you, b)) return "Não há vaga."; you.missed = 0; const [from, to] = shiftOf(b);
    g.sfx("quest"); g.toast(`Contratado como ${ROLES[you.job.role].toLowerCase()}. Turno das ${clock(from)} às ${clock(to)}.`); you.mark = b.id; return null;
  }
  resign() { const { s, you } = this; if (!you.job) return "Você não tem emprego."; const b = s.building(you.job.b); if (b) s.payNow(you, b); leave(s, you, "pediu demissão"); return null; }
  /** Um turno no próprio emprego: o salário cai quando a empresa fecha o caixa, às 20h30. */
  work(b, d) {
    const { s, you, g } = this; if (you.job?.b !== b.id) return "Você não trabalha aqui."; if (!this.near(b)) return "Vá até o trabalho."; if (dayOff(s, you)) return "Hoje é a sua folga.";
    const [from, to] = shiftOf(b); if (s.hour < from - 0.6) return `O turno começa às ${clock(from)}.`; if (s.hour >= to - 0.2) return "O turno de hoje acabou.";
    return this.labour(b, Math.min(d.h ? +d.h : 24, to - s.hour), () => postOf(s, b, you), true);
  }
  /** Mão na massa na própria empresa ou obra: não recebe salário, mas a produção é sua. */
  help(b, d) {
    const { s, you } = this; if (!this.mine(b) && b.site?.payer !== you.id) return "Este lugar não é seu."; if (!this.near(b)) return "Vá até lá.";
    return this.labour(b, +d.h || 2, () => this.freeSlot(b, d.role), false);
  }
  freeSlot(b, role) { const { s, you } = this; if (b.site) return slotsOf(s, b)[0]; if (you.job?.b === b.id) return postOf(s, b, you); const used = new Set(Object.values(b.posts || {})); const list = slotsOf(s, b).filter((q, i) => !used.has(i)); return list.find((q) => q.role === role) || list[0] || null; }
  labour(b, hours, slotOf, paid) {
    const { s, you, g } = this; if (you.rest < 12) return "Descanse antes de trabalhar."; if (you.food < 12) return "Coma algo antes de trabalhar."; if (hours < 0.2) return "Não dá tempo."; if (!slotOf()) return b.site || b.biz ? "Todos os postos estão ocupados." : "Não há o que fazer aqui.";
    g.ui.closePanels(); let done = 0; let idle = 0; const role = slotOf().role; const owed = you.owed; const cash = you.money; you.post = b.id; if (!paid) you.helping = { b: b.id, role };
    g.pass(hours, () => {
      you.post = null; you.helping = null; if (!paid) you.owed = owed;
      if (done > 0.4) { if (paid && done > 2) { you.workedOn = s.day; you.missed = 0; } g.count("shift", done > 2 ? 1 : 0.25); you.rep += 0.1 * done; }
      const got = you.owed > owed ? you.owed - owed : you.money - cash; g.toast(idle > done * 0.6 ? this.whyIdle(b) : paid ? `Turno de ${Math.round(done)} horas: ${g.coins(Math.max(0, got))}${you.owed > owed ? ", pagos às 20h30" : ""}.` : b.site ? "A obra avançou." : `Você trabalhou ${Math.round(done * 10) / 10} horas como ${ROLES[role].toLowerCase()}.`);
    }, (h) => { you.rest = Math.max(0, you.rest - (b.site || !b.lot ? 2.9 : 2.1) * h); if (you.rest < 4 || you.food < 5) return false; if (!s.buildings.includes(b) || (b.site == null && role === "construtor")) return false; const q = slotOf(); if (!q) return false; const ok = b.site && !paid ? workSite(s, you, b, h) : doShift(s, you, b, q, h); done += h; if (!ok) idle += h; return true; }, false, `Trabalhando: ${ROLES[role].toLowerCase()}`);
    return null;
  }
  whyIdle(b) { if (b.site) return b.site.why || "A obra ficou sem material."; if (!b.lot) return "Nada a colher agora, ou faltou insumo."; if (total(b.stock) > roomOf(b)) return "O estoque está lotado."; return "Faltou insumo ou máquina funcionando para o turno todo."; }

  /* ---------- Moradia ---------- */
  rentBed(b) { const { s, you, g } = this; if (!this.inTouch(b)) return "Alugue no local ou no posto de troca."; if (s.vacancy(b) < 1) return "Não há cama livre."; if (b.rentOut === false && b.owner !== "town") return "O dono não aluga."; const e = this.pay(rentOf(s, b), "Aluguel pago"); if (e) return `O primeiro dia é adiantado. ${e}`; s.pay(b.owner, rentOf(s, b), "Aluguéis"); you.home = b.id; you.arrears = 0; you.mark = b.id; g.sfx("quest"); g.toast(`Alugado: ${g.coins(rentOf(s, b))} por dia.`); return null; }
  leaveHome() { this.you.home = null; return null; }
  sleep() {
    const { s, you, g } = this; const outside = you.home == null || !this.near(s.building(you.home)); if (outside) you.restRate = 5.5; const cash = you.money; const e = super.sleep();
    if (!e && outside && you.home == null && s.rnd() < 0.14 && cash > 4) { const q = cash * 0.2; you.money -= q; s.market.cash += q; s.finance("Roubado", -q); g.toast(`Dormindo na rua, levaram ${g.coins(q)} do seu bolso.`); } if (!e && outside) you.hyg = Math.max(0, you.hyg - 12); return e;
  }
  /** Turno da equipe da loja: manhã, meio do dia ou tarde. */
  turn(b, d) { const e = this.boss(b); if (e) return e; b.biz.turn = d.v; return null; }
  askRent(b, d) { b.rent = clamp(rentOf(this.s, b) * +d.k, this.s.unit * 0.02, this.s.unit * 2); return null; }

  /* ---------- Imóveis ---------- */
  /** Quanto pedem por este lugar; null quando não está à venda. */
  askPrice(b) {
    const { s } = this; if (s.isPublic(b) || !b.done || (!b.lot && !BUILDINGS[b.type].jobs) || b.site || b.owner === this.you.id) return null; const o = s.person(b.owner); if (o?.you) return null;
    if (!b.lot) return (b.price || 900) * (o ? 1.5 : 1) + Math.max(0, b.profit || 0) * 12 + b.till; if (b.biz && b.tenant == null) return o ? priceTag(s, b) + Math.max(0, b.profit || 0) * 25 + 10 * s.unit : null;
    return priceTag(s, b) * (o && o.home === b.id ? 1.4 : 1);
  }
  buyPlace(b) {
    const { s, you, g } = this; const v = this.askPrice(b); if (v == null) return "Não está à venda."; if (!this.inTouch(b)) return "Feche negócio no local ou no posto de troca."; const e = this.pay(v, "Imóveis"); if (e) return e;
    const old = s.person(b.owner); if (old) { old.money += v; old.earned += v * 0.2; } else s.gov.collect(v); const firm = (b.biz || !b.lot) && b.tenant == null; b.owner = you.id; if (firm) for (const id of b.workers) { const p = s.person(id); if (p?.job) p.job.own = false; } else if (old && old.home === b.id) for (const p of s.people) if (p.home === b.id && (p === old || p.id === old.partner || p.guardian === old.id)) p.home = null;
    if (b.lot) { b.land = Math.max(b.land || 0, s.zoneLand(b)); b.rentOut ??= false; } g.sfx("quest"); s.log(`${you.name} comprou ${b.lot ? s.nameOf(b).toLowerCase() : BUILDINGS[b.type].name.toLowerCase()} em ${s.zoneName(b)}.`, "people"); return null;
  }
  lease(b) { const { s, you } = this; if (!b.use || b.biz || b.site || b.tenant != null || !b.area || b.owner === you.id || (s.person(b.owner)?.you)) return "Não está para alugar."; if (!this.inTouch(b)) return "Alugue no local ou no posto de troca."; const v = s.leaseOf(b) * 5; const e = this.pay(v, "Aluguel comercial"); if (e) return `Pedem 5 dias adiantados. ${e}`; s.pay(b.owner, v, "Aluguéis"); b.tenant = you.id; b.till = 0; b.leasedAt = s.day; return null; }
  endLease(b) { if (b.biz) return "Feche a empresa primeiro."; b.tenant = null; b.vacantAt = this.s.day; return null; }
  sellBuilding(b) { const { s } = this; if (b.site) return "Termine ou pare a obra antes."; if (b.owner !== this.you.id) return "Não é seu."; if (b.biz && b.tenant == null) shut(s, b); const e = super.sellBuilding(b); if (!e && b.lot) b.rentOut = b.use ? undefined : true; return e; }
  /** Contrata uma empreiteira: planta pronta, material e mão de obra pagos pelo caixa da obra. */
  quote(b, kind, o = {}) {
    const { s } = this; const rnd = seededBy(b.id * 31 + (o.tier || 0) * 7 + (o.beds || 0)); const made = kind === "home" ? homePlan(b, { beds: o.beds || 2, tier: o.tier || 0, style: o.style || "rustico", rnd, full: !!o.full, hobby: "tv" }) : KIND(kind) ? workPlan(b, { ...KIND(kind), rnd, size: 0.85 }) : null; if (!made) return null;
    const list = s.adapt(made.plan.pieces(b), kind === "home" ? null : b); return { list, roof: made.roof, cost: planPrice(s, list) * 1.2 };
  }
  contract(b, d) {
    const { s, you, g } = this; if (!this.mine(b)) return "Você precisa ser dono do lugar."; if (b.site) return "Já há uma obra aqui."; if (b.area) return "Já há construção aqui. Use Construir e mobiliar."; if (!this.inTouch(b)) return "Contrate no local ou no posto de troca.";
    const q = this.quote(b, d.kind, { tier: +d.tier || 0, beds: +d.beds || 2, style: d.style }); if (!q) return "A planta não cabe neste terreno."; const e = this.pay(q.cost, "Obras e móveis"); if (e) return e;
    openSite(s, b, q.list, d.kind === "home" ? "home" : "work", q.cost, { payer: you.id, roof: q.roof, biz: d.kind === "home" ? null : d.kind }); g.sfx("build"); g.toast("Obra contratada: construtores chegam pela manhã. Você pode ajudar."); return null;
  }

  /* ---------- Empresas ---------- */
  ready(b, kind) { const f = (b.furn || []).filter((o) => o.indoor).map((o) => FURNITURE[o.type]); if (!b.area) return "Construa ou contrate a obra primeiro."; if (SHOPS[kind]) { if (!f.some((d) => d.counter)) return "Falta um balcão de caixa."; if (SHOPS[kind].serve && !f.some((d) => d.kitchen)) return "Falta um fogão industrial."; if (!SHOPS[kind].serve && kind !== "depot" && !f.some((d) => d.cap)) return "Faltam prateleiras."; } else if (!f.some((d) => d.machine)) return "Falta ao menos uma máquina."; return null; }
  openFirm(b, d) {
    const { s, you, g } = this; if (!this.mine(b) || !b.use) return "Este imóvel não serve para empresa."; if (b.biz) return "Já funciona uma empresa aqui."; if (!this.near(b)) return "Vá até o imóvel."; const e = this.ready(b, d.kind); if (e) return e;
    s.startBiz(b, d.kind, you); g.sfx("level"); g.toast(`${s.nameOf(b)} abriu as portas. Ponha capital e compre mercadoria.`); g.ui.firm = b.id; g.ui.closePanels(); g.ui.open("company"); return null;
  }
  closeFirm(b) { const { s } = this; if (!this.mine(b) || !b.biz) return "Nada para fechar."; const own = b.owner === this.you.id; shut(s, b); if (!own) b.tenant = null; return null; }
  boss(b) { return !this.mine(b) ? "Esta empresa não é sua." : !this.canManage(b) ? "Administre no local, no seu computador ou em uma mesa de escritório." : null; }
  price(b, d) { const e = this.boss(b); if (e) return e; const now = priceOf(this.s, b, d.id); b.biz.prices[d.id] = Math.round(clamp(now * +d.k, ITEMS[d.id].base * 0.2, ITEMS[d.id].base * 8) * 100) / 100; return null; }
  autoPrice(b, d) { const e = this.boss(b); if (e) return e; delete b.biz.prices[d.id]; return null; }
  order(b, d) {
    const e = this.boss(b); if (e) return e; const { s } = this; if (b.till < 0.5) return "O caixa está vazio: ponha capital."; const n = Math.min(+d.n, roomOf(b) - total(b.stock)); if (n < 0.05) return "O estoque está lotado."; const got = source(s, b, d.id, n);
    if (got < 0.05) return "Não há oferta ou o caixa não cobre."; if (b.biz && isShop(b)) arrange(s, b); this.g.sfx("coin"); if (got < n * 0.95) this.g.toast(`Chegaram só ${Math.round(got * 10) / 10}: faltou oferta ou caixa.`); return null;
  }
  /** Insumos para `days` dias das máquinas ligadas ou da cozinha. */
  feedPlan(b, days = 1) { const need = {}; for (const o of b.furn || []) { const d = FURNITURE[o.type]; const r = recipeById[o.recipe]; if (!r || o.off || !(d.machine || d.kitchen)) continue; const n = d.kitchen ? 24 / Object.values(r.out)[0] : (SHIFT * d.machine * 1.1 * (d.jobs || 1)) / r.h; for (const [id, q] of Object.entries(r.in)) need[id] = (need[id] || 0) + q * n * days; } if (!b.lot) for (const [id, q] of Object.entries(recipeById[b.recipe]?.in || {})) need[id] = q * SHIFT * 1.35 * Math.max(1, b.workers.length) * days; return need; }
  supply(b, d) { const e = this.boss(b); if (e) return e; let got = 0; for (const [id, q] of Object.entries(this.feedPlan(b, +d.n))) { const n = Math.min(q - have(b.stock, id), roomOf(b) - total(b.stock)); if (n > 0.05) got += source(this.s, b, id, n); } return got > 0.05 ? null : "Já há insumos, ou falta caixa, espaço ou oferta."; }
  sellNow(b) { const e = this.boss(b); if (e) return e; const before = b.till; const flag = b.autosell; b.autosell = true; sellOut(this.s, b); b.autosell = flag; return b.till > before + 0.01 ? null : "Nada pronto para vender, ou o atacado está cheio."; }
  recipe(b, d) { const e = this.boss(b); if (e) return e; if (!b.lot) { b.order = d.id || null; if (d.id) b.recipe = d.id; return null; } const o = this.s.world.st.furn.get(+d.o); if (!o) return "A máquina não está mais aqui."; o.order = d.id || null; if (d.id) { o.recipe = d.id; o.off = false; o.idle = false; } b.biz.plan = (b.biz.plan || 0) + 1; assign(this.s, b); return null; }
  fix(b, d) { const e = this.boss(b); if (e) return e; const o = this.s.world.st.furn.get(+d.o); return o ? repair(this.s, b, o) : "A máquina não está mais aqui."; }
  restock(b) { const e = this.boss(b); if (e) return e; return arrange(this.s, b) > 0.01 ? null : "Nada no estoque para repor."; }
  shelve(b, d) { if (!this.mine(b)) return "Não é seu."; const o = this.s.world.st.furn.get(+d.o); if (!o) return "Sumiu."; if (o.n > 0) put(b.stock, o.item, o.n); o.n = 0; o.item = d.id || null; o.fixed = !!d.id; if (o.item) fill(b, o, 1e9); return null; }
  wage(b, d) { const e = this.boss(b); if (e) return e; b.wage = clamp(b.wage * +d.k, this.s.minWage, this.s.wageAvg * 6); return null; }
  slots(b, d) { const e = this.boss(b); if (e) return e; const max = slotsOf(this.s, b).length; b.hire = clamp((b.hire ?? max) + +d.n, 0, max); return null; }
  capital(b, d) { if (!this.mine(b)) return "Não é seu."; const { s, you } = this; const q = +d.n > 0 ? Math.min(+d.n, you.money) : -Math.min(-d.n, Math.max(0, b.till)); if (Math.abs(q) < 0.01) return "Sem dinheiro para isso."; you.money -= q; b.till += q; s.finance("Capital nas empresas", -q); return null; }
  toggle(b) { const e = this.boss(b); if (e) return e; b.biz.open = b.biz.open === false; return null; }
  rename(b, d, ui) { const v = ui.$("firm-name")?.value.trim().slice(0, 28); if (!v) return "Escreva um nome."; b.biz.name = v; return null; }
  stash(b, d) { if (!this.mine(b)) return "Não é seu."; if (!this.near(b)) return "Vá até lá."; if (+d.n > 0 && roomOf(b) - total(b.stock) < 0.5) return "O estoque está lotado."; if (+d.n > 0) put(b.stock, d.id, take(this.you.inv, d.id, Math.min(+d.n, roomOf(b) - total(b.stock)))); else put(this.you.inv, d.id, take(b.stock, d.id, Math.min(-d.n, this.carry() - this.load()))); return null; }

  candidates(b) { const { s, you } = this; if (openings(s, b) < 1) return []; return s.adults().filter((p) => !p.you && !p.job?.own && p.job?.b !== b.id && p.age < 67 && !accepts(s, p, b)).map((p) => { const now = s.building(p.job?.b); const v = appeal(s, p, b) * (1 + (p.rel[you.id] || 0) / 400); return [v - (now && p.job.role ? appeal(s, p, now) * 1.08 : s.unit * 0.3), p]; }).filter(([v]) => v > 0).sort((x, y) => levelOf(y[1].xp[slotsOf(s, b)[b.workers.length]?.prof]) - levelOf(x[1].xp[slotsOf(s, b)[b.workers.length]?.prof]) || y[0] - x[0]).slice(0, 6).map((x) => x[1]); }
  take(b, d) { const e = this.boss(b); if (e) return e; const p = this.s.person(+d.p); if (!p || !this.candidates(b).includes(p)) return "Esta pessoa não está mais interessada."; hire(this.s, p, b); this.g.count("hired", 1); return null; }
  hire(p) { const { s } = this; if (p.you) return "Combine com o outro jogador."; if (p.age < ADULT) return "É jovem demais."; const list = this.firms().filter((b) => openings(s, b) > 0); if (!list.length) return "Você não tem vaga aberta."; const b = list.find((x) => this.candidates(x).includes(p)); if (!b) return `${p.name} prefere onde está. Aumente o salário ou a amizade.`; hire(s, p, b); this.g.count("hired", 1); this.g.toast(`${p.name} vai trabalhar em ${s.nameOf(b)}.`); return null; }
  dismiss(b, p) { if (!this.mine(b)) return "Não é seu."; fire(this.s, p); bond(this.s, p, this.you, -8); (p.fired ||= {})[b.id] = this.s.day + 20; return null; }

  /* ---------- Cliente ---------- */
  shopAt(b, d) {
    const { s, you, g } = this; if (!b?.biz) return "Este lugar fechou."; if (!this.near(b)) return "Entre na loja."; if (!isOpen(s, b)) return "Fechado: sem atendente no balcão."; if (this.load() + +d.n > this.carry()) return "Você não consegue carregar tudo isso."; const got = sellTo(s, b, you, d.id, +d.n);
    if (got < 0.05) return onSale(b, d.id) < 0.05 ? "Acabou." : "Dinheiro insuficiente."; g.count("bought", 1); g.sfx("coin"); return null;
  }
  dine(b) { const { s, you, g } = this; const id = SHOPS[b.biz.kind].items[0]; if (!this.near(b)) return "Entre primeiro."; if (you.food > 92) return "Você está satisfeito."; if (you.money < priceOf(s, b, id)) return "Dinheiro insuficiente."; if (!dineOut(s, you, b)) return isOpen(s, b) ? "A cozinha está sem comida pronta." : "Fechado: sem atendente no balcão."; g.count("bought", 1); g.sfx("eat"); return null; }
  buy(id, n) { const e = super.buy(id, n); if (!e && ITEMS[id].food) this.g.count("bought", 1); return e; }
  useItem(id) { const { s, you } = this; if ((ITEMS[id].want || ITEMS[id].heal) && have(you.inv, id) >= 0.98) { useGood(s, you, id); this.g.sfx("craft"); return null; } return super.useItem(id); }
  treat() { const { s, you, g } = this; const b = s.buildings.find((x) => x.done && x.type === "clinic"); if (!this.near(b)) return "Vá à casa de cura."; if (!b.workers.length) return "Não há profissional hoje."; if (!you.sick && you.health > 95) return "Você está bem."; const v = b.owner === you.id ? 0 : s.unit * 0.3; const e = this.pay(v, "Saúde"); if (e) return e; s.gov.collect(v); g.pass(1, () => { you.sick = 0; you.health = Math.min(100, you.health + 40); }, null, false, "Em atendimento"); return null; }

  /** Dinheiro entre pessoas: serve para o segundo jogador e para ajudar quem precisa. */
  giveMoney(_, d) { const { s, you, g } = this; const p = s.person(+d.p); if (!p) return "Quem?"; if (Math.hypot(p.x - you.x, p.y - you.y) > 110) return "Chegue mais perto."; const e = this.pay(+d.n, "Dado a alguém"); if (e) return e; p.money += +d.n; if (p.you) s.finance("Recebido de alguém", +d.n, p); bond(s, p, you, clamp((+d.n / s.unit) * 6, 1, 15)); g.sfx("coin"); return null; }
}
export const clock = (h) => `${Math.floor(h)}h${h % 1 ? String(Math.round((h % 1) * 60)).padStart(2, "0") : ""}`;
const seededBy = (n) => { let a = n * 2654435761 >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export { PLANTS, SHOPS, isHome, isShop, isOpen, costOf, priceOf, partsCost, recipesFor, shelves, valueOf, dayOff, shiftOf };
