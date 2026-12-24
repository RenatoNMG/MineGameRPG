import { ITEMS, TOOLS } from "../data/items.js";
import { TRAITS } from "../data/people.js";
import { levelOf } from "../data/professions.js";
import { have, take } from "./bag.js";

/* TRABALHO — produtividade e prática. Vale igual para quem joga, para ajudantes e para moradores. */
export const bestTool = (p) => TOOLS.find((id) => have(p.inv, id) > 0) || null;
export const skill = (p, prof) => 1 + 0.08 * levelOf(p.xp[prof]);

/** Quantas "horas padrão" uma hora desta pessoa vale nesta profissão. */
export function productivity(s, p, prof) {
  const tool = bestTool(p);
  let m = skill(p, prof) * (tool ? ITEMS[tool].tool : 1) * (TRAITS[p.trait]?.work || 1);
  m *= 0.82 + p.joy / 280;
  if (p.rest < 15) m *= 0.6;
  if (p.food < 15) m *= 0.55;
  if (p.cold) m *= 0.85;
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
export const seasonMult = (s, x) => (x.season ? x.season[s.season] : 1);

export function leaveJob(s, p) {
  const j = p.job;
  if (j?.b != null) { const b = s.building(j.b); if (b) { const i = b.workers.indexOf(p.id); if (i >= 0) b.workers.splice(i, 1); } }
  if (j?.item) s.gatherers[j.item] = Math.max(0, (s.gatherers[j.item] || 1) - 1);
  p.job = null;
}
