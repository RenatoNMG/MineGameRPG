import { TILE, clamp } from "../core/util.js";
import { FURNITURE } from "../data/furniture.js";
import { SHOPS } from "../data/companies.js";
import { sizeOf, BUILDINGS } from "../data/buildings.js";
import { goTo, walk, doorOf, feed } from "../sim/Agents.js";
import { ADULT, body, eat, socialize } from "../sim/People.js";
import { sleepRate } from "../sim/Needs.js";
import { postOf, hire } from "./Work.js";
import { produce } from "./Industry.js";
import { workSite } from "./Homes.js";
import { isShop, wishes, chooseShop, buyAt, lastResort, chooseTable, dineOut, arrange, fill, shelves, onSale } from "./Shops.js";
import { isSolidTile } from "../world/tiles.js";

/*
 * MORADORES — o dia de cada um: dormir na própria cama, tomar banho, cumprir turno, comprar, comer fora, conviver.
 * O tempo livre vai para a necessidade mais baixa, com os móveis que a casa tem. Ajudantes cumprem a tarefa das 7h às 17h.
 */
export const shiftOf = (b) => (b.site ? [7, 16] : isShop(b) ? (SHOPS[b.biz.kind].serve ? [11, 20.5] : b.biz.turn === "tarde" ? [11.5, 20.5] : b.biz.turn === "manhã" ? [8, 17] : [9.5, 18.5]) : b.lot ? [7.5, 16] : [6.5, 15]);
export const dayOff = (s, p) => (s.day + p.id) % 7 === 0 && p.duty !== s.day;
/** Plantão: todo dia ao menos um mercado ou padaria tem quem atenda. Alguém troca a folga ou uma pessoa parada é contratada. */
export function foodDuty(s) {
  const list = s.shops().filter((b) => !b.site && ["grocery", "bakery"].includes(b.biz.kind)); const fit = (p) => p && !(p.sick && p.health < 50);
  const clerk = (b) => b.workers.map((id) => s.person(id)).filter((p) => fit(p) && !p.you && p.job?.role === "atendente");
  if (list.some((b) => clerk(b).some((p) => !dayOff(s, p)))) return;
  const own = list.filter((b) => !s.person(s.bossId(b))?.you).sort((x, y) => onSale(y, "bread") - onSale(x, "bread"));
  const swap = own.flatMap(clerk)[0]; if (swap) { swap.duty = s.day; return; }
  const b = own.find((x) => !x.workers.length); const can = s.adults().filter((x) => !x.you && fit(x) && !x.job?.own && x.age < 67); const p = b && (can.find((x) => !x.job?.role) || can[0]);
  if (p && hire(s, p, b)) p.duty = s.day;
}
const lag = (p) => ((p.id * 37) % 10) / 16;

export function agenda(s, p) {
  const h = s.hour; const late = lag(p);
  if (h < 5.6 + late || h >= 22 + late) return "sleep"; if (p.age < 4) return "home";
  if (p.guest) return "camp";
  if (p.age < ADULT) return h > 7.8 && h < 13 && s.count("school") && s.day % 7 ? "school" : h > 14 && h < 18 ? "play" : "home";
  if (h > 5.8 && h < 20 && s.hungryNow?.(p)) return "gather";
  if (p.boss != null && !(p.sick && p.health < 50) && h >= 6.6 && h < 17 && !(p.deal === "wage" && dayOff(s, p))) return "task";
  const b = s.building(p.job?.b); const sick = p.sick && p.health < 50;
  if (b && !sick && !dayOff(s, p)) { const [from, to] = shiftOf(b); if (h >= from - 0.6 && h < to) return "work"; }
  if (p.job?.item && !sick && h > 7.5 && h < 14.5) return "gather";
  if (p.errand !== s.day && s.techs.has("currency") && h > 8.4 && h < 19.6 && !sick) return "shop";
  if (p.outing !== s.day && h > 11.5 && h < 21 && p.fun < 88) return "out";
  return "home";
}

