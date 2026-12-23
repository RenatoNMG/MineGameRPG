import { TILE, seeded, clamp } from "../core/util.js";
import { BUILDINGS, housingOf } from "../data/buildings.js";
import { valueOf } from "./Property.js";
import { spoilHome } from "./Needs.js";
import { RECIPES, GATHER } from "../data/recipes.js";
import { ITEMS } from "../data/items.js";
import { TECHS } from "../data/techs.js";
import { ERAS } from "../data/eras.js";
import { DAY, dayOf, hourOf, seasonOf, yearOf } from "./time.js";
import { have, put, total } from "./bag.js";
import { Market } from "./Market.js";
import { Government } from "./Government.js";
import { Trade } from "./Trade.js";
import { planBuilding, settle } from "./Labor.js";
import { ADULT, createPerson, heating, lifeDaily } from "./People.js";
import { updateAgent } from "./Agents.js";
import { supply, plan, paveRoads, research, advance, siteReady, finish, startSite, laborOf } from "./Growth.js";

/*
 * SOCIEDADE — o estado da civilização e o relógio que a move.
 * Não conhece tela nem teclado: pode rodar décadas sem desenhar nada (é assim que os testes a equilibram).
 */
export class Society {
  constructor(world, { seed = Date.now(), on = () => {} } = {}) {
    this.world = world;
    this.emit = on;
    this.rnd = seeded(seed);
    this.t = 7;
    this.nextId = 1;
    this.era = 1; this.eraAt = [0];
    this.techs = new Set();
    this.knowledge = 0; this.goal = null; this.studied = 0; this.studyRate = 0;
    this.people = []; this.byId = new Map(); this.buildings = [];
    this.history = []; this.events = []; this.deaths = {};
    this.output = {}; this.outputToday = {}; this.gdp = 0;
    this.roads = 0; this.wageAvg = 2; this.avgJoy = 55; this.hungry = 0;
    this.secondsPerHour = 7;
    this.market = this.makeMarket();
    this.gov = new Government(this);
    this.trade = new Trade(this);
    this.transient();
  }
  makeMarket(saved) { return new Market(this, saved); }
  /** Um tile que se fechou só invalida os caminhos que passavam por ele. */
  blockPath(k) { for (const [key, path] of this.paths) if (path?.includes(k)) this.paths.delete(key); }
  propertyChanged() { this.countCache = null; }
  transient() { this.world.closed = (k) => this.blockPath(k); this.paths = new Map(); this.planned = {}; this.gatherers = {}; this.claimed = new Set(); this.multCache = {}; this.countCache = null; }

  /* ---------- Relógio ---------- */
  get day() { return dayOf(this.t); }
  get hour() { return hourOf(this.t); }
  get season() { return seasonOf(this.t); }
  get year() { return yearOf(this.t); }
  get night() { const h = this.hour; return h < 5 || h > 20.5 ? 1 : h < 7 ? (7 - h) / 2 : h > 18 ? (h - 18) / 2.5 : 0; }

  /** Avança em passos curtos: nada na simulação depende da taxa de quadros. */
  advance(h) { for (let left = h; left > 1e-6; left -= 0.1) this.step(Math.min(0.1, left)); }
  step(h) {
    const before = this.t;
    this.t += h;
    const passed = (x) => hourOf(before) < x && (hourOf(this.t) >= x || dayOf(this.t) > dayOf(before));
    if (passed(5)) this.morning();
    for (let i = this.people.length - 1; i >= 0; i--) { const p = this.people[i]; if (p && !p.you) updateAgent(this, p, h); }
    if (passed(17.6)) for (const b of this.buildings) if (b.done && BUILDINGS[b.type].jobs) settle(this, b);
    this.trade.tick();
    if (dayOf(this.t) > dayOf(before)) this.daily();
  }

  morning() {
    this.planned = {};
    this.claimed.clear();
    this.world.regrow(this.t);
    for (const b of this.buildings) if (b.need) supply(this, b);
    // Quem governa a produção planeja em ordem aleatória, para nenhuma empresa ter sempre a primeira escolha.
    for (const b of [...this.buildings].sort(() => this.rnd() - 0.5)) if (b.done) planBuilding(this, b);
    heating(this);
    plan(this);
    if (this.day % 2) paveRoads(this);
  }

