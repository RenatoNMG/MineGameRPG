import { PLACES, placeById, FINDS } from "../data/places.js";
import { ITEMS } from "../data/items.js";
import { TILE } from "../core/util.js";
import { T } from "../world/tiles.js";
import { BRIDGE, regionOf } from "../world/wilds.js";
import { bestTool } from "../sim/Labor.js";
import { have, put, take } from "../sim/bag.js";
import { levelOf } from "../data/professions.js";
import { bagsNear, lacking, spend } from "./stores.js";
import { discoveryById } from "../data/discoveries.js";

/* EXPLORAÇÃO — neblina no mapa, lugares com camadas, perigo e achados que abrem descobertas. */
export const CHUNK = 6;
export const fogSize = (w) => ({ w: Math.ceil(w.cols / CHUNK), h: Math.ceil(w.rows / CHUNK) });
export const seenAt = (s, c, r) => !!s.seen[Math.floor(r / CHUNK) * fogSize(s.world).w + Math.floor(c / CHUNK)];
export function look(s, c, r, rad = 1) {
  const z = fogSize(s.world); const x0 = Math.floor(c / CHUNK); const y0 = Math.floor(r / CHUNK); let fresh = false;
  for (let y = y0 - rad; y <= y0 + rad; y++) for (let x = x0 - rad; x <= x0 + rad; x++) if (x >= 0 && y >= 0 && x < z.w && y < z.h && (x - x0) ** 2 + (y - y0) ** 2 <= rad * rad + 1 && !s.seen[y * z.w + x]) { s.seen[y * z.w + x] = 1; fresh = true; }
  return fresh;
}
/** A cada instante do jogador: abre a neblina, reconhece lugares e diz o nome das regiões novas. */
export function scout(s, p) {
  const c = Math.floor(p.x / TILE); const r = Math.floor(p.y / TILE); if (p.spot === `${c}:${r}`) return null; p.spot = `${c}:${r}`; const out = { map: look(s, c, r) };
  for (const q of PLACES) if (!s.known[q.id] || s.known[q.id] === 1) { if (Math.hypot(q.c - c, q.r - r) < 8) { s.known[q.id] = 2; look(s, q.c, q.r); out.place = q; out.map = true; } }
  const name = regionOf(c, r); if (!s.regions[name]) { s.regions[name] = s.day; out.region = name; } return out.map || out.region ? out : null;
}

export const stageOf = (s, id) => placeById[id].stages[s.sites[id] || 0] || null;
/** O que o próximo passo pede e se já se tem. */
export function demands(s, p, stage) {
  const n = stage.need; const out = []; const tool = ITEMS[bestTool(p)]?.tool || 1;
  if (n.tool) out.push({ text: `Ferramenta de ${{ 1.25: "pedra", 1.6: "cobre", 1.8: "bronze", 2: "ferro", 2.5: "aço" }[n.tool]} ou melhor`, ok: tool >= n.tool });
  if (n.light) out.push({ text: n.light > 1 ? "Lampião" : "Tocha ou lampião", ok: have(p.inv, "lantern") > 0.05 || (n.light < 2 && have(p.inv, "torch") >= 0.98) });
  if (n.tech) out.push({ text: s.techs.has(n.tech) ? `Saber: ${discoveryById[n.tech].name}` : "Um conhecimento que ainda falta", ok: s.techs.has(n.tech) });
  for (const f of n.finds || []) out.push({ text: s.finds[f] ? FINDS[f] : "Uma luz que ainda não foi achada", ok: !!s.finds[f] });
  const bags = bagsNear(s, p); for (const [id, q] of Object.entries(n.items || {})) out.push({ text: `${q} ${ITEMS[id].name.toLowerCase()}`, ok: !lacking(bags, { [id]: q }) });
  return out;
}
export const danger = (p, stage) => stage.risk * (1 - 0.05 * Math.min(8, levelOf(p.xp.minerador))) * (p.rest < 25 ? 1.8 : 1);
export function pay(s, p, stage) {
  const n = stage.need; spend(bagsNear(s, p), n.items || {}); if (n.light) { if (have(p.inv, "lantern") > 0.05) take(p.inv, "lantern", 0.08); else take(p.inv, "torch", 1); }
}
/** Fim da exploração: achados, itens, pistas e, com azar, um ferimento. */
export function reward(s, p, id, stage) {
  s.sites[id] = (s.sites[id] || 0) + 1; const hurt = s.rnd() < danger(p, stage) ? 12 + s.rnd() * 22 : 0; if (hurt) p.health = Math.max(4, p.health - hurt);
  for (const [k, q] of Object.entries(stage.items)) { put(p.inv, k, q); s.deed("made:" + k, q); } if (stage.coins) { p.money += stage.coins; s.finance("Achados", stage.coins, p); }
  for (const f of stage.finds) s.finds[f] = s.day + 1; for (const q of stage.clue) if (!s.known[q]) s.known[q] = 1; if (stage.reveal) { const q = placeById[id]; look(s, q.c, q.r, Math.ceil(stage.reveal / CHUNK)); }
  if (stage.opens === "bridge") mendBridge(s); p.xp.minerador = (p.xp.minerador || 0) + stage.h * 0.8; p.fun = Math.min(100, (p.fun ?? 60) + 12); s.deed("explored", 1);
  s.log(`${p.name} explorou: ${placeById[id].name}. ${stage.finds.length ? `Achado: ${stage.finds.map((f) => FINDS[f]).join(", ")}.` : ""}`, "find"); return hurt;
}
export function mendBridge(s) { const w = s.world; for (let c = BRIDGE.from - 6; c < BRIDGE.to + 6; c++) for (const r of [BRIDGE.r, BRIDGE.r + 1]) if (w.tile(c, r) === T.WATER) { w.setTile(c, r, T.PATH); w.fix(r * w.cols + c); } s.paths.clear(); }
export { PLACES, placeById, FINDS, regionOf };