export function updateCitizen(s, p, h) {
  p.moving = false; p.hyg ??= 80; p.fun ??= 70; if (p.away) return; const mode = agenda(s, p); p.asleep = p.mode === "sleep" && !p.path;
  body(s, p, h, p.asleep); if (p.food < 58 && s.t > (p.nextMeal || 0)) { p.nextMeal = s.t + 1; feed(s, p); if (p.food < 34 && p.age >= ADULT && p.money > 0.5) { lastResort(s, p, [["food", 1.6, Infinity]]); eat(s, p); } }
  if (mode !== p.mode) { p.mode = mode; begin(s, p, mode); }
  if (p.path) p.pose = null; const left = walk(s, p, h); if (left <= 0 || p.path) return;
  if (mode === "work") work(s, p, left); else if (mode === "shop") errands(s, p); else if (mode === "out") outing(s, p, left); else if (mode === "home" || mode === "sleep") atHome(s, p, left, mode === "sleep"); else if (mode === "gather") s.forage(p, left); else if (mode === "task") s.doTask(p, left); else if (mode === "camp") p.fun = Math.min(100, p.fun + left * 4); else if (mode === "play" && s.rnd() < h) stroll(s, p, 9);
}

function begin(s, p, mode) {
  p.post = null; p.pose = null; p.using = null; p.stop = null; p.stops = null; p.idle = false; p.node = null; p.going = p.spotAt = null;
  if (mode === "sleep" || mode === "home") goHome(s, p, mode === "sleep");
  else if (mode === "work") { const b = s.building(p.job.b); goPost(s, p, b); } else if (mode === "school") { const b = s.buildings.find((x) => x.done && x.type === "school"); if (b) goTo(s, p, ...doorOf(b)); } else if (mode === "camp") { const a = p.id * 1.9; goTo(s, p, (s.world.center.c + 0.5 + Math.cos(a) * 2) * TILE, (s.world.center.r + 1 + Math.sin(a) * 1.6) * TILE, 1); } else if (mode === "play") stroll(s, p, 9);
}
const foot = ([c, r]) => [(c + 0.5) * TILE, (r + 1) * TILE - 8];
function stroll(s, p, rad) {
  const w = s.world; const c0 = w.center.c + 0.5; const r0 = w.center.r + 1;
  for (let i = 0; i < 5; i++) { const c = Math.floor(c0 + (s.rnd() * 2 - 1) * rad); const r = Math.floor(r0 + (s.rnd() * 2 - 1) * rad * 0.5); if (!w.solid[r * w.cols + c] && !w.st.room[r * w.cols + c] && goTo(s, p, ...foot([c, r]))) return; }
}

