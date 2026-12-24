import { NAMES, FAMILIES, TRAITS, HAIR, SKIN } from "../data/people.js";
import { PROF_IDS, levelOf } from "../data/professions.js";
import { ITEMS, FOODS } from "../data/items.js";
import { needs } from "./Needs.js";
import { clamp } from "../core/util.js";
import { YEAR_DAYS } from "./time.js";
import { have, put, take } from "./bag.js";
import { leaveJob } from "./Labor.js";

/* PESSOAS — identidade, necessidades, compras, laços, famílias, nascimento e morte. O jogador é uma delas. */
export const ADULT = 14;
export const MAX_POP = 96;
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
  const chill = s.chill(p);
  p.cold = chill > 0;
  let d = 0;
  if (p.food <= 0) d -= 1.5; else if (p.food > 25 && p.rest > 10) d += p.sick ? 0.15 : 0.9;
  if (p.rest <= 0) d -= 0.6;
  d -= chill;
  if (p.sick) { d -= 0.55 * (1 - s.healthcare()); p.sick = Math.max(0, p.sick - h); }
  p.health = clamp(p.health + d * h, 0, 100);
}

/* ---------- Alegria e laços ---------- */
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
export function births(s) {
  for (const p of s.people) {
    const q = s.person(p.partner);
    if (!q || p.id > q.id || s.people.length >= MAX_POP) continue;
    const mother = p.sex === "f" ? p : q;
    const kids = s.people.filter((k) => k.parents.includes(p.id)).length;
    if (mother.age > 44 || kids >= 4 || p.food < 35 || q.food < 35) continue;
    const home = s.building(p.home);
    if (!home || s.vacancy(home) < 1) continue; // Sem cama para o berço, ninguém arrisca.
    const room = 1;
    if (s.rnd() > 0.05 * room * clamp(p.joy / 55, 0.3, 1.4)) continue;
    const baby = createPerson(s, { age: 0, family: p.family, parents: [p.id, q.id], guardian: mother.you ? q.id : mother.id, home: p.home, money: 0, x: mother.x, y: mother.y, look: { hair: s.rnd() < 0.5 ? p.look.hair : q.look.hair, skin: s.rnd() < 0.5 ? p.look.skin : q.look.skin, cloth: Math.floor(s.rnd() * 60), long: s.rnd() < 0.5 } });
    s.people.push(baby);
    s.log(p.you || q.you ? `Nasceu ${baby.name}, de quem você cuida com ${p.you ? q.name : p.name}!` : `Nasceu ${baby.name}, da família ${p.family}.`, "family");
    s.emit("birth", { p: baby });
  }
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
