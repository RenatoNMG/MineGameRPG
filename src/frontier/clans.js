import { TILE, clamp, seeded } from "../core/util.js";
import { CLANS, COLONIES, clanDef, STAGES, WORKS, HOMES, LONERS } from "../data/clans.js";
import { DISCOVERIES, discoveryById } from "../data/discoveries.js";
import { BUILDINGS } from "../data/buildings.js";
import { GATHER } from "../data/recipes.js";
import { ITEMS } from "../data/items.js";
import { T, isGround } from "../world/tiles.js";
import { climateAt } from "../world/lands.js";
import { createPerson, ADULT } from "../sim/People.js";
import { YEAR_DAYS } from "../sim/time.js";
import { goTo, walk } from "../sim/Agents.js";
import { have, put, take } from "../sim/bag.js";
import { stateOf } from "./discover.js";

/*
 * POVOS — gente que vive por conta própria no mesmo mundo: colhe dos mesmos arbustos, mantém fogo, dorme, ergue casas, planta,
 * descobre, tem filhos, viaja, ensina e troca. Fica fora de `s.people`: a economia de Eldor não depende dela.
 * Cada povo tem estoque, saberes (os mesmos de data/discoveries.js) e obras próprias em `s.outposts`.
 */
const DAWN = 6; const DUSK = 20.4; const REACH = 20; const CAP = 26; const LIMIT = 124;
const FOODS = { bush: 1, mushroom: 1, burrow: 1.4, shoal: 1.3, palm: 1.2, cactus: 1.1, hive: 0.7 };
const FUEL = { tree: 1, acacia: 1, kapok: 1, branch: 1.3, deadtree: 1.1, palm: 0.2 };
const BUILD = { rock: 1, pebble: 1.3 };
const TOOLS = { knapping: 1.25, cordage: 1.08, crafts: 1.12, copperwork: 1.2, bronze: 1.08, ironworks: 1.2, steel: 1.12, steeltools: 1.2, mechanized: 1.15, combustion: 1.1 };
const PLOWS = { irrigation: 1.35, rotation: 1.35, husbandry: 1.15, mechanized: 1.5, forestry: 1.05, canning: 1.15, chemistry: 1.15 };
const CRAFTY = { carpentry: 1.15, joinery: 1.15, wheel: 1.1, ironworks: 1.25, lathe: 1.3, steam: 1.4, assembly: 1.5, motors: 1.25, electricity: 1.25, automation: 1.4 };
const product = (c, table) => Object.entries(table).reduce((n, [id, k]) => n * (c.techs.includes(id) ? k : 1), 1);
const dice = (s) => (s.dice ||= seeded(Math.floor(s.t * 977) + 31));
const pick = (s, list) => list[Math.floor(dice(s)() * list.length)];
const X = (c) => (c.c + 0.5) * TILE; const Y = (c) => (c.r + 1.6) * TILE;
const far = (p, x, y) => Math.hypot(p.x - x, p.y - y);

/* ---------- Consultas ---------- */
export const stageOf = (c) => { let n = 0; STAGES.forEach(([, id], i) => { if (id && c.techs.includes(id)) n = i; }); return n; };
export const membersOf = (s, c) => s.folk.filter((p) => p.clan === c.id);
export const worksOf = (s, c) => s.outposts.filter((b) => b.clan === c.id);
export const clanOf = (s, p) => s.clans.find((c) => c.id === p.clan) || null;
const adults = (s, c) => membersOf(s, c).filter((p) => p.age >= ADULT);
export const foodOf = (c) => Object.entries(c.stock).reduce((n, [id, q]) => n + (ITEMS[id]?.food || 0) * q, 0);
const beds = (s, c) => worksOf(s, c).reduce((n, b) => n + (b.done ? b.beds || 0 : 0), 0);
const fireOf = (s, c) => worksOf(s, c).find((b) => BUILDINGS[b.type].fire && b.done);
export const homeName = (s, p) => { const b = s.building(p.home); return b ? BUILDINGS[b.type].name.toLowerCase() : "junto ao fogo"; };
const tell = (s, c, text, big = false) => { c.log.push([s.day, text]); if (c.log.length > 40) c.log.shift(); if (c.met) s.log(`${c.name}: ${text}`, big ? "folk" : "people"); };

