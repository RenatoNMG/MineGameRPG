import { TILE, clamp } from "../core/util.js";
import { BUILDINGS, ROAD, sizeOf } from "../data/buildings.js";
import { FURNITURE } from "../data/furniture.js";
import { ITEMS, itemName } from "../data/items.js";
import { MACHINES, recipeById } from "../data/recipes.js";
import { levelOf, PROFESSIONS } from "../data/professions.js";
import { PLACES, placeById } from "../data/places.js";
import { discoveryById } from "../data/discoveries.js";
import { T, isSolidTile } from "../world/tiles.js";
import { have, put, take } from "../sim/bag.js";
import { bond, ADULT } from "../sim/People.js";
import { productivity, practice, seasonMult } from "../sim/Labor.js";
import { startSite, startUpgrade, siteReady, checkDone } from "../sim/Growth.js";
import { roomOf } from "../city/Industry.js";
import { nearFire, stoke, burning, capOf, isFire, gapTo } from "../frontier/fire.js";
import { bagsNear, haveIn, lacking, spend, spare, holds, storesOf } from "../frontier/stores.js";
import { blocked, attempt } from "../frontier/discover.js";
import { stageOf, demands, pay, reward } from "../frontier/explore.js";
import { traderNear } from "../frontier/market.js";
import { setTask, bring, raise, mend } from "../frontier/tasks.js";
import { joinTeam, quitTeam, wageAsk, freeBeds } from "../frontier/settle.js";
import { CityActions } from "./CityActions.js";
import { SHIFT_REST } from "./Actions.js";

/*
 * AÇÕES DE QUEM VIVE NA FRONTEIRA — fogo, experimentos, exploração, obras com as próprias mãos, equipe, máquinas e esteiras.
 * Materiais saem da mochila e dos estoques próprios por perto. Nada aqui se compra pronto.
 * Devolve texto quando a ação é recusada e null quando deu certo.
 */
export const defOf = (type) => (type === "road" ? { name: "Caminho calçado", w: 1, h: 1, flat: true, ...ROAD } : BUILDINGS[type]);
const LINK_MAX = 16; // Tiles entre as bordas dos dois lugares.
/** Medo e pressa não ajudam: abaixo disto ninguém começa trabalho longo. */
const REST_MIN = 10;

export class FrontierActions extends CityActions {
  bags() { return bagsNear(this.s, this.you); }
  carry() { const { inv } = this.you; const worn = ["basket", "backpack"].reduce((n, id) => Math.max(n, have(inv, id) > 0.05 ? ITEMS[id].carry : 0), 0); return super.carry() + worn + (have(inv, "cart") > 0.05 ? ITEMS.cart.carry : 0); }
  nearFire() { return nearFire(this.s, this.you.x, this.you.y); }
  nearMarket() { const { s, you } = this; return traderNear(s, you) || this.near(this.hall) || (s.techs.has("telecom") && !!this.hall && this.atDesk()); }

  /* ---------- Foco ---------- */
  focus() {
    const { s, you } = this; let best = super.focus(); let bd = best ? Math.hypot(best.x - you.x, best.y - you.y) : Infinity;
    const q = s.trader; if (q) { const d = Math.hypot(q.x - you.x, q.y - you.y); if (d < 46 && !best?.person) { best = { use: () => { this.g.ui.trader(); return null; }, x: q.x, y: q.y - 56, label: "Negociar com o mascate" }; bd = d; } }
    if (!best?.person) for (const p of PLACES) {
      if (s.known[p.id] !== 2) continue; const x = (p.c + 0.5) * TILE; const y = (p.r + 1) * TILE; if (Math.hypot(x - you.x, y - you.y) > 78) continue;
      if (!best || best.node || bd > 60) return { use: () => { this.g.ui.site(p.id); return null; }, place: p, x, y: y - 74, label: stageOf(s, p.id) ? p.name : `${p.name} (já explorado)` };
    }
    if (best?.building && isFire(best.building)) best.label = burning(best.building) ? "Fogueira" : "Fogueira apagada";
    return best;
  }

