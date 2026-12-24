import { SHOPS } from "../data/companies.js";
import { ITEMS, FOODS } from "../data/items.js";
import { FURNITURE } from "../data/furniture.js";
import { recipeById } from "../data/recipes.js";
import { have, put, take } from "../sim/bag.js";
import { clamp, TILE } from "../core/util.js";
import { doorOf } from "../sim/Agents.js";
import { eat, ADULT } from "../sim/People.js";
import { effort } from "./Work.js";
import { source, fund, book, wagePolicy, repair } from "./Books.js";
import { SHIFT } from "./Industry.js";

/*
 * COMÉRCIO — prateleiras com mercadoria de verdade, preço do dono, fila no balcão e clientes que comparam.
 * Uma venda exige: loja aberta, atendente no posto, produto na prateleira e dinheiro no bolso do cliente.
 */
export const isShop = (b) => !!(b.biz && SHOPS[b.biz.kind]);
export const HOURS = [8, 21];
/** Vida moderna gasta mais: tudo dura menos que na Fogueira. */
const WEAR = 0.4;
const COOK = { snackbar: "snack", restaurant: "dish" };
/** Preço de custo de um item para o comerciante. */
export const costOf = (s, id) => (["snack", "dish"].includes(id) ? (Object.entries(recipeById[id].in).reduce((n, [k, q]) => n + q * s.market.ask(k), 0) + recipeById[id].h * s.wageAvg * 0.8) / recipeById[id].out[id] : s.market.price(id));
export const priceOf = (s, b, id) => b.biz.prices?.[id] ?? costOf(s, id) * (b.biz.markup || 1.5);
export const shelves = (b) => (b.furn || []).filter((o) => o.indoor && FURNITURE[o.type].cap);
export const kitchens = (b) => (b.furn || []).filter((o) => o.indoor && FURNITURE[o.type].kitchen);
export const onSale = (b, id) => (SHOPS[b.biz.kind].serve ? have(b.stock, id) : shelves(b).reduce((n, o) => n + (o.item === id ? o.n || 0 : 0), 0));
export const wares = (b) => { const set = new Set(SHOPS[b.biz.kind].serve ? SHOPS[b.biz.kind].items : []); for (const o of shelves(b)) if (o.item && o.n > 0.05) set.add(o.item); return [...set].filter((id) => onSale(b, id) > 0.05); };
/** Jogadores que estão ajudando no balcão contam como atendentes. */
const helpers = (s, b) => s.people.filter((p) => p.you && p.helping?.b === b.id && p.helping.role === "atendente");
export const clerks = (s, b) => helpers(s, b).length + b.workers.reduce((n, id) => { const p = s.person(id); return n + (p?.post === b.id && ["atendente"].includes(p.job?.role) ? 1 : 0); }, 0);
export const isOpen = (s, b) => b.biz.open !== false && s.hour >= HOURS[0] && s.hour < HOURS[1] && !b.site && clerks(s, b) > 0;
/** Nota do lugar: conforto do salão, variedade e reputação. */
export const appealOf = (b) => clamp((b.comfort || 0) * 0.35 + (b.biz.fame || 0) + wares(b).length * 0.2, 0, 8);

