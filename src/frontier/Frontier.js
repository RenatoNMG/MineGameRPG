import { City } from "../city/City.js";
import { Society } from "../sim/Society.js";
import { doorOf } from "../sim/Agents.js";
import { TILE } from "../core/util.js";
import { DISCOVERIES, knowsKey } from "../data/discoveries.js";
import { BUILDINGS, sizeOf } from "../data/buildings.js";
import { FURNITURE } from "../data/furniture.js";
import { WALLS, FLOORS } from "../data/walls.js";
import { KIND, SHOPS } from "../data/companies.js";
import { GATHER, RECIPES } from "../data/recipes.js";
import { OBJECTS } from "../data/objects.js";
import { ITEMS } from "../data/items.js";
import { ZONES } from "../data/zones.js";
import { levelOf } from "../data/professions.js";
import { dayOf, hourOf } from "../sim/time.js";
import { slotCount } from "../city/Work.js";
import { createPerson, ADULT } from "../sim/People.js";
import { updateCitizen, foodDuty } from "../city/Citizens.js";
import { jobMarket, assign } from "../city/Work.js";
import { planPlant, sellOut } from "../city/Industry.js";
import { planShop } from "../city/Shops.js";
import { closeDay } from "../city/Books.js";
import { siteDaily } from "../city/Homes.js";
import { FrontierMarket, traderDaily } from "./market.js";
import { burnFires, chillOf } from "./fire.js";
import { ponder } from "./discover.js";
import { fogSize, look, mendBridge, CHUNK } from "./explore.js";
import { OLD_COLS } from "../world/World.js";
import { wire, flowEnergy, force, hasForce, electric, runAuto, runLinks, wearOut } from "./energy.js";
import { spoilStores, allBags, takeFrom } from "./stores.js";
import { arrivals, payTeam, provide, openLots, migrate, forage, larderOf, wildFood } from "./settle.js";
import { doTask } from "./tasks.js";
import { stepFolk, seedFolk, packFolk } from "./clans.js";
import { stepWonders, seedWonders, restoreFalls, packFalls, packPet, catchUp } from "./wonders.js";
import { homestead, openStall, commons, gatherFor, ease, ownSite } from "./homestead.js";

/*
 * FRONTEIRA — a sociedade do jogo: começa com uma pessoa só no mato e pode terminar em cidade industrial.
 * Herda de City empresas, casas, comércio e classes; aqui entram fogo, descobertas, ajudantes, energia e povoamento.
 * O dia: 5h planos · 17h entregas · 20h diárias da equipe · 20h30 caixa das empresas · 0h moradia, humor e chegadas.
 */
const STATE = ["deeds", "finds", "sites", "known", "ideas", "diary", "regions", "links", "trader", "nextTrader", "hearth", "founder", "managed", "wageAvg", "clans", "outposts", "taught", "nextFall", "nextEvent", "event", "goal", "feats"];
export class Frontier extends City {
  constructor(world, o) {
    super(world, o); this.frontier = true; this.wageAvg = 1.4;
    this.deeds = {}; this.finds = {}; this.sites = {}; this.known = {}; this.ideas = {}; this.diary = []; this.regions = {}; this.links = []; this.trader = null; this.nextTrader = 0; this.hearth = null; this.managed = {}; this.fires = []; this.camps = []; this.clans = []; this.folk = []; this.outposts = []; this.taught = {}; this.pet = null; this.falls = []; this.event = null; this.goal = 0; this.feats = {}; this.nets = null; this.netOf = new Map();
    const z = fogSize(world); this.seen = new Uint8Array(z.w * z.h);
  }
  makeMarket(saved) { return new FrontierMarket(this, saved); }

  /** Todos os que se veem no mundo: os de Eldor e os outros povos. */
  get everyone() { return [...this.people, ...this.folk]; }
  person(id) { const p = super.person(id); if (p || id == null || id === "town") return p; const q = this.folk.find((x) => x.id === id) || null; if (q) this.byId.set(id, q); return q; }
  building(id) { return super.building(id) || (id == null ? null : this.outposts.find((b) => b.id === id) || null); }

