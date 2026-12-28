import { TILE, clamp, seeded } from "../core/util.js";
import { GOALS, FEATS, EVENTS } from "../data/wonders.js";
import { ITEMS, FOODS } from "../data/items.js";
import { T } from "../world/tiles.js";
import { have, put, take } from "../sim/bag.js";
import { stageOf as stageOfPlace, PLACES, look } from "./explore.js";

/* MARAVILHAS — o cachorro, as pedras do céu, os acontecimentos, as metas do começo e os feitos. */
const EVERY = 9; // Dias entre quedas do céu, depois da primeira noite.
const luck = (s) => (s.luck ||= seeded(Math.floor(s.t * 631) + 5));
const player = (s) => s.people.find((p) => p.you && !p.away);

export function seedWonders(s) {
  const { center: c } = s.world; if (!s.pet) s.pet = { name: "Fumaça", tame: 0, fed: 0, yaw: 0, go: 0, ...s.world.freeSpot((c.c - 8) * TILE, (c.r + 4) * TILE, 6, 5) }; s.nextFall ??= s.t < 21 ? 21.2 : s.t + 30; s.nextEvent ??= s.t + 80;
}
/* ---------- Pedras do céu ---------- */
/** Lugar seco e aberto a uma boa caminhada de quem joga. */
function crater(s, p, near) { const w = s.world; for (let i = 0; i < 200; i++) { const a = luck(s)() * 6.28; const k = near ? 10 + luck(s)() * 6 : 22 + luck(s)() * 40; const c = Math.round(p.x / TILE + Math.cos(a) * k); const r = Math.round(p.y / TILE + Math.sin(a) * k); const t = w.tile(c, r); if (c < 5 || r < 5 || c > w.cols - 6 || r > w.rows - 6 || t === T.WATER || t === T.ROCK || !w.canPlace("shelter", c - 1, r - 1)) continue; if (near && !w.finder.find(Math.floor(p.x / TILE), Math.floor(p.y / TILE), c, r + 1, 1)) continue; return [c, r]; } return null; }
export function dropStar(s, near = false) {
  const p = player(s); const at = p && crater(s, p, near); if (!at) return null; const [c, r] = at; for (const o of [...s.world.objects]) if (!o.b && o.type !== "site" && Math.hypot(o.x - (c + 0.5) * TILE, o.y - (r + 1) * TILE) < 44 && !o.def.loot) { s.world.remove(o); if (o.def.item) s.world.gone.push({ o, at: s.t + 200 }); }
  const f = { x: (c + 0.5) * TILE, y: (r + 1) * TILE - 4, amount: 5 }; s.falls.push(f); land(s, f); look(s, c, r, 0); s.log("Uma pedra de fogo caiu do céu! O lugar está marcado no mapa.", "find"); s.emit("star", f); return f;
}
const land = (s, f) => { const o = s.world.add("meteor", f.x, f.y); o.amount = f.amount; f.o = o; s.world.gone = s.world.gone.filter((q) => q.o !== o); };
export const restoreFalls = (s) => { for (const f of s.falls) land(s, f); };
export const packFalls = (s) => s.falls.map((f) => ({ x: f.x, y: f.y, amount: f.o ? f.o.amount : f.amount })).filter((f) => f.amount > 0.05);

