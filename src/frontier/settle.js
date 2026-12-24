import { TILE, clamp } from "../core/util.js";
import { BUILDINGS, sizeOf } from "../data/buildings.js";
import { GATHER } from "../data/recipes.js";
import { ITEMS, FOODS } from "../data/items.js";
import { OBJECTS } from "../data/objects.js";
import { ZONES } from "../data/zones.js";
import { have, put, total } from "../sim/bag.js";
import { bestTool, productivity } from "../sim/Labor.js";
import { createPerson, eat, remove, ADULT } from "../sim/People.js";
import { startSite, finish } from "../sim/Growth.js";
import { goTo } from "../sim/Agents.js";
import { openings } from "../city/Work.js";
import { allBags, foodStock, ration } from "./stores.js";
import { dig, setTask } from "./tasks.js";
import { buildOwn } from "./homestead.js";

/*
 * POVOAMENTO — a fumaça atrai gente. Primeiro um viajante que fica por comida e cama; depois quem quer salário;
 * por fim, famílias que compram lotes, erguem casas e abrem negócios por conta própria. O povoado cresce ao redor do seu fogo.
 */
export const wageAsk = (s, p) => s.unit * (0.42 + 0.07 * Math.max(0, ...Object.values(p.xp).map((x) => Math.floor(Math.sqrt(x / 11)))));
export const isTeam = (p, you) => p.boss === you.id;
/** Lugares seus com cama livre para mais alguém. */
export const freeBeds = (s, owner) => s.buildings.filter((b) => b.owner === owner && b.beds && !b.rentOut && s.vacancy(b) > 0);

/** De quem é a mesa em que esta pessoa come: do patrão, ou de quem joga, se for da família. */
export function tableOf(s, p) { if (p.boss != null) return p.boss; for (const id of [p.partner, p.guardian]) { const q = s.person(id); if (q?.you) return q.id; if (q?.boss != null) return q.boss; } return null; }
export function provide(s, p) {
  if (p.food > 58) return; const t = tableOf(s, p); if (t == null) return; if (total(p.inv) < 1 || !eat(s, p)) { const q = ration(allBags(s, t)); if (q) { put(p.inv, q[0], q[1]); eat(s, p); } } p.fedAt = p.food > 30 ? s.t : p.fedAt ?? s.t;
}

export function arrivals(s) {
  const you = s.people.find((p) => p.you && !p.away); const lit = s.fires?.some((b) => b.fuel > 0);
  for (const p of [...s.people]) if (p.guest && s.t >= p.guest) { s.log(`${p.name} agradeceu o fogo e seguiu caminho.`, "people"); remove(s, p); }
  if (!you || !lit || s.day < 4 || s.people.some((p) => p.guest) || s.people.length > 90) return; const team = s.people.filter((p) => p.boss != null).length;
  // Boa fama, comida e cama livre trazem gente; equipe grande demora mais a crescer.
  const hope = 0.16 + (freeBeds(s, you.id).length ? 0.16 : 0) + clamp(foodStock(s, you.id) / 40, 0, 0.14) + clamp((s.avgJoy - 45) / 200, -0.1, 0.12) - team * 0.012; if (s.rnd() > Math.max(0.05, hope)) return;
  const at = s.arrival(); const p = createPerson(s, { age: 17 + s.rnd() * 26, money: Math.round(s.rnd() * 8), hyg: 50, fun: 50, cls: 0, adult: true, ...at }); p.xp = { [p.dream]: 6 + s.rnd() * (30 + s.day) }; p.inv.berry = 4; p.guest = s.t + 52; s.people.push(p);
  s.log(`${p.name} viu a fumaça e pediu para se aquecer. Fale com ${p.sex === "f" ? "ela" : "ele"} antes que siga viagem.`, "people"); s.emit("guest", { p });
}
/** Contas do fim do dia com quem trabalha para você. */
export function payTeam(s) {
  for (const p of [...s.people]) {
    if (p.boss == null) continue; const o = s.person(p.boss); if (!o) { p.boss = null; p.task = null; continue; }
    if (p.deal === "wage") { const q = Math.min(p.pay, Math.max(0, o.money)); o.money -= q; p.money += q; p.earned += q; if (q) s.finance("Diárias da equipe", -q, o); p.unpaid = q < p.pay * 0.7 ? (p.unpaid || 0) + 1 : 0; if (p.unpaid) { p.joy -= 8; if (o.you) s.emit("note", { p: o, text: `Faltou dinheiro para a diária de ${p.name}.` }); } }
    if (p.task && !p.why) o.xp.administrador = (o.xp.administrador || 0) + 0.9; // Organizar gente também se aprende fazendo.
    const starving = p.food < 12; p.hungryDays = starving ? (p.hungryDays || 0) + 1 : 0;
    if ((p.unpaid || 0) >= 2 || p.hungryDays >= 2 || p.joy < 12) { s.log(`${p.name} foi embora: ${p.unpaid >= 2 ? "ficou sem receber" : p.hungryDays >= 2 ? "passou fome aqui" : "estava infeliz"}.`, "bad"); quitTeam(s, p); if (!s.settled) remove(s, p); continue; }
    // Quem aprende salário não quer mais trabalhar só por comida.
    if (p.deal === "keep" && s.techs.has("currency") && s.day - (p.since || 0) > 5) { p.deal = "wage"; p.pay = Math.round(wageAsk(s, p) * 10) / 10; if (o.you) s.emit("note", { p: o, text: `${p.name} agora pede diária: ${p.pay} moedas, pagas às 20h.` }); }
    if (p.home == null) { const b = freeBeds(s, p.boss)[0]; if (b) p.home = b.id; }
  }
}
export function joinTeam(s, p, boss) { delete p.guest; p.boss = boss.id; p.since = s.day; p.job = null; p.unpaid = 0; p.hungryDays = 0; const wage = s.techs.has("currency"); p.deal = wage ? "wage" : "keep"; p.pay = wage ? Math.round(wageAsk(s, p) * 10) / 10 : 0; const b = freeBeds(s, boss.id)[0]; if (b && p.home == null) p.home = b.id; }
export function quitTeam(s, p) { setTask(s, p, null); p.boss = null; p.deal = null; p.pay = 0; p.unpaid = 0; p.home = s.building(p.home)?.owner === p.id ? p.home : null; }