  /* ---------- Fogo ---------- */
  stoke(b, n = 8) {
    const { s, you, g } = this; if (!b || !isFire(b)) return "Isto não queima."; if (!this.near(b)) return "Chegue perto do fogo.";
    const bags = this.bags(); if (haveIn(bags, "wood") < 0.1) return "Falta lenha."; if ((b.fuel || 0) > capOf(b) - 0.7) return "O fogo já está cheio de lenha.";
    const was = burning(b); let q = 0; for (const bag of bags) { q += stoke(s, b, bag, n - q); if (q >= n - 0.01) break; } g.sfx(was ? "pickup" : "quest"); if (!was) g.toast("O fogo voltou."); this.rested(-0.2); return q ? null : "Falta lenha.";
  }
  rested(n) { this.you.rest = clamp(this.you.rest + n, 0, 100); }
  /** Meia hora de esforço por vez; para quem está esgotado ou sem comida, o corpo decide parar. */
  effort(rate = SHIFT_REST) { const { you } = this; return (h) => { you.rest = Math.max(0, you.rest - rate * h); return you.rest > 3 && you.food > 3; }; }

  /* ---------- Bancadas e fabricação ---------- */
  /** Máquinas ao alcance da mão, as melhores primeiro. */
  machines() {
    const { s, you } = this; const list = []; for (const b of s.buildings) { if (!b.lot || (b.owner !== you.id && s.bossId(b) !== you.id) || gapTo(b, you.x, you.y) > 60) continue; for (const o of b.furn || []) { const d = FURNITURE[o.type]; if ((d.machine || d.kitchen || d.cook) && Math.hypot((o.c + d.w / 2) * TILE - you.x, (o.r + 0.5) * TILE - you.y) < 104) list.push({ o, d, b }); } }
    return list.sort((x, y) => (y.d.machine || 0) - (x.d.machine || 0));
  }
  stations() { const set = new Set(["hand"]); if (this.nearFire()) set.add("fire"); for (const { o, d } of this.machines()) { set.add("m:" + o.type); if (d.cook) set.add("fire"); if (d.cook > 1) set.add("m:range"); } return set; }
  /** Onde esta receita sairia agora: máquina com força, fogo ou mãos nuas. Devolve { o, speed } ou o motivo. */
  bench(r) {
    const { s } = this; const types = MACHINES[r.id] || []; let why = null;
    for (const q of this.machines()) { if (!types.includes(q.o.type)) continue; if (q.o.broken) { why = `${q.d.name}: precisa de conserto.`; continue; } if (q.o.auto) { why = `${q.d.name}: trabalha sozinha agora.`; continue; } if (!s.hasForce(q.b, q.o)) { why = `${q.d.name}: falta força. Ligue uma fonte de energia.`; continue; } if (s.person(q.o.worker)?.task && q.o.usedAt > s.t - 0.6) { why = `${q.d.name}: ${s.person(q.o.worker).name} está usando.`; continue; } return { ...q, speed: q.d.machine || 1 }; }
    const at = this.stations(); if (r.at.includes("fire") && at.has("fire")) return { speed: 1 }; if (types.includes("range") && at.has("m:range")) return { speed: 1 }; if (r.at.includes("hand")) return { speed: 1 };
    return why || (r.at.includes("fire") ? "Precisa de fogo aceso por perto." : types.length ? `Precisa de: ${types.filter((x) => s.knowsFurn(x)).map((x) => FURNITURE[x].name.toLowerCase()).join(" ou ") || "uma máquina que ainda não se sabe fazer"}.` : `Trabalho de campo: ${BUILDINGS[r.at[0]]?.name.toLowerCase() || "ao ar livre"}.`);
  }
  craftBlock(r, n = 1) {
    const { s, you } = this; if (!s.knows(r)) return "Ainda não se sabe fazer isso.";
    if (r.level && levelOf(you.xp[r.prof]) < r.level) return `Exige ${PROFESSIONS[r.prof].name.toLowerCase()} nível ${r.level}.`;
    const at = this.bench(r); if (typeof at === "string") return at; const no = lacking(this.bags(), r.in, n); if (no) return no; return you.rest < 6 ? "Você está cansado demais." : null;
  }
  craftHours(r, n, q) { return (r.h * n) / productivity(this.s, this.you, r.prof) / 1.25 / (q.speed * (1 - (q.o?.wear || 0) * 0.3)); }
  craft(r, n = 1) {
    const { s, you, g } = this; const no = this.craftBlock(r, n); if (no) return no; const q = this.bench(r); let force = 1; if (q.o && q.d.drive) { force = s.force(q.b, q.o, 0.01); if (force < 0.08) return "A força não chega: há máquinas demais na mesma rede."; }
    const hours = this.craftHours(r, n, q) / force; if (hours > 10) return "Isso levaria o dia todo. Faça menos por vez."; spend(this.bags(), r.in, n); const k = seasonMult(s, r); const tire = this.effort(q.o ? 1.9 : SHIFT_REST);
    g.pass(hours, () => {
      for (const [id, x] of Object.entries(r.out)) { const m = x * n * k; put(you.inv, id, m); s.made(id, m); g.count("craft_" + id, n); } practice(s, you, r.prof, r.h * n * 1.3);
      const over = this.load() - this.carry(); const [main] = Object.keys(r.out); if (over > 0 && ITEMS[main].cat !== "equip" && !ITEMS[main].tool) { let left = Math.min(over, you.inv[main] || 0); for (const b of storesOf(s, you.id)) { if (gapTo(b, you.x, you.y) > 520 || left < 0.01) continue; const x = Math.min(left, spare(b)); put(b.stock, main, take(you.inv, main, x)); left -= x; } }
      g.sfx("craft"); g.toast(`Pronto: ${Object.entries(r.out).map(([id, x]) => `${Math.round(x * n * k * 10) / 10} ${itemName(id).toLowerCase()}`).join(", ")}.`);
    }, (h) => { if (q.o) { if (q.d.drive) s.force(q.b, q.o, h); s.wearOut(q.b, q.o, h * (q.d.drive ? 1 : 0.3)); } tire(h); return true; }, false, r.name);
    return null;
  }
  repair(b, o) {
    const { s, g } = this; if (!o || !this.near(b)) return "Chegue perto da máquina."; if (!o.broken && (o.wear || 0) < 0.1) return "A máquina está boa."; const e = mend(s, b, o, this.bags()); if (e) return `${e} As peças vêm do mesmo material da máquina.`;
    g.pass(1, () => { practice(s, this.you, "ferreiro", 1.4); g.sfx("craft"); g.toast(`${FURNITURE[o.type].name} como nova.`); }, this.effort(), false, "Consertando"); return null;
  }

