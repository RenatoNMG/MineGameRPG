import { FURNITURE } from "../data/furniture.js";
import { FLOORS } from "../data/walls.js";
import { SHOPS, PLANTS, KIND } from "../data/companies.js";
import { Plan, homePlan, workPlan, extendPlan, spotFor, STYLES, HOBBY } from "./Plan.js";
import { pieceCost, pieceHours, goodsPrice, lay, payGoods, valueOf } from "../sim/Property.js";
import { ADULT, kin } from "../sim/People.js";
import { ITEMS } from "../data/items.js";
import { shut, profitAvg } from "./Books.js";
import { hire, companiesList } from "./Work.js";

/*
 * MORADIA E OBRAS — quem tem dinheiro compra terreno, manda erguer a casa do seu gosto, mobília, amplia e reforma.
 * A obra é uma fila de peças: cada uma custa material e horas de alguém. Quem não pode, aluga uma cama.
 */
const HOME_ZONE = [["poor"], ["poor"], ["poor", "work"], ["work", "mid"], ["mid", "work"], ["rich", "mid"], ["rich"], ["rich"]];
export const isHome = (b) => b.lot && !b.biz && !b.use && ["poor", "work", "mid", "rich"].includes(b.zone);
export const styleOf = (p) => ["rustico", "classico", "colorido", "moderno"][(p.look.cloth + p.id) % 4];
export const hobbyOf = (p) => Object.keys(HOBBY)[(p.id * 7 + (p.look.cloth % 5)) % Object.keys(HOBBY).length];
export const planPrice = (s, list) => list.reduce((n, q) => n + (q.t === "wall" && !q.mat ? 0 : goodsPrice(s, pieceCost(q))) + pieceHours(q) * s.wageAvg * 1.3, 0);
export const rentOf = (s, b) => b.rent ?? Math.max(s.unit * 0.06, valueOf(s, b) / Math.max(1, b.beds) / 120);
export const priceTag = (s, b) => (valueOf(s, b) + s.zoneLand(b) - (b.land || 0)) * (b.owner === "town" ? 1.05 : 1.35);

/* ---------- Obras peça por peça ---------- */
export function openSite(s, b, pieces, what, purse, opts = {}) { b.site = { list: pieces, i: 0, acc: 0, what, since: s.day, idle: 0, ...opts }; b.till += purse; b.wage = s.wageAvg * 1.15; b.hire = null; s.emit("site", { b }); }
export function workSite(s, p, b, h) {
  const q = b.site; q.acc += h * (1 + 0.06 * Math.floor(Math.sqrt((p.xp.construtor || 0) / 11))) * 1.6; p.xp.construtor = (p.xp.construtor || 0) + h * 0.7; let any = true;
  while (q.i < q.list.length) {
    const x = q.list[q.i]; const t = pieceHours(x); if (q.acc < t) break;
    if (!(x.t === "wall" && !x.mat)) { s.feedSite(b, pieceCost(x)); const purse = { money: Math.max(0, b.till) }; const e = payGoods(s, pieceCost(x), b.stock, purse, 1.05); if (e) { any = false; q.why = e; q.acc = Math.min(q.acc, t); if (e.startsWith("Dinheiro")) callMoney(s, b, 4 * s.unit); break; } b.till = purse.money; }
    q.acc -= t; if (!lay(s, b, x) && x.t === "furn") for (const [id, n] of Object.entries(pieceCost(x))) b.stock[id] = (b.stock[id] || 0) + n; q.i++;
  }
  if (q.i >= q.list.length) endSite(s, b); return any;
}
function callMoney(s, b, n) { const o = s.person(b.site.payer ?? s.bossId(b)); if (o?.you) return; const q = o ? Math.min(n, Math.max(0, o.money - s.unit * 0.5)) : s.gov.pay(n); if (o) o.money -= q; b.till += q; }
export function endSite(s, b) {
  const q = b.site; b.site = null; if (q.roof != null) b.roof = q.roof; s.world.st.rebuild(b); b.builtAt = s.day; for (const id of [...b.workers]) { const p = s.person(id); if (p) { p.owedTo = b.id; s.payNow(p, b); s.quit(p, "obra concluída"); } }
  const o = s.person(q.payer ?? s.bossId(b)); const rest = b.till; for (const id of Object.keys(b.stock)) if (!q.biz) { b.till += s.market.sell(b.stock, id, b.stock[id]); } if (!q.biz) { if (o) o.money += Math.max(0, b.till); else s.gov.collect(Math.max(0, rest)); b.till = 0; }
  if (q.biz) s.startBiz(b, q.biz, o);
  else if (q.what === "home" && o && !o.you) { s.moveHome(o, b); s.log(`${o.name} ${o.family} terminou a casa nova em ${s.zoneName(b)}.`, "build"); } else if (o && !o.you && q.what === "extend") s.log(`${o.name} ampliou a casa: agora são ${b.rooms.length} cômodos.`, "build");
  s.propertyChanged(); s.emit("built", { b });
}
/** Todo dia: o dono completa o caixa da obra; obra sem dinheiro por uma semana é abandonada. */
export function siteDaily(s, b) {
  const q = b.site; s.world.st.rebuild(b); if (q.self && s.person(q.self) && s.day - q.since < 40) return; const left = planPrice(s, q.list.slice(q.i)); if (b.till < Math.min(left, 6 * s.unit)) callMoney(s, b, Math.min(left - b.till, 8 * s.unit));
  if (b.till < s.unit * 0.3) q.idle++; else q.idle = 0; const o = s.person(q.payer ?? s.bossId(b)); if (q.idle > 8 && !o?.you) { b.site = null; for (const id of [...b.workers]) s.quit(s.person(id), "obra parada"); if (o) s.log(`Faltou dinheiro: a obra de ${o.name} parou.`, "bad"); if (!b.area && !o?.home) b.owner = "town"; }
}

