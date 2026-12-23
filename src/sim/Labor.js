import { ITEMS, TOOLS } from "../data/items.js";
import { RECIPES, GATHER } from "../data/recipes.js";
import { BUILDINGS, stationOf } from "../data/buildings.js";
import { TECHS } from "../data/techs.js";
import { TRAITS } from "../data/people.js";
import { levelOf } from "../data/professions.js";
import { clamp } from "../core/util.js";
import { have, put, take } from "./bag.js";

/* TRABALHO — produtividade, escolha de emprego, planos das empresas e pagamento. Vale para NPCs e para o jogador. */
export const WORK_HOURS = 9;

export function techMult(s, prof) {
  if (s.city) return 1; // Na Cidade quem multiplica o trabalho são as máquinas.
  let m = s.multCache[prof];
  if (m) return m;
  m = 1;
  for (const t of TECHS) if (s.techs.has(t.id) && t.mult) m *= (t.mult[prof] || 1) * (t.mult.all || 1);
  if (s.count("power")) m *= 1.3;
  return (s.multCache[prof] = m);
}
export const bestTool = (p) => TOOLS.find((id) => have(p.inv, id) > 0) || null;
export const skill = (p, prof) => 1 + 0.08 * levelOf(p.xp[prof]);

/** Quantas "horas padrão" uma hora desta pessoa vale nesta profissão. */
export function productivity(s, p, prof) {
  const tool = bestTool(p);
  let m = skill(p, prof) * techMult(s, prof) * (tool ? ITEMS[tool].tool : 1) * (TRAITS[p.trait]?.work || 1);
  m *= 0.82 + p.joy / 280;
  if (p.rest < 15) m *= 0.6;
  if (p.food < 15) m *= 0.55;
  if (p.sick) m *= 0.4;
  if (p.age > 62) m *= 0.75;
  return m;
}
export function practice(s, p, prof, h) {
  const before = levelOf(p.xp[prof]);
  p.xp[prof] = (p.xp[prof] || 0) + h * 0.7 * (TRAITS[p.trait]?.learn || 1) * (s.count("school") ? 1.3 : 1) * (p.wants.book > s.t ? 1.25 : 1);
  const now = levelOf(p.xp[prof]);
  if (now > before) s.emit("level", { p, prof, level: now });
  // Ferramenta gasta com o uso.
  const tool = bestTool(p);
  if (tool) take(p.inv, tool, h / ITEMS[tool].uses);
}

export const recipesOf = (s, type) => RECIPES.filter((r) => r.at.includes(stationOf(type)) && s.knows(r));
export const seasonMult = (s, x) => (x.season ? x.season[s.season] : 1);

/* ---------- Empresas ---------- */
/** Lucro por hora padrão da receita, já contando com o que os outros planejam produzir hoje. */
export function margin(s, r, ahead = 0) {
  const m = s.market;
  let v = 0;
  const k = seasonMult(s, r);
  for (const [id, q] of Object.entries(r.out)) v += q * k * m.bid(id, (s.planned[id] || 0) + ahead * q);
  for (const [id, q] of Object.entries(r.in)) v -= q * m.ask(id);
  return v / r.h;
}

export function planBuilding(s, b) {
  const d = BUILDINGS[b.type];
  if (!d.jobs) return;
  if (d.public) { b.wage = s.gov.payroll(b); return; }
  const crew = Math.max(1, b.workers.length);
  const power = crew * WORK_HOURS * 1.5 * (d.bonus || 1);
  let best = null;
  let bv = -Infinity;
  for (const r of recipesOf(s, b.type)) {
    let v = margin(s, r, power / r.h / 2);
    for (const [id, q] of Object.entries(r.in)) {
      if (have(b.stock, id) + have(s.market.stock, id) < q * 1.5) { if (v > 0) s.market.want(id, (q * power) / r.h * 0.3); v = Math.min(v, 0) - 1; }
    }
    if (b.recipe === r.id && v > 0) v *= 1.35; // Trocar de produção todo dia desperdiça insumos.
    if (b.order === r.id) v += 1e6;
    if (v > bv) { bv = v; best = r; }
  }
  if (bv <= 0.02 * s.market.level) best = null; // Nada compensa: melhor parar do que produzir com prejuízo.
  b.recipe = best?.id || null;
  if (!best) { b.wage = 0; return; }
  const real = margin(s, best, power / best.h / 2) * (d.bonus || 1);
  b.margin = real;
  b.wage = Math.max(0, real * 0.62) * (b.payBoost || 1);
  for (const [id, q] of Object.entries(best.out)) s.planned[id] = (s.planned[id] || 0) + (q * power) / best.h;
  if (!b.workers.length) return;
  for (const [id, q] of Object.entries(best.in)) {
    const need = (q * power * 1.5) / best.h - have(b.stock, id);
    if (need <= 0) continue;
    if (b.till < need * s.market.ask(id)) fund(s, b, need * s.market.ask(id) - b.till);
    b.till -= s.market.buy(b.stock, id, need, Math.max(0, b.till)).cost;
  }
}