  /* ---------- Descobertas ---------- */
  whyNot(d) { return blocked(this.s, this.you, d, this.stations()); }
  experiment(id) {
    const { s, you, g } = this; const d = discoveryById[id]; if (!d) return "Ideia desconhecida."; const e = this.whyNot(d); if (e) return e; g.ui.closePanels(); const tire = this.effort();
    g.pass(d.h, () => {
      const ok = attempt(s, you, d); if (ok == null) return g.toast("O material sumiu antes da hora."); if (ok) { g.sfx("level"); g.ui.found(d); return; }
      g.sfx("deny"); g.ui.message("Não foi desta vez", `${d.name}: algo saiu errado, e metade do material se perdeu. Mas agora você sabe o que não fazer. A próxima tentativa tem mais chance.`);
    }, (h) => { tire(h); return true; }, false, `Experimentando: ${d.name.toLowerCase()}`); return null;
  }

  /* ---------- Exploração ---------- */
  explore(id) {
    const { s, you, g } = this; const place = placeById[id]; const stage = stageOf(s, id); if (!stage) return "Não há mais nada aqui."; if (Math.hypot((place.c + 0.5) * TILE - you.x, (place.r + 1) * TILE - you.y) > 120) return "Chegue mais perto.";
    const miss = demands(s, you, stage).find((x) => !x.ok); if (miss) return `Falta: ${miss.text.toLowerCase()}.`; if (you.rest < REST_MIN + 6) return "Descanse antes de se arriscar."; g.ui.closePanels(); pay(s, you, stage); const tire = this.effort(3); const before = new Set(Object.keys(s.finds));
    g.pass(stage.h, () => {
      const hurt = reward(s, you, id, stage); g.sfx("quest"); g.renderer.refreshMinimap(s); if (stage.opens) g.renderer.setWorld(s); g.ui.explored(place, stage, Object.keys(s.finds).filter((f) => !before.has(f)), hurt);
    }, (h) => { tire(h); return true; }, false, stage.name); return null;
  }

