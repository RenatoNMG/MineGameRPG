import { RECIPES, MACHINES, recipeById } from "../data/recipes.js";
import { FURNITURE } from "../data/furniture.js";
import { BUILDINGS, stationOf } from "../data/buildings.js";
import { SHOPS } from "../data/companies.js";
import { ITEMS } from "../data/items.js";
import { have, put, take, total } from "../sim/bag.js";
import { practice, seasonMult } from "../sim/Labor.js";
import { levelOf } from "../data/professions.js";
import { slotsOf, effort } from "./Work.js";
import { source, fund, wagePolicy, repair, book, POWER } from "./Books.js";

/* PRODUÇÃO — cada máquina escolhe sua receita, gasta insumo, energia e peças. Vale para fábricas, padarias, roças e minas. */
export const SHIFT = 8;
const FIELD = 1.35; // Tratores e ferramentas modernas do campo.
export const recipesFor = (s, type) => RECIPES.filter((r) => (MACHINES[r.id] || []).includes(type) && s.knows(r));
export const fieldRecipes = (s, b) => RECIPES.filter((r) => r.at.includes(stationOf(b.type)) && s.knows(r));

/** Ganho por hora padrão. `ahead`: o que ainda vai cair no mercado se todos fizerem o mesmo. */
export function margin(s, r, ahead = 0) {
  const m = s.market; const k = seasonMult(s, r); let v = 0;
  for (const [id, q] of Object.entries(r.out)) v += q * k * m.bid(id, (s.planned[id] || 0) + ahead * q);
  for (const [id, q] of Object.entries(r.in)) v -= q * m.ask(id, -ahead * q);
  return v / r.h;
}
function crewLevel(s, b, r) { let l = 0; for (const id of b.workers) { const p = s.person(id); if (p) l = Math.max(l, levelOf(p.xp[r.prof])); } return b.workers.length ? l : 3; }

/** Decide o dia da empresa: receita de cada máquina, insumos, vagas e salário. */
export function planPlant(s, b) {
  const boss = s.person(s.bossId(b)); const managed = !boss?.you || b.biz?.managed === s.day;
  if (!b.lot) return planField(s, b, boss);
  let worth = 0; let n = 0; const shop = SHOPS[b.biz.kind];
  for (const o of b.machines || []) {
    const d = FURNITURE[o.type]; const speed = d.machine * 1.1 * s.auto * (o.broken ? 0 : 1); const hours = SHIFT * speed; let best = null; let bv = -1e9;
    const list = recipesFor(s, o.type).filter((r) => !shop?.items.length || !boss || !managed || Object.keys(r.out).some((id) => shop.items.includes(id)));
    for (const r of list) {
      if (o.order && o.order !== r.id) continue;
      let v = margin(s, r, hours / r.h / 2); if (r.id === o.recipe) v = v * 1.15 + 0.1; if (r.level && crewLevel(s, b, r) < r.level) v = o.order ? v : -9; if (v > bv) { bv = v; best = r; }
    }
    const pay = bv * speed - (d.power || 0) * POWER; const on = !!best && !o.broken && (!!o.order || !managed || pay > s.minWage * 1.08);
    // Empresa do jogador sem gerente: a vaga continua aberta, mas no automático a máquina não trabalha no prejuízo.
    o.idle = !managed && !o.order && pay <= 0;
    o.offDays = on ? 0 : (o.offDays || 0) + 1; const off = o.offDays > (o.recipe ? 2 : 0);
    if ((best && o.recipe !== best.id) || !!o.off !== off) { b.biz.plan = (b.biz.plan || 0) + 1; }
    o.off = off; if (best && on) o.recipe = best.id;
    if (!on) continue;
    worth += Math.max(0, pay); n++; for (const [id, q] of Object.entries(best.out)) s.planned[id] = (s.planned[id] || 0) + (q * hours) / best.h;
    // Com dono NPC ou gerente, os insumos do dia e os consertos são automáticos.
    if (managed && n <= b.workers.length) { for (const [id, q] of Object.entries(best.in)) { const need = (q * hours * 1.15 * (d.jobs || 1)) / best.h - have(b.stock, id); if (need > 0) { const est = need * s.market.price(id) * 1.2; if (b.till < est) fund(s, b, est - b.till); source(s, b, id, need); } } }
    if (managed && ((o.wear || 0) > 0.55 || o.broken)) repair(s, b, o);
  }
  if (managed) for (const o of b.machines || []) if (o.broken) repair(s, b, o);
  b.worth = n ? worth / n : s.minWage; if (!shop) wagePolicy(s, b, b.worth);
}
function planField(s, b, boss) {
  const d = BUILDINGS[b.type]; let best = null; let bv = -1e9;
  for (const r of fieldRecipes(s, b)) { if (b.order && b.order !== r.id) continue; let v = margin(s, r, (SHIFT * FIELD * d.jobs) / r.h / 2); if (r.id === b.recipe) v *= 1.12; if (v > bv) { bv = v; best = r; } }
  b.recipe = best?.id || null; if (!best) return; b.worth = bv * FIELD * (d.bonus || 1) * 1.05; b.hire = b.worth > s.minWage * 1.05 ? d.jobs : boss?.you ? d.jobs : 1;
  for (const [id, q] of Object.entries(best.out)) s.planned[id] = (s.planned[id] || 0) + q * SHIFT * FIELD * b.workers.length;
  for (const [id, q] of Object.entries(best.in)) { const need = q * SHIFT * FIELD * 1.2 * b.workers.length - have(b.stock, id); if (need > 0) { const est = need * s.market.price(id) * 1.2; if (b.till < est) fund(s, b, est - b.till); source(s, b, id, need); } }
  wagePolicy(s, b, b.worth);
}