/* ---------- Nascimento dos povos ---------- */
function person(s, c, o = {}) {
  const def = c && clanDef[c.id]; const names = new Set(s.folk.map((p) => p.name)); let p; for (let i = 0; i < 8; i++) { p = createPerson(s, { family: def ? def.of : "andarilho", inv: {}, money: 0, ...o }); if (!names.has(p.name)) break; }
  p.clan = c ? c.id : null; p.adult = p.age >= ADULT; if (def) p.look = { ...p.look, clan: { sash: def.sash, feather: p.id % 3 ? null : def.feather }, long: p.look.long || (def.hair > 1 && p.id % 2 === 0) }; s.folk.push(p); return p;
}
/** O chão pedido, ou o mais perto dele onde ninguém construiu. */
function openGround(s, [c, r]) {
  const w = s.world; for (let k = 0; k < 26; k++) for (let i = 0; i < 12; i++) { const a = i * 0.5236; const x = Math.round(c + Math.cos(a) * k); const y = Math.round(r + Math.sin(a) * k); if (s.buildings.some((b) => Math.hypot(b.c - x, b.r - y) < 20) || !w.canPlace("campfire", x, y) || !w.canPlace("plotS", x - 4, y - 3)) continue; return [x, y]; } return null;
}
export function foundClan(s, def, n, techs = [], from = null) {
  const at = openGround(s, def.at); if (!at) return null; const c = { id: def.id, name: def.name, c: at[0], r: at[1], techs: [...techs], stock: { berry: 10, wood: 14, stone: 6 }, goods: 0, wit: 0, friend: 0, met: false, born: s.day, log: [], offers: [], ask: null, kin: 0 };
  s.clans.push(c); erect(s, c, "campfire", c.c, c.r, true); const people = from || Array.from({ length: n }, (_, i) => person(s, c, { sex: i % 2 ? "m" : "f", age: i < 3 ? 19 + dice(s)() * 12 : 5 + dice(s)() * 6, x: X(c) + (i - 1) * 30, y: Y(c) + 22 + (i % 2) * 14 }));
  people.forEach((p, i) => { p.clan = c.id; p.home = null; Object.assign(p, s.world.freeSpot(p.x, p.y)); if (i % 2 && people[i - 1].age > 16 && p.age > 16 && p.sex !== people[i - 1].sex) { p.partner = people[i - 1].id; people[i - 1].partner = p.id; } if (p.age < ADULT) p.parents = [people[0].id]; });
  market(s, c); return c;
}
export function seedFolk(s) {
  for (const def of CLANS) if (!s.clans.some((c) => c.id === def.id)) foundClan(s, def, def.n);
  const { center } = s.world; for (const q of LONERS) { const at = q.guide ? s.world.freeSpot((center.c + 6) * TILE, (center.r - 1) * TILE) : s.world.freeSpot(q.at[0] * TILE, q.at[1] * TILE); person(s, null, { name: q.name, sex: q.sex, age: q.age, trait: q.trait, guide: q.guide || 0, look: q.look, family: "andarilho", bond: 0, ...at, inv: { berry: 6 } }); }
}