/* ---------- Moradores ---------- */
export const familyOf = (s, p) => s.people.filter((q) => q === p || q.id === p.partner || (q.age < ADULT && (q.guardian === p.id || (p.partner && q.guardian === p.partner))));
export const tierOf = (b) => { let n = 0; let v = 0; for (const m of b.rooms || []) for (const k of m.tiles.slice(0, 4)) { n++; v += k; } return n ? (b.comfort < 2 ? 0 : b.comfort < 4 ? 1 : b.comfort < 6.5 ? 2 : b.comfort < 9 ? 3 : 4) : 0; };
const HOME_TIER = [0, 0, 1, 2, 3, 4, 4, 4];
export function housingDaily(s) {
  for (const p of s.people) if (p.home != null) { const b = s.building(p.home); if (!b || !b.beds || !b.done) p.home = null; }
  for (const p of s.adults()) {
    if (p.you || p.boss != null || p.guest) continue; const b = s.building(p.home); const mate = s.person(p.partner);
    if (mate && mate.home != null && mate.home !== p.home && (p.home == null || p.id > mate.id) && s.vacancy(s.building(mate.home)) > 0) { p.home = mate.home; continue; }
    if (b?.owner === p.id || (mate && b && b.owner === mate.id)) continue;
    const wish = HOME_TIER[p.cls || 0]; const now = b ? tierOf(b) : -1; if (b && (now >= wish || (p.id + s.day) % 5)) { if (rentOf(s, b) < p.income * 0.5 || p.income > s.unit * 0.4) continue; }
    // Procura cama: a melhor que o salário paga; sem renda, a mais barata da cidade.
    const need = familyOf(s, p).length; const list = s.buildings.filter((x) => x.beds && x.rentOut !== false && !x.site && x !== b && (x.owner === "town" || x.rentOut || s.person(x.owner)?.home !== x.id) && s.vacancy(x) >= Math.min(need, 2));
    let best = null; let bv = b ? 0.5 : -99; for (const x of list) { const r = rentOf(s, x) * Math.min(need, 2); if (b && r > p.income * 0.45) continue; const v = Math.min(tierOf(x), wish + 1) - (r / Math.max(s.unit * 0.3, p.income)) * 4 - now; if (v > bv) { bv = v; best = x; } }
    if (best) s.moveHome(p, best);
  }
  for (const k of s.people) if (k.age < ADULT) { const g = s.person(k.guardian); if (g && g.home !== k.home) k.home = g.home; }
}
export function rentsDaily(s) {
  for (const p of s.adults()) {
    const b = s.building(p.home); if (!b || p.away || (p.boss != null && p.boss === b.owner)) continue; const mate = s.person(p.partner); const mine = b.owner === p.id || mate?.id === b.owner;
    const rent = mine ? 0 : rentOf(s, b) * (1 + 0.5 * familyOf(s, p).filter((q) => q.age < ADULT).length); if (!rent) { p.arrears = 0; continue; } const q = Math.min(rent, p.money); p.money -= q;
    if (p.you) s.finance("Aluguel pago", -q, p); s.pay(b.owner, q, "Aluguéis");
    p.arrears = q < rent * 0.6 ? (p.arrears || 0) + 1 : Math.max(0, (p.arrears || 0) - 1);
    if (p.arrears > 6) { p.home = null; p.arrears = 0; if (p.you) s.emit("note", { p, text: "Você foi despejado por falta de pagamento." }); else s.log(`${p.name} foi despejado por aluguel atrasado.`, "bad"); }
  }
}

