import { BUILDINGS, sizeOf } from "../data/buildings.js";
import { FURNITURE } from "../data/furniture.js";
import { recipeById } from "../data/recipes.js";
import { have, take, put, total } from "../sim/bag.js";
import { clamp } from "../core/util.js";
import { batch, roomOf } from "../city/Industry.js";

/*
 * ENERGIA — fontes, eixos e fios formam redes. Cada rede tem oferta e consumo; faltou força, tudo nela gira mais devagar.
 * Eixo (m) alcança pouco; eletricidade (e) vai longe com postes. Também mora aqui o que funciona sem ninguém: centrais e esteiras.
 */
export const REACH = { m: 9, e: 14 };
export const AUTO = 0.7; // Máquina sem operador rende 70%.
const mid = (b) => { const z = sizeOf(b); return [b.c + z.w / 2, b.r + z.h / 2]; };
const gapLot = (b, x, y) => { const z = sizeOf(b); return Math.hypot(clamp(x, b.c, b.c + z.w) - x, clamp(y, b.r, b.r + z.h) - y); };

/** Refaz as redes quando algo é construído ou demolido. */
export function wire(s) {
  const nets = []; const map = new Map(); const old = s.nets || [];
  for (const kind of ["m", "e"]) {
    const nodes = s.buildings.filter((b) => { const d = BUILDINGS[b.type]; return b.done && (d.gen?.kind === kind || (kind === "e" ? d.pole : d.post)); }); const seen = new Set();
    for (const a of nodes) { if (seen.has(a)) continue; const list = []; const stack = [a]; seen.add(a); while (stack.length) { const q = stack.pop(); list.push(q); const [x, y] = mid(q); for (const n of nodes) if (!seen.has(n)) { const [u, v] = mid(n); if (Math.hypot(u - x, v - y) <= REACH[kind]) { seen.add(n); stack.push(n); } } } const same = old.find((n) => n.kind === kind && n.list.some((q) => list.includes(q))); nets.push({ kind, list, gens: list.filter((q) => BUILDINGS[q.type].gen), out: same?.out || 0, use: same?.use || 0, draw: 0, k: same?.k ?? 1 }); }
  }
  for (const b of s.buildings) if (b.lot) map.set(b.id, nets.filter((n) => n.gens.length && n.list.some((q) => { const [x, y] = mid(q); return gapLot(b, x, y) <= REACH[n.kind] * 0.75; })));
  s.nets = nets; s.netOf = map;
}
/** Quanto uma fonte rende agora, de 0 a 1. */
export function flow(s, b) { const g = BUILDINGS[b.type].gen; if (g.burn) return have(b.stock, "coal") > 0.01 || have(b.stock, "charcoal") > 0.01 ? 1 : 0; if (g.wind) return clamp(0.62 + Math.sin(s.t / 5.3) * 0.34 + Math.sin(s.t / 2.1 + 1.7) * 0.24, 0.1, 1.15); return [1, 0.9, 1.05, 0.55][s.season]; }
export function flowEnergy(s, h) {
  if (!s.nets) wire(s);
  for (const n of s.nets) {
    if (!n.gens.length) continue; n.use = n.draw / Math.max(h, 1e-6); n.draw = 0; n.out = n.gens.reduce((v, b) => v + BUILDINGS[b.type].gen.out * flow(s, b), 0); n.k = n.use > n.out ? n.out / n.use : n.out > 0 ? 1 : 0;
    // Caldeiras queimam conforme a carga; paradas, só mantêm a pressão.
    const load = n.out ? clamp(n.use / n.out, 0.06, 1) : 0; for (const b of n.gens) { b.spin = flow(s, b) * (BUILDINGS[b.type].gen.burn ? load : 1); const burn = BUILDINGS[b.type].gen.burn; if (burn && n.use > 0.01) { let q = burn * load * h; q -= take(b.stock, "coal", q); if (q > 1e-6) take(b.stock, "charcoal", q * 1.25); } }
  }
}
/** Força que chega a uma máquina: 0 parada, 1 plena. Quem pergunta está usando. */
export function force(s, b, o, h) {
  const d = FURNITURE[o.type]; if (!d.drive) return 1; const list = (s.netOf?.get(b.id) || []).filter((n) => d.drive === "m" || n.kind === "e"); if (!list.length) return 0;
  const n = list.sort((x, y) => y.k * y.out - x.k * x.out)[0]; if (n.out <= 0) return 0; n.draw += d.power * h; return n.k;
}
export const hasForce = (s, b, o) => { const d = FURNITURE[o.type]; return !d.drive || (s.netOf?.get(b.id) || []).some((n) => (d.drive === "m" || n.kind === "e") && n.out > 0); };
export const electric = (s, b) => (s.netOf?.get(b.id) || []).some((n) => n.kind === "e" && n.out > 0 && n.k > 0.15);