/* ---------- Obras ---------- */
function erect(s, c, type, col, row, ready = false) {
  const d = BUILDINGS[type]; const b = { id: s.nextId++, type, c: col, r: row, clan: c.id, owner: null, done: false, need: {}, work: d.work, workers: [], stock: {}, till: 0, fuel: 0 };
  s.outposts.push(b); s.world.place(b); s.paths.clear(); if (ready) finish(s, c, b); s.emit("site", { b }); return b;
}
function finish(s, c, b) {
  b.done = true; b.need = null; b.work = 0; b.spin = 1; b.workers = WORKS[b.type]?.[6] ? [0] : []; const o = s.world.objectOf(b); if (o) s.world.reindex(o); const d = BUILDINGS[b.type]; if (d.fire) b.fuel = 10; b.beds = HOMES.find((h) => h[0] === b.type)?.[2] || 0; s.paths.clear();
  if (!d.flat || b.type === "plaza") pave(s, c, b); for (const p of membersOf(s, c)) if (s.world.blocked(p.x, p.y)) Object.assign(p, s.world.freeSpot(p.x, p.y)), (p.path = null); s.emit("site", { b });
}
/** Gente que vai e vem abre um caminho da porta ao fogo; com a eletricidade, ele é calçado. */
function pave(s, c, b) {
  const w = s.world; const d = BUILDINGS[b.type]; const path = w.finder.find(b.c + Math.floor(d.w / 2), b.r + d.h, c.c, c.r + 1, 1); if (!path || path.length > 40) return; const to = c.techs.includes("electricity") ? T.ROAD : T.PATH;
  for (const k of path) { const t = w.tiles[k]; if ((isGround(t) || (to === T.ROAD && t === T.PATH)) && !w.taken[k]) w.setTile(k % w.cols, Math.floor(k / w.cols), to); }
}
function raze(s, b) { s.world.unplace(b); s.outposts.splice(s.outposts.indexOf(b), 1); for (const p of s.folk) if (p.home === b.id) p.home = null; s.paths.clear(); s.emit("site", { b }); }
/** Lugar para uma obra: em quadras em volta do fogo, roças por fora. */
function lotFor(s, c, type) {
  const w = s.world; const d = BUILDINGS[type]; const field = d.group === "Campo"; const spots = []; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const x = c.c + i * 5 - 1; const y = c.r + j * 5 - 1; const n = Math.hypot(i * 5 + d.w / 2 - 1, j * 5 + d.h / 2 - 1); if (n > (field ? 7 : 3.6)) spots.push([n, x, y]); }
  spots.sort((a, b) => a[0] - b[0]); let tries = 0; for (const [, x, y] of spots) for (const [a, b] of [[0, 0], [1, 0], [0, 1]]) { const q = x + a; const z = y + b; if (q <= c.c + 1 && q + d.w > c.c - 1 && z <= c.r + 3 && z + d.h > c.r - 1) continue; if (!w.canPlace(type, q, z)) continue; if (++tries > 8) return null; if (w.finder.find(c.c, c.r + 1, q + Math.floor(d.w / 2), z + d.h, 1)) return [q, z]; } return null;
}
/** A próxima obra de que este povo precisa, se já souber fazê-la. */
export function nextWork(s, c) {
  const list = worksOf(s, c); const pop = membersOf(s, c).length; const count = (t) => list.filter((b) => b.type === t).length; const best = [...HOMES].reverse().find((h) => c.techs.includes(h[1])); const room = beds(s, c);
  if (best && room < pop + (pop < CAP ? 2 : 0)) return { type: best[0], wood: best[3], stone: best[4], goods: best[5] };
  for (const [type, [tech, min, , wood, stone, goods]] of Object.entries(WORKS)) { const max = type === "field" ? clamp(Math.ceil((pop - 2) / 5), 1, 4) : type === "factory" && c.techs.includes("assembly") ? 2 : 1; if (c.techs.includes(tech) && pop >= min && count(type) < max) return { type, wood, stone, goods }; }
  if (c.techs.includes("electricity") && count("pole") < 6) return { type: "pole", wood: 4, stone: 0, goods: 5 };
  const old = best && list.find((b) => b.beds && b.beds < best[2]); return old ? { type: best[0], wood: best[3], stone: best[4], goods: best[5], old } : null;
}
function plan(s, c) {
  if (worksOf(s, c).some((b) => !b.done)) return; if (!fireOf(s, c)) { erect(s, c, "campfire", c.c, c.r, true); return; } const q = nextWork(s, c); c.next = q?.type || null; c.need = q ? { wood: q.wood, stone: q.stone, goods: q.goods } : null; if (!q || have(c.stock, "wood") < q.wood + 3 || have(c.stock, "stone") < q.stone || c.goods < q.goods) return;
  // Casa nova no lugar da velha: a aldeia melhora sem se espalhar sem fim.
  let at = null; if (q.old) { const { old } = q; raze(s, old); if (s.world.canPlace(q.type, old.c, old.r)) at = [old.c, old.r]; } at ||= lotFor(s, c, q.type); if (!at) { const small = worksOf(s, c).filter((b) => b.type === "shelter"); if (small.length > 1 && q.type !== "shelter") raze(s, small[0]); return; }
  take(c.stock, "wood", q.wood); take(c.stock, "stone", q.stone); c.goods -= q.goods; erect(s, c, q.type, ...at);
}

