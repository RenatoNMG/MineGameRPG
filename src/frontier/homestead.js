import { TILE, clamp } from "../core/util.js";
import { goTo } from "../sim/Agents.js";
import { cabinPlan, workPlan } from "../city/Plan.js";
import { openSite, workSite, styleOf, familyOf, isHome } from "../city/Homes.js";
import { startSite, checkDone, costOf } from "../sim/Growth.js";
import { BUILDINGS } from "../data/buildings.js";
import { ITEMS } from "../data/items.js";
import { KIND, PLANTS, SHOPS } from "../data/companies.js";
import { companiesList } from "../city/Work.js";
import { put, have } from "../sim/bag.js";

/*
 * COLONOS — quem chega com pouco não contrata ninguém: escolhe um chão livre, corta a própria madeira e ergue a casa aos poucos.
 * Com algumas economias, faz o mesmo com uma vendinha. É assim que o povoado aparece em volta do seu fogo.
 */
const OWN = new Set(["wood", "stone", "clay", "fiber", "rope", "plank", "sand", "furniture", "pottery"]); // O que se tira do mato ou se talha com tempo, sem comprar.
const SLOW = { furniture: 5, pottery: 2.5 }; // Horas para talhar um móvel tosco ou moldar um pote.
/** Só materiais que uma pessoa sozinha consegue juntar. */
const rough = (list) => list.map((q) => (q.t === "wall" && q.mat > 3 ? { ...q, mat: 1 } : q.t === "floor" && q.mat > 1 ? { ...q, mat: 1 } : q));
const PACE = 0.42; // Do tempo na obra, quanto vira obra: o resto é buscar material.

/** Material que o próprio dono da obra foi buscar. */
export function gatherFor(b, goods) { if (!b.site?.self) return false; for (const [id, q] of Object.entries(goods)) if (OWN.has(id)) { const n = q - (b.stock[id] || 0); if (n > 0) { put(b.stock, id, n); if (SLOW[id]) b.site.acc -= n * SLOW[id]; } } return true; }
export const ownSite = (s, p) => s.buildings.find((b) => b.site?.self === p.id) || null;
/** Uma fatia do dia na própria obra. */
export function buildOwn(s, p, h) {
  const b = ownSite(s, p); if (!b) return false; const key = `own${b.id}:${Math.floor(s.t)}`;
  if (p.spotAt !== key) { p.spotAt = key; goTo(s, p, (b.c + 1.5 + ((p.id + Math.floor(s.t)) % Math.max(1, b.w - 2))) * TILE, (b.r + b.h + 1) * TILE - 8, 1); return true; }
  workSite(s, p, b, h * PACE); return true;
}
const calm = (s, p) => !p.you && p.boss == null && !p.guest && p.age >= 20 && !ownSite(s, p);
const active = (s) => s.buildings.filter((b) => b.site?.self).length;

export function homestead(s) {
  if (!s.settled || active(s) > 3) return; const u = s.unit;
  for (const p of s.adults()) {
    if (!calm(s, p) || s.rnd() > 0.3 || p.money < 1.5 * u) continue; const mate = s.person(p.partner); if (s.buildings.some((b) => isHome(b) && (b.owner === p.id || (mate && b.owner === mate.id)))) continue;
    const empty = s.buildings.find((b) => isHome(b) && b.owner === "town" && b.area && b.beds && !b.site && !s.people.some((q) => q.home === b.id)); // Casa abandonada: basta entrar e pagar uma lembrança ao povoado.
    if (empty) { const v = p.money * 0.3; p.money -= v; s.gov.collect(v); empty.owner = p.id; empty.rentOut = false; s.moveHome(p, empty); s.log(`${p.name} ${p.family} ficou com uma casa abandonada.`, "people"); return; }
    const lot = s.buildings.find((b) => b.lot && b.owner === "town" && !b.area && !b.site && !b.use && ["poor", "work"].includes(b.zone)); if (!lot) return;
    const made = cabinPlan(lot, { beds: Math.max(2, familyOf(s, p).length), style: styleOf(p), rnd: s.rnd }); if (!made) continue;
    const land = Math.min(p.money * 0.35, s.zoneLand(lot)); const purse = Math.min(p.money - land, 5 * u) * 0.6; p.money -= land + purse; s.gov.collect(land); lot.owner = p.id; lot.land = land; lot.rentOut = false;
    openSite(s, lot, rough(s.adapt(made.plan.pieces(lot))).filter((q) => q.t !== "furn" || plain(q.type)), "home", purse, { payer: p.id, self: p.id, roof: made.roof }); s.log(`${p.name} ${p.family} escolheu um chão e começou a erguer a própria casa.`, "build"); return;
  }
}
const plain = (t) => ["mat", "bed1", "stove0", "chair", "table", "box", "basin", "crate", "wardrobe1"].includes(t);

