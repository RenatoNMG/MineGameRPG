import { FURNITURE } from "../data/furniture.js";
import { BUILDINGS } from "../data/buildings.js";
import { recipeById } from "../data/recipes.js";
import { ROLES, SHOPS } from "../data/companies.js";
import { levelOf } from "../data/professions.js";
import { TRAITS } from "../data/people.js";
import { clamp } from "../core/util.js";
import { leaveJob } from "../sim/Labor.js";
import { ADULT } from "../sim/People.js";

/*
 * EMPREGOS — vagas, contratação, demissão, salário e carreira. Um contrato paga por hora, todo dia, ao fechar.
 * Cada vaga é um lugar de verdade: uma máquina, um balcão, um fogão, uma mesa de gerente, uma obra.
 */
const PUBLIC = { market: ["atendente", "comerciante"], hall: ["atendente", "comerciante"], school: ["professor", "administrador"], clinic: ["saude", "artesao"], townhall: ["servidor", "administrador"] };
const FIELD = { minerador: "mineiro" };

/** Lugares de trabalho de um imóvel, em ordem de importância. */
export function slotsOf(s, b) {
  if (b.site) return Array.from({ length: 3 }, () => ({ role: "construtor", prof: "construtor" }));
  const kind = b.type;
  if (PUBLIC[kind]) { const [role, prof] = PUBLIC[kind]; return Array.from({ length: BUILDINGS[b.type].jobs }, () => ({ role, prof })); }
  if (!b.lot) { const d = BUILDINGS[b.type]; return Array.from({ length: d.jobs || 0 }, () => ({ role: FIELD[d.prof] || "campo", prof: recipeById[b.recipe]?.prof || d.prof, field: true })); }
  if (!b.biz) return [];
  if (b.slots?.ver === b.ver && b.slots.n === b.biz.plan) return b.slots.list;
  const list = [];
  for (const o of b.furn || []) { const d = FURNITURE[o.type]; if (!o.indoor || o.auto) continue;
    if (d.counter) list.push({ rank: 0, o: o.id, role: "atendente", prof: "comerciante" });
    if (d.machine || d.kitchen) for (let i = 0; i < (d.jobs || 1); i++) { const r = recipeById[o.recipe]; list.push({ rank: (i ? 3 : 1) + (o.off ? 10 : 0), off: !!o.off, o: o.id, role: d.kitchen ? "cozinheiro" : "operario", prof: r?.prof || (d.kitchen ? "coletor" : "artesao"), level: r?.level || 0 }); }
    if (d.office) list.push({ rank: 2, o: o.id, role: "gerente", prof: "administrador", level: 2 });
  }
  list.sort((a, c) => a.rank - c.rank);
  Object.defineProperty(b, "slots", { value: { ver: b.ver, n: b.biz.plan, list }, writable: true, configurable: true, enumerable: false });
  return list;
}
export const slotCount = (s, b) => slotsOf(s, b).length;
/** Quantas pessoas o dono quer agora. */
export const wanted = (s, b) => Math.min(slotsOf(s, b).filter((q) => !q.off).length, b.hire ?? 99);
export const openings = (s, b) => Math.max(0, wanted(s, b) - b.workers.length);

/** Encaixa a equipe nos lugares: quem sabe mais fica com o que exige mais. */
export function assign(s, b) {
  const slots = slotsOf(s, b); const left = b.workers.map((id) => s.person(id)).filter(Boolean); b.posts = {};
  slots.slice(0, Math.max(left.length, 0) + 2).forEach((q, i) => {
    if (!left.length) return;
    const best = left.map((p) => [levelOf(p.xp[q.prof]) + (levelOf(p.xp[q.prof]) >= (q.level || 0) ? 5 : 0) + (p.job?.role === q.role ? 1 : 0) + (p.you ? 0.5 : 0), p]).sort((x, y) => y[0] - x[0])[0][1];
    left.splice(left.indexOf(best), 1); b.posts[best.id] = i; if (best.job) best.job.role = q.role; best.prof = q.prof;
  });
}
export const postOf = (s, b, p) => slotsOf(s, b)[b.posts?.[p.id]] || null;

const say = (p, d) => { (p.career ||= []).push(d); if (p.career.length > 8) p.career.shift(); };
export function hire(s, p, b) {
  const slots = slotsOf(s, b); const q = slots[b.workers.length] || slots[0]; if (!q) return false;
  leave(s, p, "trocou de emprego");
  p.job = { b: b.id, role: q.role, since: s.day, own: s.bossId(b) === p.id }; b.workers.push(p.id); p.prof = q.prof; p.unpaid = 0; p.idleDays = 0;
  assign(s, b); return true;
}
export function leave(s, p, why) {
  const j = p.job; if (!j) return;
  const b = s.building(j.b);
  if (b) { say(p, { name: s.nameOf(b), role: ROLES[j.role] || "Autônomo", from: j.since ?? s.day, to: s.day, why }); delete b.posts?.[p.id]; }
  leaveJob(s, p); p.path = null; p.act = null;
}
export function fire(s, p, why = "foi dispensado") { const b = s.building(p.job?.b); leave(s, p, why); p.unhappy = (p.unhappy || 0) + 1; if (b) s.emit("note", { p, text: `Você perdeu o emprego em ${s.nameOf(b)}.` }); }

