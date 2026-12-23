import { BUILDINGS, BUILDING_IDS, ROAD, housingOf } from "../data/buildings.js";
import { TECHS, techById } from "../data/techs.js";
import { ERAS } from "../data/eras.js";
import { TILE } from "../core/util.js";
import { T } from "../world/tiles.js";
import { have, put, take } from "./bag.js";
import { productivity, practice } from "./Labor.js";
import { ADULT } from "./People.js";

/* CRESCIMENTO — obras, plano do conselho, investidores, pesquisa, estradas e passagem das eras. */
export const homeTypes = ["apartment", "townhouse", "house", "shelter"];
export const unlocked = (s, id) => { const d = BUILDINGS[id]; return !d.tech || s.techs.has(d.tech); };

/* ---------- Obras ---------- */
export function startSite(s, type, c, r, owner) {
  const b = { id: s.nextId++, type, c, r, owner, done: false, need: { ...BUILDINGS[type].cost }, work: BUILDINGS[type].work, stock: {}, till: 0, workers: [], builders: [], recipe: null, wage: 0, since: s.t };
  if (BUILDINGS[type].lot) Object.assign(b, { lot: true, w: BUILDINGS[type].w, h: BUILDINGS[type].h, roof: 1, furn: [], rooms: [], beds: 0, store: 40 });
  s.buildings.push(b);
  s.world.place(b);
  s.paths.clear();
  return b;
}
export function startUpgrade(s, b, type) { b.next = type; b.need = { ...BUILDINGS[type].cost }; b.work = BUILDINGS[type].work; }
/** Orçamento: material a preço de hoje com folga, mais a mão de obra. */
export const costOf = (s, type) => Object.entries(BUILDINGS[type].cost).reduce((n, [id, q]) => n + s.market.ask(id) * q, 0) * 1.1 + laborOf(s, type);
export const laborOf = (s, type) => Math.max(BUILDINGS[type].coin * s.market.level, BUILDINGS[type].work * s.wageAvg * 0.75);
export const siteReady = (b) => { if (!Object.keys(b.need).length) return true; const d = BUILDINGS[b.next || b.type]; const missing = Object.values(b.need).reduce((a, x) => a + x, 0); const all = Object.values(d.cost).reduce((a, x) => a + x, 0); return b.work / d.work > missing / all + 0.001; };

export function supply(s, b) {
  if (s.person(b.owner)?.you && b.till <= 0) return;
  for (const [id, q] of Object.entries(b.need)) {
    const est = q * s.market.ask(id) * 1.3;
    if (b.till < est) pullFunds(s, b, est - b.till);
    const bag = {};
    const r = s.market.buy(bag, id, q, Math.max(0, b.till));
    b.till -= r.cost;
    deliver(b, id, r.got);
  }
  checkDone(s, b);
}
export function deliver(b, id, n) { put(b.need, id, -n); if (have(b.need, id) < 0.02) delete b.need[id]; }
/** O último material pode chegar depois do trabalho pronto. */
export const checkDone = (s, b) => { if (b.need && b.work <= 0.05 && !Object.keys(b.need).length) finish(s, b); };
export function pullFunds(s, b, n) {
  const o = s.person(b.owner);
  if (o?.you) return; // O jogador decide quanto investir em cada obra.
  if (o) { const q = Math.min(n, o.money * 0.7); o.money -= q; b.till += q; if (q < n * 0.5) b.till += s.gov.pay(Math.min(n - q, s.gov.cash * 0.3)); } else b.till += s.gov.pay(Math.min(n, s.gov.cash * 0.6));
}

export function buildAt(s, p, b, h) {
  if (!siteReady(b)) { p.idle = true; return; }
  p.idle = false;
  const k = productivity(s, p, "construtor") * h;
  b.work = Math.max(0, b.work - k);
  practice(s, p, "construtor", h);
  if (!(p.you && b.owner === p.id)) {
    const due = s.builderWage(b) * h * Math.min(1.8, productivity(s, p, "construtor"));
    if (b.till < due) pullFunds(s, b, due * 3);
    const q = Math.min(due, Math.max(0, b.till));
    b.till -= q; p.money += q; p.earned += q;
    if (p.you && q) s.finance("Salário", q, p);
    if (b.owner === "town") p.rep += h * 0.05;
  }
  checkDone(s, b);
}

