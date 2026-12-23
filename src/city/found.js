import { createPerson, ADULT } from "../sim/People.js";
import { BUILDINGS } from "../data/buildings.js";
import { KIND } from "../data/companies.js";
import { TECHS } from "../data/techs.js";
import { ITEMS, ITEM_IDS } from "../data/items.js";
import { lay } from "../sim/Property.js";
import { TILE } from "../core/util.js";
import { homePlan, workPlan, STYLE_IDS } from "./Plan.js";
import { housingDaily, hobbyOf, styleOf } from "./Homes.js";
import { jobMarket } from "./Work.js";
import { classesDaily } from "./Classes.js";
import { doorOf } from "../sim/Agents.js";

/* FUNDAÇÃO — a cidade como o jogador a encontra: bairros, empresas com dono, famílias empregadas e lotes vazios. */
const HOMES = {
  poor: [["rustico", 0, 6], ["rustico", 0, 6], null, ["rustico", 0, 6], ["classico", 0, 4], ["rustico", 0, 6], null, ["classico", 0, 4], ["rustico", 0, 6], ["rustico", 0, 4], null],
  work: [["classico", 1, 4], ["colorido", 1, 4], ["rustico", 1, 4], null], mid: [["colorido", 2, 4], ["classico", 2, 4], null, ["moderno", 2, 4], ["rustico", 2, 4], null], rich: [["moderno", 4, 4], null, ["classico", 4, 4], null]
};
const SHOP = ["grocery", "bakery", "snackbar", "clothing", "grocery", "restaurant", "furniture", "pharmacy", null, "gifts", null, null];
const IND = ["metal", "wood", "ceramic", null, "textile", null, "chem", "tech", null, null];

