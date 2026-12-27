import { BUILDINGS } from "../src/data/buildings.js";
import { FURNITURE } from "../src/data/furniture.js";
import { startSite, finish } from "../src/sim/Growth.js";
import { DOOR, WINDOW } from "../src/world/Structure.js";

/* GALERIA — põe no mapa uma amostra de tudo o que se desenha, para olhar e para achar modelo quebrado. Só para testes. */
const clear = (s, c, r, w, h) => { for (const o of [...s.world.objects]) if (!o.b && o.x > c * 32 && o.x < (c + w) * 32 && o.y > r * 32 && o.y < (r + h) * 32 + 8) s.world.remove(o); };
export function buildings(g, c0 = 50, r0 = 70) {
  const { s } = g; let c = c0; let r = r0; clear(s, c0 - 2, r0 - 2, 34, 34); const out = [];
  for (const d of Object.values(BUILDINGS)) { if (d.lot) continue; if (c + d.w > c0 + 30) { c = c0; r += 6; } const b = startSite(s, d.id, c, r, s.youId); b.need = {}; finish(s, b); if (b.stock && d.gen?.burn) b.stock.coal = 50; if (d.gen) b.spin = 1; if (d.fire) b.fuel = 20; out.push([d.id, c, r]); c += d.w + 1; }
  return out;
}
/** Um imóvel com paredes de cada material e um móvel de cada tipo. */
export function rooms(g, c0 = 84, r0 = 70, cat = null) {
  const { s } = g; const { st } = s.world; const list = Object.values(FURNITURE).filter((d) => !cat || cat.includes(d.cat)); clear(s, c0 - 2, r0 - 2, 22, 40); const lots = [];
  while (list.length) {
    const b = startSite(s, "plotL", c0, r0 + lots.length * 14, s.youId); b.need = {}; finish(s, b); const mat = (lots.length % 8) + 1; const w = 16; const h = 13; b.roof = lots.length % 8;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = st.key(b.c + x, b.r + y); if (x === 1 || y === 1 || x === w - 2 || y === h - 2) st.setWall(k, mat, y === h - 2 && x === 7 ? DOOR : (x + y) % 4 === 0 && x > 1 && x < w - 2 ? WINDOW : 0); else st.setFloor(k, (lots.length % 8) + 1); }
    for (let y = 2; y < h - 2 && list.length; y += 3) for (let x = 2; x < w - 2 && list.length; ) { const d = list[0]; if (x + d.w > w - 2) break; if (st.fits(b, d.id, b.c + x, b.r + y)) st.put(b, d.id, b.c + x, b.r + y, d.cap ? { item: d.id === "rack" ? "clothes" : d.id === "cooler" ? "meat" : "bread", n: d.cap } : {}); list.shift(); x += d.w + 1; }
    st.rebuild(b); lots.push(b);
  }
  g.renderer.refreshMinimap(s); return lots;
}

/** Desenha tudo em todas as estações e horas, com prévias de obra, e devolve o que deu errado. */
export function scene(g) {
  const { s } = g; const seat = g.one; const R = g.renderer; if (!R.is3d) return ["o desenho 3D não ligou"]; const bad = []; const gl = R.engine.gl; g.setSpeed(0);
  const draw = (name, n = 2) => { try { for (let i = 0; i < n; i++) R.draw(seat); } catch (e) { bad.push(`${name}: ${e.message}`); } const e = gl.getError(); if (e) bad.push(`${name}: erro WebGL ${e}`); };
  const go = (c, r) => { Object.assign(s.you, s.world.freeSpot(c * 32, r * 32)); g.camera.follow(s.you, s.world, 9); };
  const list = buildings(g, 50, 70); const lots = rooms(g, 84, 70); const day = Math.floor(s.t / 24) * 24;
  const view = (behind, yaw = Math.PI) => { g.camera.behind = behind; g.camera.yaw = yaw; R.cut(seat); }; const was = g.camera.behind;
  for (const behind of [true, false]) for (let k = 0; k < 4; k++) for (const h of [7, 13, 23]) { s.t = k * 48 + h; view(behind, k * 1.7); go(65, 80); draw(`estação ${k}, ${h} h`); for (const b of lots) { go(b.c + 8, b.r + 7); draw(`cômodo ${b.r}, estação ${k}, ${h} h`); } }
  for (const behind of [true, false]) { s.t = day + 12; view(behind); go(65, 96); let worst = 0; let n = 0; draw("mira"); for (let x = 5; x < R.cw; x += R.cw / 9) for (let y = 5; y < R.ch; y += R.ch / 7) { const p = R.pick(x, y, g.camera); if (Math.hypot(p.x - s.you.x, p.y - s.you.y) > 1500) continue; n++; const q = R.project(p.x, p.y); worst = Math.max(worst, Math.hypot(q.x - x, q.y - y)); } if (!(worst < 0.5) || n < 20) bad.push(`mira errada em ${worst} pixels (${n} pontos)`); }
  // Olhando em volta: o jogador nunca some atrás de nada, e a câmera nunca entra na serra.
  view(true); for (const [c, r] of [[65, 80], [lots[0].c + 8, lots[0].r + 7], [70, 76]]) for (let a = 0; a < 6.3; a += 0.4) { g.camera.yaw = a; go(c, r); draw(`volta em ${c}, ${r}`, 3); const p = R.project(s.you.x, s.you.y, 25); if (!p.front || p.x < 0 || p.y < 0 || p.x > R.cw || p.y > R.ch) bad.push("jogador fora da vista"); if (R.terrain.at(R.eye[0], R.eye[2]) > R.eye[1]) bad.push("câmera dentro da serra"); }
  view(false);
  for (const [id] of [...list, ["road"]]) for (const ok of [true, false]) { seat.buildType = id; seat.ghost = { c: 64, r: 95, ok }; draw(`prévia ${id}`, 1); } seat.buildType = null; seat.ghost = { c: 0, r: 0, ok: false };
  for (const d of Object.values(FURNITURE)) for (const flip of [false, true]) { seat.builder = { b: lots[0], ghost: () => ({ c: lots[0].c + 2, r: lots[0].r + 9, w: d.w, h: d.h, ok: flip, flip, type: d.id }) }; go(lots[0].c + 8, lots[0].r + 7); draw(`prévia ${d.id}`, 1); } seat.builder = null; view(was);
  return [...new Set(bad)].slice(0, 15);
}
