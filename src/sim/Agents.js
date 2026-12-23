import { TILE } from "../core/util.js";
import { GATHER } from "../data/recipes.js";
import { ITEMS } from "../data/items.js";
import { BUILDINGS } from "../data/buildings.js";
import { tileCost } from "../world/tiles.js";
import { put } from "./bag.js";
import { productivity, practice, workAt, chooseJob, seasonMult } from "./Labor.js";
import { ADULT, eat, body, shop, socialize } from "./People.js";
import { buildAt } from "./Growth.js";

/* AGENTES — a rotina visível: acordar, trabalhar, ir ao mercado, conviver e dormir. Andar custa tempo de verdade. */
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
    const v = (s.pace || SPEED) * (s.city && p.wants.car > s.t && w.tiles[k] === 12 ? 1.8 : 1) / tileCost(w.tiles[k]) * (p.age < 8 || p.age > 65 ? 0.75 : 1);
    const step = v * h;
    if (Math.abs(dx) > Math.abs(dy) * 0.8) p.dir = dx < 0 ? "left" : "right"; else p.dir = dy < 0 ? "up" : "down";
    p.moving = true;
    if (step >= d) { p.x = tx; p.y = ty; h -= d / v; p.pi++; w.tread(k); if (p.pi >= p.path.length) p.path = null; } else { p.x += (dx / d) * step; p.y += (dy / d) * step; return 0; }
  }
  return h;
}

export function doorOf(b) { if (b.lot) { const q = b.doors?.[0]; return q ? [(q[2] + 0.5) * TILE, (q[3] + 1) * TILE - 6] : [(b.c + 0.5) * TILE, (b.r + b.h + 1) * TILE - 6]; } const d = BUILDINGS[b.type]; return d.flat ? [(b.c + 0.5 + (b.id % d.w)) * TILE, (b.r + 1 + (b.id % (d.h - 1))) * TILE] : [(b.c + d.w / 2) * TILE, (b.r + d.h + 1) * TILE - 6]; }
function spotIn(b, p) { const d = BUILDINGS[b.type]; if (b.done && !d.flat) return [(b.c + ((p.id * 3) % d.w) + 0.5) * TILE, (b.r + d.h + 1) * TILE - 6]; if (!b.done) return [(b.c + ((p.id * 5) % d.w) + 0.5) * TILE, (b.r + d.h + 1) * TILE - 6]; return [(b.c + ((p.id * 3 + Math.floor(p.shift || 0)) % d.w) + 0.5) * TILE, (b.r + 1 + (p.id % (d.h - 1)) + 0.6) * TILE]; }

function modeFor(s, p) {
  const h = (s.hour + ((p.id * 37) % 10) / 14) % 24;
  if (p.mode === "market" && !p.shopped && h > 17 && h < 23.5) return "market"; // Quem vem de longe ainda faz suas compras.
  if (h < 6 || h >= 21.6) return "sleep";
  if (p.age < 5) return "home";
  if (h < 17) return p.age < ADULT ? (s.count("school") && h < 13 ? "school" : "play") : p.sick && p.health < 45 ? "home" : "work";
  if (h < 18.8) return p.age < ADULT ? "play" : "market";
  return "social";
}

export function updateAgent(s, p, h) {
  p.moving = false;
  const mode = modeFor(s, p);
  const asleep = p.mode === "sleep" && !p.path;
  p.asleep = asleep;
  body(s, p, h, asleep);
  if (p.food < 58 && s.t > (p.nextMeal || 0)) { p.nextMeal = s.t + 1; feed(s, p); }
  if (mode !== p.mode) { p.mode = mode; begin(s, p, mode); }
  let left = walk(s, p, h);
  if (left <= 0 || p.path) return;
  if (mode === "work") work(s, p, left);
  else if (mode === "market" && !p.shopped) { p.shopped = true; shop(s, p); eat(s, p); }
  else if (mode === "social" && s.t > (p.nextTalk || 0)) { p.nextTalk = s.t + 0.6; const near = s.people.filter((q) => q !== p && !q.path && q.age >= 12 && Math.abs(q.x - p.x) < 110 && Math.abs(q.y - p.y) < 90); socialize(s, p, near); p.talk = near.length ? s.t + 0.35 : 0; } else if (mode === "play" && s.rnd() < h * 1.6) wander(s, p, s.world.center, 7);
}

