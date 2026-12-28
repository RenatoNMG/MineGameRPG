import { wire } from "../frontier/energy.js";
import { isFire } from "../frontier/fire.js";
import { packFalls } from "../frontier/wonders.js";

/*
 * ESPELHO — mantém no aparelho dos convidados uma cópia do mundo de quem criou a sessão.
 * `Mirror` lembra o que já foi enviado e devolve só o que mudou; `apply` aplica isso na cópia. As regras não rodam na cópia.
 * Posição de quem anda não passa por aqui: vai à parte, dez vezes por segundo.
 */
const PERSON = new Set(["x", "y", "dir", "hw", "hh", "moving", "path", "pi", "node", "spot", "going", "spotAt", "todo", "bad"]);
const PLACE = new Set(["rooms", "furn", "machines", "doors", "ver"]);
const PIECE = new Set(["indoor", "user"]);
const NONE = new Set();
/** O que não se copia da sociedade: coisas que cada lado calcula, ou que têm caminho próprio. */
const OWN = new Set(["world", "emit", "rnd", "t", "nextId", "people", "folk", "byId", "buildings", "outposts", "techs", "market", "gov", "trade", "paths", "nets", "netOf", "seen", "falls", "pet", "fires", "camps", "claimed", "countCache", "planned", "gatherers", "history", "events", "youId", "fieldK", "shopList", "clans"]);
const SLOW = new Set(["food", "rest", "hyg", "fun", "joy", "warm", "health"]); // De quem não joga, basta saber por alto.
const SLICES = 6;
const rnd = (k, v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v);

export class Mirror {
  constructor(s) { this.s = s; this.docs = new Map(); this.turn = 0; const { world: w } = s; const { st } = w; this.maps = [w.tiles, st.wall, st.cut, st.floor].map((a) => a.slice()); this.alive = this.census(); this.seen = s.seen.slice(); this.days = s.history.length ? s.history[s.history.length - 1].d : -1; }
  census() { const { world: w } = this.s; const a = new Uint8Array(w.native); for (const o of w.objects) if (o.id < w.native) a[o.id] = 1; return a; }
  doc(out, key, o, skip, rough = false) {
    let old = this.docs.get(key); const born = !old; if (born) this.docs.set(key, (old = Object.create(null))); let d = null;
    for (const k of Object.keys(o)) { if (skip.has(k)) continue; let v = o[k]; if (v === undefined || typeof v === "function") continue; if (typeof v === "number") v = rough && SLOW.has(k) ? Math.round(v) : Math.round(v * 1000) / 1000; const j = typeof v === "number" ? v : JSON.stringify(v, rnd); if (old[k] !== j) { old[k] = j; (d ||= {})[k] = v; } }
    for (const k in old) if (o[k] === undefined) { delete old[k]; ((d ||= {})["-"] ||= []).push(k); }
    if (d || born) out.push([key, d || {}]);
  }
  /** Tudo o que mudou desde a última vez. De quem não joga, um sexto por vez; `all` traz todos. */
  collect(all = false) {
    const { s } = this; const { world: w } = s; const docs = []; const gone = []; const turn = this.turn++ % SLICES; const live = new Set(); const each = (kind, list, f) => { let i = 0; for (const o of list) { const key = kind + o.id; live.add(key); f(o, key, i++); } };
    each("b", s.buildings, (b, k) => this.doc(docs, k, b, PLACE)); each("o", s.outposts, (b, k) => this.doc(docs, k, b, PLACE)); each("w", w.st.furn.values(), (o, k) => this.doc(docs, k, o, PIECE));
    each("p", s.people, (p, k, i) => { if (all || p.you || i % SLICES === turn || !this.docs.has(k)) this.doc(docs, k, p, PERSON, !p.you); }); each("f", s.folk, (p, k, i) => { if (all || i % SLICES === turn || !this.docs.has(k)) this.doc(docs, k, p, PERSON, true); });
    for (const k of this.docs.keys()) if (k[0] !== "s" && k[0] !== "c" && !live.has(k)) { this.docs.delete(k); gone.push(k); }
    s.clans.forEach((c, i) => this.doc(docs, "c" + i, c, NONE)); this.doc(docs, "s:", s, OWN); this.doc(docs, "s:market", s.market.serialize(), NONE); this.doc(docs, "s:gov", s.gov.serialize(), NONE); this.doc(docs, "s:trade", s.trade.serialize(), NONE);
    this.doc(docs, "s:etc", { techs: [...s.techs], falls: packFalls(s), center: w.center, clear: w.clear, nets: (s.nets || []).map((n) => [n.kind, n.list[0]?.id, n.out, Math.min(n.use, 1e6), n.k]) }, NONE);
    const out = {}; if (docs.length) out.d = docs; if (gone.length) out.x = gone;
    const maps = [w.tiles, w.st.wall, w.st.cut, w.st.floor]; const cells = new Set(); maps.forEach((a, m) => { const old = this.maps[m]; for (let k = 0; k < a.length; k++) if (a[k] !== old[k]) { old[k] = a[k]; cells.add(k); } }); if (cells.size) out.c = [...cells].flatMap((k) => [k, ...maps.map((a) => a[k])]);
    const now = this.census(); const flip = []; for (let i = 0; i < now.length; i++) if (now[i] !== this.alive[i]) flip.push(now[i] ? i + 1 : -i - 1); this.alive = now; if (flip.length) out.n = flip;
    const fog = []; for (let i = 0; i < s.seen.length; i++) if (s.seen[i] !== this.seen[i]) { this.seen[i] = s.seen[i]; fog.push(i); } if (fog.length) out.v = fog;
    const h = s.history[s.history.length - 1]; if (h && h.d !== this.days) { this.days = h.d; out.h = h; } const last = s.events[s.events.length - 1]; if (last !== this.last) { const i = s.events.indexOf(this.last); this.last = last; out.e = s.events.slice(i + 1).slice(-20); }
    return out;
  }
}