  /* ---------- Construção ---------- */
  /** Por que não dá para erguer isto; null quando dá. */
  buildBlock(type) {
    const { s } = this; if (type === "road" ? !s.techs.has(ROAD.tech) : !s.knowsBuild(type)) return "Ainda não se sabe construir isso."; const d = defOf(type);
    if (d.max && s.buildings.some((b) => b.type === type || b.next === type || BUILDINGS[b.type].from === type)) return "Já existe um."; if (d.public && !s.gov.youRule && s.you.id !== s.founder && s.count("townhall")) return "Obra pública: decisão de quem governa.";
    return d.lot || type === "road" ? lacking(this.bags(), d.cost) : null;
  }
  canPlace(type, c, r) {
    const { s } = this; const w = s.world; if (type !== "road") return w.canPlace(type, c, r); const t = w.tile(c, r); const k = r * w.cols + c; return !isSolidTile(t) && t !== T.ROAD && !w.taken[k] && !w.grid.get(k)?.length;
  }
  place(type, c, r) {
    const { s, you, g } = this; const e = this.buildBlock(type); if (e) return e; const d = defOf(type);
    if (!this.canPlace(type, c, r)) return d.near === "water" ? "Precisa ficar na beira da água." : d.near === "ridge" ? "A mina precisa ficar junto à serra." : "Não cabe aqui.";
    if (Math.hypot((c + d.w / 2) * TILE - you.x, (r + d.h / 2) * TILE - you.y) > 460) return "Longe demais. Chegue perto do lugar.";
    if (type === "road") { spend(this.bags(), d.cost); s.world.setTile(c, r, T.ROAD); s.roads++; s.paths.clear(); this.rested(-0.4); g.sfx("mine"); return null; }
    const b = startSite(s, type, c, r, you.id); g.renderer.refreshMinimap(s); g.sfx("build");
    if (d.lot) { spend(this.bags(), d.cost); b.need = {}; checkDone(s, b); b.land = Object.entries(d.cost).reduce((n, [id, q]) => n + ITEMS[id].base * q, 0) + d.coin; g.ui.building(b); return null; }
    this.give(b); if (b.need && d.work <= 3 && siteReady(b) && this.near(b)) return this.toil(b, 4); if (b.need) g.ui.building(b); return null;
  }
  /** Leva à obra o que houver na mochila e nos estoques por perto. */
  give(b) { if (!b.need) return "Esta obra já terminou."; const n = bring(this.s, this.you.id, b, this.bags()); if (n) this.g.sfx("build"); return n || !Object.keys(b.need || {}).length ? null : "Você não tem os materiais que faltam."; }
  /** Mão na massa: ergue a obra com as próprias mãos. */
  toil(b, hours = 2) {
    const { s, you, g } = this; if (b.site) return this.help(b, { h: hours, role: "construtor" }); if (!b.need) return "Esta obra já terminou."; if (!this.near(b)) return "Vá até a obra."; if (you.rest < REST_MIN) return "Descanse antes de trabalhar."; if (you.food < 8) return "Coma algo antes de trabalhar.";
    bring(s, you.id, b, this.bags()); if (!b.need) return null; if (!siteReady(b)) return "Faltam materiais nesta obra."; g.ui.closePanels(); const tire = this.effort(2.9); let stuck = false; const name = BUILDINGS[b.next || b.type].name;
    g.pass(Math.min(hours, Math.max(0.3, b.work / productivity(s, you, "construtor") / 0.9 + 0.1)), () => { if (b.need) g.toast(stuck ? `${name}: acabou o material.` : `${name}: ${Math.round((1 - b.work / BUILDINGS[b.next || b.type].work) * 100)}% pronta.`); }, (h) => { if (!tire(h) || !b.need) return false; bring(s, you.id, b, this.bags()); if (!b.need) return false; if (!raise(s, you, b, h)) { stuck = true; return false; } return !!b.need; }, false, `Construindo: ${name.toLowerCase()}`); return null;
  }
  nextOf(b) { return Object.keys(BUILDINGS).find((t) => BUILDINGS[t].from === b.type); }
  upgrade(b) { const next = this.nextOf(b); if (!next || !this.s.knowsBuild(next)) return "Ainda não se sabe como melhorar."; if (b.need) return "A melhoria já começou."; startUpgrade(this.s, b, next); this.give(b); return null; }
  demolish(b) {
    const { s, you, g } = this; if (b.owner !== you.id) return "Não é seu."; if (b.biz) return "Feche a empresa antes."; if (b.lot && (b.area || b.furn?.length)) return "Demola as paredes e retire os móveis antes.";
    const d = BUILDINGS[b.type]; const back = b.done ? 0.5 : 1; const need = b.need || {}; for (const [id, q] of Object.entries(d.cost)) put(you.inv, id, Math.max(0, q - (b.done ? 0 : need[id] || 0)) * back); for (const [id, q] of Object.entries(b.stock || {})) put(you.inv, id, q); you.money += b.till; b.till = 0; s.tearDown(b); g.renderer.refreshMinimap(s); g.sfx("breaks"); return null;
  }

