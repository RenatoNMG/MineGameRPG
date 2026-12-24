import { TILE } from "../core/util.js";
import { ITEMS } from "../data/items.js";
import { BUILDINGS } from "../data/buildings.js";
import { tileCost } from "../world/tiles.js";
import { ADULT, eat } from "./People.js";

/* AGENTES — andar pelo mundo e alimentar quem depende dos outros. Andar custa tempo de verdade. */
export const SPEED = 420; // Pixels de mundo por hora do jogo.

const at = (p) => [Math.floor(p.x / TILE), Math.floor((p.y - 4) / TILE)];

export function goTo(s, p, x, y, near = 0) {
  const w = s.world;
  let [c0, r0] = at(p);
  const c1 = Math.floor(x / TILE);
  const r1 = Math.floor((y - 4) / TILE);
  if (Math.abs(c0 - c1) <= near && Math.abs(r0 - r1) <= near) { p.path = null; return true; }
  const key = (r0 * w.cols + c0) * 32768 + r1 * w.cols + c1 + near * 0.1;
  let path = s.paths.get(key);
  if (path === undefined) { path = w.finder.find(c0, r0, c1, r1, near); if (s.paths.size > 4000) s.paths.clear(); s.paths.set(key, path); }
  if (!path) { p.path = null; return false; }
  p.path = path; p.pi = 0;
  return true;
}

/** Avança no caminho; devolve as horas que sobraram. */
export function walk(s, p, h) {
  const w = s.world;
  while (p.path && h > 0) {
    const k = p.path[p.pi];
    const c = k % w.cols;
    const r = Math.floor(k / w.cols);
    const jx = ((p.id * 7) % 13) - 6;
    const tx = (c + 0.5) * TILE + jx;
    const ty = (r + 1) * TILE - 8;
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    const v = (s.pace || SPEED) * (p.wants.car > s.t && w.tiles[k] === 12 ? 1.8 : 1) / tileCost(w.tiles[k]) * (p.age < 8 || p.age > 65 ? 0.75 : 1);
    const step = v * h;
    if (Math.abs(dx) > Math.abs(dy) * 0.8) p.dir = dx < 0 ? "left" : "right"; else p.dir = dy < 0 ? "up" : "down";
    p.moving = true;
    if (step >= d) { p.x = tx; p.y = ty; h -= d / v; p.pi++; w.tread(k); if (p.pi >= p.path.length) p.path = null; } else { p.x += (dx / d) * step; p.y += (dy / d) * step; return 0; }
  }
  return h;
}

export function doorOf(b) { if (b.lot) { const q = b.doors?.[0]; return q ? [(q[2] + 0.5) * TILE, (q[3] + 1) * TILE - 6] : [(b.c + 0.5) * TILE, (b.r + b.h + 1) * TILE - 6]; } const d = BUILDINGS[b.type]; return d.flat && d.h > 1 ? [(b.c + 0.5 + (b.id % d.w)) * TILE, (b.r + 1 + (b.id % (d.h - 1))) * TILE] : [(b.c + d.w / 2) * TILE, (b.r + d.h + 1) * TILE - 6]; }
export function feed(s, p) {
  if (p.age >= ADULT) { eat(s, p); return; }
  const g = s.person(p.guardian);
  if (g) { const own = g.food; g.food = p.food; eat(s, g); p.food = g.food; g.food = own; }
  // Criança com fome é problema de todos: a comunidade divide o que tem.
  if (p.food < 30) for (const id of ["bread", "berry", "vegetable", "fish", "grain"]) { const r = s.market.buy(p.inv, id, 1 / ITEMS[id].food, s.gov.cash); s.gov.pay(r.cost); if (r.got > 0.1) { eat(s, p); break; } }
}