/** Uma fatia de hora de trabalho no posto. Devolve false se faltou insumo, espaço, luz ou conserto. */
export function produce(s, p, b, slot, h) {
  if (slot.field) {
    const r = recipeById[b.recipe]; if (!r) return false; const d = BUILDINGS[b.type];
    return batch(s, p, b, r, (effort(s, p, r.prof) * FIELD * (d.bonus || 1) * h) / r.h, h);
  }
  const o = s.world.st.furn.get(slot.o); if (!o || o.broken || b.dark) return false; const d = FURNITURE[o.type]; const r = recipeById[o.recipe]; if (!r || o.idle || (o.off && !p.you)) return false;
  if (r.level && levelOf(p.xp[r.prof]) < r.level) { practice(s, p, r.prof, h); if (levelOf(p.xp[r.prof]) < r.level - 2) return false; }
  const ok = batch(s, p, b, r, (effort(s, p, r.prof) * s.auto * (d.machine || 1.4) * (1 - (o.wear || 0) * 0.3) * h) / r.h, h);
  if (ok) { b.kwh = (b.kwh || 0) + (d.power || 0) * h; o.wear = Math.min(1, (o.wear || 0) + h * 0.0028); o.usedAt = s.t; if (o.wear > 0.6 && s.rnd() < h * (o.wear - 0.55) * 0.06) { o.broken = true; if (s.person(s.bossId(b))?.you) s.emit("note", { p: s.person(s.bossId(b)), text: `Quebrou: ${d.name.toLowerCase()} em ${s.nameOf(b)}.` }); } }
  return ok;
}
/** Unidades que cabem no imóvel: caixotes, paletes e o próprio chão. */
export const roomOf = (b) => (b.store || 40) + (b.area || 0) * 4;
function batch(s, p, b, r, n, h) {
  for (const [id, q] of Object.entries(r.in)) n = Math.min(n, have(b.stock, id) / q); if (n <= 1e-5) return false;
  if (b.lot && total(b.stock) > roomOf(b)) return false;
  for (const [id, q] of Object.entries(r.in)) take(b.stock, id, q * n);
  const k = seasonMult(s, r); for (const [id, q] of Object.entries(r.out)) { put(b.stock, id, q * n * k); s.made(id, q * n * k); }
  practice(s, p, r.prof, h); return true;
}
/** O que a empresa ainda vai consumir: isso não se vende. */
export function inputsOf(b) { const set = new Set(); if (!b.lot) for (const id of Object.keys(recipeById[b.recipe]?.in || {})) set.add(id); for (const o of b.machines || []) for (const id of Object.keys(recipeById[o.recipe]?.in || {})) set.add(id); for (const o of b.furn || []) if (FURNITURE[o.type].kitchen) for (const id of Object.keys(recipeById[o.recipe]?.in || {})) set.add(id); return set; }
/** Fim do dia: guarda-se um pouco para clientes diretos e o resto vai ao atacado. */
export function sellOut(s, b) {
  if (b.biz?.kind === "depot") { // Distribuidora: segura o estoque até o preço subir.
    if (b.autosell !== false) for (const id of Object.keys(b.stock)) if (s.market.price(id) > ITEMS[id].base * 1.02) { const v = s.market.sell(b.stock, id, b.stock[id] * 0.4); if (v) book(b, "sales", v); } return;
  }
  if (b.autosell === false || (b.biz && SHOPS[b.biz.kind])) return; const keep = inputsOf(b);
  for (const id of Object.keys(b.stock)) { if (keep.has(id) || id === "equip") continue; const n = b.stock[id] * (b.lot ? 0.7 : 0.85); const v = s.market.sell(b.stock, id, n); if (v) book(b, "sales", v); }
}
export { slotsOf };
