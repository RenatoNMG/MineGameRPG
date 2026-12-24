import { TILE } from "../core/util.js";
import { GATHER, MACHINES, recipeById } from "../data/recipes.js";
import { ITEMS, TOOLS } from "../data/items.js";
import { BUILDINGS } from "../data/buildings.js";
import { FURNITURE } from "../data/furniture.js";
import { OBJECTS } from "../data/objects.js";
import { have, put, take } from "../sim/bag.js";
import { goTo, doorOf } from "../sim/Agents.js";
import { productivity, practice, bestTool, seasonMult } from "../sim/Labor.js";
import { siteReady, deliver, checkDone } from "../sim/Growth.js";
import { workSite } from "../city/Homes.js";
import { produce, fieldRecipes } from "../city/Industry.js";
import { mainStore, allBags, haveIn, takeFrom, stow, spare, spend, lacking, capacity } from "./stores.js";
import { force, hasForce, wearOut, exportsOf } from "./energy.js";
import { isFire, stoke, capOf, burning, nearFire } from "./fire.js";

/*
 * AJUDANTES — cada um recebe uma tarefa e a cumpre no mundo: anda até lá, gasta material de verdade e traz o resultado ao estoque.
 * O que falta (ferramenta, insumo, lugar) aparece em p.why.
 */
export const TASKS = {
  gather: { name: "Coletar", prof: "coletor", text: "busca um recurso na natureza" }, craft: { name: "Fabricar", prof: "artesao", text: "produz com o que há no estoque" }, farm: { name: "Cuidar da roça", prof: "agricultor", text: "planta, cria ou minera" },
  build: { name: "Construir", prof: "construtor", text: "leva material e ergue suas obras" }, haul: { name: "Transportar", prof: "comerciante", text: "carrega de um lugar a outro" }, tend: { name: "Cuidar do fogo", prof: "coletor", text: "abastece fogueiras e caldeiras" },
  fix: { name: "Consertar máquinas", prof: "ferreiro", text: "troca peças gastas" }, manage: { name: "Administrar", prof: "administrador", text: "organiza a equipe: todos rendem 12% mais" }
};
const LOAD = 30;
const NEAR = 1; const foot = ([c, r]) => [(c + 0.5) * TILE, (r + 1) * TILE - 8];
const fail = (p, why) => { p.idle = true; p.why = why; return false; };

/** true quando já chegou; false a caminho; null se não há caminho. */
function reach(s, p, key, x, y, near = NEAR) {
  if (p.spotAt === key) return true; if (p.going === key) { p.going = null; p.spotAt = key; return true; }
  p.spotAt = null; if (!goTo(s, p, x, y, near)) { p.going = null; return null; } if (!p.path) { p.spotAt = key; return true; } p.going = key; return false;
}
const doorway = (s, p, b) => reach(s, p, "b" + b.id, ...doorOf(b), 1);
const cargo = (p) => Object.entries(p.inv).filter(([id]) => !ITEMS[id].tool && ITEMS[id].cat !== "equip");
const weight = (p) => cargo(p).reduce((n, [, q]) => n + q, 0);
/** Hora de levar ao estoque: mãos cheias ou fim do expediente. */
const heavy = (s, p) => p.full || weight(p) >= LOAD || (s.hour > 15.4 && weight(p) > 3);
/** Quantos de uma mesma equipe têm quem os organize. */
export const boost = (s, p) => (s.managed?.[p.boss] >= s.day ? 1.12 : 1);
export const strength = (s, p, prof) => productivity(s, p, prof) * boost(s, p) * 0.9;