/* ---------- Loja ---------- */
export function planShop(s, b) {
  // Lojas do mesmo ramo se revezam: uma abre cedo, a outra fecha tarde. Sozinha no ramo, fica no meio do dia.
  const rivals = s.shops().filter((x) => x.biz.kind === b.biz.kind).sort((x, y) => x.id - y.id); if (s.person(s.bossId(b))?.you ? !b.biz.turn : true) b.biz.turn = rivals.length < 2 ? "meio" : rivals.indexOf(b) % 2 ? "tarde" : "manhã";
  const boss = s.person(s.bossId(b)); const z = b.biz; const def = SHOPS[z.kind]; const managed = !boss?.you || z.managed === s.day; const sold = (z.sold ||= {}); z.prices ||= {}; z.markup ||= 1.5;
  for (const o of kitchens(b)) { const dish = COOK[z.kind] || o.recipe || "snack"; if (o.recipe !== dish) { o.recipe = dish; z.plan = (z.plan || 0) + 1; } }
  if (!managed) return;
  const items = def.items.length ? def.items : depotItems(s, b); let cost = 0; let lack = 0;
  for (const id of def.serve ? [] : items) {
    const want = Math.min(260, (sold[id] ?? first(s, id)) * (ITEMS[id].spoil > 0.1 ? 1.4 : 2.6) + 1, Math.max(1, 900 / ITEMS[id].base)); const n = want - have(b.stock, id) - onSale(b, id); if (n < 0.5) continue;
    if (z.kind === "bakery" && (b.machines || []).length && b.workers.length > 1) continue; // Quem tem forno e padeiro não compra pão.
    const est = n * s.market.price(id) * 1.1; if (b.till < est) fund(s, b, est - b.till); const got = source(s, b, id, n); cost += est; if (got < n * 0.5) lack++;
  }
  for (const o of kitchens(b)) { const r = recipeById[o.recipe]; const out = r.out[o.recipe]; const want = (Math.min(60, (sold[o.recipe] ?? 12) * 1.5 + 6) - have(b.stock, o.recipe)) / out; if (want > 0) for (const [id, q] of Object.entries(r.in)) { const n = q * want - have(b.stock, id); if (n > 0) { const est = n * s.market.price(id) * 1.1; if (b.till < est) fund(s, b, est - b.till); source(s, b, id, n); } } }
  for (const o of kitchens(b)) if (o.broken || (o.wear || 0) > 0.55) repair(s, b, o);
  arrange(s, b);
  if (boss?.you) return;
  const value = Object.entries(sold).reduce((v, [id, q]) => v + q * (priceOf(s, b, id) - costOf(s, id)), 0); wagePolicy(s, b, Math.max(b.workers.length < 1 + kitchens(b).length ? s.wageAvg * 1.75 : s.minWage, (value * 0.7) / (SHIFT * Math.max(1, b.workers.length))));
  b.hire = 1 + kitchens(b).length + ((b.machines || []).some((o) => !o.off) ? 1 : 0) + (value > s.unit * 8 ? 1 : 0);
}
const first = (s, id) => (ITEMS[id].food ? 3 / ITEMS[id].food : 1.5);
/** Depósito compra o que está barato para revender a outras empresas. */
const depotItems = (s) => Object.keys(ITEMS).filter((id) => !ITEMS[id].food && s.market.price(id) < ITEMS[id].base * 0.85).slice(0, 4);

/** Repõe as prateleiras com o que há no estoque; as já escolhidas mantêm o produto. */
export function arrange(s, b) {
  const list = shelves(b); if (!list.length) return 0; const def = SHOPS[b.biz.kind]; let moved = 0;
  const waiting = Object.keys(b.stock).filter((id) => (def.items.length ? def.items.includes(id) : true) && b.stock[id] > 0.05 && ITEMS[id]);
  const cold = (id) => ITEMS[id].spoil > 0.09;
  for (const o of list) { if (o.fixed || (o.n || 0) > 0.1) continue; const shown = (id) => list.filter((q) => q.item === id && q.n > 0.1).length; const id = waiting.filter((x) => have(b.stock, x) > 0.05).sort((x, y) => shown(x) - shown(y) || (FURNITURE[o.type].cold ? cold(y) - cold(x) : cold(x) - cold(y)) || have(b.stock, y) - have(b.stock, x))[0]; if (id) { o.item = id; o.n = 0; } }
  for (const o of list) if (o.item) moved += fill(b, o, 1e9);
  return moved;
}
export function fill(b, o, n) { const q = take(b.stock, o.item, Math.min(n, FURNITURE[o.type].cap - (o.n || 0))); o.n = (o.n || 0) + q; return q; }
export function shopNight(s, b) {
  const z = b.biz; const def = SHOPS[z.kind]; const today = z.today || {};
  for (const id of def.items.length ? def.items : Object.keys({ ...z.sold, ...today })) {
    const was = z.sold?.[id] ?? 0; const miss = z.miss?.[id] || 0; z.sold[id] = was * 0.7 + ((today[id] || 0) + miss * 0.7) * 0.3;
    if (!s.person(s.bossId(b))?.you && onSale(b, id) > 0) { const k = z.prices[id] ? 1 : 0; if (!k && miss > (today[id] || 0) * 0.3) z.markup = Math.min(2.2, z.markup + 0.012); }
  }
  if (!s.person(s.bossId(b))?.you) { const dead = !Object.keys(today).length; z.markup = clamp(z.markup + (dead ? -0.03 : (b.profit || 0) < 0 && (z.guests || 0) > 3 ? 0.04 : 0.003), 1.25, 2.2); }
  z.fame = clamp((z.fame || 0) + ((z.guests || 0) > 3 ? 0.04 : -0.03) - (z.lost || 0) * 0.01, -1.5, 3); z.guestsAvg = (z.guestsAvg ?? 0) * 0.75 + (z.guests || 0) * 0.25; z.today = {}; z.miss = {}; z.guests = 0; z.lostYesterday = z.lost || 0; z.lost = 0;
  const lit = (o) => FURNITURE[o.type].cold && s.powered(b);
  for (const o of shelves(b)) if (o.item && ITEMS[o.item].spoil) o.n *= 1 - ITEMS[o.item].spoil * (lit(o) ? 0.15 : 0.7);
  for (const id of Object.keys(b.stock)) if (ITEMS[id].spoil) put(b.stock, id, -b.stock[id] * ITEMS[id].spoil * (["snack", "dish"].includes(id) ? 1 : 0.5));
}