/** Quanto esta vaga interessa a esta pessoa (moedas por dia, com gosto e distância). */
export function appeal(s, p, b, home = s.building(p.home)) {
  const q = slotsOf(s, b)[Math.min(b.workers.length, slotCount(s, b) - 1)]; if (!q) return 0;
  const far = home ? Math.hypot(home.c - b.c, home.r - b.r) : 30; const lvl = levelOf(p.xp[q.prof]);
  return s.wageFor(b, p, q) * 8 * (q.prof === p.dream ? 1.15 : 1) * (1 - Math.min(0.25, far / 500)) * (1 + (b.biz?.managed === s.day ? 0.05 : 0)) + lvl * 0.2;
}
export function accepts(s, p, b) {
  const slots = slotsOf(s, b); const free = slots.slice(0, wanted(s, b)); if (!free.length) return "Não há vagas.";
  if (b.workers.length >= wanted(s, b)) return "Não há vagas agora.";
  const q = slots[b.workers.length]; if (q?.level && levelOf(p.xp[q.prof]) < Math.min(q.level, 3) && s.adults().length > 12) return `A vaga pede experiência nível ${Math.min(q.level, 3)}.`;
  if (p.you && p.hyg < 22) return "Você precisa de um banho antes da entrevista.";
  if ((p.fired || {})[b.id] > s.day) return "Eles não querem você de volta tão cedo.";
  return null;
}

/** Uma vez por dia: pedidos de demissão, procura e trocas. */
export function jobMarket(s) {
  const list = s.adults().filter((p) => !p.you && p.boss == null && !p.guest).sort(() => s.rnd() - 0.5);
  // Enquanto um jogador procura emprego, três vagas simples esperam por ele. O balcão de uma loja sem ninguém não espera: a cidade precisa comer.
  const easy = (b) => !(slotsOf(s, b)[b.workers.length]?.level > 0) && !b.site && !(b.biz && SHOPS[b.biz.kind] && !b.workers.length); const keep = s.people.some((p) => p.you && !p.away && !p.job?.role) || !s.people.some((p) => p.you) && s.t < 8 ? 3 : 0;
  for (const p of list) {
    const b = s.building(p.job?.b);
    if (p.job && p.job.b != null && !b) p.job = null;
    if (p.age > 67 && p.money > 20 * s.unit) { if (p.job && !p.job.own) leave(s, p, "se aposentou"); continue; }
    if (p.job?.own) continue;
    if (b && (p.unpaid || 0) >= 2) { leave(s, p, "salário atrasado"); }
    const working = s.building(p.job?.b);
    if (working && (p.id + s.day) % 6) continue; // Quem tem emprego olha os classificados de vez em quando.
    let best = null; let bv = working ? appeal(s, p, working) * 1.18 : 0.35 * s.unit * (p.home == null ? 0.4 : 1);
    for (const x of s.workplaces()) { if (x === working || openings(s, x) < 1 || accepts(s, p, x)) continue; const v = appeal(s, p, x); if (v > bv) { bv = v; best = x; } }
    if (best && keep && easy(best) && s.workplaces().reduce((n, x) => n + (easy(x) ? openings(s, x) : 0), 0) <= keep) best = null;
    if (best) hire(s, p, best);
    else if (!p.job) { p.idleDays = (p.idleDays || 0) + 1; const pick = ["wood", "berry", "herb", "fiber", "stone", "clay", "meat"]; p.job = { item: pick[Math.floor(s.rnd() * pick.length)] }; s.gatherers[p.job.item] = (s.gatherers[p.job.item] || 0) + 1; p.prof = "coletor"; } else if (p.job.item) { p.idleDays = (p.idleDays || 0) + 1; if (s.rnd() < 0.3) { s.gatherers[p.job.item]--; p.job = null; } }
  }
  const adults = s.adults().filter((p) => p.age < 67); s.idle = adults.filter((p) => !p.you && !p.job?.role).length / Math.max(1, adults.length);
}

/** Força de uma hora desta pessoa neste ofício. */
export function effort(s, p, prof) {
  let m = (1 + 0.08 * levelOf(p.xp[prof])) * (TRAITS[p.trait]?.work || 1) * (0.82 + p.joy / 280);
  if (p.rest < 15) m *= 0.6; if (p.food < 15) m *= 0.55; if (p.sick) m *= 0.45; if (p.age > 62) m *= 0.8; if (p.wants.toolPower > s.t) m *= 1.1;
  return m;
}
export { ADULT, clamp };
export const companiesList = (s, p) => s.buildings.filter((b) => (b.biz || (!b.lot && b.owner !== "town")) && s.bossId(b) === p.id);
