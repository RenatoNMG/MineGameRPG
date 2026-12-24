import { hash2 } from "../core/util.js";
import { T } from "../world/tiles.js";
import { brush } from "./paint.js";
import { paintFloor } from "./Structures.js";
import { sizeOf } from "../data/buildings.js";
import { ZONES } from "../data/zones.js";

/* CHÃO — pintado uma vez por estação, em 16 px por tile; trilhas e estradas novas repintam só o que mudou. */
const S = 16;
const three = (a, b) => [a, b, a];
/** Uma paleta por estação: o ano passa diante dos olhos. */
const MEADOW = [
  three(["#3f6b3c", "#4d7d47", "#355c35"], ["#3c673a", "#487643", "#325832"]),
  three(["#35593a", "#3f6843", "#2d4d34"], ["#335639", "#3d6642", "#2a4a32"]),
  three(["#6a6437", "#7c7541", "#59532f"], ["#655f36", "#746d3d", "#544e2d"]),
  three(["#a9b8bb", "#c3d0d2", "#8fa0a5"], ["#a2b2b6", "#bccacd", "#8a9ba0"])
];

export function paintGround(world, season) {
  const c = document.createElement("canvas");
  c.width = world.cols * S; c.height = world.rows * S;
  const ctx = c.getContext("2d");
  for (let r = 0; r < world.rows; r++) for (let col = 0; col < world.cols; col++) paintTile(ctx, world, col, r, season);
  return c;
}

const isGrass = (t) => t <= T.FLOWER;
export function paintTile(ctx, world, col, r, season) {
    const GRASS = MEADOW[season];
    const p = brush(ctx, col * S, r * S);
    const t = world.tile(col, r);
    const h = (k) => hash2(col, r, k);
    const floor = world.st.floor[r * world.cols + col];
    if (floor) { paintFloor(p, floor, h); return; }
    const n = { u: world.tile(col, r - 1), d: world.tile(col, r + 1), l: world.tile(col - 1, r), r: world.tile(col + 1, r) };
    if (isGrass(t)) {
      const [g, l, d] = GRASS[t];
      p(0, 0, S, S, g);
      for (let i = 0; i < 5; i++) { const x = Math.floor(h(i) * 14); const y = Math.floor(h(i + 9) * 13); p(x, y, 1, 2, i % 2 ? l : d); p(x + 1, y + 1, 1, 1, i % 2 ? l : d); }
      if (t === T.FLOWER && season < 2) for (let i = 0; i < 3; i++) { const x = 2 + Math.floor(h(i + 20) * 11); const y = 2 + Math.floor(h(i + 30) * 11); const k = ["#e9dc9a", "#d9e4f2", "#d79ab8"][Math.floor(h(40) * 3)]; p(x, y, 2, 2, k); p(x, y + 2, 1, 1, "#2d4d34"); }
    } else if (t === T.PATH) {
      p(0, 0, S, S, "#7d6c4b");
      for (let i = 0; i < 5; i++) p(Math.floor(h(i) * 13), Math.floor(h(i + 9) * 14), 2 + (i % 2), 1, i % 2 ? "#91805b" : "#6a5b3f");
    } else if (t === T.WATER) {
      p(0, 0, S, S, "#2b6485");
      for (let i = 0; i < 3; i++) p(Math.floor(h(i) * 11), Math.floor(h(i + 9) * 14), 4, 1, i % 2 ? "#347596" : "#255876");
    } else if (t === T.SAND) {
      p(0, 0, S, S, "#b39d6d");
      for (let i = 0; i < 5; i++) p(Math.floor(h(i) * 14), Math.floor(h(i + 9) * 14), 2, 1, i % 2 ? "#c4b182" : "#9c8759");
    } else if (t === T.ROAD) {
      const [b, l, d] = world.modern ? ["#4d4f55", "#5a5c63", "#42444a"] : ["#85877f", "#9a9c93", "#64665f"];
      p(0, 0, S, S, b);
      if (world.modern) for (let i = 0; i < 5; i++) p(Math.floor(h(i) * 14), Math.floor(h(i + 9) * 14), 1, 1, i % 2 ? l : d);
      else for (let y = 0; y < 4; y++) { p(0, y * 4, S, 1, d); for (let x = 0; x < 3; x++) p((x * 6 + (y % 2) * 3) % S, y * 4, 1, 4, d); p(2 + ((y * 5) % 9), y * 4 + 1, 3, 1, l); }
    } else {
      const open = (q) => q !== T.ROCK;
      p(0, 0, S, S, "#1d1923");
      if (h(1) < 0.2) p(4, 6, 4, 2, "#262030");
      if (open(n.d)) { p(0, 3, S, 13, "#352d3e"); p(0, 3, S, 2, "#554a61"); for (let i = 0; i < 4; i++) p(i * 4 + Math.floor(h(i) * 2), 6 + Math.floor(h(i + 5) * 5), 2, 5, i % 2 ? "#423850" : "#2a2432"); p(0, 15, S, 1, "#17141c"); }
      if (open(n.l)) p(0, 0, 2, open(n.d) ? 3 : S, "#554a61");
      if (open(n.r)) p(14, 0, 2, open(n.d) ? 3 : S, "#554a61");
      if (open(n.u)) p(0, 0, S, 2, "#554a61");
    }
    // Bordas irregulares: grama invade a terra e a água ganha margem.
    if (t === T.PATH || t === T.WATER|| t === T.SAND) {
      for (const [q, side] of [[n.u, 0], [n.d, 1], [n.l, 2], [n.r, 3]]) {
        const water = t === T.WATER && q !== T.WATER;
        if (!isGrass(q) && !water) continue;
        const [g, l] = (isGrass(q) && GRASS[q]) || ["#b39d6d", "#c4b182"];
        for (let i = 0; i < S; i += 2) {
          const k = 1 + Math.floor(hash2(col * S + i, r * S + side, 5) * 3);
          const put = (e, w, color) => { if (side === 0) p(i, e, 2, w, color); else if (side === 1) p(i, S - e - w, 2, w, color); else if (side === 2) p(e, i, w, 2, color); else p(S - e - w, i, w, 2, color); };
          put(0, k, g); if (i % 4 === 0) put(k - 1, 1, l);
          if (water) { put(k, 1, "#c4b182"); put(k + 1, 1, "#4f94b0"); }
        }
      }
    }
    // Sombra ao pé das paredes.
    if (n.u === T.ROCK && t !== T.ROCK) { ctx.fillStyle = "rgba(10,8,16,.35)"; ctx.fillRect(col * S, r * S, S, 3); }
}