/** Balcão: até 16 clientes por hora por atendente; vendedor experiente atende mais. */
function served(s, b) {
  const z = b.biz; const h = Math.floor(s.t); if (z.tick !== h) { z.tick = h; z.line = 0; }
  const cap = b.workers.reduce((n, id) => { const p = s.person(id); return n + (p?.post === b.id && p.job?.role === "atendente" ? 16 * effort(s, p, "comerciante") : 0); }, helpers(s, b).reduce((n, p) => n + 16 * effort(s, p, "comerciante"), 0));
  if (z.line >= cap) return false; z.line++; return true;
}
/** Vende até `n` unidades. Cobra, paga o imposto e registra. Devolve quanto saiu. */
export function sellTo(s, b, p, id, n, into = p.inv) {
  const unit = priceOf(s, b, id); let left = Math.min(n, onSale(b, id), p.money / unit); if (left < 0.05) return 0; const got = left;
  if (SHOPS[b.biz.kind].serve) take(b.stock, id, left); else for (const o of shelves(b)) if (o.item === id && left > 0) { const q = Math.min(left, o.n); o.n -= q; left -= q; }
  const v = got * unit; p.money -= v; if (p.you) s.finance("Compras", -v, p); const tax = v * s.gov.tax * 0.5; s.gov.collect(tax); book(b, "sales", v - tax); put(into, id, got);
  const z = b.biz; (z.today ||= {})[id] = (z.today[id] || 0) + got; z.guests = (z.guests || 0) + 1; s.retail = (s.retail || 0) + v; return got;
}