export function setTask(s, p, t) { release(s, p); p.task = t; p.spotAt = p.going = null; p.path = null; p.node = null; p.why = null; p.idle = false; p.mode = ""; if (t) p.prof = profOf(t); }
export const profOf = (t) => (t.kind === "gather" ? GATHER[t.item].prof : t.kind === "craft" ? recipeById[t.r].prof : TASKS[t.kind].prof);
function release(s, p) { const o = p.task?.o && s.world.st.furn.get(p.task.o); if (o && o.worker === p.id) o.worker = null; }
export function taskText(s, p) {
  const t = p.task; if (!t) return "Sem tarefa"; if (t.kind === "gather") return `Coletar ${ITEMS[t.item].name.toLowerCase()}`; if (t.kind === "craft") return `Fabricar: ${recipeById[t.r].name.toLowerCase()}`;
  if (t.kind === "farm") { const b = s.building(t.b); return b ? `${BUILDINGS[b.type].name}` : "Cuidar da roça"; } if (t.kind === "haul") return `Levar de ${nameIn(s, t.from)} a ${nameIn(s, t.to)}`; return TASKS[t.kind].name;
}
const nameIn = (s, id) => { const b = s.building(id); return b ? s.nameOf(b).toLowerCase() : "?"; };

/** Pega no estoque a melhor ferramenta livre, se a sua for pior ou não existir. */
function equip(s, p, need = 0) {
  const now = bestTool(p); const bags = allBags(s, p.boss); const best = TOOLS.find((id) => haveIn(bags, id) >= 0.5); if (best && (!now || (ITEMS[best].tool > ITEMS[now].tool && ITEMS[now].tool < need))) put(p.inv, best, takeFrom(bags, best, 1)); const mine = bestTool(p); return mine ? ITEMS[mine].tool : 0;
}
function unload(s, p) {
  const b = mainStore(s, p.boss); if (!b) { fail(p, "não há onde guardar"); return null; } const at = doorway(s, p, b); if (!at) return at === null ? null : false;
  let left = 0; for (const [id, q] of cargo(p)) { const keep = ITEMS[id].food ? Math.min(q, 0.5 / ITEMS[id].food) : 0; take(p.inv, id, q - keep); const rest = stow(s, p.boss, id, q - keep); if (rest > 0) { left += rest; put(p.inv, id, rest); } }
  p.spotAt = null; p.full = false; if (left > 1) { fail(p, "os estoques estão lotados"); p.full = true; return null; } return true;
}

export function doTask(s, p, h) {
  const t = p.task; if (!t) { p.idle = true; return; } p.idle = false; p.why = null;
  ({ gather, craft, farm, build, haul, tend, fix, manage })[t.kind]?.(s, p, h, t); if (!p.idle) p.busyAt = s.t;
}

/* ---------- Natureza ---------- */
/** Procura um recurso que esta pessoa consiga tirar. */
export function seek(s, p, item, strongest) {
  const g = GATHER[item]; const def = OBJECTS[g.node]; if (def.tech && !s.techs.has(def.tech)) return "ninguém sabe fazer isso ainda"; if (def.tool && !strongest) return "falta ferramenta"; if (def.need > strongest) return "a ferramenta é fraca demais";
  const base = p.boss != null && mainStore(s, p.boss); const [x, y] = base ? doorOf(base) : [p.x, p.y]; const loose = { wood: "branch", stone: "pebble" }[item];
  const n = s.world.nearestNode(g.node, x, y, s.claimed, 1700) || (loose && s.world.nearestNode(loose, x, y, s.claimed, 1700)); return n || "não há mais por perto";
}
function gather(s, p, h, t) {
  if (heavy(s, p)) { p.full = true; unload(s, p); return; } if (t.max && haveIn(allBags(s, p.boss), t.item) >= t.max) { if (weight(p) > 1.5) { unload(s, p); return; } fail(p, "o estoque já tem bastante"); return; }
  if (dig(s, p, h, t.item, equip(s, p, OBJECTS[GATHER[t.item].node].need || 0), strength(s, p, GATHER[t.item].prof)) === false) return;
}
/** Uma fatia de coleta de verdade. Serve a ajudantes e a moradores independentes. */
export function dig(s, p, h, item, tool, power) {
  const g = GATHER[item]; if (!p.node?.cells || p.node.amount <= 0.01) { const n = seek(s, p, item, tool); if (typeof n === "string") return fail(p, n); p.node = n; p.spotAt = null; s.claimed.add(n.id); }
  const at = reach(s, p, "n" + p.node.id, p.node.x, p.node.y, g.node === "shoal" ? 2 : 1); if (at === null) { p.node = null; return true; } if (!at) return true;
  const gear = ["net", "trap", "sickle"].reduce((k, id) => (have(p.inv, id) > 0.05 && ITEMS[id].k[item] ? ITEMS[id].k[item] : k), 1); const got = s.world.harvest(p.node, g.rate * seasonMult(s, g) * power * gear * h, s.t);
  put(p.inv, item, got); s.made(item, got); for (const [id, k] of Object.entries(g.extra || {})) { put(p.inv, id, (got * k) / g.rate * 0.42); s.made(id, (got * k) / g.rate * 0.42); }
  practice(s, p, g.prof, h); p.dir = Math.abs(p.node.x - p.x) > 10 ? (p.node.x < p.x ? "left" : "right") : p.dir; return true;
}