/** Loja só abre se alguém produz o que ela vende: há mercadoria de verdade na praça. */
const supplied = (s, k) => !SHOPS[k]?.items.length || SHOPS[k].items.reduce((n, id) => n + ITEMS[id].base * (have(s.market.stock, id) + s.makers(id).reduce((v, b) => v + have(b.stock, id), 0)), 0) > 1.5 * s.unit;
/** Vendinha ou oficina simples, feita pelas mãos do dono. */
export function openStall(s) {
  if (!s.settled || active(s) > 3 || s.rnd() > 0.35) return; const u = s.unit; const taken = new Set(s.buildings.map((b) => b.biz?.kind || b.site?.biz).filter(Boolean));
  const [kind, score] = s.demandByKind().map(([k, v]) => [k, v + (k === "grocery" ? 1 : 0)]).filter(([k]) => !taken.has(k) && s.kindKnown(k) && supplied(s, k) && !s.buildings.some((b) => b.flop?.k === k && s.day - b.flop.d < 48)).sort((a, b) => b[1] - a[1])[0] || []; if (!kind || score < 0.3) return;
  const def = KIND(kind); const zone = PLANTS[kind] || def.ind ? "ind" : "shop"; const land = s.buildings.find((b) => b.zone === zone && b.use && (!b.area || b.last === kind) && !b.site && !b.biz && b.owner === "town" && b.tenant == null); if (!land) return;
  const p = s.adults().filter((x) => calm(s, x) && x.age < 60 && x.home != null && x.money > 9 * u && (x.failed == null || s.day - x.failed > 20) && !companiesList(s, x).length).sort((a, b) => b.money - a.money)[0]; if (!p) return;
  if (land.area) { const v = p.money * 0.15; const seed = p.money * 0.5; p.money -= v + seed; s.gov.collect(v); land.owner = p.id; land.till += seed; s.startBiz(land, kind, p); s.log(`${p.name} reabriu as portas de um ponto fechado.`, "build"); return; }
  const made = workPlan(land, { ...def, rnd: s.rnd, size: 0.55 }); const list = rough(s.adapt(made.plan.pieces(land), land)); const v = Math.min(p.money * 0.15, s.zoneLand(land)); const purse = p.money * 0.6; p.money -= v + purse; s.gov.collect(v); land.owner = p.id; land.land = v;
  openSite(s, land, list, "work", purse, { payer: p.id, self: p.id, roof: made.roof, biz: kind }); s.log(`${p.name} vai abrir: ${def.name}. Está erguendo o lugar com as próprias mãos.`, "build");
}
/** Obras de todos: com gente bastante e dinheiro na caixa comum, o próprio povo ergue o que falta. */
const NEEDS = [["market", 14], ["plaza", 20], ["school", 28], ["clinic", 36], ["hall", 44], ["townhall", 54]];
export function commons(s) {
  if (!s.settled) return; const free = s.adults().filter((p) => calm(s, p) && p.age < 65).length;
  const now = s.buildings.find((b) => b.common && !b.done); if (now) { now.work = Math.max(0, now.work - Math.min(6, free) * 1.2); checkDone(s, now); return; }
  if (s.day % 4) return; const next = NEEDS.find(([type, pop]) => s.people.length >= pop && s.knowsBuild(type) && !s.buildings.some((b) => b.type === type || (type === "market" && b.type === "hall"))); if (!next) return;
  const cost = costOf(s, next[0]); if (s.gov.cash < cost * 1.3) return; const at = s.world.findSite(next[0], s.rnd); if (!at) return; s.gov.pay(cost); const b = startSite(s, next[0], at.c, at.r, "town"); b.need = {}; b.common = true; s.log(`O povoado juntou dinheiro e começou uma obra: ${BUILDINGS[next[0]].name.toLowerCase()}.`, "build");
}
/** Num fim de mundo, pouca coisa basta. Conforme o povoado cresce, as pessoas passam a querer mais. */
export const ease = (s) => 19 * (1 - clamp((s.people.length - 8) / 50, 0, 1));