/* ---------- Clientes ---------- */
const kidsOf = (s, p) => s.people.filter((k) => k.age < ADULT && k.guardian === p.id);
export const rationsOf = (bag) => FOODS.reduce((n, id) => n + have(bag, id) * ITEMS[id].food, 0);
/** Lista de compras do dia: [item ou "food", quantidade, preço máximo]. */
export function wishes(s, p) {
  const out = []; const u = s.unit; const mouths = 1 + kidsOf(s, p).length * 0.6; const r = rationsOf(p.inv); const c = p.cls || 0; const live = (k) => p.wants[k] > s.t; const free = p.money - u * [0.3, 0.6, 1, 1.5, 2, 3, 3, 3][c];
  if (r < mouths * 2.2) out.push(["food", mouths * (c > 1 ? 3 : 2.4) - r, Infinity]);
  if (p.sick) out.push(["medicine", 1, p.money]);
  if (!live("soap") && p.money > u * 0.4) out.push(["soap", 1, u * 0.6]);
  if (free <= 0) return out;
  if (!live("clothes")) out.push([c > 4 ? "suit" : c > 1 ? "garment" : "clothes", 1, free * 0.7]);
  const extra = { pottery: ["pottery", 1], book: ["book", 2], appliance: ["appliance", 3], jewel: ["jewel", 4], car: ["car", 5] };
  for (const [slot, [id, min]] of Object.entries(extra)) if (c >= min && !live(slot)) out.push([id, 1, free * (c > 4 ? 0.45 : 0.35)]);
  return out;
}
/** Escolhe a loja que mais compensa para a lista, pesando preço, distância, qualidade e gosto. */
export function chooseShop(s, p, list, skip = []) {
  let best = null; let bv = Infinity; const c = p.cls || 0;
  for (const b of s.shops()) {
    if (skip.includes(b.id) || b.biz.open === false || !b.doors?.length || SHOPS[b.biz.kind].serve) continue; const has = wares(b); let v = 0; let n = 0;
    for (const [id, , max] of list) { const ids = id === "food" ? has.filter((x) => ITEMS[x].food) : has.includes(id) ? [id] : []; if (!ids.length) continue; const k = Math.min(...ids.map((x) => priceOf(s, b, x) / ITEMS[x].base)); if (id !== "food" && priceOf(s, b, id) > max) continue; v += k; n++; }
    if (!n) continue; const d = Math.hypot(b.c * TILE - p.x, b.r * TILE - p.y) / TILE;
    const score = (v / n) * (1.3 - c * 0.09) + d / 90 - n * 0.25 - appealOf(b) * (0.02 + c * 0.012) + (b.biz.guests || 0) / 45 - ((p.id * 7 + b.id * 3) % 10) / 22 - (p.rel?.[s.bossId(b)] || 0) * 0.003 + s.rnd() * 0.25; if (score < bv) { bv = score; best = b; }
  }
  return best;
}
/** No balcão: compra o que a loja tiver da lista. true quando foi atendido (ou desistiu). */
export function buyAt(s, p, b, list) {
  if (!isOpen(s, b)) { miss(s, b, list); return true; }
  if (!served(s, b)) { p.wait = (p.wait || 0) + 1; if (p.wait < 5) return false; p.wait = 0; b.biz.lost = (b.biz.lost || 0) + 1; return true; } p.wait = 0;
  for (const w of list) {
    const [id, n, max] = w; if (n <= 0.05) continue;
    if (id === "food") {
      const has = wares(b).filter((x) => ITEMS[x].food).map((x) => [priceOf(s, b, x) / ITEMS[x].food * (x === p.ate ? 1.2 : 1) * (0.85 + s.rnd() * 0.4 * (1 + (p.cls || 0) * 0.3)), x]).sort((x, y) => x[0] - y[0]);
      for (const [, x] of has) { if (w[1] <= 0.05) break; const share = Math.max(0.6, w[1] * (has.length > 1 ? 0.55 : 1)); const got = sellTo(s, b, p, x, share / ITEMS[x].food); w[1] -= got * ITEMS[x].food; p.ate = x; }
    } else if (onSale(b, id) >= 0.98 && priceOf(s, b, id) <= Math.min(max, p.money)) { if (sellTo(s, b, p, id, 1) > 0.97) { w[1] = 0; useGood(s, p, id); } } else if (SHOPS[b.biz.kind].items.includes(id) && onSale(b, id) < 0.98) (b.biz.miss ||= {})[id] = (b.biz.miss[id] || 0) + 1;
  }
  return true;
}
function miss(s, b, list) { for (const [id, n] of list) if (n > 0 && SHOPS[b.biz.kind].items.includes(id)) { b.biz.lost = (b.biz.lost || 0) + 1; (b.biz.miss ||= {})[id] = (b.biz.miss[id] || 0) + 1; } }
export function useGood(s, p, id) {
  const it = ITEMS[id]; take(p.inv, id, 1); if (it.heal) { p.health = Math.min(100, p.health + it.heal); p.sick = 0; } if (it.want) { p.wants[it.want.slot] = s.t + it.want.days * WEAR * 24; p.joys = { ...p.joys, [it.want.slot]: it.want.joy }; }
}
/** Não achou em loja nenhuma: a feira do centro vende comida básica, mais cara. O resto vira procura não atendida. */
export function lastResort(s, p, list) {
  for (const [id, n, max] of list) {
    if (n <= 0.1) continue;
    if (id !== "food") { if (max > ITEMS[id].base * 0.8) { s.miss(id, 1); s.market.want(id, 0.5); } continue; }
    let left = n; for (const x of ["bread", "vegetable", "canned", "berry", "egg", "fish", "meat", "grain"].sort((a, b) => s.market.ask(a) / ITEMS[a].food - s.market.ask(b) / ITEMS[b].food)) { if (left < 0.1) break; const r = s.market.buy(p.inv, x, left / ITEMS[x].food, p.money, 1.22); p.money -= r.cost; left -= r.got * ITEMS[x].food; }
    s.miss("bread", n / 0.5 / 3);
  }
}
/** Refeição servida: come na hora, descansa e se diverte. */
export function dineOut(s, p, b) {
  const id = SHOPS[b.biz.kind].items[0]; if (!isOpen(s, b) || onSale(b, id) < 0.9 || !served(s, b)) { b.biz.lost = (b.biz.lost || 0) + 1; (b.biz.miss ||= {})[id] = (b.biz.miss[id] || 0) + 1; return false; }
  if (sellTo(s, b, p, id, 1) < 0.9) return false; p.food = Math.min(100, p.food + ITEMS[id].food * 53); take(p.inv, id, 1); if (p.fun != null) p.fun = Math.min(100, p.fun + (id === "dish" ? 24 : 12)); p.meals = Math.min(5, (p.meals || 0) + (id === "dish" ? 1.4 : 0.7)); return true;
}
export function chooseTable(s, p) {
  const c = p.cls || 0; const list = s.shops().filter((b) => SHOPS[b.biz.kind].serve && isOpen(s, b) && onSale(b, SHOPS[b.biz.kind].items[0]) > 1 && priceOf(s, b, SHOPS[b.biz.kind].items[0]) < p.money * (0.12 + c * 0.03));
  return list.sort((x, y) => value(y) - value(x))[0] || null; function value(b) { return (b.biz.kind === "restaurant" ? c * 0.6 - 1.4 : 1) + appealOf(b) * 0.2 - Math.hypot(b.c * TILE - p.x, b.r * TILE - p.y) / 3000 + s.rnd(); }
}
export { eat, doorOf };