  /* ---------- Estoques ---------- */
  /** Passa mercadoria entre a mochila e um lugar seu. n negativo retira. */
  stock(b, id, n) {
    const { you } = this; if (b.owner !== you.id && !this.mine(b)) return "Não é seu."; if (!this.near(b)) return "Vá até lá."; const free = holds(b) ? spare(b) : (b.lot ? roomOf(b) : BUILDINGS[b.type].store || 30) - Object.values(b.stock).reduce((v, q) => v + q, 0);
    if (n > 0) { const q = Math.min(n, free); if (q < 0.05) return "Não cabe mais nada aqui."; put(b.stock, id, take(you.inv, id, q)); } else { const worn = ITEMS[id].tool || ITEMS[id].cat === "equip"; const q = worn ? -n : Math.min(-n, this.carry() - this.load()); if (q < 0.05) return "Você não consegue carregar mais."; put(you.inv, id, take(b.stock, id, q)); } this.g.sfx("pickup"); return null;
  }
  /** Guarda tudo o que não é ferramenta, equipamento ou a comida do dia. */
  stockAll(b) { const { you } = this; let n = 0; let left = 2.2; for (const id of Object.keys(you.inv)) { const it = ITEMS[id]; if (it.tool || it.cat === "equip" || it.heal) continue; let keep = 0; if (it.food) { keep = Math.min(you.inv[id], left / it.food); left -= keep * it.food; } const q = you.inv[id] - keep; if (q > 0.05 && !this.stock(b, id, q)) n += q; } return n ? null : "Nada para guardar, ou não há espaço."; }

  /* ---------- Gente ---------- */
  team() { return this.s.people.filter((p) => p.boss === this.you.id); }
  /** Por que esta pessoa não aceitaria trabalhar com você; null quando aceita. */
  inviteBlock(p) {
    const { s, you } = this; if (p.you || p.age < ADULT) return "Não é o caso."; if (p.boss != null) return p.boss === you.id ? "Já trabalha com você." : "Já trabalha com outra pessoa."; if (p.job?.role) return "Já tem emprego fixo."; if (p.partner === you.id) return null;
    if (!freeBeds(s, you.id).length && p.home == null) return `${p.name} só fica se houver uma cama livre. Construa um abrigo.`; if (s.techs.has("currency")) { const ask = wageAsk(s, p); if (you.money < ask * 2) return `${p.name} pede ${this.g.coins(Math.round(ask * 10) / 10)} por dia, e quer ver que você tem para pagar.`; } else if (this.team().length >= 4 + levelOf(you.xp.administrador)) return "Sem moeda nem costume de mandar, ninguém segue um grupo maior. Aprenda a pagar salários."; return null;
  }
  invite(p) { const { s, you, g } = this; if (Math.hypot(p.x - you.x, p.y - you.y) > 130) return "Chegue mais perto."; const e = this.inviteBlock(p); if (e) return e; joinTeam(s, p, you); setTask(s, p, null); bond(s, p, you, 8); g.sfx("quest"); g.count("hired", 1); s.log(`${p.name} ficou para trabalhar com ${you.name}.`, "people"); return null; }
  hire(p) { return this.s.techs.has("currency") && this.firms().some((b) => b.biz) ? super.hire(p) : this.invite(p); }
  task(p, t) {
    const { s, you, g } = this; if (p.boss !== you.id) return "Esta pessoa não trabalha com você."; if (t?.kind === "manage" && levelOf(p.xp.administrador) < 1 && !s.techs.has("accounting")) return "Para administrar é preciso conhecer contabilidade."; setTask(s, p, t); g.sfx("pickup"); return null;
  }
  letGo(p) { const { s, you, g } = this; if (p.boss !== you.id) return "Não trabalha com você."; quitTeam(s, p); bond(s, p, you, -6); if (!s.settled) p.guest = s.t + 10; g.toast(`${p.name} não trabalha mais com você.`); return null; }
  raisePay(p, k) { const { s, you } = this; if (p.boss !== you.id || p.deal !== "wage") return "Não recebe diária."; const ask = wageAsk(s, p); const v = Math.round(p.pay * k * 10) / 10; if (v < ask * 0.8) return `${p.name} não aceita menos.`; p.pay = v; p.joy = clamp(p.joy + (k > 1 ? 6 : -8), 0, 100); return null; }

