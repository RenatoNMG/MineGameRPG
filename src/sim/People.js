import { NAMES, FAMILIES, TRAITS, HAIR, SKIN } from "../data/people.js";
import { PROF_IDS, levelOf } from "../data/professions.js";
import { ITEMS, FOODS, WANTS, TOOLS } from "../data/items.js";
import { BUILDINGS, housingOf } from "../data/buildings.js";
import { needs, needsMood } from "./Needs.js";
import { clamp } from "../core/util.js";
import { YEAR_DAYS } from "./time.js";
import { have, put, take } from "./bag.js";
import { bestTool, leaveJob } from "./Labor.js";

/* PESSOAS — identidade, necessidades, compras, laços, famílias, nascimento e morte. O jogador é uma delas. */
export const ADULT = 14;
export const MAX_POP = 96;
const TREATS = ["meal", "bread", "egg", "milk"];
const pickR = (s, list) => list[Math.floor(s.rnd() * list.length)];

export function createPerson(s, o = {}) {
  const sex = o.sex || (s.rnd() < 0.5 ? "f" : "m");
  const used = new Set(s.people.map((p) => p.name));
  const names = NAMES[sex].filter((n) => !used.has(n));
  const p = {
    id: s.nextId++, sex, name: names.length ? pickR(s, names) : pickR(s, NAMES[sex]), family: pickR(s, FAMILIES), age: 18 + s.rnd() * 20,
    trait: pickR(s, Object.keys(TRAITS)), dream: pickR(s, PROF_IDS), prof: "coletor", xp: {}, look: { hair: pickR(s, HAIR), skin: pickR(s, SKIN), cloth: Math.floor(s.rnd() * 60), long: sex === "f" ? s.rnd() < 0.8 : s.rnd() < 0.15 },
    money: 14, inv: {}, food: 85, rest: 90, health: 100, joy: 55, sick: 0, rep: 0, rel: {}, partner: null, parents: [], home: null, job: null, owed: 0, earned: 0, income: 0, wants: {}, mode: "", path: null, bornAt: s.t,
    x: 0, y: 0, dir: "down", ...(o.you ? { bank: { deposit: 0, loan: 0 }, ledger: [], ledgerToday: {}, hyg: 80, fun: 70 } : {}), ...o
  };
  if (!o.xp && p.age >= ADULT) p.xp[p.dream] = 12 + s.rnd() * 60;
  return p;
}

/* ---------- Corpo ---------- */
export function eat(s, p) {
  const list = FOODS.filter((id) => have(p.inv, id) > 0.01).sort((a, b) => ITEMS[b].spoil - ITEMS[a].spoil);
  const kinds = new Set();
  for (const id of list) {
    while (p.food < 94 && have(p.inv, id) > 0.01) { const q = take(p.inv, id, 1); p.food = Math.min(100, p.food + q * ITEMS[id].food * 53); kinds.add(id); }
  }
  if (kinds.size) p.meals = clamp((p.meals || 0) * 0.7 + kinds.size * 0.9 + (kinds.has("meal") || kinds.has("bread") ? 1 : 0), 0, 5);
  return kinds.size > 0;
}

/** Acordado, parado, perde-se 2 de energia por hora; o esforço (golpes, corrida, turnos) cobra à parte. */
export function body(s, p, h, asleep) {
  p.food = Math.max(0, p.food - 2.2 * h * (p.age < ADULT ? 0.6 : 1));
  const housed = p.home != null;
  p.rest = clamp(p.rest + (asleep ? p.restRate || (housed ? 14 : 10) : -2) * h, 0, 100);
  needs(p, h, asleep);
  const winter = s.season === 3;
  const cold = winter && !p.warm && !(p.wants.clothes > s.t) && (s.hour < 7 || s.hour > 19);
  p.cold = cold;
  let d = 0;
  if (p.food <= 0) d -= 1.5; else if (p.food > 25 && p.rest > 10) d += p.sick ? 0.15 : 0.9;
  if (p.rest <= 0) d -= 0.6;
  if (cold) d -= housed ? 0.35 : 0.9;
  if (p.sick) { d -= 0.55 * (1 - s.healthcare()); p.sick = Math.max(0, p.sick - h); }
  p.health = clamp(p.health + d * h, 0, 100);
}