/* ---------- Oficina ---------- */
export function machineFor(s, owner, r, who = null) {
  const types = MACHINES[r.id] || []; let best = null; let bv = 0; for (const b of s.buildings) if (b.lot && b.owner === owner && !b.biz) for (const o of b.furn || []) if (types.includes(o.type) && !o.broken && !o.auto && (!o.worker || o.worker === who || !s.person(o.worker)?.task) && hasForce(s, b, o)) { const v = FURNITURE[o.type].machine; if (v > bv) { bv = v; best = o; } } return best;
}
function craft(s, p, h, t) {
  const r = recipeById[t.r]; if (!s.knows(r)) return fail(p, "ninguém sabe fazer isso ainda"); if (r.level && s.level(p, r.prof) < r.level) { return fail(p, `pede experiência nível ${r.level}`); }
  const bags = allBags(s, p.boss); const [main] = Object.keys(r.out); if (haveIn(bags, main) >= (t.max || 60)) return fail(p, "o estoque já tem bastante"); if (lacking(bags, r.in, 0.2)) return fail(p, lacking(bags, r.in, 1).toLowerCase().replace(/\.$/, ""));
  let speed = 1; let o = null; let b = null; const hand = r.at.includes("hand"); const fire = r.at.includes("fire"); o = machineFor(s, p.boss, r, p.id);
  if (o) { if (t.o !== o.id) { release(s, p); t.o = o.id; } o.worker = p.id; o.recipe = r.id; b = s.building(o.b); const q = s.world.st.spot(o); const at = q ? reach(s, p, "o" + o.id, ...foot(q), 0) : null; if (at === null) return fail(p, "não consegue chegar à máquina"); if (!at) return true; const k = force(s, b, o, h); if (!k) return fail(p, "falta força para a máquina"); speed = FURNITURE[o.type].machine * k * (1 - (o.wear || 0) * 0.3); }
  else if (fire) { const f = s.fires.find((x) => burning(x)); if (!f) return fail(p, "não há fogo aceso"); const at = reach(s, p, "b" + f.id, (f.c + 0.5) * TILE, (f.r + 2) * TILE - 8, 1); if (!at) return at === null ? fail(p, "não chega ao fogo") : true; }
  else if (hand) { const m = mainStore(s, p.boss); if (!m) return fail(p, "não há onde guardar"); const at = doorway(s, p, m); if (!at) return true; } else return fail(p, `falta ${(MACHINES[r.id] || []).map((x) => FURNITURE[x].name.toLowerCase()).join(" ou ")}`);
  const n = Math.min((strength(s, p, r.prof) * speed * h) / r.h, ...Object.entries(r.in).map(([id, q]) => haveIn(bags, id) / q)); if (n <= 1e-5) return fail(p, "falta insumo"); spend(bags, r.in, n);
  for (const [id, q] of Object.entries(r.out)) { const rest = stow(s, p.boss, id, q * n); s.made(id, q * n); if (rest > 0) { put(p.inv, id, rest); p.why = "os estoques estão lotados"; } } if (o) wearOut(s, b, o, h * (FURNITURE[o.type].drive ? 1 : 0.3)); practice(s, p, r.prof, h); p.dir = "up"; return true;
}

