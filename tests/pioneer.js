import { DISCOVERIES, discoveryById, NEED } from "../src/data/discoveries.js";
import { PLACES, placeById, whereFound } from "../src/data/places.js";
import { GATHER, MACHINES, RECIPES, recipeById } from "../src/data/recipes.js";
import { BUILDINGS, sizeOf } from "../src/data/buildings.js";
import { FURNITURE } from "../src/data/furniture.js";
import { ITEMS, FOODS, TOOLS } from "../src/data/items.js";
import { OBJECTS } from "../src/data/objects.js";
import { levelOf } from "../src/data/professions.js";
import { lived, stateOf } from "../src/frontier/discover.js";
import { stageOf } from "../src/frontier/explore.js";
import { burning } from "../src/frontier/fire.js";
import { bagsNear, haveIn, storesOf, spare } from "../src/frontier/stores.js";
import { have, total } from "../src/sim/bag.js";
import { bestTool } from "../src/sim/Labor.js";

/*
 * PIONEIRO — joga sozinho, do primeiro galho em diante, usando só as ações do jogador e pagando o tempo de cada passo.
 * Não recebe nada de presente. Serve para provar que cada descoberta é alcançável e para medir quantos dias ela custa.
 */
const T = 32; const SPEED = 158 * 10 / T; // Tiles por hora de jogo, andando.
const RAW_OF = Object.fromEntries(Object.entries(GATHER).map(([id, g]) => [id, g.node]));
export class Pioneer {
  constructor(g, { helpers = true, log = null } = {}) {
    this.g = g; this.helpers = helpers; this.lines = []; this.log = log || ((t) => this.lines.push(`d${g.s.day + 1} ${t}`)); this.stack = []; this.when = {}; this.ops = 0; this.falls = 0; this.stop = false; this.refused = {};
    g.ui.fade = (work) => { work(); }; g.ui.render = () => {}; g.ui.screen = () => {}; g.ui.resume();
    const old = g.act.g; this.seat = old; const pass = old.pass.bind(old); this.pass = pass;
  }
  get s() { return this.g.s; } get you() { return this.s.you; } get act() { return this.g.act; }
  say(k, e) { if (e) this.refused[`${k}: ${e}`] = (this.refused[`${k}: ${e}`] || 0) + 1; return e; }
  async breathe() { await this.guard(); if (this.stop) throw new Error("parado"); if (performance.now() - (this.mark || 0) > 30) { await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); this.mark = performance.now(); } this.g.ui.modal = null; this.g.ui.queue = []; if (this.you.health <= 0) { this.falls++; this.log(`desabou (comida ${this.you.food | 0}, energia ${this.you.rest | 0}, estação ${this.s.season})`); this.seat.checkBody(); } }
  hours(h) { this.pass(h, null); }
  async walk(x, y) {
    const { you, s } = this; const d = Math.hypot(x - you.x, y - you.y) / T; if (d > 1.5) { this.hours((d * 1.2) / SPEED); const n = Math.ceil(d / 5); for (let i = 1; i <= n; i++) { const p = { ...you, spot: null, x: you.x + ((x - you.x) * i) / n, y: you.y + ((y - you.y) * i) / n }; Object.assign(you, { spot: null }); const keep = [you.x, you.y]; you.x = p.x; you.y = p.y; this.seat.discover(); if (i < n) [you.x, you.y] = keep; } }
    Object.assign(you, s.world.freeSpot(x, y)); await this.breathe();
  }
  get base() { const s = this.s; const b = s.building(s.hearth); return b ? [(b.c + 0.5) * T, (b.r + 2) * T] : [(s.world.center.c + 0.5) * T, (s.world.center.r + 2) * T]; }
  async home() { const [x, y] = this.base; if (Math.hypot(x - this.you.x, y - this.you.y) > 60) await this.walk(x, y); }
  stores() { return storesOf(this.s, this.you.id); }
  all() { return [this.you.inv, ...this.stores().map((b) => b.stock)]; }
  has(id) { return haveIn(this.all(), id); }
  async stash() {
    const list = this.stores().sort((a, b) => spare(b) - spare(a)); if (!list.length) { if (this.s.techs.has("shelter") && !this.fixing) { this.fixing = true; this.drop(0.3); await this.build("shelter"); this.fixing = false; return this.stash(); } return this.drop(0.4); } await this.home(); const { you } = this;
    for (const b of list) { if (spare(b) < 1) continue; const z = sizeOf(b); Object.assign(you, { x: (b.c + z.w / 2) * T, y: (b.r + z.h + 0.4) * T }); this.act.stockAll(b); if (this.act.load() < 8) break; } await this.home();
    if (list.every((b) => spare(b) < 5) && !this.fixing) { this.fixing = true; await this.room(); this.fixing = false; }
  }
  /** Larga parte do que mais pesa. */
  drop(k) { const bag = this.you.inv; for (const id of Object.keys(bag)) if (!ITEMS[id].tool && ITEMS[id].cat !== "equip" && bag[id] > 6) bag[id] *= 1 - k; }
  /** Mais espaço: depósito quando se sabe, caixote antes disso. */
  async room() {
    const full = {}; for (const b of this.stores()) for (const [id, q] of Object.entries(b.stock)) full[id] = (full[id] || 0) + q; const [id] = Object.entries(full).sort((a, b) => b[1] - a[1])[0] || [];
    this.log(`estoque cheio, mais de ${id}: ${Math.round(full[id])}`); if (this.s.knowsBuild("depot")) return this.build("depot"); if (this.s.knowsFurn("crate") && this.lot()) return this.furnish("crate");
    for (const b of this.stores()) for (const k of Object.keys(b.stock)) if (full[k] > 30) b.stock[k] *= 0.5; // Joga fora metade do que sobra.
  }

  /* ---------- Corpo ---------- */
  async care() {
    if (this.caring) { if (this.you.rest < 8) this.act.sleep(); return; } this.caring = true; const { s, you } = this; await this.breathe();
    try {
      if (you.food < 45) { for (let i = 0; i < 6 && you.food < 85; i++) if (this.act.eat()) break; }
      if (you.food < 45) { const near = bagsNear(s, you); const id = FOODS.find((f) => haveIn(near.slice(1), f) > 0.5); if (id) { for (const b of this.stores()) for (const f of FOODS) if (have(b.stock, f) > 0.3) { const q = Math.min(8, b.stock[f]); b.stock[f] -= q; you.inv[f] = (you.inv[f] || 0) + q; } while (you.food < 85 && !this.act.eat()); } }
      const food = () => FOODS.reduce((n, f) => n + this.has(f) * ITEMS[f].food, 0); const mouths = 1 + this.act.team().filter((p) => p.task?.item !== "berry").length;
      if (you.food < 40 || food() < 2 * mouths) { let q = 0; while (food() < 3 * mouths + 3 && q++ < 60) { if (you.food < 60) this.act.eat(); if (you.rest < 12) { await this.tend(); this.act.sleep(); } const e = await this.pick("berry"); if (e) { if (await this.pick("fish")) break; } } await this.cook(); }
      if (you.health < 45 && this.has("bandage") >= 1 && have(you.inv, "bandage") >= 1) this.act.useItem("bandage");
      if (you.food < 25 && you.rest < 12) this.act.sleep(); const late = s.hour > 20.5 || s.hour < 5; if (you.rest < 14 || (late && you.rest < 80)) { await this.tend(); this.say("dormir", this.act.sleep()); await this.breathe(); }
      if (you.health < 55 && s.hour < 20) this.hours(2);
    } finally { this.caring = false; }
  }
  async cook() { const s = this.s; if (!s.fires.some(burning)) return; for (const [raw, r] of [["meat", "roastMeat"], ["fish", "roastFish"]]) { const n = Math.min(4, Math.floor(this.has(raw) / 2)); if (n > 0 && this.has("wood") > 3) { await this.home(); this.say("assar", this.act.craft(recipeById[r], n)); } } }
  async tend() { const s = this.s; await this.home(); const b = s.building(s.hearth); if (!b) return; if ((b.fuel || 0) < 12) { if (this.has("wood") < 6) await this.fetch("wood", 8); await this.home(); this.act.stoke(b, 16); } }

  /* ---------- Natureza ---------- */
  nearest(item) { const { you, s } = this; const types = [RAW_OF[item], ...(item === "wood" ? ["branch"] : item === "stone" ? ["pebble"] : [])]; let best = null; let bd = 1e9; const bridge = s.sites.bridge > 1; for (const t of types) for (const o of s.world.nodes[t] || []) { if (o.amount < 0.4 || this.act.lockOf(o.def)) continue; if (this.banned?.has(o.id)) continue; const d = Math.hypot(o.x - you.x, o.y - you.y) + (!bridge && o.x > 118 * T && you.x < 110 * T ? 2600 : 0); if (d < bd) { bd = d; best = o; } } return best; }
  async pick(item) {
    const { you, act } = this; const bare = ["berry", "fiber", "herb", "clay", "sand", "salt", "fish", "meat"].includes(item); const need = OBJECTS[RAW_OF[item]].need || 0; const best = bestTool(you); if ((!best && !bare && this.s.techs.has("knapping")) || need > (ITEMS[best]?.tool || 0)) await this.tool(need); const o = this.nearest(item); if (!o) { await this.care(); await this.breathe(); this.idleN = (this.idleN || 0) + 1; this.hours(3); return this.say("colher", `sem ${item}`); }
    if (act.load() >= act.carry() - 1) await this.stash(); if (act.load() >= act.carry() - 1) { this.drop(0.4); this.say("colher", "carga cheia"); }
    await this.walk(o.x, o.y + 14); let n = 0; while (o.amount > 0.01 && n++ < 40 && act.load() < act.carry() && you.rest > 5) { const e = act.swing(o); if (e) { this.say("golpe", e); break; } this.seat.swingT = 0; this.acc = (this.acc || 0) + 0.036; if (this.acc > 0.4) { this.hours(this.acc); this.acc = 0; } } this.ops++; await this.care(); return n ? null : "nada";
  }
  /** Ferramenta na mão: a melhor que se sabe fazer. */
  async tool(need = 0) {
    const { s, you } = this; const now = bestTool(you); const inHand = now ? ITEMS[now].tool : 0; if (inHand && inHand >= need) return; const set = (this.tooling ||= new Set());
    const stock = TOOLS.find((x) => this.stores().some((b) => have(b.stock, x) >= 0.2) && ITEMS[x].tool > inHand && ITEMS[x].tool >= need); if (stock) { for (const b of this.stores()) if (have(b.stock, stock) >= 0.2) { const q = Math.min(1, b.stock[stock]); b.stock[stock] -= q; you.inv[stock] = (you.inv[stock] || 0) + q; return; } }
    if (!now && !set.has("toolStone")) { set.add("toolStone"); try { await this.learn("knapping"); await this.make("toolStone", 1); } finally { set.delete("toolStone"); } }
    if (need <= 1.25) return; const ok = [...TOOLS].reverse().find((x) => ITEMS[x].tool >= need); if (set.has(ok)) return; set.add(ok); try { if (!s.canMake(ok)) await this.learn(NEED.r[ok]); await this.make(ok, 1); } finally { set.delete(ok); }
  }
  async fetch(item, n) { let miss = 0; const goal = this.has(item) + n; while (this.has(item) < goal - 0.05 && miss < 8) { const was = this.has(item); if (await this.pick(item)) miss++; else if (this.has(item) <= was) miss += 0.5; } }

  /* ---------- Fabricação ---------- */
  recipe(id) { return RECIPES.filter((r) => r.out[id] && this.s.knows(r) && !["field", "pasture", "mine", "forestry"].some((x) => r.at.includes(x))).sort((a, b) => (b.at.includes("hand") || b.at.includes("fire")) - (a.at.includes("hand") || a.at.includes("fire")) || Object.keys(a.in).length - Object.keys(b.in).length); }
  async gain(id, n) { // Deixa pelo menos n à mão, contando os estoques.
    for (let i = 0; i < 25 && this.has(id) < n - 0.02; i++) await this.make(id, n - this.has(id));
  }
  async make(id, n) {
    if (this.stack.length > 60) throw new Error(`voltas demais: ${this.stack.slice(-8).join(" > ")}`); this.stack.push(id);
    try {
      if (RAW_OF[id] && !["vegetable"].includes(id)) { const o = OBJECTS[RAW_OF[id]]; if (o.tech) await this.learn(o.tech); return await this.fetch(id, n); }
      if (id === "hide") return await this.fetch("meat", Math.max(1, n * 1.3));
      if (["vegetable", "grain", "milk", "egg", "wool"].includes(id)) return await this.farm(id, n);
      let list = this.recipe(id); if (!list.length) { const r = RECIPES.filter((x) => x.out[id])[0]; if (!r) throw new Error(`sem receita: ${id}`); await this.learn(NEED.r[r.id]); list = this.recipe(id); }
      const types = (r) => MACHINES[r.id] || []; const usable = list.filter((r) => r.at.includes("hand") || r.at.includes("fire") || types(r).some((x) => this.count(x))); const r = usable[0] || list[0]; if (r.level) await this.level(r.prof, r.level);
      const free = r.at.includes("hand") || r.at.includes("fire"); if (!free && !types(r).some((x) => this.count(x))) { const t = types(r).find((x) => this.s.knowsFurn(x)); if (!t) { const q = types(r).map((x) => NEED.f[x]).filter(Boolean)[0]; await this.learn(q); return; } await this.furnish(t); }
      const batch = Math.min(Math.ceil(n / r.out[id] - 0.01), 40); const goods = Object.fromEntries(Object.entries(r.in).map(([k, q]) => [k, q * batch])); await this.gather(goods); await this.carry(goods); await this.station(r, types(r));
      let left = batch; let miss = 0; while (left > 0 && miss < 5) { await this.care(); await this.station(r, types(r)); const q = this.act.bench(r); if (typeof q === "string") { this.say(`bancada ${r.id}`, q); await this.mend(); miss++; continue; } const k = Math.max(1, Math.min(left, Math.floor(8 / this.act.craftHours(r, 1, q)))); const e = this.act.craft(r, k); if (e) { this.say(`fazer ${id}`, e); miss++; const more = Object.fromEntries(Object.entries(r.in).map(([a, b]) => [a, b * k])); await this.gather(more); await this.carry(more); } else { left -= k; this.ops++; } if (this.act.load() > this.act.carry() * 0.8) await this.stash(); }
    } finally { this.stack.pop(); }
  }
  /** Junta uma lista inteira, repetindo até tudo estar em casa ao mesmo tempo. */
  async gather(goods) { for (let i = 0; i < 12; i++) { const miss = Object.entries(goods).filter(([id, q]) => this.has(id) < q - 0.02); if (!miss.length) break; for (const [id, q] of miss.sort((a, b) => !!RAW_OF[a[0]] - !!RAW_OF[b[0]])) await this.gain(id, q * (RAW_OF[id] ? 1.05 : 1)); } await this.care(); await this.home(); }
  pieces() { return [...this.s.world.st.furn.values()].filter((o) => this.s.building(o.b)?.owner === this.you.id); }
  count(type) { return this.pieces().filter((o) => o.type === type).length; }
  async station(r, types) {
    if (r.at.includes("fire") && !types.some((x) => this.count(x))) { if (!this.s.fires.length) await this.build("campfire"); await this.tend(); return; } if (r.at.includes("hand") && !types.some((x) => this.count(x))) { await this.home(); return; } await this.stand(types);
  }
  async stand(types) { const o = this.pieces().filter((x) => types.includes(x.type)).sort((a, b) => FURNITURE[b.type].machine - FURNITURE[a.type].machine)[0]; if (!o) return; await this.home(); const w = this.s.world; const q = w.st.spot(o); if (q) Object.assign(this.you, { x: (q[0] + 0.5) * T, y: (q[1] + 1) * T - 8 }); if (FURNITURE[o.type].drive && !this.s.hasForce(this.s.building(o.b), o)) await this.power(o); }
  async mend() { for (const o of this.pieces()) if (o.broken || o.wear > 0.5) { const b = this.s.building(o.b); await this.home(); Object.assign(this.you, { x: (o.c + 0.5) * T, y: (o.r + 1.5) * T }); const e = this.act.repair(b, o); this.say("consertar", e); if (e?.startsWith("Falta")) { const { partsOf } = await import("../src/frontier/tasks.js"); await this.gather(partsOf(o)); this.act.repair(b, o); } } }

  /* ---------- Obras ---------- */
  lot(room = 0) { const list = this.s.buildings.filter((b) => b.lot && b.owner === this.you.id); return list.find((b) => !room || this.slot(b, room)) || null; }
  place(type) { const w = this.s.world; const { you } = this; const c = w.center; let best = null; const d = BUILDINGS[type]; for (let r = 0; r < w.rows; r++) for (let q = 0; q < w.cols; q++) { const k = Math.hypot(q + d.w / 2 - c.c, r + d.h / 2 - c.r - 1); if (k < 4 || (best && k >= best[0]) || !w.canPlace(type, q, r)) continue; best = [k, q, r]; } if (best) { const b = best; return b; } return null; }
  async build(type) {
    const { s, act } = this; await this.breathe(); if (type !== "road" && BUILDINGS[type].from) return this.upgrade(type); if (!s.knowsBuild(type)) await this.learn(NEED.b[type]); const d = BUILDINGS[type]; await this.gather(d.cost); await this.home(); const at = this.place(type); if (!at) throw new Error(`sem lugar para ${type}`); const near = Math.hypot(at[1] - this.you.x / T, at[2] - this.you.y / T); if (near > 11) { const bag = {}; await this.carry(d.cost); await this.walk((at[1] + 1) * T, (at[2] + d.h + 1) * T); void bag; }
    const n = s.buildings.length; const e = act.place(type, at[1], at[2]); if (e) this.say(`construir ${type}`, e); const b = s.buildings[n]; if (!b) return null; await this.raise(b); if (b.done) { this.log(`construiu ${type}`); this.ops++; } return b;
  }
  /** Põe na mochila o que a obra distante pede. */
  async carry(goods) { const { you } = this; for (const b of this.stores()) for (const [id, q] of Object.entries(goods)) { const need = q - have(you.inv, id); const x = Math.min(need, have(b.stock, id), Math.max(0, this.act.carry() - this.act.load())); if (x > 0) { b.stock[id] -= x; you.inv[id] = (you.inv[id] || 0) + x; } } }
  async raise(b) {
    for (let i = 0; i < 80 && b.need; i++) { const z = sizeOf(b); if (Object.keys(b.need).length && Object.entries(b.need).every(([id, q]) => this.has(id) < Math.min(q, 0.5))) await this.gather(b.need); await this.care(); await this.carry(b.need || {}); await this.walk((b.c + z.w / 2) * T, (b.r + z.h + 0.5) * T); if (!b.need) break; this.act.give(b); if (b.need) { const e = this.act.toil(b, 5); if (e) this.say(`erguer ${b.type}`, e); if (e?.startsWith("Faltam")) await this.gather(b.need); if (e?.startsWith("Descanse")) { this.act.sleep(); } } }
  }
  async upgrade(type) { const from = BUILDINGS[type].from; let b = this.s.buildings.find((x) => x.type === from && x.owner === this.you.id && x.done); if (!b) b = await this.build(from); if (!this.s.knowsBuild(type)) await this.learn(NEED.b[type]); await this.gather(BUILDINGS[type].cost); this.act.upgrade(b); await this.raise(b); this.log(`melhorou para ${type}`); }
  slot(b, type) { const d = FURNITURE[type]; const st = this.s.world.st; const z = sizeOf(b); for (let r = b.r + 1; r < b.r + z.h - 1; r += 2) for (let c = b.c + 1; c < b.c + z.w - d.w; c++) if (st.fits(b, type, c, r) && !(c > b.c + 1 && st.at.get(st.key(c - 1, r)) && 0)) return [c, r]; return null; }
  async furnish(type, inside = false) {
    const s = this.s; if (!s.knowsFurn(type)) await this.learn(NEED.f[type]); let b = this.lot(type); if (!b) { b = await this.build(s.knowsBuild("plotM") ? "plotM" : "plotS"); if (!b) return; } await this.gather(FURNITURE[type].goods); const at = this.slot(b, type); if (!at) throw new Error(`não cabe ${type}`);
    await this.walk((at[0] + 0.5) * T, (at[1] + 1.6) * T); const { Builder } = await import("../src/play/Builder.js"); const q = new Builder(this.seat, b); [q.c, q.r] = at; const e = q.act({ t: "furn", type, goods: FURNITURE[type].goods }); this.say(`pôr ${type}`, e); q.close(); if (!e) this.log(`instalou ${type}`); void inside;
  }
  async wall(n) { let b = this.lot(); if (!b) b = await this.build("plotS"); const { Builder } = await import("../src/play/Builder.js"); let miss = 0; while ((this.s.deeds.wall || 0) < n && miss < 12) { await this.gather({ wood: 24 }); let done = 0; for (const b of this.s.buildings.filter((x) => x.lot && x.owner === this.you.id)) { const z = sizeOf(b); Object.assign(this.you, { x: (b.c + z.w / 2) * T, y: (b.r + z.h + 0.6) * T }); const q = new Builder(this.seat, b); q.tab = "parede"; for (let i = 0; i < z.w * z.h && done < 14; i++) { q.c = b.c + (i % z.w); q.r = b.r + Math.floor(i / z.w); const edge = q.r === b.r || (q.r === b.r + z.h - 1 && i % z.w > 2); const o = q.options()[0]; if (!edge || !o || q.st.wall[q.st.key(q.c, q.r)]) continue; if (!q.act(o)) done++; } q.close(); if (done) break; } if (!done) { miss++; if (miss > 2) await this.build("plotS"); } } }
  /** Fonte de força para uma máquina que já está no lugar. */
  async power(o) {
    const s = this.s; const b = s.building(o.b); const kind = FURNITURE[o.type].drive; const gen = (k) => Object.keys(BUILDINGS).filter((t) => BUILDINGS[t].gen?.kind === k && s.knowsBuild(t)); const list = kind === "e" ? gen("e") : [...gen("m"), ...gen("e")]; const type = list.includes("windmill") ? "windmill" : list.find((t) => t !== "waterwheel") || (kind === "m" ? list[0] : null); if (!type) { await this.learn(kind === "e" ? "electricity" : "windpower"); return this.power(o); }
    const old = s.buildings.find((x) => x.owner === this.you.id && x.done && BUILDINGS[x.type].gen && (kind === "m" || BUILDINGS[x.type].gen.kind === "e")); if (old && BUILDINGS[old.type].gen.burn && have(old.stock, "coal") < 5) { await this.gain("coal", 60); await this.home(); old.stock.coal = (old.stock.coal || 0) + 50; let left = 50; for (const bag of this.all()) { const q = Math.min(left, have(bag, "coal")); bag.coal -= q; left -= q; } if (s.hasForce(b, o)) { this.powerTries = 0; return; } this.hours(0.5); if (s.hasForce(b, o)) { this.powerTries = 0; return; } }
    if (old && (this.powerTries = (this.powerTries || 0) + 1) > 6) throw new Error(`sem força para ${o.type}`);
    await this.gather(BUILDINGS[type].cost); await this.home(); const w = s.world; const d = BUILDINGS[type]; const z = sizeOf(b); let best = null; for (let r = b.r - 7; r < b.r + z.h + 5; r++) for (let c = b.c - 7; c < b.c + z.w + 5; c++) { const k = Math.hypot(c + 1.5 - b.c - z.w / 2, r + 1.5 - b.r - z.h / 2); if (w.canPlace(type, c, r) && (!best || k < best[0])) best = [k, c, r]; } if (!best) throw new Error(`sem lugar para ${type} junto da oficina`); await this.walk((best[1] + 1.5) * T, (best[2] + d.h + 0.6) * T); const n = s.buildings.length; this.say("fonte", this.act.place(type, best[1], best[2])); void d; if (s.buildings[n]) { await this.raise(s.buildings[n]); this.log(`construiu ${type}`); } this.hours(0.5); return this.power2(o, b);
  }
  async power2(o, b) { if (!this.s.hasForce(b, o)) return this.power(o); this.powerTries = 0; return null; }
  async farm(id, n) {
    const s = this.s; const r = RECIPES.filter((x) => x.out[id] && ["field", "pasture"].some((k) => x.at.includes(k)))[0]; if (NEED.r[r.id]) await this.learn(NEED.r[r.id]); const type = r.at.includes("pasture") ? "pasture" : "field"; let b = s.buildings.find((x) => (x.type === type || BUILDINGS[x.type].from === type) && x.owner === this.you.id && x.done); if (!b) b = await this.build(type); if (!b) return;
    if (s.season === 3 && type === "field") { this.log(`espera o fim do inverno para plantar ${id}`); let i = 0; while (s.season === 3 && i++ < 30) { await this.care(); this.hours(4); } } b.recipe = b.order = r.id; const goal = this.has(id) + n; let miss = 0;
    while (this.has(id) + (b.stock[id] || 0) < goal && miss < 6) { await this.care(); for (const [k, q] of Object.entries(r.in)) if ((b.stock[k] || 0) < q * 3) { await this.gain(k, q * 8); await this.carry({ [k]: q * 8 }); } const z = sizeOf(b); await this.walk((b.c + z.w / 2) * T, (b.r + z.h + 0.5) * T); for (const k of Object.keys(r.in)) this.act.stock(b, k, 99); const e = this.act.help(b, { h: 5 }); await this.breathe(); if (e) { miss++; this.say(`roça ${id}`, e); this.hours(2); } for (const k of Object.keys(r.out)) if (b.stock[k]) this.act.stock(b, k, -1e9); if (this.act.load() > this.act.carry() * 0.7) await this.stash(); }
  }

  /* ---------- Descobertas ---------- */
  async learn(id) {
    if (!id || this.s.techs.has(id)) return; const d = discoveryById[id]; if (this.stack.includes("?" + id)) throw new Error(`círculo: ${this.stack.join(" > ")} > ${id}`); this.stack.push("?" + id);
    try {
      for (const q of d.req) { const alt = q.split("|"); if (!alt.some((x) => this.s.techs.has(x))) await this.learn(alt[alt.length - 1]); }
      for (const [k, of] of Object.entries(d.how).sort((a, b) => a[0].startsWith("day") - b[0].startsWith("day"))) await this.live(k, of);
      for (let i = 0; i < 14 && !this.s.techs.has(id); i++) { await this.gather(d.cost); await this.care(); await this.carry(d.cost); if (d.at === "fire") { if (!this.s.fires.length) await this.build("campfire"); await this.tend(); } else if (d.at !== "hand") { const types = d.at.slice(2).split("|"); if (!types.some((x) => this.count(x))) await this.furnish(types.find((x) => this.s.knowsFurn(x)) || types[types.length - 1]); await this.stand(types); } const e = this.act.experiment(id); if (e) this.say(`experimentar ${id}`, e); await this.breathe(); if (e && stateOf(this.s, d) !== "idea") for (const [k, of] of Object.entries(d.how)) await this.live(k, of); }
      if (!this.s.techs.has(id)) throw new Error(`não descobriu ${id}`); this.when[id] = this.s.day + 1; this.log(`descobriu ${id}`);
    } finally { this.stack.pop(); }
  }
  async live(key, of) {
    const s = this.s; const [k, id] = key.split(":"); const got = () => lived(s, key); if (got() >= of - 1e-6) return; const loop = async (f) => { for (let i = 0; i < 1600 && got() < of - 1e-6; i++) { await this.care(); await f(); } if (got() < of - 1e-6) throw new Error(`não viveu ${key}: ${got()} de ${of}`); };
    if (k === "made") return loop(() => this.make(id, Math.min(of - got(), 30))); if (k === "built") return loop(() => this.build(id)); if (k === "furn") return loop(() => this.furnish(id)); if (k === "find") return this.find(id); if (k === "site") return this.visit(id, of);
    if (k === "level") return this.level(id, of); if (k === "wall") return this.wall(of); if (k === "burn") return loop(async () => { if (!s.fires.length) await this.build("campfire"); await this.tend(); await this.busy(); }); if (k === "fixed") return loop(async () => { const o = this.pieces().find((x) => FURNITURE[x.type].machine && (x.wear || 0) > 0.1); if (o) { const w = o.wear; o.wear = Math.max(w, 0.51); await this.mend(); } else await this.make("machine", 4); });
    if (k === "ran") return loop(() => this.make("machine", 8)); if (k === "day") return loop(() => this.busy()); if (k === "sold") return loop(() => this.trade()); if (k === "met") return loop(() => this.trade()); if (k === "pop") return loop(async () => { await this.crew(); await this.busy(); }); throw new Error(`como viver ${key}?`);
  }
  /** Trabalho útil enquanto o tempo passa. */
  async busy() { const s = this.s; await this.crew(); const low = ["wood", "stone", "fiber", "berry"].sort((a, b) => this.has(a) - this.has(b))[0]; if (this.has(low) < 60) await this.pick(low); else { await this.home(); this.hours(2); } void s; }
  async level(prof, n) { const s = this.s; const by = { artesao: "rope", ferreiro: "copperBar", construtor: null, coletor: "berry", minerador: "stone", agricultor: "vegetable", administrador: null, pescador: "fish", comerciante: null }; let i = 0; while (levelOf(this.you.xp[prof]) < n && i++ < 200) { await this.care(); if (prof === "construtor") { if (i % 3) await this.wall((s.deeds.wall || 0) + 10); await this.build("shelter"); } else if (prof === "administrador") { await this.crew(); if (!this.act.team().length && i > 150) throw new Error("administrador: sem equipe"); await this.busy(); } else await this.make(by[prof], prof === "ferreiro" ? 6 : 12); } }
  async find(f) { const [place, i] = whereFound[f]; await this.visit(place, i + 1); }
  async visit(id, n) {
    const { s, act } = this; const p = placeById[id]; if (s.known[id] !== 2) await this.reachPlace(p);
    for (let i = 0; i < 40 && (s.sites[id] || 0) < n; i++) {
      const stage = stageOf(s, id); const q = stage.need; if (q.tech) await this.learn(q.tech); if (q.tool) await this.tool(q.tool); if (q.light > 1) { if (this.has("lantern") < 0.1) await this.gain("lantern", 1); } else if (q.light && this.has("torch") < 1 && this.has("lantern") < 0.1) await this.gain("torch", 2); if (q.items) await this.gather(q.items); if (q.tool) await this.tool(q.tool);
      await this.care(); if (this.you.rest < 45) { await this.tend(); act.sleep(); } if (this.you.health < 60) { this.hours(6); } await this.carry({ ...(q.items || {}), torch: q.light ? 1 : 0, lantern: 1 }); await this.reachPlace(p); const e = act.explore(id); this.say(`explorar ${id}`, e); await this.breathe(); if (!e) this.log(`explorou ${id} ${s.sites[id]}`);
    }
    await this.home(); if ((s.sites[id] || 0) < n) throw new Error(`não explorou ${id}`);
  }
  async reachPlace(p) { if (["village"].includes(p.id)) await this.open(92, "rubble"); if (p.id === "altar") await this.open(30, "boulder"); await this.walk((p.c + 0.5) * T, (p.r + 1.7) * T); this.you.spot = null; this.seat.discover(); }
  async open(c, type) { const s = this.s; for (let i = 0; i < 60; i++) { const o = (s.world.nodes[type] || []).filter((q) => q.amount > 0.01).sort((a, b) => b.y - a.y)[0]; if (!o) return; await this.tool(OBJECTS[type].need); if (this.act.load() > this.act.carry() - 5) await this.stash(); await this.walk(o.x, o.y + 20); const e = this.act.swing(o); this.hours(0.05); if (e) { this.say("abrir", e); await this.care(); } } void c; }

  /* ---------- Gente e comércio ---------- */
  async crew() {
    if (!this.helpers) return; const { s, act } = this; const p = s.people.find((x) => x.guest); if (p) { await this.home(); this.you.x = p.x; this.you.y = p.y + 20; let e = act.invite(p); if (e?.includes("cama") && !this.fixing) { this.fixing = true; await this.build("shelter"); this.fixing = false; if (s.people.includes(p)) { this.you.x = p.x; this.you.y = p.y + 20; e = act.invite(p); } } this.say("convidar", e); if (!e) this.log(`${p.name} entrou na equipe (${act.team().length})`); }
    if (act.team().length) this.mgr = true; const jobs = ["berry", "wood", "stone", "fiber", "clay", "wood"]; act.team().forEach((x, i) => { if (!x.task || x.why) { if (x.task && this.ops - (x.asked || 0) < 40) return; x.asked = this.ops; act.task(x, { kind: "gather", item: jobs[(i + (x.why ? 1 + (this.ops % 3) : 0)) % jobs.length], max: 60 }); } });
  }
  async trade() {
    const { s, act } = this; await this.crew(); const fixed = s.buildings.find((b) => ["market", "hall"].includes(b.type) && b.done); if (!s.trader && !fixed) { await this.busy(); return; } const [x, y] = s.marketSpot(); await this.home(); this.you.x = x; this.you.y = y; if (s.trader) act.haggleTalk(); let n = 0;
    for (const id of ["rope", "clothes", "furniture", "pottery", "cloth", "leather", "torch", "stone", "fiber", "wood", "clay"]) { const keep = { stone: 20, wood: 30, fiber: 15, clay: 10, clothes: 0, rope: 5, torch: 2 }[id] ?? 4; const q = this.has(id) - keep; if (q < 1) continue; await this.carry({ [id]: Math.min(q, 25) }); if (!act.sell(id, Math.min(q, have(this.you.inv, id)))) n++; }
    if (!n || s.market.cash < 3) { for (const id of ["rope", "pottery"]) if (s.canMake(id) && this.has(id) < 14) { await this.make(id, 6); return; } await this.busy(); }
  }
  async guard() { if (this.s.day > (this.limit || 1200)) { this.stop = true; } }
  /** Percorre uma lista de saberes, na ordem dada. Devolve o que travou. */
  async run(list) { const bad = []; for (const id of list) { try { await this.learn(id); } catch (e) { if (e.message === "parado") throw e; this.stack = []; this.caring = this.fixing = false; this.tooling = null; bad.push(`${id}: ${e.message}`); this.log(`travou em ${id}: ${e.message}`); } } return bad; }
}
export const ALL = DISCOVERIES.map((d) => d.id);
export { PLACES, total, Pioneer as default };