/* ---------- Trabalho ---------- */
export function postSpot(s, b, slot, p) {
  if (b.site) { const x = b.site.list[Math.min(b.site.i, b.site.list.length - 1)]; for (const [a, d] of [[p.id % 2 ? 1 : -1, 0], [0, 1], [p.id % 2 ? -1 : 1, 0], [0, -1]]) { const k = s.world.st.key(x.c + a, x.r + d); if (!s.world.solid[k]) return foot([x.c + a, x.r + d]); } return [(b.c + (p.id % b.w) + 0.5) * TILE, (b.r + b.h + 1) * TILE - 8]; }
  const o = slot?.o && s.world.st.furn.get(slot.o); if (o) { const q = s.world.st.spot(o); if (q) return foot(q); }
  if (!b.lot) { const d = BUILDINGS[b.type]; if (d.flat && d.h > 1) return [(b.c + ((p.id * 3 + Math.floor(s.hour)) % d.w) + 0.5) * TILE, (b.r + 1 + (p.id % (d.h - 1)) + 0.6) * TILE]; }
  const any = (b.furn || []).filter((x) => FURNITURE[x.type].office || FURNITURE[x.type].counter)[p.id % 2] || b.furn?.[0]; const q = any && s.world.st.spot(any); return q ? foot(q) : doorOf(b);
}
function goPost(s, p, b) { const slot = postOf(s, b, p); const [x, y] = postSpot(s, b, slot, p); if (!goTo(s, p, x, y)) goTo(s, p, ...doorOf(b)); }
function work(s, p, h) {
  const b = s.building(p.job.b); if (!b) { p.job = null; return; } const slot = postOf(s, b, p);
  if (p.post !== b.id) { p.post = b.id; p.dir = "up"; } const [from] = shiftOf(b); if (s.hour < from) return;
  doShift(s, p, b, slot, h);
  if (p.lunch !== s.day && s.hour > 12 && s.hour < 14) { p.lunch = s.day; if ((p.id * 3 + s.day) % 5 < 2 + (p.cls || 0)) { const r = chooseTable(s, p); if (r) dineOut(s, p, r); } } // Marmita entregue no trabalho.
  if ((b.site || !b.lot) && s.rnd() < h * 0.7) goPost(s, p, b);
}
/** Uma fatia do turno: vale igual para NPCs e para quem joga. */
export function doShift(s, p, b, slot, h) {
  if (!slot) { p.idle = true; return false; }
  let ok = true; const wage = s.wageFor(b, p, slot) * h;
  if (b.site) ok = workSite(s, p, b, h);
  else if (slot.role === "operario" || slot.role === "cozinheiro" || slot.field) { ok = produce(s, p, b, slot, h); } else {
    p.xp[slot.prof] = (p.xp[slot.prof] || 0) + h * 0.6;
    if (slot.role === "gerente") b.biz.managed = s.day + 1;
    if (slot.role === "atendente" && isShop(b) && s.t > (b.biz.tidy || 0)) { b.biz.tidy = s.t + 0.8; const boss = s.person(s.bossId(b)); if (!boss?.you || b.biz.managed >= s.day) arrange(s, b); else for (const o of shelves(b)) if (o.item) fill(b, o, 1e9); }
  }
  p.idle = !ok; p.owed += wage; return ok;
}
/* ---------- Casa ---------- */
function goHome(s, p, sleep) {
  const b = s.building(p.home); p.bed = null;
  if (!b) { const a = p.id * 1.3; const c = s.world.center; goTo(s, p, (c.c + 0.5 + Math.cos(a) * 4) * TILE, (c.r + 2 + Math.sin(a) * 2) * TILE, 1); return; }
  if (sleep) { const o = bedFor(s, p, b); if (o) { p.bed = o.id; const q = s.world.st.spot(o); if (q && goTo(s, p, ...foot(q))) return; } }
  const inside = b.rooms.length ? b.furn.find((o) => o.indoor && s.world.st.spot(o)) : null; const q = inside && s.world.st.spot(inside); if (!q || !goTo(s, p, ...foot(q))) goTo(s, p, ...doorOf(b));
}
function bedFor(s, p, b) { const taken = {}; for (const q of s.people) if (q !== p && q.home === b.id && q.bed) taken[q.bed] = (taken[q.bed] || 0) + 1; const list = b.furn.filter((o) => o.indoor && FURNITURE[o.type].beds > (taken[o.id] || 0)); const mate = s.person(p.partner); return list.find((o) => mate?.bed === o.id) || list.sort((x, y) => FURNITURE[y.type].sleep - FURNITURE[x.type].sleep)[0] || null; }
function atHome(s, p, h, sleep) {
  const b = s.building(p.home);
  if (sleep) { const o = p.bed && s.world.st.furn.get(p.bed); if (s.t > (p.rated || 0)) { p.rated = s.t + 6; p.restRate = o ? sleepRate(s, p, o) : 6; } if (o && !p.pose) { const side = s.people.some((q) => q !== p && q.bed === o.id && q.id < p.id) ? 1 : 0; const d = FURNITURE[o.type]; p.pose = ["lie", (o.c + Math.min(side, d.w - 1) + 0.5) * TILE, o.r * TILE - 12]; } return; }
  p.restRate = 0; if (!b?.furn?.length) { p.hyg = clamp(p.hyg + h * 5, 0, 60); return; }
  if (!p.using || s.t > p.using.until) {
    const need = [["hyg", p.hyg], ["fun", p.fun + 6], ["sit", p.rest + 10]].sort((x, y) => x[1] - y[1]); p.using = null; p.pose = null;
    for (const [k] of need) { const list = b.furn.filter((o) => o.indoor && FURNITURE[o.type][k] && !(FURNITURE[o.type].watts && !s.powered(b)) && !(o.user && o.user !== p.id && s.t < o.till)); if (!list.length) continue; const o = list.sort((x, y) => FURNITURE[y.type][k] - FURNITURE[x.type][k] + (s.rnd() - 0.5) * 8)[0]; const q = s.world.st.spot(o); if (!q) continue; const t = k === "hyg" ? 0.6 : 1.2 + s.rnd(); p.using = { o: o.id, k, until: s.t + t + 0.2 }; o.user = p.id; o.till = s.t + t; goTo(s, p, ...foot(q)); if (p.path) return; break; }
    if (!p.using) { p.using = { until: s.t + 1 }; if (p.hyg < 45) p.hyg += h * 12; }
  }
  const o = p.using.o && s.world.st.furn.get(p.using.o); if (!o) return; const d = FURNITURE[o.type];
  if (d.hyg) p.hyg = Math.min(100, p.hyg + d.hyg * h); if (d.fun) p.fun = Math.min(100, p.fun + d.fun * h); if (d.sit) p.rest = Math.min(100, p.rest + d.sit * h); if (d.on && !p.pose) p.pose = [d.sit ? "sit" : "lie", (o.c + d.w / 2) * TILE, o.r * TILE - 14]; else if (!d.on) p.dir = o.r * TILE < p.y - 20 ? "up" : "down";
}