/* ---------- Compras do fim da tarde ---------- */
export function shop(s, p) {
  const m = s.market;
  const thrift = TRAITS[p.trait]?.thrift || 1;
  const kids = s.people.filter((k) => k.age < ADULT && k.guardian === p.id);
  // Vende o que coletou, guardando comida para a família.
  const mouths = 1 + kids.length * 0.6;
  let rations = 0;
  for (const id of FOODS) rations += have(p.inv, id) * ITEMS[id].food;
  for (const id of Object.keys(p.inv)) {
    const it = ITEMS[id];
    if (it.tool || it.cat === "good") continue;
    let keep = 0;
    if (it.food) { const spare = Math.max(0, rations - mouths * 1.6); keep = Math.max(0, p.inv[id] - spare / it.food); rations -= Math.max(0, p.inv[id] - keep) * it.food; }
    if (id === "wood") keep = s.season >= 2 ? 1.5 : 0;
    // Ninguém entrega por uma ninharia: abaixo disso guarda e, com a mochila cheia, muda de ofício.
    if (!it.food && p.money > 4 * m.level && m.price(id) < it.base * m.level * 0.6) { if (p.inv[id] > 25) { p.decideAt = 0; put(p.inv, id, -(p.inv[id] - 25)); } continue; }
    const got = m.sell(p.inv, id, Math.max(0, have(p.inv, id) - keep));
    p.money += got; p.earned += got;
  }
  // Quem tem folga no bolso procura comida pronta e variada; se não acha, a procura fica registrada e atrai produtores.
  if (p.money > 14 * m.level) {
    const treats = TREATS.filter((id) => s.canMake(id));
    const id = treats[(p.id + s.day) % treats.length];
    if (id && have(p.inv, id) < 1) {
      if (have(m.stock, id) < 0.3) m.want(id, 0.8);
      else if (m.ask(id) < p.money * 0.08) { const { got, cost } = m.buy(p.inv, id, 1, p.money * 0.08); p.money -= cost; rations += got * ITEMS[id].food; }
    }
  }
  // Ração: a mais barata, com alguma variedade.
  for (let i = 0; i < 6 && rations < mouths * 1.9; i++) {
    let best = null; let bv = Infinity;
    for (const id of FOODS) {
      if (have(m.stock, id) < 0.3) continue;
      const v = (m.ask(id) / ITEMS[id].food) * (id === p.ate ? 1.25 : 1) * (id === "grain" ? 1.3 : 1);
      if (v < bv) { bv = v; best = id; }
    }
    if (!best) { m.want("berry", 2); m.want("fish", 1); m.want("meat", 1); if (s.techs.has("mill")) m.want("bread", 2); break; }
    p.ate = best;
    const need = Math.min(mouths * 1.9 - rations, mouths * 0.8) / ITEMS[best].food;
    const { got, cost } = m.buy(p.inv, best, need, p.money * 0.9);
    p.money -= cost; rations += got * ITEMS[best].food;
    if (got < 0.05) break;
  }
  if (p.sick || p.health < 50) buyOne(s, p, "medicine", 0.7, (id) => { take(p.inv, id, 1); p.health = Math.min(100, p.health + ITEMS[id].heal); p.sick = 0; });
  // Ferramenta: a melhor que couber no bolso.
  const now = bestTool(p);
  if (!now || have(p.inv, now) < 0.15) {
    for (const id of TOOLS) {
      if (!s.canMake(id)) continue;
      const cost = m.ask(id);
      if (cost > p.money * 0.55) continue;
      if (have(m.stock, id) >= 1) { const r = m.buy(p.inv, id, 1, p.money); p.money -= r.cost; break; }
      m.want(id, 0.6);
    }
  }
  // Bens que trazem conforto, em ordem de alegria por moeda.
  const spare = p.money - 18 * m.level * thrift;
  if (spare > 0) for (const id of WANTS) {
    const w = ITEMS[id].want;
    if (p.wants[w.slot] > s.t || !s.canMake(id) || (w.rich && p.money < 160 * m.level)) continue;
    if (m.ask(id) > (spare / thrift) * 0.6) continue;
    buyOne(s, p, id, 0.6, () => { take(p.inv, id, 1); p.wants[w.slot] = s.t + w.days * 24; p.joys = { ...p.joys, [w.slot]: w.joy }; });
  }
}
function buyOne(s, p, id, share, use) {
  if (!s.canMake(id)) return;
  const m = s.market;
  if (have(m.stock, id) < 1) { m.want(id, 0.35); return; }
  if (m.ask(id) > p.money * share) return;
  const r = m.buy(p.inv, id, 1, p.money); p.money -= r.cost;
  if (r.got > 0.98) use(id);
}