/* ---------- O que cada um faz ---------- */
const idle = (p) => { p.todo = null; p.path = null; p.moving = false; p.tool = null; p.load = null; };
const claimed = (s, o) => o.by && o.by[1] > s.t;
/** O melhor nó da lista em volta de casa (ou de quem não tem casa). */
function nodeFor(s, p, x, y, table, reach) {
  let best = null; let bv = Infinity; for (const [type, k] of Object.entries(table)) { if (!s.world.nodes[type]?.length) continue; const skip = new Set(p.bad || []); let o = null; for (let i = 0; i < 5; i++) { o = s.world.nearestNode(type, x + ((p.id * 37) % 9 - 4) * TILE, y + ((p.id * 53) % 9 - 4) * TILE, skip, reach * TILE); if (!o || !claimed(s, o)) break; skip.add(o.id); o = null; } if (!o) continue; const v = far(p, o.x, o.y) / k; if (v < bv) { bv = v; best = o; } } return best;
}
function gather(s, p, c, table, tool) { const o = nodeFor(s, p, c ? X(c) : p.x, c ? Y(c) : p.y, table, c ? REACH + stageOf(c) * 4 : 26); if (!o) return false; o.by = [p.id, s.t + 5]; p.todo = { k: "gather", o, left: 2.2, got: {}, tool }; return true; }
function choose(s, p, c) {
  const rnd = dice(s); const h = s.hour; if (p.age < ADULT) { p.todo = { k: "play", left: 1 + rnd() * 2, x: X(c) + (rnd() - 0.5) * 260, y: Y(c) + (rnd() - 0.5) * 200 }; return; }
  if (s.event?.id === "feast" && s.event.clan === c.id && h > 13) { const a = p.id * 1.7 + s.t; p.todo = { k: "rest", left: 0.6, x: X(c) + Math.cos(a) * 70, y: Y(c) - 18 + Math.sin(a) * 46 }; return; }
  const list = worksOf(s, c); const site = list.find((b) => !b.done); const team = adults(s, c); const on = (k) => team.filter((q) => q !== p && q.todo?.k === k).length; const food = foodOf(c); const pop = membersOf(s, c).length; const days = food / Math.max(1, pop * 0.85);
  if (p.trip) { const t = p.trip; p.trip = null; p.todo = { k: "visit", to: t, stay: 3 }; return; }
  if (have(c.stock, "wood") < 5 && gather(s, p, c, FUEL, "toolStone")) return; if (days < 1.4 && gather(s, p, c, FOODS, "basket")) return;
  if (c.trying && !on("try")) { p.todo = { k: "try", left: discoveryById[c.trying].h * 0.7 + 1 }; return; }
  if (site && on("build") < Math.max(1, Math.floor(team.length / 3))) { p.todo = { k: "build", b: site.id, left: 5 }; return; }
  const jobs = []; for (const b of list) { if (!b.done) continue; const n = b.type === "field" ? 2 : WORKS[b.type]?.[6] || 0; const at = team.filter((q) => q !== p && q.todo?.b === b.id).length; if (at < n && !(b.type === "field" && days > 9)) jobs.push(b); }
  if (jobs.length && rnd() < 0.62) { const farm = jobs.find((b) => b.type === "field" || b.type === "pasture"); const b = days < 4 && farm ? farm : pick(s, jobs); p.todo = { k: "work", b: b.id, left: 4 }; return; }
  if (days < 6 && rnd() < 0.7 && gather(s, p, c, FOODS, "basket")) return; const need = c.need || { wood: 20, stone: 10 };
  if (have(c.stock, "stone") < need.stone + 4 && rnd() < 0.55 && gather(s, p, c, BUILD, "toolStone")) return; if (have(c.stock, "wood") < need.wood + 12 && gather(s, p, c, FUEL, "toolStone")) return;
  p.todo = rnd() < 0.5 ? { k: "rest", left: 1 + rnd() * 1.5, x: X(c) + (rnd() - 0.5) * 120, y: Y(c) + 14 + rnd() * 40 } : { k: "stroll", left: 2, x: X(c) + (rnd() - 0.5) * 900, y: Y(c) + (rnd() - 0.5) * 700 }; if (h > 17) p.todo.left = 1;
}
/** Quem anda só: colhe, observa, conversa e muda de paisagem. */
function roam(s, p) {
  const rnd = dice(s); if (foodOf({ stock: p.inv }) < 1.2 && gather(s, p, null, FOODS, "basket")) return; const you = s.people.find((q) => q.you && !q.away); const { center: o } = s.world;
  if (p.guide && s.day < 5 && you) { const x = you.x + (rnd() - 0.5) * 260; const y = you.y + (rnd() - 0.5) * 200; p.todo = { k: "stroll", left: 1.5 + rnd() * 2, x: far(p, you.x, you.y) > 900 ? (o.c + 5) * TILE : x, y: far(p, you.x, you.y) > 900 ? o.r * TILE : y }; return; }
  p.todo = { k: "stroll", left: 1 + rnd() * 3, x: clamp(p.x + (rnd() - 0.5) * 1500, 200, s.world.width - 200), y: clamp(p.y + (rnd() - 0.5) * 1200, 200, s.world.height - 500) };
}
const busy = (s, p, tool) => { p.mode = "work"; p.busyAt = s.t; p.tool = tool; };
/** Vai até o ponto; true quando chegou, null quando não há caminho. */
function reach(s, p, x, y, near = 1) { if (p.path) return false; const q = goTo(s, p, x, y, near); return q ? !p.path : null; }