  /* ---------- Números ---------- */
  get unit() { return Math.max(6, this.wageAvg * 8); }
  get minWage() { return 0.8; }
  /** Salário não sobe do nada: acompanha o tamanho do lugar e o quanto se sabe produzir. */
  get wageCap() { return 1.3 + this.people.length * 0.02 + this.techs.size * 0.014; }
  get auto() { return 1; }
  /** Preços das outras comunidades não acompanham os nossos. */
  get abroad() { return 1; }
  /** Existe vida por conta própria além da sua equipe? */
  get settled() { return this.techs.has("village"); }
  /** Só aparência: roupas, ruas e música acompanham o que o povo já sabe fazer. */
  get era() { return ["electronics", "electricity", "mechsewing", "sewing", "weaving"].reduce((v, id, i) => v || (this.techs.has(id) ? 6 - i : 0), 0) || 1; }
  get modern() { return this.techs.has("electricity") && this.techs.has("concrete"); }
  get fieldRate() { return (this.fieldK ??= DISCOVERIES.reduce((n, d) => n * (d.field && this.techs.has(d.id) ? d.field : 1), 0.9)); }
  deed(key, n) { this.deeds[key] = (this.deeds[key] || 0) + n; }
  made(id, n) { super.made(id, n); this.deed("made:" + id, n); }
  level(p, prof) { return levelOf(p.xp[prof]); }

  /* ---------- Saber ---------- */
  knows(r) { return knowsKey(this, "r", r.id); }
  knowsFurn(type) { return knowsKey(this, "f", type); }
  knowsBuild(type) { return knowsKey(this, "b", type); }
  knowsMat(kind, i) { return knowsKey(this, kind, i); }
  canMake(id) { if (ITEMS[id].wild) return false; const g = GATHER[id]; if (g) { const o = OBJECTS[g.node]; return !o.tech || this.techs.has(o.tech); } return id === "hide" || RECIPES.some((r) => r.out[id] && this.knows(r)); }
  /** Troca peças que ninguém sabe fazer pelas melhores conhecidas; null quando falta algo sem substituto. */
  adapt(list, lot = null) {
    const best = (kind, i, all) => { if (this.knowsMat(kind, i)) return i; let b = 1; for (let k = 1; k < all.length; k++) if (this.knowsMat(kind, k) && all[k].tier <= all[i].tier && all[k].tier >= all[b].tier) b = k; return b; }; const out = []; const swap = { bed1: "mat", bed2: "bed1", bedD: "bed2", bedL: "bed2", stove1: "stove0", stove2: "stove0", shower: "basin", bath: "basin", showcase: "shelf", cooler: "shelf", oven: "kiln", forge: "forge0", loom: "loom0", saw: "bench", press: "forge", furnace: "forge", bench: "bench0" };
    for (const q of list) {
      if (q.t === "wall") { out.push(q.mat ? { ...q, mat: best("w", q.mat, WALLS), cut: q.cut === 2 && !this.techs.has("glass") ? 0 : q.cut } : q); continue; } if (q.t === "floor") { out.push({ ...q, mat: best("p", q.mat, FLOORS) }); continue; }
      let t = q.type; while (t && (!this.knowsFurn(t) || (lot && FURNITURE[t].drive && !this.reachable(lot, t)))) t = swap[t]; if (t && FURNITURE[t].w <= FURNITURE[q.type].w) out.push({ ...q, type: t });
    } return out;
  }
  /** Este ramo de negócio já é possível com o que se sabe? */
  kindKnown(kind) { const d = KIND(kind); const list = d.list.map((x) => x[0]); const need = list.filter((t) => FURNITURE[t].machine || FURNITURE[t].kitchen || FURNITURE[t].counter); return this.techs.has("currency") && (SHOPS[kind] ? need.every((t) => this.knowsFurn(t)) : need.some((t) => this.knowsFurn(t))) && (!SHOPS[kind] || !d.items.length || d.items.some((id) => this.canMake(id))); }
  demandByKind() { return super.demandByKind().filter(([k]) => this.kindKnown(k)); }
  learned(d) {
    if (d.id === "village") { openLots(this); this.log("A notícia corre: em Eldor há chão para quem quiser ficar.", "people"); } this.nets = null;
  }
  spoilage() { return DISCOVERIES.reduce((n, d) => n * (d.spoil && this.techs.has(d.id) ? d.spoil : 1), 1); }