/** Aquecimento do inverno: cada casa queima lenha comprada pelos moradores. */
export function heating(s) {
  for (const b of s.buildings) {
    if (!b.done || !housingOf(b)) continue;
    const folk = s.people.filter((p) => p.home === b.id);
    if (!folk.length) continue;
    let need = (s.season === 3 ? 0.7 : 0.1) + folk.length * (s.season === 3 ? 0.25 : 0.1); // Cozinhar também gasta lenha.
    for (const p of folk) { if (need <= 0) break; if (!p.you) need -= take(p.inv, "wood", need); }
    for (const p of folk) { if (need <= 0.01) break; if (p.you) continue; const r = s.market.buy({}, "wood", need, p.money * 0.4); p.money -= r.cost; need -= r.got; }
    for (const p of folk) if (need > 0.01 && p.you) need -= take(p.inv, "wood", need);
    for (const p of folk) p.warm = s.season !== 3 || need <= 0.05;
  }
}

/* ---------- Alegria e laços ---------- */
export function mood(s, p) {
  const home = s.building(p.home);
  let j = 36 - (s.era - 1) * 5 /* cada era traz expectativas maiores */ + (p.food > 40 ? 9 : p.food < 15 ? -22 : 0) + (p.meals || 0) * 2.4 + (home ? 7 + (home.lot ? Math.min(18, home.comfort * 1.6) : BUILDINGS[home.type].comfort || 0) : -6) + needsMood(p);
  for (const [slot, v] of Object.entries(p.joys || {})) if (p.wants[slot] > s.t) j += v * 0.8;
  j += Math.min(12, Object.values(p.rel).filter((v) => v > 40).length * 3) + (p.partner ? 5 : 0);
  j += Math.min(9, s.count("plaza") * 6);
  j -= p.sick ? 12 : 0; j -= p.cold ? 10 : 0; j -= s.gov.tax * 90; j -= (p.unhappy || 0) * 5;
  p.joy += (clamp(j, 0, 100) - p.joy) * 0.25;
}

export function socialize(s, p, near) {
  if (!near.length) return;
  const q = pickR(s, near);
  const k = 2.2 * (TRAITS[p.trait]?.social || 1);
  bond(s, p, q, k + s.rnd() * 2 - 0.6);
}
export function bond(s, p, q, n) {
  p.rel[q.id] = clamp((p.rel[q.id] || 0) + n, -50, 100);
  q.rel[p.id] = clamp((q.rel[p.id] || 0) + n * 0.8, -50, 100);
  if (p.you || q.you || p.partner || q.partner || p.sex === q.sex || p.rel[q.id] < 55 || Math.abs(p.age - q.age) > 14 || p.age < 17 || q.age < 17 || kin(p, q)) return;
  marry(s, p, q);
}
export const kin = (p, q) => p.parents.includes(q.id) || q.parents.includes(p.id) || p.parents.some((x) => q.parents.includes(x));
export function marry(s, p, q) {
  p.partner = q.id; q.partner = p.id;
  if (q.home != null && p.home == null) p.home = q.home; else if (p.home != null && s.vacancy(s.building(p.home)) > 0) q.home = p.home;
  s.log(`${p.name} e ${q.name} formaram uma família.`, "family");
  s.emit("love", { p, q });
}

/* ---------- Ciclo da vida ---------- */
export function lifeDaily(s) {
  const care = s.healthcare();
  for (const p of [...s.people]) {
    p.age += 1 / YEAR_DAYS;
    p.income = p.income * 0.75 + p.earned * 0.25; p.earned = 0;
    for (const id of FOODS) if (p.inv[id]) put(p.inv, id, -p.inv[id] * (ITEMS[id].spoil || 0) * s.spoilage() * (p.you ? 0.6 : 0.8));
    if (!p.sick && s.rnd() < 0.012 * (TRAITS[p.trait]?.tough || 1) * (1 - care) * (p.health < 50 ? 3 : 1) * (p.hyg < 20 ? 2.5 : 1)) { p.sick = 60; if (p.you) s.emit("sick", { p }); }
    mood(s, p);
    const old = Math.max(0, p.age - 56 - care * 10);
    const dies = p.health <= 0 || (old > 0 && s.rnd() < (old / 30) ** 2 * 0.045);
    if (dies) { die(s, p, p.health <= 0 ? (p.food <= 0 ? "de fome" : p.sick ? "de doença" : "de frio") : "de velhice"); continue; }
    if (p.age >= ADULT && !p.adult) { p.adult = true; p.guardian = null; if (p.bornAt > 0) s.log(`${p.name} ${p.family} chegou à idade de trabalhar.`, "family"); }
    // Convivência se desfaz devagar.
    for (const k of Object.keys(p.rel)) { p.rel[k] *= 0.996; if (Math.abs(p.rel[k]) < 1 || !s.person(+k)) delete p.rel[k]; }
  }
  births(s);
  migration(s);
}