/* ---------- Roça, curral e mina ---------- */
function farm(s, p, h, t) {
  const b = s.building(t.b); if (!b?.done) return fail(p, "o lugar não existe mais"); if (heavy(s, p)) { p.full = true; unload(s, p); return true; }
  const list = fieldRecipes(s, b); if (!list.length) return fail(p, "ninguém sabe o que plantar"); if (!list.some((r) => r.id === b.recipe)) b.recipe = (list.find((r) => r.id === b.order) || list[0]).id; const r = recipeById[b.recipe]; if (!seasonMult(s, r)) return fail(p, "nada cresce no inverno");
  const d = BUILDINGS[b.type]; const c = b.c + ((p.id * 3 + Math.floor(s.t * 0.7)) % d.w); const y = d.flat ? (b.r + 1 + (p.id % (d.h - 1)) + 0.6) * TILE : (b.r + d.h + 1) * TILE - 6; const at = reach(s, p, `f${b.id}:${c}`, (c + 0.5) * TILE, y, 0); if (at === null) return fail(p, "não consegue chegar lá"); if (!at) return true;
  for (const [id, q] of Object.entries(r.in)) if (have(b.stock, id) < q) put(b.stock, id, takeFrom(allBags(s, p.boss), id, q * 8)); if (!produce(s, p, b, { field: true, boost: boost(s, p) }, h)) return fail(p, "falta insumo ou espaço");
  for (const id of Object.keys(r.out)) if (b.stock[id]) put(p.inv, id, take(b.stock, id, b.stock[id])); return true;
}

/* ---------- Obras ---------- */
function build(s, p, h) {
  const b = s.buildings.find((x) => x.owner === p.boss && (x.need || x.site) && !(x.need && !siteReady(x) && lackAll(s, p.boss, x))) || null; if (!b) return fail(p, s.buildings.some((x) => x.owner === p.boss && x.need) ? "falta material para as obras" : "não há obra para fazer");
  const at = reach(s, p, "s" + b.id, (b.c + 0.5 + (p.id % (b.w || BUILDINGS[b.type].w))) * TILE, (b.r + (b.h || BUILDINGS[b.type].h) + 1) * TILE - 8, 1); if (at === null) return fail(p, "não consegue chegar à obra"); if (!at) return true;
  if (b.site) return workSite(s, p, b, h) || fail(p, "falta material na obra"); bring(s, p.boss, b); return raise(s, p, b, h) || fail(p, "falta material na obra");
}
const lackAll = (s, owner, b) => { const bags = allBags(s, owner); return Object.keys(b.need).every((id) => haveIn(bags, id) < 0.05); };
export function bring(s, owner, b, bags = allBags(s, owner)) { let n = 0; for (const [id, q] of Object.entries(b.need || {})) { const x = takeFrom(bags, id, q); if (x > 0) { deliver(b, id, x); n += x; } } if (n) checkDone(s, b); return n; }
export function raise(s, p, b, h) { if (!b.need) return true; if (!siteReady(b)) return false; b.work = Math.max(0, b.work - strength(s, p, "construtor") * h); practice(s, p, "construtor", h); checkDone(s, b); return true; }