export function foundCity(s, { name = "Kael", sex = "m" } = {}) {
  s.era = 6; s.eraAt = [0, 0, 0, 0, 0, 0]; s.techs = new Set(TECHS.map((t) => t.id).filter((t) => !["telecom", "automation"].includes(t))); s.gov.cash = 4000; s.gov.tax = 0.1; s.t = 7;
  for (const id of ITEM_IDS) { const it = ITEMS[id]; s.market.demand[id] = it.food ? 10 : Math.max(0.6, 24 / it.base); s.market.stock[id] = ["snack", "dish", "meal"].includes(id) ? 0 : s.market.target(id); }
  const { st } = s.world; const turn = {}; const owners = [];
  const add = (type, c, r, x) => { const d = BUILDINGS[type]; const b = { id: s.nextId++, type, c, r, owner: "town", done: true, need: null, work: 0, stock: {}, till: 0, workers: [], builders: [], recipe: null, wage: s.wageAvg, since: 0, builtAt: 0, ...(d.lot ? { lot: true, roof: 1, furn: [], rooms: [], beds: 0, store: 40 } : {}), ...x }; s.buildings.push(b); s.world.place(b); return b; };
  const build = (b, made) => { if (!made) return; for (const q of made.plan.pieces(b)) lay(s, b, q); b.roof = made.roof; };
  for (const q of s.world.lots) {
    const b = add(q.w > 14 ? "plotL" : q.w > 9 ? "plotM" : "plotS", q.c, q.r, { w: q.w, h: q.h, zone: q.zone }); const n = (turn[q.zone] = (turn[q.zone] ?? -1) + 1); const cost = s.zoneLand(b); b.land = Math.round(cost);
    if (HOMES[q.zone]) { const h = HOMES[q.zone][n]; if (h) build(b, homePlan(b, { style: h[0], tier: h[1], beds: h[2], rnd: s.rnd, full: true, hobby: ["tv", "leitura", "jogos", "musica"][n % 4] })); } else if (q.zone === "pub") { b.pub = ["hall", "school", "clinic"][n]; build(b, workPlan(b, { tier: 2, rnd: s.rnd, list: { hall: [["counter", 2, "front"], ["deskM", 2, "back"], ["plant", 2, "side"]], school: [["deskM", 1, "back"], ["books", 2, "back"], ["table", 2, "mid"], ["chair", 4, "mid"]], clinic: [["bed1", 3, "back"], ["deskM", 1, "front"], ["counter", 1, "front"], ["plant", 1, "side"]] }[b.pub] })); } else { b.use = true; const kind = (q.zone === "shop" ? SHOP : IND)[n]; if (kind) { build(b, workPlan(b, { ...KIND(kind), rnd: s.rnd })); owners.push([b, kind]); } }
    st.rebuild(b);
  }
  for (const [type, c, r] of s.world.yards) { const b = add(type, c, r, {}); if (BUILDINGS[type].jobs) b.till = 200; b.price = 800; }
  // Famílias: donos nas casas boas, trabalhadores nas demais.
  const near = (b) => { const [x, y] = doorOf(b); return { x, y }; }; const folk = (b, o) => s.newcomer({ ...near(b), home: b.id, ...o }); const u = s.unit;
  for (const b of s.buildings.filter((x) => x.beds && x.lot && !x.pub && !x.use)) {
    const rank = { poor: 0, work: 1, mid: 2, rich: 3 }[b.zone]; const cash = [3, 12, 45, 260][rank] * u; let left = b.beds; const fam = s.rnd; let n = 0;
    while (left > (rank ? 0 : 1) && n++ < 3) {
      const a = folk(b, { sex: "f", age: 22 + fam() * 24, money: cash * (0.6 + fam() * 0.8), cls: rank + 1 }); left--; const name2 = a.family; if (left < 1) break; if (rank === 0 && fam() < 0.45) continue;
      const m = folk(b, { family: name2, sex: "m", age: a.age + fam() * 4, money: cash * (0.6 + fam() * 0.8), cls: rank + 1, partner: a.id }); a.partner = m.id; a.rel[m.id] = m.rel[a.id] = 75; left--;
      if (left > 0 && fam() < 0.75) { const kid = createPerson(s, { age: 3 + fam() * 9, family: name2, parents: [a.id, m.id], guardian: a.id, home: b.id, money: 0, hyg: 70, fun: 70, cls: rank + 1, ...near(b) }); s.people.push(kid); left--; }
      if (rank) break;
    }
    const boss = s.people.find((p) => p.home === b.id && p.age >= ADULT); if (rank && boss) { b.owner = boss.id; b.rentOut = false; }
  }
  // Empresas: os mais ricos têm várias; a classe média, uma.
  const heads = s.adults().filter((p) => p.cls >= 3).sort((a, b) => b.money - a.money); owners.forEach(([b, kind], i) => { const p = heads[i < 6 ? i % 2 : 2 + ((i - 6) % Math.max(1, heads.length - 2))]; b.owner = p?.id ?? "town"; b.till = 22 * u; for (const id of KIND(kind).items || []) if (!["snack", "dish"].includes(id)) b.stock[id] = Math.min(40, 60 / ITEMS[id].base + 2); s.startBiz(b, kind, null); });
  for (const b of s.buildings) if (["mine", "forestry"].includes(b.type) && heads[b.id % 2]) b.owner = heads[b.id % 2].id;
  s.people.forEach((p) => { p.inv.bread = 3; });
  const you = createPerson(s, { you: true, name, sex, family: "de Eldor", age: 18, trait: "engenhoso", dream: "comerciante", xp: {}, money: 0, inv: {}, cls: 0, adult: true, look: { hair: "#59402f", skin: "#e0b184", cloth: 0, long: sex === "f" }, food: 70, rest: 75, hyg: 60, fun: 50, ...s.arrival() });
  s.people.push(you); s.youId = you.id;
  s.events = []; housingDaily(s); for (let i = 0; i < 3; i++) jobMarket(s); classesDaily(s); s.moves = { up: 0, down: 0 }; s.morning(); s.events = [];
  s.log("Um ônibus para na entrada de Eldor. Você desce sem dinheiro, sem casa e sem conhecer ninguém.", "era");
}
export { STYLE_IDS, hobbyOf, styleOf, TILE };
