import { BUILDINGS } from "../data/buildings.js";
import { have, put } from "./bag.js";

/* OBRAS — uma construção nasce como canteiro: precisa de material de verdade e de horas de trabalho. */
export const unlocked = (s, id) => s.knowsBuild(id);
export function startSite(s, type, c, r, owner) {
  const b = { id: s.nextId++, type, c, r, owner, done: false, need: { ...BUILDINGS[type].cost }, work: BUILDINGS[type].work, stock: {}, till: 0, workers: [], builders: [], recipe: null, wage: 0, since: s.t };
  if (BUILDINGS[type].lot) Object.assign(b, { lot: true, w: BUILDINGS[type].w, h: BUILDINGS[type].h, roof: 0, furn: [], rooms: [], beds: 0, store: 40 });
  s.buildings.push(b);
  s.world.place(b);
  s.paths.clear();
  return b;
}
export function startUpgrade(s, b, type) { b.next = type; b.need = { ...BUILDINGS[type].cost }; b.work = BUILDINGS[type].work; }
/** Orçamento: material a preço de hoje com folga, mais a mão de obra. */
export const costOf = (s, type) => Object.entries(BUILDINGS[type].cost).reduce((n, [id, q]) => n + s.market.price(id) * q, 0) * 1.1 + BUILDINGS[type].work * s.wageAvg * 0.75;
/** Dá para trabalhar enquanto o que já foi entregue sustenta o próximo passo. */
export const siteReady = (b) => { if (!Object.keys(b.need).length) return true; const d = BUILDINGS[b.next || b.type]; const missing = Object.values(b.need).reduce((a, x) => a + x, 0); const all = Object.values(d.cost).reduce((a, x) => a + x, 0); return d.work > 0 && b.work / d.work > missing / all + 0.001; };
export function deliver(b, id, n) { put(b.need, id, -n); if (have(b.need, id) < 0.02) delete b.need[id]; }
/** O último material pode chegar depois do trabalho pronto. */
export const checkDone = (s, b) => { if (b.need && b.work <= 0.05 && !Object.keys(b.need).length) finish(s, b); };

export function finish(s, b) {
  const type = b.next || b.type;
  const was = b.next ? BUILDINGS[b.type].name : null;
  b.builders = [];
  const o = s.person(b.owner);
  if (o) o.money += b.till; else s.gov.collect(b.till);
  b.till = 0; b.type = type; b.done = true; b.next = null; b.need = null; b.work = 0; b.builtAt = s.t;
  if (!b.lot) s.world.reindex(s.world.objectOf(b)); else s.world.st.rebuild(b);
  s.paths.clear();
  if (o) o.rep += 2;
  s.ready(b);
  if (!s.quiet) s.log(was && was !== BUILDINGS[type].name ? `${was} virou ${BUILDINGS[type].name}.` : `${BUILDINGS[type].name}: ${b.lot ? "cercado e pronto para construir" : "pronta para uso"}${o ? (o.you ? " (sua)" : `, de ${o.name}`) : ""}.`, "build");
  s.emit("built", { b });
}
