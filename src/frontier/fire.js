import { TILE, clamp } from "../core/util.js";
import { BUILDINGS, sizeOf } from "../data/buildings.js";
import { FURNITURE } from "../data/furniture.js";
import { have, take } from "../sim/bag.js";
import { climateAt } from "../world/lands.js";

/* FOGO E FRIO — a fogueira come lenha de verdade; sem ela, sem teto e sem roupa, a noite cobra saúde. */
/** Horas de fogo por madeira. O anel de pedras guarda melhor o calor. */
const PER_WOOD = { campfire: 1.5, hearth: 2.6 };
const REACH = 130;
export const isFire = (b) => !!BUILDINGS[b.type].fire && b.done;
export const burning = (b) => (b.fuel || 0) > 0;
export const capOf = (b) => BUILDINGS[b.type].fire;

export function burnFires(s, h) {
  const list = (s.fires = s.buildings.filter(isFire)); let any = false;
  for (const b of list) if (burning(b)) { any = true; b.fuel = Math.max(0, b.fuel - h * (s.season === 3 ? 1.25 : 1)); if (!b.fuel) s.fireOut(b); }
  if (any) s.deed("burn", h);
}
/** Põe lenha; se estava apagada, acende. Devolve quanta madeira usou. */
export function stoke(s, b, bag, n) {
  const k = PER_WOOD[b.type]; const q = take(bag, "wood", Math.min(n, have(bag, "wood"), Math.max(0, capOf(b) - (b.fuel || 0)) / k)); b.fuel = (b.fuel || 0) + q * k; return q;
}
export const nearFire = (s, x, y) => [...(s.fires || []), ...(s.camps || [])].some((b) => burning(b) && Math.hypot((b.c + 0.5) * TILE - x, (b.r + 0.7) * TILE - y) < REACH);
export const gapTo = (b, x, y) => { const z = sizeOf(b); return Math.hypot(clamp(x, b.c * TILE, (b.c + z.w) * TILE) - x, clamp(y, b.r * TILE, (b.r + z.h) * TILE) - y); };

/** Saúde perdida por hora de frio neste momento. Zero junto ao fogo ou num dia ameno. */
export function chillOf(s, p) {
  const night = s.hour < 6.5 || s.hour > 19.5; const season = climateAt(p.x, p.y, s.season); const winter = season === 3; if (!night && !winter) return 0;
  if (nearFire(s, p.x, p.y)) return 0;
  let d = winter ? (night ? 2.8 : 1.1) : season === 1 ? 0.9 : 1.6;
  if (p.wants.clothes > s.t) d *= 0.4;
  const b = s.building(p.home); const { st } = s.world; const k = st.key(Math.floor(p.x / TILE), Math.floor((p.y - 2) / TILE));
  if (b && (p.asleep || p.mode === "sleep") && gapTo(b, p.x, p.y) < 70) { const cook = (b.furn || []).some((o) => o.indoor && FURNITURE[o.type].cook); d *= b.lot ? (cook ? 0 : 0.15) : 0.3; } else if (st.room[k]) d *= 0.25;
  return d < 0.12 ? 0 : d;
}