/** Capital de giro vem do dono; o da comunidade vem do cofre. */
export function fund(s, b, n) {
  const owner = s.person(b.owner);
  if (owner?.you) return; // O jogador decide quanto deixa no caixa.
  if (owner) { const q = Math.min(n, owner.money * 0.6); owner.money -= q; b.till += q; } else b.till += s.gov.pay(Math.min(n, s.gov.cash * 0.35));
}

export function workAt(s, p, b, h) {
  const d = BUILDINGS[b.type];
  const r = RECIPES.find((x) => x.id === b.recipe);
  const prof = r?.prof || d.prof;
  const power = productivity(s, p, prof) * h;
  if (d.study) s.study(power * d.study / WORK_HOURS / 1.6, p);
  if (d.public) { p.owed += b.wage * h * Math.min(1.6, skill(p, prof)); practice(s, p, prof, h); return; }
  if (!r) return;
  let batches = (power * (d.bonus || 1)) / r.h;
  for (const [id, q] of Object.entries(r.in)) batches = Math.min(batches, have(b.stock, id) / q);
  if (batches <= 0) { p.idle = true; return; }
  p.idle = false;
  for (const [id, q] of Object.entries(r.in)) take(b.stock, id, q * batches);
  const k = seasonMult(s, r);
  for (const [id, q] of Object.entries(r.out)) { put(b.stock, id, q * batches * k); s.made(id, q * batches * k); }
  if (p.id !== b.owner || !p.you) p.owed += (b.wage * batches * r.h) / (d.bonus || 1);
  practice(s, p, prof, h);
}

/** Fim do expediente: vende a produção, paga os salários e entrega o lucro ao dono. */
export function settle(s, b) {
  const d = BUILDINGS[b.type];
  const r = RECIPES.find((x) => x.id === b.recipe);
  if (b.autosell !== false) for (const id of Object.keys(b.stock)) if (!r?.in[id]) b.till += s.market.sell(b.stock, id, b.stock[id]);
  let paid = 0;
  for (const pid of b.workers) {
    const p = s.person(pid);
    if (!p || p.owed <= 0) continue;
    if (d.public) { const q = s.gov.pay(p.owed); pay(s, p, q); if (q < p.owed * 0.5) p.unhappy = (p.unhappy || 0) + 1; p.owed = 0; continue; }
    if (b.till < p.owed) fund(s, b, p.owed - b.till);
    const q = Math.min(p.owed, Math.max(0, b.till));
    b.till -= q; paid += q; pay(s, p, q);
    p.unhappy = q < p.owed * 0.5 ? (p.unhappy || 0) + 1 : 0;
    p.owed = 0;
  }
  if (d.public) return;
  const reserve = paid * 0.6 + (r ? Object.entries(r.in).reduce((n, [id, q]) => n + q * s.market.ask(id), 0) * 8 * Math.max(1, b.workers.length) : 0);
  const boss = s.person(b.owner)?.you;
  // Na empresa do jogador o capital investido fica no caixa; lucro é só o que o negócio gerou além dele.
  const profit = b.till - (boss ? Math.max(reserve, b.capital || 0) : reserve);
  b.profit = (b.profit || 0) * 0.8 + (boss ? b.till - (b.base || 0) : Math.max(0, profit)) * 0.2;
  b.base = b.till - Math.max(0, profit);
  if (profit > 0) {
    b.till -= profit;
    const owner = s.person(b.owner);
    if (owner) { owner.money += profit; if (owner.you) s.finance("Lucro das empresas", profit, owner); } else s.gov.collect(profit);
  }
}
function pay(s, p, q) { p.money += q; p.earned += q; if (p.you && q) s.finance("Salário", q, p); }