/** Centrais de comando: até três máquinas elétricas por central, dia e noite, enquanto houver insumo e força. */
export function runAuto(s, h) {
  for (const b of s.buildings) {
    if (!b.lot || !b.furn?.length) continue; const heads = b.furn.filter((o) => FURNITURE[o.type].auto); if (!heads.length || !electric(s, b)) continue; let left = heads.reduce((n, o) => n + FURNITURE[o.type].auto, 0); for (const o of heads) force(s, b, o, h);
    for (const o of b.furn) {
      const d = FURNITURE[o.type]; if (!o.auto || !d.drive || o.broken || !o.recipe || left <= 0) continue; const r = recipeById[o.recipe]; if (!s.knows(r)) continue; left--; o.stuck = null;
      if (total(b.stock) > roomOf(b)) { o.stuck = "estoque lotado"; continue; } if (Object.entries(r.in).some(([id, q]) => have(b.stock, id) < q * 0.02)) { o.stuck = "sem insumo"; continue; }
      const k = force(s, b, o, h); if (!k) { o.stuck = "sem força"; continue; } if (batch(s, null, b, r, (AUTO * d.machine * k * (1 - (o.wear || 0) * 0.3) * h) / r.h, h)) wearOut(s, b, o, h);
    }
  }
}
export function wearOut(s, b, o, h) {
  s.deed("ran", h); o.wear = Math.min(1, (o.wear || 0) + h * 0.0032); o.usedAt = s.t; if (o.wear < 0.6 || s.rnd() > h * (o.wear - 0.55) * 0.06) return;
  o.broken = true; const boss = s.person(s.bossId(b)); if (boss?.you) s.emit("note", { p: boss, text: `Quebrou: ${FURNITURE[o.type].name.toLowerCase()} em ${s.nameOf(b)}.` });
}

/** Esteiras: ligam dois lugares seus e andam enquanto houver força em uma das pontas. */
export const BELT_RATE = 14;
export function runLinks(s, h) {
  for (const l of s.links) {
    const a = s.building(l.from); const b = s.building(l.to); if (!a || !b) { l.dead = true; continue; } const net = [...(s.netOf.get(a.id) || []), ...(s.netOf.get(b.id) || [])].find((n) => n.out > 0); l.on = false; if (!net) continue;
    const need = l.item ? new Set([l.item]) : exportsOf(a); const room = Math.max(0, (b.lot ? roomOf(b) : BUILDINGS[b.type].store || 30) - total(b.stock)); let left = Math.min(BELT_RATE * net.k * h, room);
    for (const id of need) { if (left <= 1e-6) break; const q = take(a.stock, id, left); if (q > 0) { put(b.stock, id, q); left -= q; l.on = true; l.last = id; } } if (l.on) net.draw += 0.5 * h;
  }
  if (s.links.some((l) => l.dead)) s.links = s.links.filter((l) => !l.dead);
}
/** Sem item escolhido, a esteira leva só o que o lugar produz, nunca o que ele consome. */
export function exportsOf(b) { const inn = new Set(); const out = new Set(); for (const o of b.furn || []) { const r = recipeById[o.recipe]; if (!r) continue; for (const id of Object.keys(r.in)) inn.add(id); for (const id of Object.keys(r.out)) out.add(id); } const r = recipeById[b.recipe]; if (r) { for (const id of Object.keys(r.out)) out.add(id); for (const id of Object.keys(r.in)) inn.add(id); } if (!out.size) for (const id of Object.keys(b.stock)) out.add(id); for (const id of inn) out.delete(id); return out; }