function act(s, p, c, h) {
  const q = p.todo; const rnd = dice(s);
  if (q.k === "gather") {
    const { o } = q; if (o.amount <= 0.01 || !s.world.nodes[o.type]?.includes(o)) { if (Object.keys(q.got).length) q.k = "carry"; else idle(p); return; }
    const at = reach(s, p, o.x, o.y + 4, o.type === "shoal" ? 3 : 1); if (at === null) { (p.bad ||= new Set()).add(o.id); if (p.bad.size > 30) p.bad.clear(); idle(p); return; } if (!at) return; p.dir = o.x < p.x ? "left" : "right"; busy(s, p, o.def.tool ? q.tool : o.def.item);
    const { item } = o.def; const n = GATHER[item].rate * 1.5 * (c ? product(c, TOOLS) : 1.2) * h; const got = s.world.harvest(o, n, s.t); put(q.got, item, got); if (item === "meat") put(q.got, "hide", got * 0.35); q.left -= h; o.shake = Math.max(o.shake, 0.05); if (q.left <= 0 || got < n * 0.5) q.k = "carry"; return;
  }
  if (q.k === "carry") { const [main] = Object.keys(q.got); p.load = main; if (!c) { for (const [id, n] of Object.entries(q.got)) put(p.inv, id, n); idle(p); return; } const at = reach(s, p, X(c), Y(c), 2); if (at === false) return; for (const [id, n] of Object.entries(q.got)) put(c.stock, id, n); idle(p); return; }
  if (q.k === "build" || q.k === "work") {
    const b = s.building(q.b); if (!b || (q.k === "build" && b.done)) { idle(p); return; } const d = BUILDINGS[b.type]; const in2 = d.flat; const at = reach(s, p, (b.c + (in2 ? 0.6 + (p.id % d.w) * 0.8 : d.w / 2)) * TILE, (b.r + (in2 ? 1 + (p.id % 2) : d.h + 1)) * TILE - 6, 1); if (at === null) { idle(p); return; } if (!at) return; q.left -= h; p.dir = in2 ? (Math.floor(s.t * 2 + p.id) % 2 ? "left" : "right") : "up";
    if (q.k === "build") { busy(s, p, "toolStone"); b.work -= h * 1.5 * Math.sqrt(product(c, TOOLS)); if (b.work <= 0) { finish(s, c, b); if (!["shelter", "pole", "campfire"].includes(b.type)) tell(s, c, `${d.name.toLowerCase()} de pé.`); idle(p); } } else {
      if (b.type === "field") { busy(s, p, "vegetable"); const season = climateAt(p.x, p.y, s.season); put(c.stock, c.techs.includes("grains") && p.id % 2 ? "grain" : "vegetable", h * (c.techs.includes("grains") && p.id % 2 ? 2.1 : 1) * 0.95 * product(c, PLOWS) * (season === 3 ? 0.35 : 1)); } else if (b.type === "pasture") { busy(s, p, "grain"); put(c.stock, "egg", h * 0.7); put(c.stock, "milk", h * 0.5); } else if (b.type === "bakery") { busy(s, p, "bread"); const g = take(c.stock, "grain", h * 5); put(c.stock, "bread", g * 0.45); } else if (["school", "lab", "townhall", "clinic"].includes(b.type)) { busy(s, p, "book"); c.wit += h * (b.type === "lab" ? 0.09 : b.type === "school" ? 0.06 : 0.02); } else { busy(s, p, { weaver: "cloth", smithy: "ironBar", factory: "machine" }[b.type] || "toolStone"); c.goods += h * 0.5 * product(c, CRAFTY) * (b.type === "factory" ? 1.8 : 1); }
    } if (q.left <= 0 && p.todo === q) idle(p); return;
  }
  if (q.k === "try") { const at = reach(s, p, X(c) - 20, Y(c), 1); if (at === false) return; busy(s, p, "wood"); q.left -= h; if (q.left <= 0) { const d = discoveryById[c.trying]; c.trying = null; idle(p); if (d && rnd() < 0.8) learnAs(s, c, d, p); else { c.wit *= 0.55; } } return; }
  if (q.k === "visit") { visit(s, p, c, q, h); return; }
  const at = reach(s, p, q.x, q.y, 2); if (at === null) { idle(p); return; } if (!at) return; q.left -= h; if (q.left <= 0) idle(p); // brincar, descansar, passear
}

/* ---------- Saber ---------- */
export function learnAs(s, c, d, p, from = "") {
  if (c.techs.includes(d.id)) return; const was = stageOf(c); c.techs.push(d.id); c.wit = 0; const now = stageOf(c); for (const q of membersOf(s, c)) q.look.era = now + 1; tell(s, c, from ? `aprendeu ${d.name.toLowerCase()} ${from}.` : `${p?.name || "alguém"} descobriu ${d.name.toLowerCase()}.`);
  if (now > was) { tell(s, c, `começou um novo tempo: ${STAGES[now][0].toLowerCase()}.`, true); s.emit("stage", { c, name: STAGES[now][0] }); if (now === 4) for (const b of worksOf(s, c)) if (b.done && !BUILDINGS[b.type].flat) pave(s, c, b); }
}
const ready = (c, d) => d.id !== "skymetal" && (d.id !== "volcanic" || c.id === "sol") && !c.techs.includes(d.id) && d.req.every((r) => r.split("|").some((id) => c.techs.includes(id)));
/** Tudo o que leva a um saber: é por aí que um povo procura o próximo tempo. */
const roots = {}; const rootsOf = (id) => (roots[id] ||= new Set([id, ...discoveryById[id].req.flatMap((q) => [...rootsOf(q.split("|")[0])])]));
export const nextIdea = (c) => { const { likes } = clanDef[c.id]; const goal = STAGES[stageOf(c) + 1]?.[1]; const road = goal ? rootsOf(goal) : null; const k = (d) => d.h * (likes.includes(d.branch) ? 0.8 : 1) * (road?.has(d.id) ? 0.55 : 1); return DISCOVERIES.filter((d) => ready(c, d)).sort((a, b) => k(a) - k(b))[0] || null; };
export const witCost = (c) => 1.1 + c.techs.length * 0.021;
/** O que você pode lhes ensinar e o que pode aprender com eles. */
export const teachable = (s, c) => DISCOVERIES.filter((d) => s.techs.has(d.id) && ready(c, d)).slice(0, 4);
export const learnable = (s, c) => DISCOVERIES.filter((d) => c.techs.includes(d.id) && stateOf(s, d) === "clue").slice(0, 4);