export function finish(s, b) {
  const type = b.next || b.type;
  const was = b.next ? BUILDINGS[b.type].name : null;
  for (const id of [...b.builders]) { const p = s.person(id); if (p) { p.job = null; p.decideAt = 0; } }
  b.builders = [];
  const o = s.person(b.owner);
  if (o) o.money += b.till; else s.gov.collect(b.till);
  b.till = b.capital = b.base = 0; b.type = type; b.done = true; b.next = null; b.need = null; b.work = 0; b.builtAt = s.t;
  if (!b.lot) s.world.reindex(s.world.objectOf(b));
  s.paths.clear(); s.multCache = {};
  if (o) o.rep += 2;
  s.log(was && was !== BUILDINGS[type].name ? `${was} virou ${BUILDINGS[type].name}.` : `${BUILDINGS[type].name}: ${b.lot ? "cercado e pronto para construir" : "pronta para uso"}${o ? (o.you ? " (sua)" : `, de ${o.name}`) : ""}.`, "build");
  s.emit("built", { b });
}

/* ---------- Plano do conselho ---------- */
/** Conta o tipo e tudo que já evoluiu dele. */
export function countLine(s, type) {
  let n = 0;
  for (const b of s.buildings) { let t = b.next || b.type; while (t) { if (t === type) { n++; break; } t = BUILDINGS[t].from; } }
  return n;
}

export function plan(s) {
  const active = s.buildings.filter((b) => b.need && !s.person(b.owner)?.you).length;
  if (active >= 1 + Math.floor(s.people.length / 14)) return;
  const pop = s.people.length;
  const wish = [];
  const next = ERAS[s.era]?.need?.built || {};
  const planned = s.buildings.reduce((n, b) => n + (b.lot ? housingOf(b) : BUILDINGS[b.next || b.type].housing || 0), 0);
  const home = homeTypes.find((t) => unlocked(s, t) && s.supplied(BUILDINGS[t].cost));
  if (planned < pop + 3 && home) {
    const old = s.buildings.find((b) => b.done && !b.next && BUILDINGS[b.type].housing && homeTypes.indexOf(b.type) > homeTypes.indexOf(home) && !s.person(b.owner)?.you);
    const fresh = home === "shelter" || home === "house" || !old;
    wish.push([10, fresh ? home : home, fresh ? null : old]);
  }
  for (const id of BUILDING_IDS) {
    const d = BUILDINGS[id];
    if (!unlocked(s, id) || d.housing || d.lot || d.city) continue;
    const line = countLine(s, id);
    const want = Math.max(next[id] || 0, Math.min(d.max || 99, d.per ? Math.max(1, Math.round(pop / d.per)) : 1));
    if (line >= want && !d.from) continue;
    if (d.from) {
      const old = s.buildings.find((b) => b.done && !b.next && b.type === d.from && !s.person(b.owner)?.you);
      if (old && s.supplied(d.cost)) wish.push([2.5, id, old]);
      continue;
    }
    if (!s.supplied(d.cost)) { continue; }
    const same = s.buildings.filter((b) => b.done && b.type === id);
    if (same.length && d.jobs && same.some((b) => !b.workers.length)) continue; // Sobra vaga: não falta prédio, falta gente.
    let score = 3 + (want - line) / want + (next[id] && line < next[id] ? 5 : 0) + (id === "field" && s.hungry > 0.15 ? 4 : 0);
    if (s.gov.focus === d.group) score += 4;
    wish.push([score, id, null]);
  }
  // Conforto: quando sobra dinheiro, moradias antigas melhoram.
  if (home && home !== "shelter" && s.rnd() < 0.3) { const old = s.buildings.find((b) => b.done && !b.next && BUILDINGS[b.type].housing && homeTypes.indexOf(b.type) > homeTypes.indexOf(home) && !s.person(b.owner)?.you); if (old) wish.push([2, home, old]); }
  wish.sort((a, b) => b[0] - a[0]);
  for (const [, type, old] of wish.slice(0, 4)) {
    const cost = costOf(s, type);
    const d = BUILDINGS[type];
    let owner = old ? old.owner : "town";
    if (!old && !d.public) {
      const rich = s.people.filter((p) => !p.you && p.age >= 18 && p.money > cost * 0.9).sort((a, b) => b.money * (b.trait === "ambicioso" ? 3 : 1) - a.money * (a.trait === "ambicioso" ? 3 : 1))[0];
      if (rich) owner = rich.id;
    }
    const payer = s.person(owner);
    if (!payer && s.gov.cash < cost * 0.35) continue;
    if (old) { startUpgrade(s, old, type); if (payer) { const q = Math.min(payer.money * 0.7, cost); payer.money -= q; old.till += q; } return; }
    const site = s.world.findSite(type, s.rnd);
    if (!site) continue;
    const b = startSite(s, type, site.c, site.r, owner);
    if (payer) { payer.money -= cost * 0.8; b.till += cost * 0.8; s.log(`${payer.name} investiu numa obra: ${d.name}.`, "build"); } else s.log(`A comunidade começou uma obra: ${d.name}.`, "build");
    return;
  }
}