  daily() {
    const money = this.money();
    const adults = this.adults();
    this.housing();
    this.rents();
    lifeDaily(this);
    this.market.daily(money, this.spoilage());
    this.gov.daily(money);
    this.trade.daily();
    this.world.fadeTraffic();
    for (const b of this.buildings) if (b.lot) spoilHome(this, b);
    this.countCache = null;
    const income = adults.reduce((n, p) => n + p.income, 0) / Math.max(1, adults.length);
    this.wageAvg += (clamp(income / 9, 0.8 * this.market.level, 14 * this.market.level) - this.wageAvg) * 0.15;
    this.avgJoy = this.people.reduce((n, p) => n + p.joy, 0) / Math.max(1, this.people.length);
    this.hungry = this.people.filter((p) => p.food < 25).length / Math.max(1, this.people.length);
    const boost = 1 + TECHS.reduce((n, t) => n + (this.techs.has(t.id) ? t.study || 0 : 0), 0);
    this.study(adults.reduce((n, p) => n + (p.trait === "curioso" ? 0.75 : 0.35), 0) * (1 + (this.era - 1) * 0.28), null, boost);
    this.studyRate += (this.studied - this.studyRate) * 0.3; this.studied = 0;
    research(this);
    advance(this);
    const made = Object.entries(this.outputToday).reduce((n, [id, q]) => n + ITEMS[id].base * q, 0);
    this.gdp += (made - this.gdp) * 0.2;
    for (const id of new Set([...Object.keys(this.output), ...Object.keys(this.outputToday)])) this.output[id] = (this.output[id] || 0) * 0.8 + (this.outputToday[id] || 0) * 0.2;
    this.outputToday = {};
    for (const p of this.people) if (p.you) { p.ledger.push({ d: this.day, ...p.ledgerToday }); if (p.ledger.length > 24) p.ledger.shift(); p.ledgerToday = {}; }
    this.record(money);
    this.emit("day", {});
  }

  record(money) {
    this.history.push({ d: this.day, pop: this.people.length, price: Math.round(this.market.index()), gdp: Math.round(this.gdp), money: Math.round(money), treasury: Math.round(this.gov.cash), joy: Math.round(this.avgJoy), wage: +this.wageAvg.toFixed(2), you: this.you ? Math.round(this.wealthOf(this.you)) : 0, worth: Object.fromEntries(this.people.filter((p) => p.you).map((p) => [p.id, Math.round(this.wealthOf(p))])), era: this.era });
    // Histórico longo perde detalhe antigo em vez de crescer sem limite.
    if (this.history.length > 480) this.history = this.history.filter((_, i) => i > 240 || i % 2 === 0);
  }