/* ---------- Apoio ---------- */
function haul(s, p, h, t) {
  const a = s.building(t.from); const b = s.building(t.to); if (!a || !b) return fail(p, "um dos lugares não existe mais"); const cap = LOAD * (have(p.inv, "cart") > 0.05 ? 3 : 1);
  if (!p.loaded) { const at = doorway(s, p, a); if (at === null) return fail(p, "não consegue chegar"); if (!at) return true; let left = Math.min(cap, spare(b)); for (const id of t.item ? [t.item] : exportsOf(a)) { const q = take(a.stock, id, left); put(p.inv, id, q); left -= q; } if (weight(p) < 0.5) return fail(p, spare(b) < 1 ? "o destino está lotado" : "nada para levar"); p.loaded = true; p.spotAt = null; return true; }
  const at = doorway(s, p, b); if (at === null) { p.loaded = false; return fail(p, "não consegue chegar"); } if (!at) return true; for (const [id, q] of cargo(p)) { const x = Math.min(q, spare(b)); take(p.inv, id, x); put(b.stock, id, x); } p.loaded = false; p.spotAt = null; practice(s, p, "comerciante", h); return true;
}
function tend(s, p, h) {
  const bags = allBags(s, p.boss); const boilers = s.buildings.filter((b) => b.owner === p.boss && b.done && BUILDINGS[b.type].gen?.burn && have(b.stock, "coal") + have(b.stock, "charcoal") < 14); const cold = s.fires.filter((b) => b.owner === p.boss && (b.fuel || 0) < capOf(b) * 0.55); const b = boilers[0] || cold[0]; if (!b) { if (p.idleSpot !== s.day) { p.idleSpot = s.day; } return fail(p, "tudo abastecido"); }
  const fuel = isFire(b) ? "wood" : haveIn(bags, "coal") > 1 ? "coal" : "charcoal"; if (haveIn(bags, fuel) < 1) return fail(p, isFire(b) ? "falta lenha no estoque" : "falta carvão no estoque");
  const at = doorway(s, p, b); if (at === null) return fail(p, "não consegue chegar"); if (!at) return true; if (isFire(b)) { put(p.inv, "wood", takeFrom(bags, "wood", 12)); stoke(s, b, p.inv, 12); if (have(p.inv, "wood") > 0.1) stow(s, p.boss, "wood", take(p.inv, "wood", 99)); } else put(b.stock, fuel, takeFrom(bags, fuel, 24)); p.spotAt = null; return true;
}
/** Peças que um conserto gasta: uma fração do que a máquina custou. */
export const partsOf = (o) => Object.fromEntries(Object.entries(FURNITURE[o.type].goods).map(([id, q]) => [id, Math.round(q * 0.14 * Math.max(0.3, o.wear || 0) * 100) / 100]));
export function mend(s, b, o, bags) { const kit = haveIn(bags, "equip") >= 0.1; if (!kit) { const e = lacking(bags, partsOf(o)); if (e) return e; spend(bags, partsOf(o)); } else takeFrom(bags, "equip", 0.1); o.wear = 0; o.broken = false; s.deed("fixed", 1); return null; }
function fix(s, p, h) {
  for (const b of s.buildings) if (b.lot && b.owner === p.boss) for (const o of b.furn || []) if (FURNITURE[o.type].machine && (o.broken || (o.wear || 0) > 0.4)) { const q = s.world.st.spot(o); const at = q ? reach(s, p, "o" + o.id, ...foot(q), 0) : null; if (at === null) continue; if (!at) return true; p.fixing = (p.fixing || 0) + strength(s, p, "ferreiro") * h; practice(s, p, "ferreiro", h); if (p.fixing < 1.2) return true; p.fixing = 0; const e = mend(s, b, o, allBags(s, p.boss)); return e ? fail(p, e.toLowerCase().replace(/\.$/, "")) : true; }
  return fail(p, "nenhuma máquina precisa de conserto");
}
function manage(s, p, h) { const b = mainStore(s, p.boss); if (b && !doorway(s, p, b)) return true; (s.managed ||= {})[p.boss] = s.day + 1; p.xp.administrador = (p.xp.administrador || 0) + h * 0.7; return true; }
export { nearFire, capacity };