/* ---------- Estradas ---------- */
export function paveRoads(s) {
  if (!s.techs.has("roads") || s.gov.cash < 40 * s.market.level || have(s.market.stock, "stone") < 10) return;
  const { world: w } = s;
  const cells = [];
  for (let k = 0; k < w.tiles.length; k++) if (w.tiles[k] === T.PATH && !w.taken[k]) { const c = k % w.cols; const r = Math.floor(k / w.cols); const d = Math.hypot(c - w.center.c, r - w.center.r); if (d < 26) cells.push([d, c, r]); }
  cells.sort((a, b) => a[0] - b[0]);
  for (const [, c, r] of cells.slice(0, 4)) {
    const bag = {};
    const { got, cost } = s.market.buy(bag, "stone", ROAD.cost.stone, s.gov.cash);
    if (got < 0.9) return;
    s.gov.pay(cost); w.setTile(c, r, T.ROAD); s.roads++;
  }
  s.paths.clear();
}

/* ---------- Conhecimento ---------- */
export const available = (s) => TECHS.filter((t) => !s.techs.has(t.id) && t.era <= s.era && t.req.every((r) => s.techs.has(r)));
export function pickTech(s) {
  const list = available(s);
  if (!list.length) return null;
  const need = Object.keys(ERAS[s.era]?.need?.built || {}).map((b) => BUILDINGS[b].tech);
  const chain = new Set(need);
  for (const id of chain) for (const r of techById[id]?.req || []) chain.add(r);
  return list.sort((a, b) => a.cost * (chain.has(a.id) ? 0.45 : 1) - b.cost * (chain.has(b.id) ? 0.45 : 1))[0].id;
}
export function research(s) {
  if (!s.goal || s.techs.has(s.goal)) s.goal = pickTech(s);
  const t = techById[s.goal];
  if (!t || s.knowledge < t.cost) return;
  s.knowledge -= t.cost;
  s.techs.add(t.id);
  s.multCache = {};
  s.goal = null;
  s.log(`Descoberta: ${t.name}. ${t.desc}`, "tech");
  s.emit("tech", { t });
  s.goal = pickTech(s);
}

/* ---------- Eras ---------- */
export function eraProgress(s) {
  const e = ERAS[s.era];
  if (!e) return null;
  const known = TECHS.filter((t) => t.era === s.era && s.techs.has(t.id)).length;
  const list = [{ label: "Habitantes", n: s.people.length, of: e.need.pop }, { label: `Descobertas da ${ERAS[s.era - 1].name}`, n: known, of: e.need.techs }];
  for (const [id, n] of Object.entries(e.need.built)) list.push({ label: BUILDINGS[id].name, n: s.doneLine(id), of: n });
  return { era: e, list, k: list.reduce((a, x) => a + Math.min(1, x.n / x.of), 0) / list.length, ok: list.every((x) => x.n >= x.of) };
}
export function advance(s) {
  const q = eraProgress(s);
  if (!q?.ok) return;
  s.era++;
  s.eraAt.push(s.t);
  s.goal = pickTech(s);
  s.log(`Começa a ${q.era.name}. ${q.era.text}`, "era");
  s.emit("era", { era: q.era });
}
export { TILE, ADULT, take };