/** Compra, constrói, mobília, amplia ou reforma: no máximo uma decisão de vida por dia e por pessoa. */
export function dreams(s) {
  if (!s.settled) return;
  for (const p of s.adults().sort(() => s.rnd() - 0.5)) {
    if (p.you || p.boss != null || p.guest || p.age < 20 || (p.id + s.day) % 3) continue; const u = s.unit; const own = s.buildings.find((b) => b.owner === p.id && isHome(b)); const mate = s.person(p.partner);
    if (own?.site) continue;
    if (!own && !(mate && s.buildings.some((b) => b.owner === mate.id && isHome(b)))) { if ((p.cls || 0) >= 2 && p.money > 25 * u) buyOrBuild(s, p, mate); continue; }
    if (!own || p.home !== own.id) continue;
    const spare = p.money - 6 * u; if (spare < u) continue; const fam = familyOf(s, p).length; const tier = HOME_TIER[p.cls || 0];
    if (own.beds < fam && spare > 8 * u) { const type = p.cls > 2 && s.knowsFurn("bed2") ? "bed2" : s.knowsFurn("bed1") ? "bed1" : "mat"; const at = spotFor(s.world.st, own, type, s.rnd); const list = at ? [{ t: "furn", type, c: at[0], r: at[1] }] : s.adapt(extendPlan(s.world.st, own, s.rnd, type) || []); if (list.length) { const cost = planPrice(s, list) * 1.2; if (cost < spare) { p.money -= cost; openSite(s, own, list, "extend", cost, { payer: p.id }); continue; } } }
    if (decorate(s, p, own, spare, tier)) continue;
    if (tier > 1 && spare > 25 * u && s.rnd() < 0.2) restyle(s, p, own, tier, spare);
  }
}
/** O próximo móvel dos sonhos, conforme classe, gosto e o que falta em casa. */
function decorate(s, p, b, spare, tier) {
  const has = (f) => b.furn.some(f); const d = (o) => FURNITURE[o.type]; const h = HOBBY[hobbyOf(p)]; const list = [];
  if (!has((o) => d(o).cook)) list.push("stove0"); if (!has((o) => d(o).hyg > 60) && tier > 0) list.push(tier > 3 ? "bath" : "shower"); if (!has((o) => d(o).food > 10) && tier > 1) list.push("fridge1"); if (!has((o) => d(o).fun)) list.push(h[0]); if (!has((o) => o.type === "lamp")) list.push("lamp");
  if (tier > 0 && !has((o) => d(o).dress)) list.push("wardrobe1"); if (tier > 1) for (const t of [h[1], "sofa1", "plant", "books"]) if (!has((o) => o.type === t)) list.push(t); if (tier > 2) for (const t of [h[2], "rug", "washer", "tv1", "computer", "painting"]) if (!has((o) => o.type === t)) list.push(t); if (tier > 3) for (const t of ["piano", "aquarium", "statue", "wardrobe2", "tv2", "console"]) if (!has((o) => o.type === t)) list.push(t);
  for (const type of list.filter((t) => s.knowsFurn(t)).slice(0, 4)) {
    const cost = goodsPrice(s, FURNITURE[type].goods) * 1.35; if (cost > spare * 0.5) { p.saving = type; continue; } const at = spotFor(s.world.st, b, type, s.rnd); if (!at) continue; if (!acquire(s, p, FURNITURE[type].goods)) continue;
    lay(s, b, { t: "furn", type, c: at[0], r: at[1] }); s.world.st.rebuild(b); p.joy = Math.min(100, p.joy + 4); s.furnished = (s.furnished || 0) + 1; return true;
  }
  return false;
}
/** Peças de um móvel: primeiro nas lojas da cidade, depois por encomenda no atacado. */
export function acquire(s, p, goods) {
  const bag = {}; for (const [id, q] of Object.entries(goods)) {
    let left = q; for (const b of s.shops()) { if (left < 0.01) break; if (s.canBuyAt(b, id)) left -= s.sellTo(b, p, id, left, bag); }
    if (left > 0.01) { s.miss(id, left); const r = s.market.buy(bag, id, left, p.money, 1.3); p.money -= r.cost; left -= r.got; if (p.you) s.finance("Compras", -r.cost, p); }
    if (left > 0.05) { for (const [k, n] of Object.entries(bag)) p.money += s.market.sell(bag, k, n); return false; }
  }
  return true;
}
/** Reforma: troca paredes e pisos pelo material da classe nova. */
function restyle(s, p, b, tier, spare) {
  const [wall, floor, roof] = STYLES[styleOf(p)].steps[tier]; if (!s.knowsMat("w", wall) || !s.knowsMat("p", floor)) return; const plan = Plan.from(s.world.st, b, s.rnd); let n = 0;
  for (let i = 0; i < plan.wall.length; i++) { if (plan.wall[i] && plan.wall[i] !== wall) { plan.wall[i] = wall; n++; } if (plan.floor[i] && FLOORS[plan.floor[i]].tier < FLOORS[floor].tier && plan.floor[i] !== 8) { plan.floor[i] = floor; n++; } }
  if (n < 8) return; const list = plan.pieces(b); const cost = planPrice(s, list) * 1.2; if (cost > spare * 0.6) return; p.money -= cost; openSite(s, b, list, "restyle", cost, { payer: p.id, roof }); s.log(`${p.name} começou a reformar a casa em estilo ${STYLES[styleOf(p)].name}.`, "build");
}
function buyOrBuild(s, p, mate) {
  const tier = Math.max(1, HOME_TIER[p.cls]); const zones = HOME_ZONE[p.cls]; const fam = familyOf(s, p).length; const beds = Math.max(2, fam);
  const have = p.money + Math.min(p.money * 0.8, s.creditOf(p));
  const ready = s.buildings.filter((b) => isHome(b) && b.beds >= Math.min(beds, 2) && b.owner === "town" && !b.site && b.forSale !== false && s.peopleIn(b).length === 0).map((b) => [priceTag(s, b), b]).filter(([v, b]) => v < have * 0.9 && tierOf(b) >= tier - 1).sort((x, y) => tierOf(y[1]) - tierOf(x[1]))[0];
  if (ready) { const [v, b] = ready; if (v > p.money) s.borrow(p, v - p.money + s.unit); p.money -= v; s.gov.collect(v); b.owner = p.id; b.rentOut = false; s.moveHome(p, b); s.log(`${p.name} ${p.family} comprou uma casa em ${s.zoneName(b)}.`, "people"); return; }
  const lot = s.buildings.filter((b) => b.lot && b.owner === "town" && !b.area && !b.site && !b.use && zones.includes(b.zone)).sort((x, y) => zones.indexOf(x.zone) - zones.indexOf(y.zone) || s.rnd() - 0.5)[0]; if (!lot) return;
  const land = s.zoneLand(lot);
  for (let k = tier; k >= 1; k--) { const made = homePlan(lot, { beds, tier: k, style: styleOf(p), rnd: s.rnd, full: p.money > 60 * s.unit, hobby: hobbyOf(p) }); if (!made) continue; const list = s.adapt(made.plan.pieces(lot)); const cost = planPrice(s, list) * 1.2; if (cost + land > have * 0.92) continue; const total = cost + land; if (total > p.money - s.unit * 2) s.borrow(p, total - p.money + s.unit * 3); p.money -= total; s.gov.collect(land); lot.owner = p.id; lot.land = land; lot.rentOut = false; openSite(s, lot, list, "home", cost, { payer: p.id, roof: made.roof }); s.log(`${p.name} ${p.family} comprou um terreno em ${s.zoneName(lot)} e começou a construir.`, "build"); return; }
}

