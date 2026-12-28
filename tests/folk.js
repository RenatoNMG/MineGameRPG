import { World } from "../src/world/World.js";
import { generateWilds } from "../src/world/wilds.js";
import { Frontier } from "../src/frontier/Frontier.js";
import { stageOf, membersOf, worksOf, foodOf } from "../src/frontier/clans.js";

/* POVOS — roda só o mundo dos outros: sobrevivem, crescem e chegam à sociedade moderna sem ajuda? */
const pause = () => new Promise((r) => setTimeout(r));
export const census = (s) => Object.fromEntries(s.clans.map((c) => [c.id, { pop: membersOf(s, c).length, kids: membersOf(s, c).filter((p) => p.age < 14).length, stage: stageOf(c), techs: c.techs.length, food: Math.round(foodOf(c)), wood: Math.round(c.stock.wood || 0), stone: Math.round(c.stock.stone || 0), goods: Math.round(c.goods), works: worksOf(s, c).map((b) => b.type).join(" "), hp: Math.round(Math.min(...membersOf(s, c).map((p) => p.health))) }]));
export async function peoples(days = 150, each = 30, seed = 7) {
  const s = new Frontier(new World(generateWilds()), { seed }); s.found({ name: "Ana" }); const out = []; const t0 = performance.now();
  for (let d = 1; d <= days; d++) { Object.assign(s.you, { food: 90, rest: 90, health: 100 }); for (let i = 0; i < 48; i++) s.advance(0.5); if (d % each === 0) out.push([d, s.folk.length, census(s)]); if (d % 4 === 0) await pause(); }
  return { ms: Math.round(performance.now() - t0), out, s };
}