/* ---------- Cachorro ---------- */
const FAR = 24 * TILE;
/** O que ele fareja: baús, pedras do céu e ruínas que ninguém viu. */
function scent(s, p) { let best = null; let bd = FAR; s.world.within(p.x - FAR, p.y - FAR, p.x + FAR, p.y + FAR, (o) => { if (!o.def.loot && o.type !== "meteor") return; const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; best = o; } }); for (const q of PLACES) { if (s.known[q.id] === 2 || !stageOfPlace(s, q.id)) continue; const x = (q.c + 0.5) * TILE; const y = (q.r + 1) * TILE; const d = Math.hypot(x - p.x, y - p.y) * 1.3; if (d < bd) { bd = d; best = { x, y }; } } return best; }
/** Em tempo real: segue, para, fareja e deita. */
export function romp(s, dt, clock) {
  const q = s.pet; const p = player(s); if (!q || !p || dt <= 0) return; const w = s.world; const d = Math.hypot(p.x - q.x, p.y - q.y); q.rest = s.night > 0.8 && q.tame && d < 90; let tx = null; let ty = null; let v = 0;
  if (q.tame) {
    if (d > 1100) { Object.assign(q, w.freeSpot(p.x - 40, p.y + 20, 6, 5)); return; } if ((q.sniff = (q.sniff ?? 3) - dt) <= 0) { q.sniff = 2.5; const o = scent(s, p); q.nose = o ? [o.x, o.y] : null; }
    if (q.nose && d < 190 && !q.rest) { const a = Math.atan2(q.nose[0] - p.x, q.nose[1] - p.y); const n = Math.min(92, Math.hypot(q.nose[0] - p.x, q.nose[1] - p.y)); tx = p.x + Math.sin(a) * n; ty = p.y + Math.cos(a) * n; v = 190; if (clock > (q.barkAt || 0) && Math.hypot(tx - q.x, ty - q.y) < 34) { q.barkAt = clock + 7; q.bark = clock + 0.7; s.emit("bark", { q }); } } else if (d > 58) { tx = p.x; ty = p.y; v = d > 150 ? 250 : 150; }
  } else if (d < 210 && d > 74) { tx = p.x; ty = p.y; v = 60; }
  const n = tx == null ? 0 : Math.hypot(tx - q.x, ty - q.y); q.go += ((n > 9 && v ? 1 : 0) - q.go) * Math.min(1, dt * 8); if (n > 9 && v) { const k = Math.min(n, v * dt) / n; const ox = q.x; const oy = q.y; q.hw = 6; q.hh = 5; w.move(q, (tx - q.x) * k, (ty - q.y) * k); if (Math.hypot(q.x - ox, q.y - oy) < v * dt * 0.2) { q.stuck = (q.stuck || 0) + dt; if (q.stuck > 1.2 && q.tame) { Object.assign(q, w.freeSpot(p.x - 30, p.y + 16, 6, 5)); q.stuck = 0; } } else q.stuck = 0; q.want = Math.atan2(q.x - ox || tx - q.x, q.y - oy || ty - q.y); } else q.want = Math.atan2(p.x - q.x, p.y - q.y);
  let a = (q.want - q.yaw) % 6.2832; if (a > 3.1416) a -= 6.2832; if (a < -3.1416) a += 6.2832; q.yaw += a * Math.min(1, dt * 9);
}
/** Dar de comer: a segunda refeição faz um amigo. */
export function feedPet(s, p) {
  const q = s.pet; const id = ["meat", "jerky", "meal", "fish", "egg", "bread", ...FOODS].find((x) => have(p.inv, x) >= 0.98); if (q.tame) { q.happy = s.t + 2; p.fun = Math.min(100, (p.fun ?? 60) + 4); return { pat: true }; } if (!id) return { error: "Ele olha para as suas mãos vazias. Traga comida: frutas servem." };
  take(p.inv, id, 1); q.fed++; if (q.fed >= (ITEMS[id].food > 0.5 ? 1 : 2)) { q.tame = 1; s.log(`${q.name} agora anda com você.`, "people"); return { id, tame: true }; } return { id };
}
export const petHelps = (s, item) => (item === "meat" && s.pet?.tame ? 1.3 : 1);