  /* ---------- Consultas ---------- */
  get you() { return this.youId ? this.person(this.youId) : null; }
  person(id) {
    if (id == null || id === "town") return null;
    const hit = this.byId.get(id);
    if (hit) return hit;
    const p = this.people.find((q) => q.id === id) || null;
    if (p) this.byId.set(id, p);
    return p;
  }
  building(id) { return id == null ? null : this.buildings.find((b) => b.id === id) || null; }
  adults() { return this.people.filter((p) => p.age >= ADULT); }
  count(type) {
    if (!this.countCache || this.countCache.n !== this.buildings.length) { this.countCache = { n: this.buildings.length }; for (const b of this.buildings) if (b.done) this.countCache[b.type] = (this.countCache[b.type] || 0) + 1; }
    const v = this.countCache[type] || 0;
    if (type === "power" && v) return this.buildings.some((b) => b.type === "power" && b.done && b.workers.length) ? v : 0;
    return v;
  }
  /** Construções prontas deste tipo ou que evoluíram dele. */
  doneLine(type) { let n = 0; for (const b of this.buildings) if (b.done) { let t = b.type; while (t) { if (t === type) { n++; break; } t = BUILDINGS[t].from; } } return n; }
  capacity() { return this.buildings.reduce((n, b) => n + (b.done ? housingOf(b) : 0), 0); }
  vacancy(b) { return b?.done ? housingOf(b) - this.people.filter((p) => p.home === b.id).length : 0; }
  healthcare() { let h = this.count("clinic") ? 0.35 : 0; for (const t of TECHS) if (t.health && this.techs.has(t.id)) h += t.health; return Math.min(0.85, h); }
  /** Nível de preços a partir do qual a comunidade para de emitir moeda: inflação branda, de longo prazo. */
  get anchor() { return 1 + this.day * 0.0012; }
  /** Escala dos preços nas comunidades vizinhas. */
  get abroad() { return this.anchor; }
  spoilage() { return (this.techs.has("drying") ? 0.65 : 1) * (this.count("depot") ? 0.7 : 1); }
  money() { return this.people.reduce((n, p) => n + p.money, 0) + this.market.cash + Math.max(0, this.gov.cash) + this.buildings.reduce((n, b) => n + b.till, 0); }
  wealthOf(p) {
    let v = p.money + (p.bank ? p.bank.deposit - p.bank.loan : 0);
    for (const [id, q] of Object.entries(p.inv)) v += this.market.price(id) * q * 0.8;
    for (const b of this.buildings) if (b.owner === p.id && b.done) v += b.till + (b.lot ? valueOf(this, b) * 0.8 : (Object.entries(BUILDINGS[b.type].cost).reduce((n, [id, q]) => n + ITEMS[id].base * q, 0) + BUILDINGS[b.type].coin) * this.market.level * 0.8);
    return v;
  }
  /** A sociedade domina esta receita? As de `city` só existem no modo Cidade. */
  knows(r) { return (!r.city || this.city) && (!r.tech || this.techs.has(r.tech)); }
  /** O item pode ser produzido (coletado, fabricado) com o que a sociedade já sabe. */
  canMake(id) { return !!GATHER[id] || (id === "hide") || RECIPES.some((r) => r.out[id] && this.knows(r)); }
  /** Há como obter estes materiais? Evita obras impossíveis. */
  supplied(cost) { return Object.entries(cost).every(([id, q]) => have(this.market.stock, id) >= q * 0.5 || GATHER[id] || RECIPES.some((r) => r.out[id] && this.knows(r) && (r.at.includes("hand") || this.buildings.some((b) => b.done && r.at.includes(BUILDINGS[b.type].at || b.type))))); }
  siteReady(b) { return siteReady(b); }
  builderWage(b) { return Math.max(this.wageAvg * 1.15, laborOf(this, b.next || b.type) / BUILDINGS[b.next || b.type].work); }
  marketSpot(p) {
    const b = this.buildings.find((x) => x.done && (x.type === "market" || x.type === "hall"));
    const { center: c } = this.world;
    return b ? [(b.c + (p.id % 4) + 0.5) * TILE, (b.r + 4 + ((p.id >> 2) % 2)) * TILE - 6] : [(c.c - 3 + (p.id % 7)) * TILE, (c.r + 3 + (p.id % 2)) * TILE];
  }
  arrival() { const { world: w } = this; for (let c = 5; c < 40; c++) if (!w.solid[42 * w.cols + c]) return { x: (c + 0.5) * TILE, y: 43 * TILE - 8 }; return { x: 0, y: 0 }; }

  /* ---------- Vida em comum ---------- */
  study(n, p, boost) { const q = n * (boost || 1) * (p?.trait === "curioso" ? 1.5 : 1); this.knowledge += q; this.studied += q; }
  made(id, n) { this.outputToday[id] = (this.outputToday[id] || 0) + n; }
  /** Livro-caixa de quem joga. Cada jogador tem o seu. */
  get ledger() { return this.you?.ledger || []; }
  get ledgerToday() { return this.you?.ledgerToday || {}; }
  finance(label, n, p = this.you) { if (p?.ledgerToday) p.ledgerToday[label] = (p.ledgerToday[label] || 0) + n; }
  shelterSpot() { const { center: c } = this.world; return [(c.c + 1) * TILE, (c.r + 3) * TILE]; }

  /** Quem não tem teto procura; famílias tentam ficar juntas. */
  housing() {
    for (const p of this.people) if (p.home != null && !this.building(p.home)?.done) p.home = null;
    const homes = this.buildings.filter((b) => b.done && housingOf(b));
    for (const p of this.people) {
      if (p.you) continue;
      const mate = this.person(p.partner) || this.person(p.guardian);
      if (mate?.home != null && mate.home !== p.home && this.vacancy(this.building(mate.home)) > 0) { p.home = mate.home; continue; }
      if (p.home != null) continue;
      const own = homes.find((b) => b.owner === p.id && this.vacancy(b) > 0) || homes.filter((b) => !this.person(b.owner)?.you || b.rentOut).sort((a, b) => (BUILDINGS[b.type].comfort || 0) - (BUILDINGS[a.type].comfort || 0)).find((b) => this.vacancy(b) > 0);
      if (own) p.home = own.id;
    }
  }
  rents() {
    if (!this.techs.has("housing")) return; // Antes da moradia fixa, abrigo é de todos.
    for (const p of this.people) {
      const b = this.building(p.home);
      if (!b || p.age < ADULT || b.owner === p.id || this.person(p.partner)?.id === b.owner) continue;
      const q = Math.min(p.money * 0.3, BUILDINGS[b.type].rent * this.market.level);
      p.money -= q;
      if (p.you) this.finance("Aluguel pago", -q, p);
      const o = this.person(b.owner);
      if (o) { o.money += q; if (o.you) this.finance("Aluguéis", q, o); } else this.gov.collect(q);
    }
  }
  log(text, kind = "info") { this.events.push({ t: this.t, text, kind }); if (this.events.length > 160) this.events.shift(); this.emit("log", { text, kind }); }