/* ---------- Do lado de quem entrou ---------- */
const write = (o, d) => { const { "-": gone, ...rest } = d; Object.assign(o, rest); if (gone) for (const k of gone) delete o[k]; return o; };
const listOf = (s, kind) => ({ b: s.buildings, o: s.outposts, p: s.people, f: s.folk })[kind];
/** Aplica na cópia `s` o que veio de `collect`. `nature` guarda todos os objetos naturais por número. Devolve true se o mapa mudou. */
export function apply(s, q, nature) {
  const { world: w } = s; const { st } = w; let map = false; const lots = new Set(); let power = false; let fire = false; const near = (k) => { for (const b of s.buildings) if (b.lot && st.inside(b, k)) lots.add(b); };
  for (const key of q.x || []) {
    const id = +key.slice(1); if (key[0] === "w") { const o = st.furn.get(id); if (o) { near(st.key(o.c, o.r)); st.lift(o); } continue; }
    const list = listOf(s, key[0]); const i = list.findIndex((o) => o.id === id); if (i < 0) continue; const [o] = list.splice(i, 1); if ("po".includes(key[0]) || key[0] === "f") s.byId.delete(id); if (key[0] === "b" || key[0] === "o") { w.unplace(o); lots.delete(o); s.paths.clear(); map = power = true; }
  }
  for (const [key, d] of q.d || []) {
    const kind = key[0]; if (kind === "s") { society(s, key.slice(2), d); if (key === "s:etc" && d.techs) { s.fieldK = null; map = true; } continue; } const id = +key.slice(1);
    if (kind === "c") { write((s.clans[id] ||= {}), d); continue; }
    if (kind === "w") { const o = st.furn.get(id); if (!o) { const n = write({ id }, d); st.furn.set(id, n); for (const k of st.tilesOf(n.type, n.c, n.r)) { st.at.set(k, n); st.touch(k); } near(st.key(n.c, n.r)); } else if ("c" in d || "r" in d || "type" in d || "b" in d) { near(st.key(o.c, o.r)); st.lift(o); write(o, d); st.furn.set(id, o); for (const k of st.tilesOf(o.type, o.c, o.r)) { st.at.set(k, o); st.touch(k); } near(st.key(o.c, o.r)); } else write(o, d); continue; }
    const list = listOf(s, kind); const o = list.find((x) => x.id === id);
    if (kind === "p" || kind === "f") { if (o) write(o, d); else { const p = write({ id, x: 0, y: 0, dir: "down" }, d); s.byId.delete(id); list.push(p); } continue; }
    if (o) { const shape = ["type", "done", "w", "h"].some((k) => k in d) || d["-"]?.some((k) => k === "w" || k === "h"); write(o, d); if (shape) { map = power = true; if (o.lot) lots.add(o); else { const n = w.objectOf(o); if (n) w.reindex(n); } } if ("fuel" in d) fire = true; }
    else { const b = write({ id }, d); list.push(b); w.place(b); if (b.lot) lots.add(b); else { b.furn = []; b.rooms = []; } map = power = true; }
  }
  for (let i = 0; i < (q.c || []).length; i += 5) { const [k, t, wall, cut, floor] = q.c.slice(i, i + 5); if (st.wall[k] !== wall || st.cut[k] !== cut) { st.setWall(k, wall, cut); near(k); } if (st.floor[k] !== floor) { st.setFloor(k, floor); near(k); } if (w.tiles[k] !== t) { w.tiles[k] = t; w.dirtyTiles.push([k % w.cols, Math.floor(k / w.cols)]); w.fix(k); } map = true; }
  for (const v of q.n || []) { const o = nature.get(Math.abs(v) - 1); if (!o) continue; if (v < 0) w.remove(o); else if (!w.nodes[o.type]?.includes(o)) { o.amount = o.def.amount; w.insert(o); } }
  for (const i of q.v || []) { s.seen[i] = 1; map = true; } if (q.h) s.history.push(q.h); if (q.e) { s.events.push(...q.e); if (s.events.length > 160) s.events.splice(0, s.events.length - 160); }
  for (const b of lots) st.rebuild(b); if (lots.size) power = true;
  if (power || fire) { s.fires = s.buildings.filter(isFire); s.camps = s.outposts.filter((b) => b.fuel > 0); } if (power) { s.countCache = null; wire(s); } if (power || s.fresh) tune(s); s.fresh = false;
  return map;
}
function tune(s) { for (const [kind, id, out, use, k] of s.flows || []) { const n = s.nets?.find((x) => x.kind === kind && x.list.some((b) => b.id === id)); if (n) Object.assign(n, { out, use, k }); } }
function society(s, part, d) {
  if (!part) { write(s, d); return; } if (part === "market" || part === "gov") { write(s[part], d); return; } if (part === "trade") { write(s.trade, d); return; }
  if (d.techs) s.techs = new Set(d.techs); if (d.center) s.world.center = d.center; if (d.clear !== undefined) s.world.clear = d.clear; if (d.nets) { s.flows = d.nets; s.fresh = true; }
  if (d.falls) { for (const o of s.world.objects.filter((x) => x.type === "meteor")) s.world.remove(o); s.falls = d.falls.map((f) => ({ ...f, o: Object.assign(s.world.add("meteor", f.x, f.y), { amount: f.amount }) })); }
}