  /* ---------- Relógio ---------- */
  step(h) {
    const before = this.t; this.t += h; const passed = (x) => hourOf(before) < x && (hourOf(this.t) >= x || dayOf(this.t) > dayOf(before)); const tick = Math.floor(this.t * 2) !== Math.floor(before * 2);
    burnFires(this, h); if (!this.nets) wire(this); flowEnergy(this, h); runAuto(this, h); if (this.links.length) runLinks(this, h);
    if (passed(5)) this.morning();
    for (let i = this.people.length - 1; i >= 0; i--) { const p = this.people[i]; if (!p || p.you) continue; if (tick) { p.warm = chillOf(this, p) === 0; provide(this, p); } updateCitizen(this, p, h); }
    if (tick) ponder(this);
    if (passed(17)) for (const b of this.firms()) sellOut(this, b);
    if (passed(20)) payTeam(this);
    if (passed(20.5)) for (const b of [...this.buildings]) if (b.biz || b.workers.length) closeDay(this, b);
    stepFolk(this, h, dayOf(this.t) > dayOf(before)); stepWonders(this, h); this.trade.tick(); if (dayOf(this.t) > dayOf(before)) this.daily();
  }
  morning() {
    this.planned = {}; this.claimed.clear(); this.world.regrow(this.t); this.shopList = null; wire(this);
    for (const b of this.buildings) if (b.site) siteDaily(this, b);
    for (const b of this.firms().sort(() => this.rnd() - 0.5)) if (!b.site && (b.machines?.length || !b.lot)) planPlant(this, b);
    for (const b of this.shops()) if (!b.site) planShop(this, b);
    for (const b of this.buildings) if (this.isPublic(b)) b.wage = Math.max(this.minWage, this.wageAvg * 1.05);
    if (this.techs.has("currency")) { this.trimStaff(); jobMarket(this); foodDuty(this); } for (const b of this.buildings) if (b.workers.length) assign(this, b);
  }
  daily() { this.easy = ease(this); super.daily(); spoilStores(this); homestead(this); openStall(this); commons(this); arrivals(this); traderDaily(this); openLots(this); }
  chill(p) { return chillOf(this, p); }
  migrate() { migrate(this); }
  forage(p, h) { forage(this, p, h); }
  /** Sem comida na bolsa e sem onde comprar, quem vive por conta própria larga tudo e vai ao mato. */
  hungryNow(p) { if (p.boss != null) return false; const { hour } = this; if (hour > 7 && hour < 17 && p.food > 40 && !p.job?.role && ownSite(this, p)) return true; if (this.t < (p.scour || 0)) return true; if (p.food > 46 || larderOf(p) > 0.4) return false; p.scour = this.t + 4; p.pick = { d: this.day, id: wildFood(this, p) }; p.node = null; return true; }
  doTask(p, h) { doTask(this, p, h); }
  /** Uma rede passa perto deste terreno? */
  reachable(b, type) { return (this.netOf.get(b.id) || []).some((n) => FURNITURE[type].drive === "m" || n.kind === "e"); }
  hasForce(b, o) { return hasForce(this, b, o); }
  powerOwner(b) { return (this.netOf.get(b.id) || [])[0]?.gens[0]?.owner ?? null; }
  /** Obra de quem joga usa antes o que há nos próprios depósitos. */
  feedSite(b, goods) { if (gatherFor(b, goods)) return; const o = this.person(b.site?.payer ?? b.owner); if (!o?.you) return; const bags = allBags(this, o.id); for (const [id, q] of Object.entries(goods)) { const n = q - (b.stock[id] || 0); if (n > 0) b.stock[id] = (b.stock[id] || 0) + takeFrom(bags, id, n); } }
  force(b, o, h) { return force(this, b, o, h); }
  wearOut(b, o, h) { wearOut(this, b, o, h); }
  powered(b) { return !!b && (b.clan ? this.clans.find((c) => c.id === b.clan)?.techs.includes("electricity") : electric(this, b)); }
  fireOut(b) { const o = this.person(b.owner); if (o?.you) this.emit("note", { p: o, text: "O fogo apagou. Traga lenha para reacender." }); }