/* ---------- Viagens ---------- */
function visit(s, p, c, q, h) {
  const camp = q.to === "you"; const goal = camp ? s.building(s.hearth) : s.clans.find((x) => x.id === q.to); if (!goal || (!q.back && s.t > (q.until ??= s.t + 60))) { idle(p); return; }
  if (q.back) { const at = reach(s, p, X(c), Y(c), 2); if (at === null || at) idle(p); return; } p.load = q.gift ??= pick(s, clanDef[c.id].has); const at = reach(s, p, X(goal), Y(goal) + 10, 2); if (at === null) { q.back = true; return; } if (!at) return;
  if (!q.there) { q.there = true; if (camp) greet(s, p, c, q); else meet(s, p, c, goal); } q.stay -= h; if (q.stay <= 0) q.back = true;
}
function meet(s, p, c, other) { for (const [a, b] of [[c, other], [other, c]]) { const d = DISCOVERIES.find((x) => a.techs.includes(x.id) && ready(b, x)); if (d && dice(s)() < 0.65) learnAs(s, b, d, null, `com ${clanDef[a.id].name}`); } c.goods += 3; other.goods += 3; tell(s, c, `${p.name} chegou a ${other.name} com notícias e mercadoria.`); }
function greet(s, p, c, q) {
  const o = s.people.find((x) => x.you && !x.away); if (!o) return; const n = Math.max(1, Math.round(9 / ITEMS[q.gift].base)); put(o.inv, q.gift, n); s.deed("made:" + q.gift, n); c.met = true; c.friend = clamp(c.friend + 3, 0, 100); s.emit("note", { p: o, text: `${p.name}, ${clanDef[c.id].of}, veio até o seu fogo e trouxe ${n} de ${ITEMS[q.gift].name.toLowerCase()}.` }); s.emit("visit", { p, c });
}

