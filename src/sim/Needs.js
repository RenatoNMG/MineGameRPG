import { FURNITURE } from "../data/furniture.js";
import { ITEMS } from "../data/items.js";
import { clamp } from "../core/util.js";
import { put } from "./bag.js";

/* NECESSIDADES — higiene e diversão, e o quanto cada cama e cada casa recuperam de verdade. */
export const LOSS = { hyg: 2.6, fun: 2.4 }; // Por hora acordado.

export function needs(p, h, asleep) {
  if (p.hyg == null) return;
  const k = asleep ? 0.35 : 1;
  p.hyg = clamp(p.hyg - LOSS.hyg * k * h, 0, 100);
  p.fun = clamp(p.fun - LOSS.fun * k * h, 0, 100);
}
/** Alegria que as necessidades somam ou tiram (usado no humor diário). */
export const needsMood = (p) => (p.hyg == null ? 0 : (p.hyg - 50) * 0.09 + (p.fun - 50) * 0.16);

/** Energia por hora de sono: cama, qualidade do quarto e estômago. */
export function sleepRate(s, p, o) {
  if (!o) return 6;
  const b = s.building(o.b); const room = b?.rooms?.[(o.indoor || 0) - 1];
  let v = FURNITURE[o.type].sleep * (1 - (o.wear || 0) * 0.3) + (room ? clamp(room.quality * 0.3, -1, 3.5) : -2);
  if (p.food < 20) v *= 0.7; if (p.sick) v *= 0.85;
  return Math.max(4, v);
}
export function spoilHome(s, b) {
  if (!b.pantry) return;
  const cold = (b.furn || []).some((o) => o.indoor && FURNITURE[o.type].food && FURNITURE[o.type].watts) && (!s.city || s.powered(b));
  for (const id of Object.keys(b.pantry)) put(b.pantry, id, -b.pantry[id] * (ITEMS[id].spoil || 0) * (cold ? 0.12 : 0.55));
}