  /* ---------- Governo de aldeia ---------- */
  creditOf(p) { return this.techs.has("banking") ? Math.min(super.creditOf(p), Math.max(0, this.gov.cash * 0.4)) : 0; }
  /** Serviço público: o cofre paga; se não há cofre que baste, sai do bolso de quem fundou o lugar. */
  publicPay(n, b) { const q = this.gov.pay(n); const o = this.person(b.owner); if (q >= n - 0.01 || !o) return q; const x = Math.min(n - q, Math.max(0, o.money)); o.money -= x; if (o.you && x) this.finance("Serviços da comunidade", -x, o); return q + x; }
  govern() {
    const v = this.gov; const u = this.unit; const ruled = this.count("townhall") > 0; v.income += (v.incomeToday - v.income) * 0.2; v.incomeToday = 0; v.spent += (v.spentToday - v.spent) * 0.2; v.spentToday = 0;
    if (!ruled) { v.tax = 0; v.leader = this.founder; v.dividend = 0; return; } if (!v.custom) v.tax = 0.06;
    for (const b of this.buildings) if (b.owner !== "town" && b.lot) { const o = this.person(b.owner); const q = o ? Math.min(o.money, this.zoneLand(b) * 0.004) : 0; if (q) { o.money -= q; v.collect(q); if (o.you) this.finance("Imposto do terreno", -q, o); } }
    if (v.aid) for (const p of this.people) if (!p.you && p.age >= ADULT && p.boss == null && p.money < u * 0.25) p.money += v.pay(u * 0.3);
    for (const p of this.people) if (p.bank?.deposit > 0) { const i = Math.min(p.bank.deposit * 0.003, Math.max(0, v.cash)); v.cash -= i; p.bank.deposit += i; } if (this.day % 16 === 0) v.elect();
  }

  /* ---------- Lugares ---------- */
  isPublic(b) { return !!BUILDINGS[b.type].public; }
  firms() { return this.buildings.filter((b) => b.done && !this.isPublic(b) && (b.biz || (!b.lot && BUILDINGS[b.type].jobs))); }
  workplaces() { return this.techs.has("currency") ? this.buildings.filter((b) => b.done && (b.site ? b.till >= 1 : b.biz || (!b.lot && BUILDINGS[b.type].jobs)) && slotCount(this, b)) : []; }
  count(type) { const n = Society.prototype.count.call(this, type === "power" ? "dynamo" : type); return type === "power" ? (this.nets || []).some((q) => q.kind === "e" && q.out > 0) : type === "clinic" ? (this.buildings.some((b) => b.type === "clinic" && b.done && b.workers.length) ? n : 0) : n; }
  marketSpot(p) { if (this.trader && !this.market.fixed) return [this.trader.x + 24, this.trader.y + 8]; const b = this.buildings.find((x) => x.done && (x.type === "market" || x.type === "hall")); if (b) return doorOf(b); const { center: c } = this.world; return [(c.c + 0.5) * TILE, (c.r + 2) * TILE - 8]; }
  doneLine(type) { return Society.prototype.doneLine.call(this, type); }
  zoneLand(b) { const z = sizeOf(b); return (ZONES[b.zone]?.land ?? 14) * (z.w * z.h) / 120; }
  zoneName(b) { return ZONES[b.zone]?.name || "Eldor"; }
  vacancy(b) { return b?.beds && b.done ? b.beds - this.peopleIn(b).length : 0; }
  nameOf(b) { const mine = this.person(b.owner); if (b.lot && mine?.you && !b.biz && !b.site) return b.title || (!b.area ? "Seu terreno" : (b.machines || []).length ? "Sua oficina" : b.beds ? "Sua casa" : "Seu galpão"); return super.nameOf(b); }
  shelterSpot() { const q = this.campSpot(1); return q || [(this.world.center.c + 0.5) * TILE, (this.world.center.r + 2) * TILE]; }
  /** Um ponto livre perto do fogo. */
  campSpot(rad) { const { center: o } = this.world; const w = this.world; for (let k = rad; k < rad + 6; k++) for (let i = 0; i < 12; i++) { const a = this.rnd() * 6.28; const c = Math.round(o.c + Math.cos(a) * k); const r = Math.round(o.r + 1 + Math.sin(a) * k * 0.7); if (!w.solid[r * w.cols + c] && w.finder.find(o.c, o.r + 1, c, r, 1)) return [(c + 0.5) * TILE, (r + 1) * TILE - 8]; } return null; }
  /** Forasteiros surgem na borda do que se conhece e vêm andando. */
  arrival() { const w = this.world; const { center: o } = w; for (let i = 0; i < 60; i++) { const a = this.rnd() * 6.28; const k = 26 - i / 4; const c = Math.round(o.c + Math.cos(a) * k); const r = Math.round(o.r + Math.sin(a) * k * 0.8); if (c > 2 && r > 2 && c < w.cols - 2 && r < w.rows - 2 && !w.solid[r * w.cols + c] && w.finder.find(c, r, o.c, o.r + 1, 2)) return { x: (c + 0.5) * TILE, y: (r + 1) * TILE - 8 }; } const [x, y] = this.shelterSpot(); return { x, y }; }
  wealthOf(p) { let v = super.wealthOf(p); for (const b of this.buildings) if (b.owner === p.id && b.done && !b.biz && b.stock) for (const [id, q] of Object.entries(b.stock)) v += ITEMS[id].base * q * 0.6; return v; }
  /** Chamado quando uma construção fica pronta. */
  ready(b) {
    const d = BUILDINGS[b.type]; if (d.housing) { b.beds = d.housing; b.comfort = d.comfort; } if (!b.lot) { b.furn ||= []; b.rooms ||= []; b.price = Object.entries(d.cost).reduce((n, [id, q]) => n + ITEMS[id].base * q, 0) + d.coin; }
    if (d.fire) { b.fuel = Math.max(b.fuel || 0, 7); this.fires = this.buildings.filter((x) => BUILDINGS[x.type].fire && x.done); if (!this.hearth) this.setHearth(b); }
    if (this.person(b.owner)?.you) { b.autosell ??= false; b.rentOut ??= false; if (d.jobs) b.hire ??= 0; if (b.lot) { b.zone ||= "own"; b.use ??= true; } } this.nets = null; this.countCache = null;
  }
  setHearth(b) { this.hearth = b.id; this.world.center = { c: b.c, r: b.r }; this.world.clear = 2.2; }
  tearDown(b) { for (const p of this.people) if (p.home === b.id) p.home = null; for (const id of [...b.workers]) this.quit(this.person(id), "o lugar foi demolido"); this.world.unplace(b); this.buildings.splice(this.buildings.indexOf(b), 1); this.countCache = null; this.nets = null; this.paths.clear(); this.fires = this.fires.filter((x) => x !== b); if (this.hearth === b.id) { const q = this.fires[0]; if (q) this.setHearth(q); else { this.hearth = null; this.world.clear = 0; } } this.emit("site", { b }); }
  propertyChanged(b) { super.propertyChanged(b); this.nets = null; }