export function births(s) {
  for (const p of s.people) {
    const q = s.person(p.partner);
    if (!q || p.id > q.id || s.people.length >= MAX_POP) continue;
    const mother = p.sex === "f" ? p : q;
    const kids = s.people.filter((k) => k.parents.includes(p.id)).length;
    if (mother.age > 44 || kids >= 4 || p.food < 35 || q.food < 35) continue;
    const home = s.building(p.home);
    const room = home && s.vacancy(home) > 0 ? 1 : 0.35;
    if (s.rnd() > 0.05 * room * clamp(p.joy / 55, 0.3, 1.4)) continue;
    const baby = createPerson(s, { age: 0, family: p.family, parents: [p.id, q.id], guardian: mother.you ? q.id : mother.id, home: p.home, money: 0, x: mother.x, y: mother.y, look: { hair: s.rnd() < 0.5 ? p.look.hair : q.look.hair, skin: s.rnd() < 0.5 ? p.look.skin : q.look.skin, cloth: Math.floor(s.rnd() * 60), long: s.rnd() < 0.5 } });
    s.people.push(baby);
    s.log(p.you || q.you ? `Nasceu ${baby.name}, de quem você cuida com ${p.you ? q.name : p.name}!` : `Nasceu ${baby.name}, da família ${p.family}.`, "family");
    s.emit("birth", { p: baby });
  }
}

function migration(s) {
  const adults = s.people.filter((p) => p.age >= ADULT);
  const joy = s.avgJoy;
  const beds = s.capacity() - s.people.length;
  const fed = s.people.filter((p) => p.food > 30).length / Math.max(1, s.people.length);
  const hope = clamp((joy - 38) / 30, 0, 1) * fed * (beds > 0 ? 1 : 0.1) * (s.count("market") ? 1.4 : 1);
  if (s.people.length < MAX_POP && (s.rnd() < hope * 0.2 || s.people.length < 7)) {
    const n = s.people.length < 7 ? 2 : 1 + Math.floor(s.rnd() * 2);
    const family = pickR(s, FAMILIES);
    const list = [];
    for (let i = 0; i < n; i++) { const p = createPerson(s, { family, sex: i ? "m" : "f", age: 17 + s.rnd() * 14, money: 16 * s.market.level, ...s.arrival() }); p.inv.berry = 6; s.people.push(p); list.push(p); }
    if (n === 2) { list[0].partner = list[1].id; list[1].partner = list[0].id; list[0].rel[list[1].id] = list[1].rel[list[0].id] = 70; }
    s.log(n === 2 ? `${list[0].name} e ${list[1].name} chegaram para viver aqui.` : `${list[0].name} chegou para viver aqui.`, "people");
  }
  for (const p of adults) if (!p.you && p.joy < 17 && !p.partner && s.people.length > 7 && s.rnd() < 0.06) { s.log(`${p.name} foi embora em busca de vida melhor.`, "bad"); remove(s, p); }
}

export function die(s, p, cause) {
  if (p.you) { s.emit("youDied", { p, cause }); return; }
  s.estate?.(p);
  s.deaths[cause] = (s.deaths[cause] || 0) + 1;
  (s.obits ||= []).push([s.day, cause, Math.floor(p.age), Math.round(p.money), p.guardian ?? "-", p.job?.item || p.job?.b || "-"]);
  s.log(`${p.name} ${p.family} morreu ${cause}, aos ${Math.floor(p.age)} anos.`, cause === "de velhice" ? "people" : "bad");
  // Herança: companheiro, filhos ou, sem família, a comunidade.
  const heirs = [s.person(p.partner), ...s.people.filter((k) => k.parents.includes(p.id))].filter(Boolean);
  if (heirs.length) for (const h of heirs) h.money += p.money / heirs.length; else s.gov.collect(p.money);
  for (const b of s.buildings) if (b.owner === p.id) b.owner = heirs[0]?.id ?? "town";
  remove(s, p);
}
export function remove(s, p) {
  leaveJob(s, p);
  const q = s.person(p.partner);
  if (q) q.partner = null;
  s.people.splice(s.people.indexOf(p), 1);
  s.byId.delete(p.id);
  for (const k of s.people) if (k.guardian === p.id) k.guardian = q && !q.you ? q.id : s.people.find((a) => a.age >= ADULT && !a.you)?.id ?? null;
}
export { levelOf };