  /* ---------- Começo e save ---------- */
  found({ name = "Kael", sex = "m" } = {}) {
    const { center: c } = this.world;
    const you = createPerson(this, { you: true, name, sex, family: "de Eldor", age: 18, trait: "engenhoso", dream: "coletor", xp: {}, money: 10, inv: { berry: 4 }, look: { hair: "#59402f", skin: "#e0b184", cloth: 0, long: sex === "f" }, x: (c.c + 0.5) * TILE, y: (c.r + 3) * TILE });
    this.people.push(you); this.youId = you.id;
    const first = [["Alden", "m", 46, "agricultor", "trabalhador"], ["Mira", "f", 41, "coletor", "curioso"], ["Bram", "m", 33, "ferreiro", "engenhoso"], ["Lia", "f", 27, "comerciante", "ambicioso"]];
    for (let i = 0; i < 11; i++) {
      const f = first[i];
      const p = createPerson(this, f ? { name: f[0], sex: f[1], age: f[2], dream: f[3], trait: f[4] } : {});
      const a = i * 1.7;
      p.x = (c.c + 0.5 + Math.cos(a) * 3) * TILE; p.y = (c.r + 0.8 + Math.sin(a) * 2.4) * TILE;
      p.inv = { berry: 6, meat: 1 };
      this.people.push(p);
    }
    Object.assign(this.market.stock, { berry: 22, fish: 6, meat: 5, wood: 16, fiber: 10, stone: 10, toolStone: 2 });
    for (const [id, q] of Object.entries({ berry: 14, fish: 5, meat: 4, wood: 6, fiber: 3, stone: 4, toolStone: 0.8, hide: 1 })) this.market.demand[id] = q;
    for (let i = 0; i < 2; i++) { const q = this.world.findSite("shelter", this.rnd); const b = startSite(this, "shelter", q.c, q.r, "town"); b.need = {}; finish(this, b); }
    this.events = [];
    this.housing();
    this.log("Doze pessoas acendem uma fogueira no vale de Eldor.", "era");
    this.goal = "knapping";
  }

  serialize() {
    const people = this.people.map((p) => { const { path, pi, node, moving, ...rest } = p; return { ...rest, mode: "", at: null }; });
    const { t, nextId, era, eraAt, knowledge, goal, studyRate, history, events, deaths, output, gdp, roads, wageAvg, avgJoy, hungry, youId, buildings } = this;
    return { t, nextId, era, eraAt, knowledge, goal, studyRate, history, events, deaths, output, gdp, roads, wageAvg, avgJoy, hungry, youId, buildings: buildings.map(({ rooms, furn, machines, doors, ...b }) => b), people, techs: [...this.techs], market: this.market.serialize(), gov: this.gov.serialize(), trade: this.trade.serialize(), world: this.world.serialize() };
  }
  static restore(world, d, on) {
    const s = new this(world, { on });
    const { market, gov, trade, techs, world: w, ledger, ledgerToday, ...rest } = d;
    Object.assign(s, rest);
    s.techs = new Set(techs);
    s.market = s.makeMarket(market); s.gov = new Government(s, gov); s.trade = new Trade(s, trade);
    world.restore(w);
    for (const b of s.buildings) { world.place(b); if (b.lot) world.st.rebuild(b); }
    for (const p of s.people) if (p.you) { p.hyg ??= 80; p.fun ??= 70; }
    s.transient();
    // Saves da versão 1 guardavam banco e livro-caixa em um lugar só.
    const me = s.you;
    if (me && !me.bank) Object.assign(me, { bank: { deposit: s.gov.deposit || 0, loan: s.gov.loan || 0 }, ledger: ledger || [], ledgerToday: ledgerToday || {} });
    delete s.gov.deposit; delete s.gov.loan;
    for (const p of s.people) if (p.job?.item) s.gatherers[p.job.item] = (s.gatherers[p.job.item] || 0) + 1;
    return s;
  }
}
export { DAY, ERAS, total, put };