  /* ---------- Começo e save ---------- */
  found({ name = "Kael", sex = "m" } = {}) {
    const { center: c } = this.world; const at = this.world.freeSpot((c.c + 0.5) * TILE, (c.r + 1) * TILE);
    const you = createPerson(this, { you: true, name, sex, family: "de Eldor", age: 18, adult: true, trait: "engenhoso", dream: "coletor", xp: {}, money: 0, inv: {}, cls: 0, food: 70, rest: 85, hyg: 70, fun: 60, look: { hair: "#59402f", skin: "#e0b184", cloth: 0, long: sex === "f" }, ...at });
    this.people.push(you); this.youId = you.id; this.founder = you.id; this.gov.cash = 0; this.t = 7; this.events = []; look(this, c.c, c.r, 2); seedFolk(this); seedWonders(this);
  }
  serialize() {
    return { ...super.serialize(), ...Object.fromEntries(STATE.map((k) => [k, this[k]])), seen: Array.from(this.seen).join(""), folk: packFolk(this.folk), pet: packPet(this.pet), falls: packFalls(this) };
  }
  static restore(world, d, on) {
    const { seen, ...rest } = d; const s = super.restore(world, rest, on); const z = fogSize(world); const w0 = Math.ceil(OLD_COLS / CHUNK); if (seen.length === z.w * z.h) s.seen = Uint8Array.from(seen, Number); else for (let i = 0; i < seen.length; i++) if (seen[i] === "1") s.seen[Math.floor(i / w0) * z.w + (i % w0)] = 1; if ((s.sites.bridge || 0) > 1) mendBridge(s); s.fieldK = null; s.nets = null;
    for (const b of s.buildings) if (!b.lot) { b.furn = []; b.rooms = []; } for (const p of s.people) { p.going = p.spotAt = null; p.sellGo = false; }
    s.fires = s.buildings.filter((b) => BUILDINGS[b.type].fire && b.done); const h = s.building(s.hearth); if (h) s.setHearth(h); wire(s); for (const b of s.outposts) world.place(b); if (!s.clans.length) seedFolk(s); s.camps = s.outposts.filter((b) => b.fuel > 0); restoreFalls(s); if (!s.pet) { seedWonders(s); catchUp(s); } return s;
  }
}