/* ---------- Rua ---------- */
function errands(s, p) {
  if (!p.stops) { p.stops = { list: wishes(s, p), seen: [], n: 0 }; if (p.stops.list.length) nextStop(s, p); else { p.errand = s.day; } return; }
  const b = s.building(p.stop);
  if (b?.biz && isShop(b)) { if (!buyAt(s, p, b, p.stops.list)) return; eat(s, p); }
  p.stop = null; nextStop(s, p);
}
function nextStop(s, p) {
  const q = p.stops; q.list = q.list.filter((w) => w[1] > 0.1); const b = q.list.length && q.n < 4 ? chooseShop(s, p, q.list, q.seen) : null;
  if (!b) { lastResort(s, p, q.list); p.errand = s.day; p.stops = null; return; }
  q.n++; q.seen.push(b.id); p.stop = b.id; const o = b.furn.find((x) => FURNITURE[x.type].counter) || b.furn[0]; const at = o && s.world.st.spot(o); if (!at || !goTo(s, p, ...foot(at), 1)) goTo(s, p, ...doorOf(b));
}
function outing(s, p, h) {
  if (!p.trip) { const b = chooseTable(s, p); p.trip = { b: b?.id ?? null, until: s.t + 1.6 + s.rnd() }; if (b) { const seats = b.furn.filter((o) => FURNITURE[o.type].sit); const o = seats[Math.floor(s.rnd() * seats.length)] || b.furn[0]; const at = s.world.st.spot(o); if (at) goTo(s, p, ...foot(at), 1); } else { const z = s.buildings.filter((x) => x.done && x.type === "plaza"); const c = z.length && p.id % 3 ? { c: z[p.id % z.length].c + 1, r: z[p.id % z.length].r } : s.world.center; goTo(s, p, (c.c + 0.5 + Math.cos(p.id * 2.4) * 2.4) * TILE, (c.r + 1.5 + Math.sin(p.id * 2.4) * 1.6) * TILE, 1); } return; }
  const b = s.building(p.trip.b); if (b && !p.trip.ate) { p.trip.ate = true; if (!b.biz || !dineOut(s, p, b)) p.trip.until = 0; }
  p.fun = Math.min(100, p.fun + h * 7); if (s.t > (p.nextTalk || 0)) { p.nextTalk = s.t + 0.6; const near = s.people.filter((q) => q !== p && !q.path && q.age >= 12 && Math.abs(q.x - p.x) < 130 && Math.abs(q.y - p.y) < 100); socialize(s, p, near); p.talk = near.length ? s.t + 0.35 : 0; }
  if (s.t > p.trip.until) { p.outing = s.day; p.trip = null; }
}
export { sizeOf, isSolidTile };