const MAP = { [T.GRASS]: "#3f6843", [T.DARK]: "#38603e", [T.FLOWER]: "#4a734b", [T.PATH]: "#a08e66", [T.WATER]: "#3d84a8", [T.SAND]: "#b39d6d", [T.ROAD]: "#b9bab2", [T.ROCK]: "#2b2632" };
const GROUPS = { Moradia: "#e2a06a", Campo: "#c9b64c", "Produção": "#d8705a", Comunidade: "#7fc4e0", Energia: "#b79ae8", Terreno: "#c9b48a" };
const NODES = { tree: "#24442d", rock: "#8d918a", copper: "#4fae8d", iron: "#e08a4c", coal: "#1d1b21", crystal: "#8ee6ff", tin: "#d6e4ea", oldtree: "#16301f", rubbertree: "#6f9a5c", thicket: "#5a4a2c", rubble: "#77796f", boulder: "#77796f", ruinwall: "#a3a59a" };
export const ZONE = { ind: "#8f8a94", shop: "#d9a441", own: "#ffd98a", poor: "#a5745a", work: "#c79a6a", mid: "#7fb06a", rich: "#c9a0d6" };
export const ZONE_COLORS = Object.keys(ZONES).map((k) => [ZONE[k], ZONES[k].name]);
export const groupColor = (g) => GROUPS[g];
/** `seen(c, r)`: só aparece no mapa o que alguém já viu. */
export function paintMinimap(world, buildings, defs, seen = null) {
  const c = document.createElement("canvas");
  c.width = world.cols; c.height = world.rows;
  const x = c.getContext("2d");
  for (let r = 0; r < world.rows; r++) for (let q = 0; q < world.cols; q++) { x.fillStyle = MAP[world.tile(q, r)]; x.fillRect(q, r, 1, 1); }
  for (const o of world.objects) if (NODES[o.type]) { x.fillStyle = NODES[o.type]; x.fillRect(Math.floor(o.x / 32), Math.floor((o.y - 6) / 32), 1, 1); }
  for (const b of buildings) { const d = defs[b.type]; const z = sizeOf(b); if (b.lot) { x.fillStyle = ZONE[b.zone] || (b.area ? GROUPS[d.group] || "#c9b48a" : "#8b8a5a"); if (!b.area) { x.globalAlpha = 0.45; x.fillRect(b.c, b.r, z.w, z.h); x.globalAlpha = 1; } else for (let r = 0; r < z.h; r++) for (let q = 0; q < z.w; q++) { const k = world.st.key(b.c + q, b.r + r); if (world.st.wall[k] || world.st.room[k]) x.fillRect(b.c + q, b.r + r, 1, 1); } continue; } x.fillStyle = b.done ? GROUPS[d.group] : "#8a8a80"; x.fillRect(b.c, b.r, z.w, z.h); }
  if (seen) for (let r = 0; r < world.rows; r++) for (let q = 0; q < world.cols; q++) if (!seen(q, r)) { x.fillStyle = (q + r) % 2 ? "#16191a" : "#121516"; x.fillRect(q, r, 1, 1); }
  return c;
}