/* ---------- Acontecimentos ---------- */
function happen(s) {
  const met = s.clans.filter((c) => c.met); const list = ["bounty", "herd", "aurora", ...(met.length ? ["feast", "feast"] : [])]; const id = list[Math.floor(luck(s)() * list.length)]; const c = id === "feast" ? met[Math.floor(luck(s)() * met.length)] : null; s.event = { id, until: s.t + (id === "feast" ? 40 : 24), clan: c?.id || null, done: false }; s.nextEvent = s.t + 24 * (4 + luck(s)() * 3);
  const types = { bounty: ["bush", "mushroom", "herb", "hive", "palm"], herd: ["burrow", "shoal"] }[id]; if (types) { for (const q of s.world.gone) if (q.at > 0 && types.includes(q.o.type)) q.at = s.t; for (const t of types) for (const o of s.world.nodes[t] || []) o.amount = Math.max(o.amount, o.def.amount * 1.5); s.world.regrow(s.t); }
  if (id === "aurora") for (const p of s.people) { p.joy = clamp(p.joy + 8, 0, 100); if (p.you) p.fun = Math.min(100, (p.fun ?? 60) + 25); } s.log(eventText(s), "find"); s.emit("happening", { id });
}
export const eventText = (s) => { const e = s.event; return e ? `${EVENTS[e.id][0]}. ${EVENTS[e.id][1].replace("$", s.clans.find((c) => c.id === e.clan)?.name || "")}` : ""; };
function party(s, p) { const e = s.event; const c = s.clans.find((q) => q.id === e.clan); if (!c || Math.hypot((c.c + 0.5) * TILE - p.x, (c.r + 0.5) * TILE - p.y) > 330) return; e.done = true; c.friend = clamp(c.friend + 10, 0, 100); p.food = 100; p.fun = 100; put(p.inv, "meal", 3); s.log(`Você dançou em volta do fogo de ${c.name}. Encheram seu prato e sua mochila.`, "folk"); s.emit("feast", { c }); }

/** Save antigo: o que já foi feito conta como feito, sem prêmio nem festa. */
export function catchUp(s) { const p = player(s); if (!p) return; while (GOALS[s.goal] && GOALS[s.goal][1](s) >= GOALS[s.goal][2]) s.goal++; for (const [id, , , f, of] of FEATS) if (!s.feats[id] && f(s) >= of) s.feats[id] = s.day + 1; }
export const packPet = (q) => q && { name: q.name, tame: q.tame, fed: q.fed, x: q.x, y: q.y, yaw: q.yaw, go: 0 };

/* ---------- Metas e feitos ---------- */
export const goalNow = (s) => { const g = GOALS[s.goal]; return g ? { text: g[0], n: Math.min(g[2], g[1](s)), of: g[2], prize: g[3] } : null; };
export const featState = (s) => FEATS.map(([id, name, desc, f, of]) => ({ id, name, desc, of, n: Math.min(of, f(s)), at: s.feats[id] }));
/** Duas vezes por hora do jogo, e logo após cada ação de quem joga. */
export function reckon(s, p = player(s)) {
  if (!p) return; let g = goalNow(s); while (g && GOALS[s.goal][4] <= s.day && g.n < g.of) { s.goal++; g = goalNow(s); } while (g && g.n >= g.of - 1e-6) { s.goal++; for (const [id, q] of Object.entries(g.prize)) { put(p.inv, id, q); } s.emit("goal", { p, g }); g = goalNow(s); if (g && g.n >= g.of - 1e-6 && s.goal % 4 === 0) break; }
  for (const [id, name, , f, of] of FEATS) if (!s.feats[id] && f(s) >= of) { s.feats[id] = s.day + 1; p.rep += 4; s.emit("feat", { p, name }); s.log(`Feito: ${name}.`, "find"); }
}
export function stepWonders(s, h) {
  const tick = Math.floor(s.t * 2) !== Math.floor((s.t - h) * 2); if (!tick || !s.pet) return; const p = player(s); if (!p) return; const first = s.nextFall < 24;
  if (s.t >= s.nextFall && (s.night > 0.6 || !first)) { if (s.night > 0.6) { dropStar(s, first); s.nextFall = s.t + 24 * (EVERY - 2 + luck(s)() * 4); } } if (s.t >= s.nextEvent) happen(s); if (s.event && s.t > s.event.until) s.event = null; if (s.event?.id === "feast" && !s.event.done) party(s, p);
  for (let i = s.falls.length - 1; i >= 0; i--) if (s.falls[i].o && s.falls[i].o.amount <= 0.01) { s.falls.splice(i, 1); s.deed("stars", 1); } reckon(s, p);
}