/* ---------- Moradores por conta própria ---------- */
/** Mantém alguns lotes livres por perto; o povoado abre espaço conforme cresce. */
export function openLots(s) {
  if (!s.settled) return; const pop = s.people.length; const want = { poor: 2, work: 2, mid: pop > 14 ? 2 : 0, rich: pop > 28 ? 1 : 0, shop: pop > 7 ? 2 : 1, ind: pop > 11 ? 2 : 1 };
  for (const [zone, n] of Object.entries(want)) { const free = s.buildings.filter((b) => b.zone === zone && b.owner === "town" && !b.area && !b.site && !b.biz).length; if (free >= n) continue; const z = ZONES[zone]; const at = findLot(s, z); if (!at) continue; const b = startSite(s, z.plot, at.c, at.r, "town"); b.zone = zone; b.use = zone === "shop" || zone === "ind"; b.need = {}; s.quiet = true; finish(s, b); s.quiet = false; s.world.st.rebuild(b); return; }
}
function findLot(s, z) {
  const w = s.world; const d = BUILDINGS[z.plot]; const { center: o } = w; const a0 = s.rnd() * 6.28;
  const mine = s.buildings.filter((b) => s.person(b.owner)?.you && (b.lot || BUILDINGS[b.type].gen)); const near = (c, r) => mine.some((b) => { const q = sizeOf(b); return c < b.c + q.w + 7 && c + d.w > b.c - 7 && r < b.r + q.h + 6 && r + d.h > b.r - 6; }); // Ninguém cerca as oficinas de quem fundou o lugar.
  const far = z.to + Math.min(44, s.buildings.length * 0.9); // A vila se espalha à medida que enche.
  for (let rad = z.from; rad < far; rad += 1.5) for (let i = 0; i < 14; i++) { const a = a0 + (i / 14) * 6.283; const c = Math.round(o.c + Math.cos(a) * rad - d.w / 2); const r = Math.round(o.r + Math.sin(a) * rad * 0.85 - d.h / 2); if (w.canPlace(z.plot, c, r) && !near(c, r) && w.finder.find(o.c, o.r + 2, c + (d.w >> 1), r + d.h, 1)) return { c, r }; } return null;
}
export function migrate(s) {
  if (!s.settled) return; const free = s.buildings.filter((b) => ["poor", "work"].includes(b.zone) && b.owner === "town" && !b.site && !s.people.some((p) => p.home === b.id)).length; const jobs = s.workplaces().reduce((n, b) => n + openings(s, b), 0); const loose = s.adults().filter((p) => !p.you && p.boss == null).length;
  if (s.people.length < 90 && free && s.rnd() < clamp(0.14 + jobs * 0.03 + (s.avgJoy - 45) / 140 - loose * 0.004, 0.02, 0.5)) { const p = s.newcomer({ money: s.unit * (2 + s.rnd() * 5) }); p.inv = { berry: 8 }; s.log(`${p.name} ${p.family} chegou para tentar a vida em Eldor.`, "people"); }
  for (const p of s.adults()) if (!p.you && p.boss == null && !p.guest && !p.partner && (p.joy < 14 || ((p.idleDays || 0) > 26 && p.money < 1.5 * s.unit && !s.buildings.some((b) => b.owner === p.id && b.lot))) && s.rnd() < 0.12) { s.log(`${p.name} deixou o povoado.`, "bad"); s.estate(p); remove(s, p); }
  // Sem teto e com chão livre: em poucos dias ergue o próprio abrigo.
  for (const p of s.adults()) { if (p.you || p.boss != null || p.guest || p.home != null || s.rnd() > 0.4) continue; const at = findLot(s, { ...ZONES.poor, plot: "shelter" }); if (!at) return; const b = startSite(s, "shelter", at.c, at.r, p.id); b.need = {}; s.quiet = true; finish(s, b); s.quiet = false; b.rentOut = false; p.home = b.id; s.log(`${p.name} ergueu um abrigo.`, "build"); return; }
  for (const b of [...s.buildings]) if (b.type === "shelter" && b.done && !s.person(b.owner)?.you && !s.people.some((p) => p.home === b.id) && s.day - Math.floor((b.builtAt || 0) / 24) > 3) s.tearDown(b);
}
export const larderOf = (p) => FOODS.reduce((n, id) => n + have(p.inv, id) * ITEMS[id].food, 0);
/** O que matar a fome mais depressa nesta estação, com o que a pessoa tem nas mãos. */
export function wildFood(s, p) {
  const tool = ITEMS[bestTool(p)]?.tool || 0; let best = "berry"; let bv = 0;
  for (const id of ["berry", "fish", "meat"]) { const g = GATHER[id]; const o = OBJECTS[g.node]; if ((o.tech && !s.techs.has(o.tech)) || (o.tool && !tool) || (o.need || 0) > tool) continue; const v = g.rate * (g.season?.[s.season] ?? 1) * ITEMS[id].food * (0.5 + s.rnd()); if (v > bv) { bv = v; best = id; } } return best; // O sorteio faz variar quando um lugar se esgota.
}
/** Sem emprego: vai à natureza e vende o que traz no posto de troca. */
export function forage(s, p, h) {
  if (p.food > 40 && s.t >= (p.scour || 0) && buildOwn(s, p, h)) return;
  if (total(p.inv) > 22) { const [x, y] = s.marketSpot(p); if (p.sellGo) { p.sellGo = false; for (const id of Object.keys(p.inv)) { if (ITEMS[id].tool || ITEMS[id].cat === "equip") continue; const keep = ITEMS[id].food ? 3 / ITEMS[id].food : 0; const n = have(p.inv, id) - keep; if (n > 0) { const v = s.market.sell(p.inv, id, n); p.money += v; p.earned += v; if (have(p.inv, id) > keep + 6) put(p.inv, id, -(have(p.inv, id) - keep - 6)); } } p.spotAt = null; } else { p.sellGo = true; p.spotAt = null; goTo(s, p, x, y, 1); } return; }
  const tool = ITEMS[bestTool(p)]?.tool || 0; if (larderOf(p) < 2 && !ITEMS[p.pick?.id]?.food) { p.pick = { d: s.day, id: wildFood(s, p) }; p.node = null; } if (!p.pick || p.pick.d !== s.day) { let best = "berry"; let bv = 0; for (const [id, g] of Object.entries(GATHER)) { const o = OBJECTS[g.node]; if ((o.tech && !s.techs.has(o.tech)) || (o.tool && !tool) || (o.need || 0) > tool) continue; const v = g.rate * (g.season?.[s.season] ?? 1) * s.market.bid(id) * (0.6 + s.rnd() * 0.8); if (v > bv) { bv = v; best = id; } } p.pick = { d: s.day, id: best }; p.node = null; }
  if (dig(s, p, h, p.pick.id, tool, productivity(s, p, GATHER[p.pick.id].prof)) === false) p.pick = null;
}
export { ADULT, TILE };
