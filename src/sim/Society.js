import { seeded, clamp } from "../core/util.js";
import { BUILDINGS, housingOf } from "../data/buildings.js";
import { DISCOVERIES } from "../data/discoveries.js";
import { dayOf, hourOf, seasonOf, yearOf } from "./time.js";
import { Government } from "./Government.js";
import { Trade } from "./Trade.js";
import { ADULT } from "./People.js";

/*
 * SOCIEDADE — o estado da civilização: pessoas, construções, saber, dinheiro e consultas que todos usam.
 * Não conhece tela nem teclado: pode rodar décadas sem desenhar nada (é assim que os testes a equilibram).
 */
export class Society {
  constructor(world, { seed = Date.now(), on = () => {} } = {}) {
    this.world = world;
    this.emit = on;
    this.rnd = seeded(seed);
    this.t = 7;
    this.nextId = 1;
    this.techs = new Set();
    this.people = []; this.byId = new Map(); this.buildings = [];
    this.history = []; this.events = []; this.deaths = {};
    this.output = {}; this.outputToday = {}; this.gdp = 0;
    this.roads = 0; this.wageAvg = 1.4; this.avgJoy = 55; this.hungry = 0;
    this.market = this.makeMarket();
    this.gov = new Government(this);
    this.trade = new Trade(this);
    this.transient();
  }
  /** Um tile que se fechou só invalida os caminhos que passavam por ele. */
  blockPath(k) { for (const [key, path] of this.paths) if (path?.includes(k)) this.paths.delete(key); }
  propertyChanged() { this.countCache = null; }
  transient() { this.world.closed = (k) => this.blockPath(k); this.paths = new Map(); this.planned = {}; this.gatherers = {}; this.claimed = new Set(); this.countCache = null; }

  /* ---------- Relógio ---------- */
  get day() { return dayOf(this.t); }
  get hour() { return hourOf(this.t); }
  get season() { return seasonOf(this.t); }
  get year() { return yearOf(this.t); }
  get night() { const h = this.hour; return h < 5 || h > 20.5 ? 1 : h < 7 ? (7 - h) / 2 : h > 18 ? (h - 18) / 2.5 : 0; }

  /** Avança em passos curtos: nada na simulação depende da taxa de quadros. */
  advance(h) { for (let left = h; left > 1e-6; left -= 0.1) this.step(Math.min(0.1, left)); }
  record(money) {
    this.history.push({ d: this.day, pop: this.people.length, price: Math.round(this.market.index()), gdp: Math.round(this.gdp), money: Math.round(money), treasury: Math.round(this.gov.cash), joy: Math.round(this.avgJoy), wage: +this.wageAvg.toFixed(2), you: this.you ? Math.round(this.wealthOf(this.you)) : 0, worth: Object.fromEntries(this.people.filter((p) => p.you).map((p) => [p.id, Math.round(this.wealthOf(p))])) });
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
    return this.countCache[type] || 0;
  }
  /** Construções prontas deste tipo ou que evoluíram dele. */
  doneLine(type) { let n = 0; for (const b of this.buildings) if (b.done) { let t = b.type; while (t) { if (t === type) { n++; break; } t = BUILDINGS[t].from; } } return n; }
  capacity() { return this.buildings.reduce((n, b) => n + (b.done ? housingOf(b) : 0), 0); }
  healthcare() { let h = this.count("clinic") ? 0.35 : 0; for (const t of DISCOVERIES) if (t.health && this.techs.has(t.id)) h += t.health; return Math.min(0.85, h); }
  money() { return this.people.reduce((n, p) => n + p.money, 0) + this.market.cash + Math.max(0, this.gov.cash) + this.buildings.reduce((n, b) => n + b.till, 0); }
  /* ---------- Vida em comum ---------- */
  made(id, n) { this.outputToday[id] = (this.outputToday[id] || 0) + n; }
  /** Livro-caixa de quem joga. Cada jogador tem o seu. */
  get ledger() { return this.you?.ledger || []; }
  get ledgerToday() { return this.you?.ledgerToday || {}; }
  finance(label, n, p = this.you) { if (p?.ledgerToday) p.ledgerToday[label] = (p.ledgerToday[label] || 0) + n; }
  log(text, kind = "info") { this.events.push({ t: this.t, text, kind }); if (this.events.length > 160) this.events.shift(); this.emit("log", { text, kind }); }

  /* ---------- Save ---------- */
  serialize() {
    const people = this.people.map((p) => { const { path, pi, node, moving, spot, going, spotAt, ...rest } = p; return { ...rest, mode: "" }; });
    const { t, nextId, history, events, deaths, output, gdp, roads, wageAvg, avgJoy, hungry, youId, buildings } = this;
    return { t, nextId, history, events, deaths, output, gdp, roads, wageAvg, avgJoy, hungry, youId, buildings: buildings.map(({ rooms, furn, machines, doors, ...b }) => b), people, techs: [...this.techs], market: this.market.serialize(), gov: this.gov.serialize(), trade: this.trade.serialize(), world: this.world.serialize() };
  }
  static restore(world, d, on) {
    const s = new this(world, { on });
    const { market, gov, trade, techs, world: w, ...rest } = d;
    Object.assign(s, rest);
    s.techs = new Set(techs);
    s.market = s.makeMarket(market); s.gov = new Government(s, gov); s.trade = new Trade(s, trade);
    world.restore(w);
    for (const b of s.buildings) { world.place(b); if (b.lot) world.st.rebuild(b); }
    s.transient();
    for (const p of s.people) if (p.job?.item) s.gatherers[p.job.item] = (s.gatherers[p.job.item] || 0) + 1;
    return s;
  }
}