  /* ---------- Máquinas sem operador e esteiras ---------- */
  setAuto(b, o) {
    const { s, you } = this; if (b.owner !== you.id) return "Não é seu."; if (!FURNITURE[o.type].drive) return "Só máquinas movidas a força trabalham sozinhas."; if (o.auto) { o.auto = false; return null; }
    const max = b.furn.reduce((n, x) => n + (FURNITURE[x.type].auto || 0), 0); if (!max) return "Falta uma central de comando neste terreno."; if (b.furn.filter((x) => x.auto).length >= max) return "As centrais deste terreno já comandam o máximo de máquinas."; if (!o.recipe || !s.knows(recipeById[o.recipe])) return "Escolha antes o que ela deve produzir."; o.auto = true; o.worker = null; return null;
  }
  setRecipe(b, o, id) { if (b.owner !== this.you.id && !this.mine(b)) return "Não é seu."; const r = recipeById[id]; if (!r || !(MACHINES[id] || []).includes(o.type) || !this.s.knows(r)) return "Esta máquina não faz isso."; o.recipe = id; o.stuck = null; return null; }
  linkCost(a, b) { const x = sizeOf(a); const y = sizeOf(b); const dx = Math.max(0, a.c - (b.c + y.w), b.c - (a.c + x.w)); const dy = Math.max(0, a.r - (b.r + y.h), b.r - (a.r + x.h)); const n = Math.ceil(Math.hypot(dx, dy)); return { n, goods: { belt: 1 + Math.ceil(n / 3), machine: 1 + Math.ceil(n / 8) } }; }
  link(a, d) {
    const { s, you, g } = this; const b = s.building(+d.to); if (!a || !b || a === b || a.owner !== you.id || b.owner !== you.id) return "Escolha dois lugares seus."; if (!s.techs.has("conveyors")) return "Ainda não se sabe fazer esteiras."; const item = d.item || null; if (s.links.some((l) => l.from === a.id && l.to === b.id && (l.item || null) === item)) return "Esta esteira já existe.";
    const q = this.linkCost(a, b); if (q.n > LINK_MAX) return `Longe demais: ${q.n} passos de ${LINK_MAX}.`; const e = lacking(this.bags(), q.goods); if (e) return e; spend(this.bags(), q.goods); s.links.push({ from: a.id, to: b.id, item }); g.sfx("build"); return null;
  }
  unlink(i) { const { s, you } = this; const l = s.links[i]; if (!l || s.building(l.from)?.owner !== you.id) return "Não é sua."; put(you.inv, "belt", 1); s.links.splice(i, 1); return null; }

  /* ---------- Resto ---------- */
  sleep() {
    const { s, you } = this; const b = s.building(you.home); if (!you.restRate) you.restRate = b && this.near(b) ? (b.lot ? 6.5 : 9) : this.nearFire() ? 7.5 : 6; const h = s.hour; const e = h > 7 && h < 18 && you.rest > 55 ? "Ainda é dia e você está disposto." : null; if (e) { you.restRate = 0; return e; }
    return Object.getPrototypeOf(CityActions.prototype).sleep.call(this);
  }
  openFirm(b, d) { if (!this.s.techs.has("currency")) return "Sem moeda corrente não há empresa. Descubra os salários."; if (b.furn?.some((o) => o.auto)) return "Desligue o modo automático das máquinas antes."; return super.openFirm(b, d); }
  haggleTalk() { const { s, you, g } = this; const q = s.trader; if (!q) return null; const first = !q.met; if (first) { q.met = true; s.deed("met:trader", 1); you.xp.comerciante = (you.xp.comerciante || 0) + 2; if (q.rumor && !s.known[q.rumor]) { s.known[q.rumor] = 1; g.renderer.refreshMinimap(s); } } return first; }
  help(b, d) { if (b.need) return this.toil(b, +d.h || 2); return super.help(b, d); }
}