/* ---------- Novos negócios ---------- */
export function ventures(s) {
  if (!s.settled) return;
  for (const b of s.buildings) { const o = s.person(b.owner); if (b.use && b.area && !b.biz && !b.site && b.tenant == null && o && !o.you && s.day - (b.vacantAt ?? s.day) > 14) { const v = Math.min(valueOf(s, b) * 0.6, Math.max(0, s.gov.cash)); o.money += v; s.gov.cash -= v; b.owner = "town"; s.log(`${o.name} desistiu de um ponto vago.`, "people"); } } // Ponto parado custa caro.
  if (s.rnd() > 0.6) return; const u = s.unit; const kinds = s.demandByKind(); const [kind, score] = kinds[0] || []; if (!kind || score < 0.35) return;
  const folk = s.adults().filter((p) => !p.you && p.boss == null && !p.guest && p.age > 20 && p.age < 60 && (p.failed == null || s.day - p.failed > 20) && companiesList(s, p).every((b) => profitAvg(b) > 0) && companiesList(s, p).length < 1 + Math.floor((p.cls || 0) / 2)).map((p) => [p.money * (p.trait === "ambicioso" ? 2.4 : 1) * (0.7 + s.rnd() * 0.6), p]).sort((a, b) => b[0] - a[0]);
  const p = folk[0]?.[1]; if (!p) return; const def = KIND(kind); const zone = PLANTS[kind] || def.ind ? "ind" : "shop"; const cap = p.money * 0.85 + s.creditOf(p) * 0.8;
  const empty = s.buildings.filter((b) => b.zone === zone && b.use && !b.biz && !b.site && b.area && !s.person(b.owner)?.you && b.tenant == null);
  if (s.buildings.filter((b) => b.zone === zone && b.use && !b.biz && !b.site && b.tenant == null && (b.owner === "town" || b.area)).length < 1) return;
  const same = empty.find((b) => b.last === kind); const start = (b, buy) => { const v = buy ? priceTag(s, b) : 0; const seed = 14 * u; if (v + seed > p.money) s.borrow(p, v + seed - p.money + u); if (p.money < v + seed * 0.7) return false; p.money -= v; if (v) { s.gov.collect(v); b.owner = p.id; } else if (b.owner !== p.id) b.tenant = p.id; const q = Math.min(seed, p.money * 0.8); p.money -= q; b.till += q; s.startBiz(b, kind, p); return true; };
  if (same && cap > 12 * u) { start(same, same.owner === "town" && priceTag(s, same) < p.money * 0.5); return; }
  const land = s.buildings.find((b) => b.zone === zone && b.use && !b.area && !b.site && !b.biz && b.owner === "town" && b.tenant == null) || empty.find((b) => (b.owner === "town" || b.owner === p.id) && s.day - (b.vacantAt || 0) > 12); if (!land) return;
  const made = workPlan(land, { ...def, rnd: s.rnd, size: 0.8 + s.rnd() * 0.2 }); const probe = s.adapt(made.plan.pieces(land), land); const cost = planPrice(s, probe) * 1.15; const v = land.area ? priceTag(s, land) : s.zoneLand(land); if (cost + v + 8 * u > cap) return;
  if (land.area) s.world.st.clear(land); const total = cost + v + 8 * u; if (total > p.money) s.borrow(p, total - p.money + u); if (p.money < cost + v) return; p.money -= cost + v; s.gov.collect(v); land.owner = p.id; land.land = s.zoneLand(land); openSite(s, land, probe, "work", cost, { payer: p.id, roof: made.roof, biz: kind }); s.log(`${p.name} vai abrir: ${def.name}. A obra começou em ${s.zoneName(land)}.`, "build");
}
export { SHOPS, ITEMS, kin, shut, hire };