/* ---------- Dia de um povo ---------- */
/** Ofertas do dia: o que dão e o que querem, com o valor pendendo para quem é amigo. */
export function market(s, c) {
  const rnd = dice(s); const def = clanDef[c.id]; const st = stageOf(c); const more = [[], ["rope", "clothes", "torch"], ["copperBar", "plank", "cloth", "leather"], ["ironBar", "gear", "nail", "glass"], ["steel", "wire", "machine"], ["motor", "electronics", "medicine"]].slice(0, st + 1).flat().filter((id) => ITEMS[id]); const from = [...def.has, ...more, ...more.slice(-2)]; const ask = [...def.wants, ...def.wants, "shell", "crystal", ...(st > 1 ? ["coal", "copper", "iron"] : [])];
  c.offers = Array.from({ length: 4 }, () => { const give = pick(s, from); let want = pick(s, ask); if (want === give) want = "wood"; const v = 10 + rnd() * 14 + st * 6; return { give, n: Math.max(1, Math.round((v * (0.88 + c.friend * 0.005)) / ITEMS[give].base)), want, m: Math.max(1, Math.round(v / ITEMS[want].base)), done: false }; });
  if (!c.ask || s.day > c.ask.until) { const id = pick(s, def.wants); const n = Math.max(2, Math.round((14 + st * 8 + rnd() * 8) / ITEMS[id].base)); const gift = pick(s, from); c.ask = { id, n, until: s.day + 5, gift, q: Math.max(1, Math.round((n * ITEMS[id].base * 1.5) / ITEMS[gift].base)) }; }
}
function leave(s, p) { const q = s.person(p.partner); if (q) q.partner = null; s.folk.splice(s.folk.indexOf(p), 1); s.byId.delete(p.id); }
/** Uma pessoa a mais, vinda de longe. */
function kin(s, c, text) { const a = dice(s)() * 6.28; const at = s.world.freeSpot(X(c) + Math.cos(a) * 480, Y(c) + Math.sin(a) * 420); const p = person(s, c, { age: 17 + dice(s)() * 14, ...at }); p.look.era = stageOf(c) + 1; const q = adults(s, c).find((x) => x !== p && !x.partner && x.sex !== p.sex && Math.abs(x.age - p.age) < 14); if (q) { q.partner = p.id; p.partner = q.id; } tell(s, c, text.replace("$", p.name)); return p; }
function dayOf(s, c) {
  const rnd = dice(s); const list = membersOf(s, c); const grown = list.filter((p) => p.age >= ADULT); const food = foodOf(c); const days = food / Math.max(1, list.length * 0.85); const total = s.folk.length;
  for (const id of Object.keys(c.stock)) if (ITEMS[id]?.food) take(c.stock, id, c.stock[id] * (ITEMS[id].spoil || 0) * (c.techs.includes("drying") ? 0.35 : 0.6)); for (const id of ["wood", "stone"]) c.stock[id] = Math.min(c.stock[id] || 0, 140);
  // Com oficinas de sobra, parte da manufatura vira madeira e pedra trazidas de longe.
  if (c.goods > 40) for (const [id, k] of [["wood", 0.5], ["stone", 0.7]]) { const n = Math.min((c.goods - 30) * 0.2, Math.max(0, 70 - (c.stock[id] || 0))); if (n > 0) { put(c.stock, id, n); c.goods -= n * k; } } c.goods = Math.min(c.goods, 400);
  if (grown.length < 2) kin(s, c, "$ se juntou a nós."); const pairs = grown.filter((p) => p.sex === "f" && p.age < 44 && p.partner && s.person(p.partner)); const room = beds(s, c) - list.length;
  if (list.length < CAP && total < LIMIT && days > 1.5 && (room > 0 || list.length < 5)) {
    if (pairs.length && rnd() < Math.min(0.3, pairs.length * 0.07)) { const m = pick(s, pairs); const f = s.person(m.partner); const b = person(s, c, { age: 0, parents: [m.id, f.id], x: m.x, y: m.y, look: { hair: rnd() < 0.5 ? m.look.hair : f.look.hair, skin: rnd() < 0.5 ? m.look.skin : f.look.skin, cloth: Math.floor(rnd() * 60), long: rnd() < 0.5 } }); b.look.era = stageOf(c) + 1; tell(s, c, `nasceu ${b.name}, de ${m.name} e ${f.name}.`); }
    if (room > 0 && rnd() < 0.09 + stageOf(c) * 0.035 + c.friend * 0.0006) kin(s, c, "$ chegou de longe e ficou.");
  }
  for (const p of list) { p.age += 1 / YEAR_DAYS; if (p.age >= ADULT) p.adult = true; const old = p.age - 62; if (p.health <= 0 || (old > 0 && rnd() < (old / 30) ** 2 * 0.05)) { tell(s, c, `${p.name} descansou aos ${Math.floor(p.age)} anos.`); leave(s, p); } else if (p.home == null || !s.building(p.home)) { const b = worksOf(s, c).find((x) => x.done && x.beds && s.folk.filter((q) => q.home === x.id).length < x.beds); p.home = b ? b.id : null; } }
  c.wit += (0.62 + grown.length * 0.075 + c.friend * 0.004) * (days < 0.5 ? 0.5 : 1); if (!c.trying && c.wit >= witCost(c)) c.trying = nextIdea(c)?.id || null;
  if (grown.length > 2 && rnd() < 0.06 + grown.length * 0.025 && !list.some((p) => p.trip || p.todo?.k === "visit")) { const you = s.building(s.hearth); const near = s.clans.filter((x) => x !== c && Math.hypot(x.c - c.c, x.r - c.r) < 150); const to = you && s.fires.includes(you) && Math.hypot(you.c - c.c, you.r - c.r) < 130 && rnd() < 0.3 + c.friend * 0.006 ? "you" : near.length ? pick(s, near).id : null; if (to) pick(s, grown).trip = to; }
  if (list.length >= 13 && s.t > c.kin && total < LIMIT - 6) { const def = COLONIES.find((q) => !s.clans.some((x) => x.id === q.id)); if (def) { c.kin = s.t + 24 * 30; const go = grown.filter((p) => p.age < 40).slice(-4); const at = [def.at[0] * TILE, def.at[1] * TILE]; for (const p of go) { idle(p); p.trip = null; p.x = at[0]; p.y = at[1]; p.look.clan = { sash: def.sash, feather: p.id % 3 ? null : def.feather }; p.family = def.of; } const made = foundClan(s, def, 0, c.techs, go); if (made) { made.met = c.met; made.friend = c.friend * 0.5; for (const p of go) p.look.era = stageOf(made) + 1; tell(s, c, `quatro dos nossos partiram e fundaram ${def.name}.`, true); } } }
  market(s, c); plan(s, c);
}

