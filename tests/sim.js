import { World } from "../src/world/World.js";
import { generateValley } from "../src/world/valley.js";
import { Society } from "../src/sim/Society.js";

/** Roda a sociedade sem tela. O jogador fica de fora: a comunidade precisa se sustentar sozinha. */
export function createSim(seed = 1, { solo = true } = {}) {
  const s = new Society(new World(generateValley()), { seed });
  s.found();
  if (solo) { const you = s.you; s.people.splice(s.people.indexOf(you), 1); s.byId.clear(); s.youId = null; }
  return s;
}
export function summary(s) {
  const n = (v) => Math.round(v * 10) / 10;
  const jobs = {}; for (const p of s.adults()) { const j = p.job?.item || (p.job?.site ? "obra" : s.building(p.job?.b)?.type) || "-"; jobs[j] = (jobs[j] || 0) + 1; }
  const b = {}; for (const x of s.buildings) b[x.type + (x.need ? "*" : "")] = (b[x.type + (x.need ? "*" : "")] || 0) + 1;
  return `d${s.day} era${s.era} pop${s.people.length} fome${n(s.hungry * 100)}% joy${n(s.avgJoy)} nivel${n(s.market.level)} idx${n(s.market.index())} $tot${n(s.money())} merc${n(s.market.cash)} gov${n(s.gov.cash)} sal${n(s.wageAvg)} vol${n(s.market.volume)} pib${n(s.gdp)} conh${n(s.knowledge)}(${n(s.studyRate)}/d)->${s.goal} tec${s.techs.size} estradas${s.roads} mortes${JSON.stringify(s.deaths)}\n   ${JSON.stringify(b)}\n   ${JSON.stringify(jobs)}`;
}
export async function run(seed, days, every = 40) {
  const s = createSim(seed);
  const out = [];
  const t0 = performance.now();
  for (let d = 0; d < days; d++) { s.advance(24); if ((d + 1) % every === 0) out.push(summary(s)); if (d % 10 === 0) await new Promise((r) => setTimeout(r)); }
  out.push(`${Math.round(performance.now() - t0)} ms`);
  window.S = s;
  return out.join("\n");
}
export const dump = (s) => JSON.stringify({ obra: s.buildings.filter((b) => b.need).map((b) => [b.next || b.type, b.need, +b.work.toFixed(1), Math.round(b.till), b.builders.length, b.owner]), estoque: Object.entries(s.market.stock).map(([k, v]) => `${k} ${Math.round(v)}/${Math.round(s.market.target(k))} @${s.market.price(k).toFixed(1)}`).join(", "), ricos: s.people.map((p) => Math.round(p.money)).sort((a, b) => b - a).join(" "), obitos: (s.obits || []).filter((o) => o[1] !== "de velhice").slice(-14).map((o) => o.join("/")).join(" ") });
/** Uma semente por worker, em paralelo: mostra se o equilíbrio é regra ou sorte. */
export function start(seeds, days) {
  const jobs = seeds.map((seed) => new Promise((ok) => { const w = new Worker(new URL("./sim.worker.js", import.meta.url), { type: "module" }); w.onmessage = (e) => { ok(e.data); w.terminate(); }; w.onerror = (e) => ok({ seed, text: String(e.message), error: true }); w.postMessage({ seed, days }); }));
  window.results = null;
  return Promise.all(jobs).then((r) => (window.results = r));
}