/* ---------- Escolha de trabalho ---------- */
export function gatherValue(s, p, item) {
  const g = GATHER[item];
  if (have(p.inv, item) > 20) return 0;
  const out = g.rate * seasonMult(s, g) * productivity(s, p, g.prof);
  const ahead = (s.gatherers[item] || 0) * out * WORK_HOURS * 0.8;
  let v = out * s.market.bid(item, ahead);
  for (const [id, k] of Object.entries(g.extra || {})) v += out * (k / g.rate) * 0.42 * s.market.bid(id);
  return v * 0.82; // Tempo perdido andando até o recurso.
}

export function leaveJob(s, p) {
  const j = p.job;
  if (j?.b != null) { const b = s.building(j.b); if (b) { const list = j.site ? b.builders : b.workers; const i = list.indexOf(p.id); if (i >= 0) list.splice(i, 1); } }
  if (j?.item) s.gatherers[j.item] = Math.max(0, (s.gatherers[j.item] || 1) - 1);
  p.job = null;
}
export function takeJob(s, p, job) {
  leaveJob(s, p);
  p.job = job;
  if (job.rest) return;
  if (job.b != null) { const b = s.building(job.b); (job.site ? b.builders : b.workers).push(p.id); p.prof = job.site ? "construtor" : job.prof; } else { s.gatherers[job.item] = (s.gatherers[job.item] || 0) + 1; p.prof = GATHER[job.item].prof; }
}

export function chooseJob(s, p) {
  const starving = p.food < 30 && p.money < 6 * s.market.level;
  let best = null;
  let bv = 0;
  const same = (j) => p.job && j.b === p.job.b && j.item === p.job.item && !j.rest === !p.job.rest && !!j.site === !!p.job.site;
  const consider = (job, v) => { if (same(job)) v *= 1.22; v *= s.rnd() * 0.16 + 0.92; if (v > bv) { bv = v; best = job; } };
  const own = p.job?.item;
  if (own) s.gatherers[own]--;
  for (const item of Object.keys(GATHER)) {
    if (!s.world.nodes[GATHER[item].node]?.length) continue;
    let v = gatherValue(s, p, item);
    if (starving && ITEMS[item].food) v = v * 3 + 5 * s.market.level;
    consider({ item }, v);
  }
  if (own) s.gatherers[own]++;
  if (!starving) for (const b of s.buildings) {
    if (b.need && !(s.person(b.owner)?.you && b.till < 3 * s.wageAvg)) {
      const crew = b.need ? 2 + Math.floor(BUILDINGS[b.next || b.type].work / 25) : 0;
      if (b.builders.length < crew || b.builders.includes(p.id)) consider({ b: b.id, site: true }, s.builderWage(b) * skill(p, "construtor") * (s.siteReady(b) ? 1 : 0.35));
    }
    const d = BUILDINGS[b.type];
    if (!b.done || !d.jobs || (p.unhappy || 0) > 2) continue;
    if (b.workers.length >= d.jobs && !b.workers.includes(p.id)) continue;
    const prof = RECIPES.find((r) => r.id === b.recipe)?.prof || d.prof;
    let v = d.public ? b.wage * Math.min(1.6, skill(p, prof)) : b.wage * productivity(s, p, prof);
    if (b.owner === p.id) v *= 1.4;
    if (prof === p.dream) v *= 1.12;
    consider({ b: b.id, prof }, v);
  }
  // Quando nada compensa, sobra tempo para conviver, ensinar e inventar: é daí que nasce o conhecimento.
  if (!starving && bv < 0.5 * s.market.level && p.money > 5 * s.market.level) best = { rest: true };
  if (best && !same(best)) takeJob(s, p, best); else if (!best && !p.job) takeJob(s, p, { item: "berry" });
  p.unhappy = 0;
}
export { clamp };