/* ---------- Relógio ---------- */
export function stepFolk(s, h, newDay) {
  if (!s.folk) return; const { hour } = s; const tick = Math.floor(s.t * 2) !== Math.floor((s.t - h) * 2);
  for (const b of s.outposts) if (b.fuel > 0) { b.fuel = Math.max(0, b.fuel - h); }
  if (tick) for (const c of s.clans) { const f = fireOf(s, c); if (f && f.fuel < 6) f.fuel += take(c.stock, "wood", 2) * (c.techs.includes("embers") ? 7 : 4.5); if (Math.floor(s.t * 2) % 6 === 0) plan(s, c); }
  if (newDay) { for (const c of [...s.clans]) dayOf(s, c); loners(s); }
  s.camps = s.outposts.filter((b) => b.fuel > 0);
  for (const p of [...s.folk]) {
    const c = p.clan ? clanOf(s, p) : null; p.food = Math.max(0, p.food - 2.2 * h * (p.age < ADULT ? 0.6 : 1)); p.moving = false; const bag = c ? c.stock : p.inv;
    if (tick) {
      if (p.food < 62) for (const id of Object.keys(bag)) { const k = ITEMS[id]?.food; if (!k) continue; while (p.food < 88 && have(bag, id) > 0.01) p.food = Math.min(100, p.food + take(bag, id, 1) * k * 53); if (p.food >= 88) break; }
      const cold = !p.asleep && (hour < DAWN || hour > DUSK) && climateAt(p.x, p.y, s.season) === 3; p.health = clamp(p.health + (p.food <= 0 ? -0.6 : p.food > 25 ? 0.5 : 0) - (cold ? 0.4 : 0), 0, 100);
    }
    const night = hour > DUSK + (p.id % 4) * 0.3 || hour < DAWN + (p.id % 3) * 0.3;
    if (night && p.todo?.k !== "carry") {
      if (p.asleep) { p.rest = Math.min(100, p.rest + 10 * h); continue; } if (p.todo && p.todo.k !== "visit") idle(p); const b = s.building(p.home); const away = p.todo?.k === "visit" || !c; p.tool = null; p.mode = "";
      if (away) { p.path = null; p.asleep = true; p.out = true; continue; } if (p.path) { walk(s, p, h); continue; } const [x, y, near] = b ? [(b.c + BUILDINGS[b.type].w / 2) * TILE, (b.r + BUILDINGS[b.type].h + 1) * TILE - 6, 1] : [X(c) + ((p.id % 5) - 2) * 34, Y(c) + 20 + (p.id % 2) * 26, 1]; const at = goTo(s, p, x, y, near); if (!at || !p.path) { p.asleep = true; p.out = !b; } continue;
    }
    if (p.asleep) { p.asleep = false; p.out = false; }
    p.rest = Math.max(0, p.rest - 2 * h); if (p.path) { const left = walk(s, p, h); if (left <= 0) continue; }
    if (p.chat > s.t) { p.mode = ""; continue; } if (!p.todo) { p.mode = ""; if (c) choose(s, p, c); else roam(s, p); } if (p.todo) act(s, p, c, h);
  }
}
/** Andarilhos: depois de um tempo, alguns encontram um povo e ficam. */
function loners(s) { for (const p of s.folk.filter((q) => !q.clan)) { p.age += 1 / YEAR_DAYS; if (s.day < 24 || p.guide || dice(s)() > 0.06) continue; const c = [...s.clans].sort((a, b) => far(p, X(a), Y(a)) - far(p, X(b), Y(b)))[0]; if (!c || membersOf(s, c).length >= CAP) continue; p.clan = c.id; p.family = clanDef[c.id].of; p.look = { ...p.look, clan: { sash: clanDef[c.id].sash, feather: null }, era: stageOf(c) + 1 }; idle(p); tell(s, c, `${p.name}, que andava só, ficou conosco.`); } }

/* ---------- Você e eles ---------- */
export function talkTo(s, p) {
  const c = clanOf(s, p); p.chat = s.t + 0.5; p.path = null; if (c && !c.met) { c.met = true; c.friend = Math.max(c.friend, 5); s.deed("clans", 1); s.log(`Você conheceu: ${c.name}.`, "folk"); s.emit("met", { c }); } if (p.talkedAt === s.day) return; p.talkedAt = s.day; if (c) c.friend = clamp(c.friend + 1.6, 0, 100); else p.bond = clamp((p.bond || 0) + 9, 0, 100);
}
export function befriend(s, p, v) { const c = clanOf(s, p); if (c) c.friend = clamp(c.friend + v, 0, 100); else p.bond = clamp((p.bond || 0) + v * 2.5, 0, 100); }
export const bondOf = (s, p) => clanOf(s, p)?.friend ?? p.bond ?? 0;
/** Deixa o povo dele e passa a morar em Eldor. */
export function adopt(s, p) { const c = clanOf(s, p); idle(p); for (const k of ["todo", "trip", "clan", "guide", "tool", "load", "bad", "chat", "out"]) delete p[k]; p.home = null; p.asleep = false; p.mode = ""; const q = s.person(p.partner); if (q) { q.partner = null; p.partner = null; } delete p.look.clan; delete p.look.era; p.family = p.family === "andarilho" ? "de longe" : p.family; Object.assign(p, { hyg: 70, fun: 60, cls: 0 }); if (!Object.keys(p.xp).length) p.xp = { [p.dream]: 24 }; s.folk.splice(s.folk.indexOf(p), 1); s.byId.delete(p.id); s.people.push(p); if (c) tell(s, c, `${p.name} foi viver em Eldor.`); }
export const packFolk = (list) => list.map((p) => { const { path, pi, moving, todo, bad, tool, load, busyAt, ...q } = p; return { ...q, trip: null, mode: "", asleep: false }; });