export function feed(s, p) {
  if (p.age >= ADULT) { eat(s, p); return; }
  const g = s.person(p.guardian);
  if (g) { const own = g.food; g.food = p.food; eat(s, g); p.food = g.food; g.food = own; }
  // Criança com fome é problema de todos: a comunidade divide o que tem.
  if (p.food < 30) for (const id of ["bread", "berry", "vegetable", "fish", "grain"]) { const r = s.market.buy(p.inv, id, 1 / ITEMS[id].food, s.gov.cash); s.gov.pay(r.cost); if (r.got > 0.1) { eat(s, p); break; } }
}

function wander(s, p, c, rad) {
  for (let i = 0; i < 5; i++) {
    const x = (c.c + 0.5 + (s.rnd() * 2 - 1) * rad) * TILE;
    const y = (c.r + 0.8 + (s.rnd() * 2 - 1) * rad * 0.7) * TILE;
    const k = Math.floor((y - 4) / TILE) * s.world.cols + Math.floor(x / TILE);
    if (!s.world.solid[k] && goTo(s, p, x, y)) return;
  }
}

function begin(s, p, mode) {
  p.node = null; p.idle = false;
  const { center } = s.world;
  if (mode === "sleep" || mode === "home") {
    const b = s.building(p.home);
    if (b) goTo(s, p, ...doorOf(b)); else { const a = p.id * 1.3; goTo(s, p, (center.c + 0.5 + Math.cos(a) * 2.6) * TILE, (center.r + 0.8 + Math.sin(a) * 2) * TILE); }
  } else if (mode === "work") {
    if (!p.job || s.t >= (p.decideAt || 0) || (p.unhappy || 0) > 1 || p.food < 20) { chooseJob(s, p); p.decideAt = s.t + 40 + s.rnd() * 40; }
    p.shift = s.day;
  } else if (mode === "market") { p.shopped = false; const [x, y] = s.marketSpot(p); goTo(s, p, x, y); } else if (mode === "social") {
    const plazas = s.buildings.filter((b) => b.done && b.type === "plaza");
    const z = plazas.length && p.id % 3 ? plazas[p.id % plazas.length] : null;
    if (z) goTo(s, p, (z.c + 0.5 + (p.id % 3)) * TILE, (z.r + 1 + (p.id % 2)) * TILE + 6); else { const a = p.id * 2.4; goTo(s, p, (center.c + 0.5 + Math.cos(a) * (2 + p.id % 2)) * TILE, (center.r + 0.9 + Math.sin(a) * 2) * TILE); }
  } else if (mode === "school") { const b = s.buildings.find((x) => x.done && x.type === "school"); goTo(s, p, (b.c + (p.id % 4) + 0.5) * TILE, (b.r + 4) * TILE - 6); } else if (mode === "play") wander(s, p, center, 7);
}

function work(s, p, h) {
  const j = p.job;
  if (!j) { chooseJob(s, p); return; }
  if (j.rest) {
    p.decideAt = Math.min(p.decideAt || 0, s.t + 14);
    s.study(h * 0.1, p);
    if (s.rnd() < h * 0.5) wander(s, p, s.world.center, 6);
    return;
  }
  if (j.b != null) {
    const b = s.building(j.b);
    if (!b || (j.site && !b.need)) { p.job = null; return; }
    if (p.at !== b.id || p.node !== "in") { p.at = b.id; p.node = "in"; goTo(s, p, ...spotIn(b, p)); if (p.path) return; }
    if (j.site) buildAt(s, p, b, h); else { workAt(s, p, b, h); if (BUILDINGS[b.type].flat && s.rnd() < h * 0.5) { p.shift = (p.shift || 0) + 1; goTo(s, p, ...spotIn(b, p)); } }
    return;
  }
  const g = GATHER[j.item];
  if (!p.node || p.node === "in" || p.node.amount <= 0.01 || !p.node.cells) {
    const n = s.world.nearestNode(g.node, p.x, p.y, s.claimed, 1400);
    if (!n) { p.decideAt = 0; p.job && (s.gatherers[j.item]--, p.job = null); return; }
    p.node = n;
    if (!goTo(s, p, n.x, n.y, g.node === "shoal" ? 2 : 1)) { s.claimed.add(n.id); p.node = null; return; }
    s.claimed.add(n.id);
    if (p.path) return;
  }
  const want = g.rate * seasonMult(s, g) * productivity(s, p, g.prof) * h;
  const got = s.world.harvest(p.node, want, s.t);
  put(p.inv, j.item, got); s.made(j.item, got);
  for (const [id, k] of Object.entries(g.extra || {})) { put(p.inv, id, got * k); s.made(id, got * k); }
  practice(s, p, g.prof, h);
  p.dir = Math.abs(p.node.x - p.x) > 10 ? (p.node.x < p.x ? "left" : "right") : p.dir;
}
