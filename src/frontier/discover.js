import { DISCOVERIES, discoveryById, knowsKey, howText } from "../data/discoveries.js";
import { FURNITURE } from "../data/furniture.js";
import { FINDS, whereFound, placeById } from "../data/places.js";
import { levelOf, PROFESSIONS } from "../data/professions.js";
import { clamp } from "../core/util.js";
import { bagsNear, lacking, spend, takeFrom } from "./stores.js";

/*
 * DESCOBERTAS — a sociedade só aprende o que alguém viveu e experimentou.
 * oculta (falta base) → pista (falta vivência) → ideia (pode experimentar) → conhecimento. Dinheiro e nível não compram nada aqui.
 */
/** Quanto de uma condição já foi vivido. */
export function lived(s, key) {
  const [k, id] = key.split(":");
  if (k === "built") return s.doneLine(id); if (k === "find") return s.finds[id] ? 1 : 0; if (k === "site") return s.sites[id] || 0;
  if (k === "furn") { let n = 0; for (const o of s.world.st.furn.values()) if (o.type === id) n++; return n; }
  if (k === "level") return Math.max(0, ...s.people.filter((p) => p.you || p.boss != null).map((p) => levelOf(p.xp[id])));
  if (k === "day") return s.day; if (k === "pop") return s.people.filter((p) => !p.guest).length; return s.deeds[key] || 0;
}
const based = (s, d) => d.req.every((q) => q.split("|").some((id) => s.techs.has(id)));
export const steps = (s, d) => Object.entries(d.how).map(([key, of]) => ({ key, of, n: Math.min(of, lived(s, key)), ok: lived(s, key) >= of - 1e-6 }));
export function stateOf(s, d) { if (s.techs.has(d.id)) return "known"; if (!based(s, d)) return "hidden"; return s.taught[d.id] || steps(s, d).every((x) => x.ok) ? "idea" : "clue"; }
/** O que falta, dito sem entregar o segredo: um achado perdido só aponta para um lugar já conhecido. */
export function hint(s, step) {
  const [k, id] = step.key.split(":"); if (k !== "find") return howText(step.key, step.of); if (step.ok) return FINDS[id];
  const [place] = whereFound[id]; return s.known[place] ? `Algo que talvez esteja em: ${placeById[place].name}` : "Algo que ninguém daqui viu ainda";
}
export const progress = (list) => list.reduce((n, x) => n + clamp(x.n / x.of, 0, 1), 0) / Math.max(1, list.length);

/** De hora em hora: experiências vividas amadurecem em ideias. */
export function ponder(s) { for (const d of DISCOVERIES) if (!s.ideas[d.id] && stateOf(s, d) === "idea") { s.ideas[d.id] = { at: s.t, tries: 0 }; s.log(`Uma ideia: ${d.name}. Experimente para ter certeza.`, "idea"); s.emit("idea", { d }); } }

export function chanceOf(s, p, d) {
  if (d.sure) return 1; if (d.tip && s.finds[d.tip]) return 0.97;
  return clamp(0.45 + 0.07 * levelOf(p.xp[d.prof]) + 0.16 * (s.ideas[d.id]?.tries || 0) + (s.count("school") ? 0.1 : 0) + (p.wants.book > s.t ? 0.1 : 0), 0.2, 0.96);
}
export function placeText(at) { if (at === "hand") return "em qualquer lugar"; if (at === "fire") return "junto a um fogo aceso"; return `em: ${at.slice(2).split("|").map((x) => FURNITURE[x].name.toLowerCase()).join(" ou ")}`; }
/** Por que ainda não dá para experimentar (ou null). `stations`: o que há em volta. */
export function blocked(s, p, d, stations) {
  const now = stateOf(s, d); if (now === "known") return "Já faz parte do que vocês sabem."; if (now !== "idea") return "Ainda falta vivência para esta ideia.";
  if (d.at === "fire" ? !stations.has("fire") : d.at !== "hand" && !d.at.slice(2).split("|").some((x) => stations.has("m:" + x))) return `Experimente ${placeText(d.at)}.`;
  if (p.rest < 8) return "Você está cansado demais para experimentar."; return lacking(bagsNear(s, p), d.cost);
}
/** O resultado. O material é gasto antes; no erro, metade se salva e a próxima tentativa sai mais certa. */
export function attempt(s, p, d) {
  const idea = (s.ideas[d.id] ||= { at: s.t, tries: 0 }); const bags = bagsNear(s, p); if (lacking(bags, d.cost)) return null; const ok = s.rnd() < chanceOf(s, p, d);
  p.xp[d.prof] = (p.xp[d.prof] || 0) + d.h * 1.2; if (ok) { spend(bags, d.cost); learn(s, d, p); return true; }
  for (const [id, q] of Object.entries(d.cost)) takeFrom(bags, id, q * 0.5); idea.tries++; return false;
}
export function learn(s, d, p) {
  if (typeof d === "string") d = discoveryById[d]; if (s.techs.has(d.id)) return; s.techs.add(d.id); delete s.ideas[d.id]; s.diary.push({ id: d.id, d: s.day, by: p?.name || "" }); s.fieldK = null;
  s.log(`${p?.name || "Alguém"} descobriu: ${d.name}.`, "tech"); s.emit("tech", { d }); s.learned(d);
}
export const near = (s, n = 3) => DISCOVERIES.map((d) => [d, stateOf(s, d)]).filter(([, k]) => k === "idea" || k === "clue").map(([d, k]) => ({ d, state: k, k: k === "idea" ? 1 : progress(steps(s, d)) })).sort((a, b) => b.k - a.k || a.d.h - b.d.h).slice(0, n);
export { DISCOVERIES, discoveryById, knowsKey, PROFESSIONS };
