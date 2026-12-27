import { sprite, cached, shade, stamp } from "./paint.js";
import { animal } from "./Sprites.js";
import { itemIcon } from "./ItemIcons.js";
import { BUILDINGS } from "../data/buildings.js";

/* CONSTRUÇÕES — montadas por peças (parede, telhado, janela, chaminé, placa). Um tipo novo só precisa de uma linha em LOOK. */
export const LOOK = {
  shelter: { shape: "tent" }, waterwheel: { shape: "wheel" }, windmill: { shape: "sails" }, turbine: { wall: "concrete", shape: "block", tall: 40, windows: 1, wheel: 1 },
  steamhouse: { wall: "brick", shape: "saw", roof: "#4a4650", tall: 52, windows: 1, chimney: 2, forge: 1 }, dynamo: { wall: "brick", shape: "saw", roof: "#4d5058", tall: 60, windows: 1, chimney: 4 },
  house: { wall: "mud", roof: "#b08a45", tall: 42, windows: 1 },
  townhouse: { wall: "brick", roof: "#4f6272", tall: 58, windows: 2, chimney: 1 },
  apartment: { wall: "concrete", shape: "block", tall: 92, windows: 5 },
  workshop: { wall: "timber", roof: "#8f4f38", tall: 44, windows: 1, sign: "toolStone", chimney: 1 },
  weaver: { wall: "timber", roof: "#4d7a86", tall: 44, windows: 1, sign: "cloth" },
  bakery: { wall: "stone", roof: "#c07a3a", tall: 44, windows: 1, sign: "bread", chimney: 1 },
  smithy: { wall: "stone", roof: "#4a4650", tall: 42, windows: 0, sign: "ironBar", chimney: 2, forge: 1 },
  mine: { shape: "mine" },
  factory: { wall: "brick", shape: "saw", roof: "#5a5f66", tall: 62, windows: 2, sign: "machine", chimney: 3 },
  lab: { wall: "glass", shape: "block", tall: 58, windows: 2, sign: "electronics" },
  market: { shape: "stalls" },
  hall: { wall: "stone", roof: "#9a4038", tall: 48, windows: 1, arches: 1 },
  depot: { wall: "timber", roof: "#6b6a4a", tall: 40, windows: 0, wide: 1 },
  school: { wall: "brick", roof: "#3f6a5a", tall: 48, windows: 1, sign: "book", bell: 1 },
  townhall: { wall: "stone", roof: "#3f5a86", tall: 52, windows: 1, tower: 1 },
  clinic: { wall: "white", roof: "#7a4048", tall: 44, windows: 1, sign: "medicine" },
  power: { wall: "brick", shape: "saw", roof: "#4d5058", tall: 56, windows: 1, chimney: 4 }
};
export const WALLS = { mud: ["#b9a07a", "#8a7353"], timber: ["#8a6644", "#5f422c"], stone: ["#8d918a", "#666b63"], brick: ["#9c5140", "#743628"], concrete: ["#a9aca8", "#80847f"], glass: ["#b8c4c8", "#8496a0"], white: ["#d9d2c0", "#aaa28d"] };

function wall(p, kind, x, y, w, h) {
  const [a, b] = WALLS[kind];
  p(x, y, w, h, a);
  if (kind === "timber") for (let i = 0; i < h; i += 5) p(x, y + i, w, 1, b);
  if (kind === "mud") { for (const q of [0, 0.33, 0.66]) p(x + w * q, y, 2, h, "#5f422c"); p(x + w - 2, y, 2, h, "#5f422c"); }
  if (kind === "stone" || kind === "brick") for (let j = 0; j < h; j += 4) { p(x, y + j, w, 1, b); for (let i = (j / 4) % 2 ? 2 : 6; i < w; i += 8) p(x + i, y + j, 1, 4, b); }
  if (kind === "concrete" || kind === "glass") for (let j = 9; j < h; j += 13) p(x, y + j, w, 1, b);
  p(x, y + h - 3, w, 3, shade(b, -0.2)); p(x + w - 2, y, 2, h, shade(a, -0.18));
}
const pane = (p, x, y, w, h) => { p(x - 1, y - 1, w + 2, h + 2, "#3a2a20"); p(x, y, w, h, "#ffd27a"); p(x, y, w, 2, "#ffe9b0"); p(x + Math.floor(w / 2), y, 1, h, "#5a4030"); };
const door = (p, x, y, w, h) => { p(x - 1, y - 1, w + 2, h + 1, "#3a2a20"); p(x, y, w, h, "#7a4d2a"); p(x + w / 2, y, 1, h, "#5f3a20"); p(x + w - 2, y + h / 2, 1, 2, "#e8c25c"); };

function draw(type) {
  const d = BUILDINGS[type];
  const L = LOOK[type];
  const W = d.w * 16 - 2;
  if (L.shape === "tent") return sprite(W, 38, (p) => {
    for (let y = 0; y < 32; y++) { const w = 5 + y * 1.25; p(W / 2 - w / 2, 5 + y, w, 1, y % 7 === 6 ? "#6f5238" : y % 2 ? "#97744e" : "#8d6b47"); p(W / 2 - w / 2, 5 + y, Math.max(1, w * 0.22), 1, "#a98560"); }
    for (let y = 0; y < 18; y++) p(W / 2 - y * 0.32, 19 + y, Math.max(1, y * 0.64), 1, "#1d1512");
    p.line(W / 2 - 4, 0, W / 2 + 4, 9, "#5f3d22", 2); p.line(W / 2 + 4, 0, W / 2 - 4, 9, "#8d5f35", 2);
    for (const x of [6, 14, 30, 37]) p(x, 36, 3, 2, "#7b7f78");
  });
  if (L.shape === "mine") return sprite(W, 50, (p) => {
    p.oval(W / 2, 30, W / 2, 22, "#4a4250"); p.oval(W / 2 - 4, 22, W / 2 - 8, 15, "#5d5466"); p(0, 30, W, 20, "#4a4250"); p(4, 46, W - 8, 4, "#352d3e");
    p(12, 22, W - 24, 28, "#120f14"); p(9, 18, W - 18, 5, "#8d5f35"); p(9, 18, W - 18, 1, "#c79a5c"); p(10, 22, 4, 28, "#7a4d2a"); p(W - 14, 22, 4, 28, "#7a4d2a");
    p(18, 42, 1, 8, "#8b8f96"); p(W - 19, 42, 1, 8, "#8b8f96"); p(15, 45, W - 30, 1, "#5f3d22"); p(17, 34, 12, 8, "#6d7780"); p(18, 32, 10, 3, "#e08a4c"); p(18, 41, 3, 3, "#2a2432"); p(25, 41, 3, 3, "#2a2432");
    p(W - 13, 26, 3, 4, "#ffd27a");
  });
  if (L.shape === "wheel") return sprite(W, 54, (p) => {
    wall(p, "stone", 16, 26, W - 18, 28); for (let y = 0; y < 15; y++) p(14 - y * 0.2 + (14 - y) * 0.6, 13 + y, W - 14 - (14 - y) * 1.1, 1, y % 5 === 4 ? "#5f3d22" : "#7a5230"); door(p, 30, 40, 8, 14); pane(p, 20, 36, 5, 6);
  });
  if (L.shape === "sails") return sprite(W, 66, (p) => { for (let y = 0; y < 42; y++) { const w = 18 + y * 0.42; p(W / 2 - w / 2, 24 + y, w, 1, y % 6 === 5 ? "#8f8468" : "#cdbf9c"); p(W / 2 + w / 2 - 4, 24 + y, 4, 1, "#a89a78"); } for (let y = 0; y < 11; y++) p(W / 2 - 3 - y * 0.75, 13 + y, 6 + y * 1.5, 1, y % 4 === 3 ? "#5f3d22" : "#7a4d2a"); door(p, W / 2 - 4, 52, 8, 14); pane(p, W / 2 - 3, 36, 6, 6); });
  if (L.shape === "stalls") return sprite(W, 40, (p) => {
    for (const [x, c, id] of [[0, "#c8483e", 0], [22, "#d9a23c", 1], [44, "#4d8a8f", 2]]) {
      p(x + 1, 10, 2, 28, "#5f422c"); p(x + 15, 10, 2, 28, "#5f422c");
      for (let i = 0; i < 6; i++) { p(x + i * 3, 4, 3, 9, i % 2 ? "#efe6d2" : c); p(x + i * 3, 13, 3, 2, i % 2 ? "#cfc4b2" : shade(c, -0.25)); }
      p(x, 26, 18, 10, "#8a6644"); p(x, 26, 18, 2, "#c79a5c"); for (let i = 0; i < 4; i++) p(x + 2 + i * 4, 23, 3, 3, ["#b84a7c", "#e8c25c", "#5f9a4c", "#c98a60"][(i + id) % 4]);
    }
  });
  const H = L.tall + 18;
  return sprite(W, H, (p) => {
    const top = L.shape === "block" ? 6 : H - Math.round(L.tall * 0.62);
    const x0 = 3; const w = W - 6;
    for (let i = 0; i < (L.chimney || 0); i++) { const cx = W - 13 - i * 13; const tall = L.shape === "saw"; p(cx, tall ? 0 : 6, 7, H - 20, "#6c4a40"); p(cx, tall ? 0 : 6, 2, H - 20, "#8d6356"); p(cx - 1, tall ? 0 : 5, 9, 3, "#4a332c"); }
    wall(p, L.wall, x0, top, w, H - top);
    if (L.shape === "block") { p(x0 - 1, top - 3, w + 2, 4, shade(WALLS[L.wall][1], -0.15)); p(W - 14, 0, 7, 4, "#6d7780"); p(8, 0, 1, 4, "#3a3f45"); p(6, 1, 5, 1, "#3a3f45"); } else if (L.shape === "saw") {
      for (let k = 0; k * 19 < w; k++) for (let y = 0; y < 13; y++) { const x = x0 + k * 19; p(x, top - 12 + y, Math.min(19, w - k * 19) * Math.min(1, (y + 3) / 14), 1, y % 5 === 4 ? shade(L.roof, -0.3) : L.roof); }
      p(x0 - 1, top, w + 2, 2, shade(L.roof, -0.45));
    } else {
      const rh = top + 5; const from = Math.max(2, rh - 27);
      for (let y = from; y < rh; y++) { const k = Math.min(1, (y - from) / (rh - from - 6)); const q = W * 0.62 + W * 0.38 * k; p(W / 2 - q / 2, y, q, 1, (y - from) % 5 === 4 ? shade(L.roof, -0.32) : (y - from) % 5 === 0 ? shade(L.roof, 0.16) : L.roof); }
      p(0, rh, W, 2, shade(L.roof, -0.5));
    }
    if (L.tower) { const x = W / 2 - 8; wall(p, L.wall, x, 7, 16, top); for (let y = 0; y < 9; y++) p(W / 2 - 1 - y, y, 2 + y * 2, 1, y % 3 === 2 ? shade(L.roof, -0.3) : L.roof); p.oval(W / 2, 15, 3.4, 3.4, "#f2ead6"); p(W / 2, 13, 1, 3, "#241d1a"); p(W / 2, 15, 3, 1, "#241d1a"); }
    if (L.bell) { p(W / 2 - 5, 0, 10, 3, L.roof); p(W / 2 - 4, 3, 8, 8, "#5f422c"); p(W / 2 - 2, 4, 4, 5, "#e8c25c"); }
    const dw = L.wide ? 16 : 8;
    const base = H - 14;
    if (L.arches) for (let x = 7; x < W - 10; x += 13) { p(x, base - 2, 9, 16, "#2a2018"); p(x + 1, base - 4, 7, 2, "#2a2018"); p(x + 1, base + 6, 7, 3, "#c79a5c"); p(x + 2, base + 4, 2, 2, "#b84a7c"); p(x + 5, base + 4, 2, 2, "#e8c25c"); } else door(p, W / 2 - dw / 2, base, dw, 14);
    if (L.forge) { p(6, base - 2, 11, 12, "#2a1a16"); p(8, base + 2, 7, 6, "#f08a2c"); p(10, base + 4, 3, 4, "#ffd866"); }
    for (let f = 0; f < L.windows; f++) { const y = base - f * 14 + (f ? 0 : 1); if (y < top + 2) break; for (let x = 8; x < W - 12; x += 12) { if (!f && (L.arches || Math.abs(x + 3 - W / 2) < dw / 2 + 5)) continue; pane(p, x, y, 6, 7); } }
  });
}

export function buildingSprite(type) { return cached("b:" + type, () => draw(type)); }

export function drawBuilding(ctx, b, o, t, season, alpha) {
  const d = BUILDINGS[b.type];
  if (b.next || !b.done) site(ctx, b, d, t);
  if (!b.done) return;
  if (d.flat) { ground(ctx, b, d, t, season, o); return; }
  stamp(ctx, buildingSprite(b.type), o.x, o.y + 2, { alpha });
  const L = LOOK[b.type]; const on = b.spin ?? 1;
  if (L.shape === "wheel" || L.wheel) turning(ctx, o.x - (L.wheel ? 0 : 38), o.y - (L.wheel ? 14 : 30), L.wheel ? 14 : 30, 8, t * on * 1.3, false, alpha);
  if (L.shape === "sails") turning(ctx, o.x, o.y - 92, 46, 4, t * on * 1.1, true, alpha);
  if (L.sign) { ctx.globalAlpha = alpha; ctx.fillStyle = "#3a2a20"; ctx.fillRect(o.x + 18, o.y - 52, 20, 20); ctx.fillStyle = "#c79a5c"; ctx.fillRect(o.x + 20, o.y - 50, 16, 16); ctx.drawImage(itemIcon(L.sign), Math.round(o.x + 19), Math.round(o.y - 51), 18, 18); ctx.globalAlpha = 1; }
}
/** Rodas e pás: giram conforme a força que geram. */
function turning(ctx, x, y, r, n, a, sails, alpha) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(a);
  if (!sails) { ctx.strokeStyle = "#3a2416"; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, 7); ctx.stroke(); ctx.strokeStyle = "#8d5f35"; ctx.lineWidth = 3; ctx.stroke(); }
  for (let i = 0; i < n; i++) { ctx.rotate((Math.PI * 2) / n); ctx.fillStyle = "#5f3d22"; ctx.fillRect(-2, 0, 4, r); if (sails) { ctx.fillStyle = "#e6dcc0"; ctx.fillRect(2, 10, 12, r - 12); ctx.fillStyle = "#a89a78"; for (let k = 16; k < r - 4; k += 8) ctx.fillRect(2, k, 12, 1); } else { ctx.fillStyle = "#b98348"; ctx.fillRect(-6, r - 7, 12, 5); } }
  ctx.fillStyle = "#24282d"; ctx.fillRect(-4, -4, 8, 8); ctx.restore();
}
/** Bocas de chaminé em coordenadas do mundo. */
export function chimneys(b, o) {
  const L = LOOK[b.type]; const n = L?.chimney || 0; if (L?.shape === "sails") return [];
  if (!n) return [];
  const W = BUILDINGS[b.type].w * 16 - 2; const H = L.tall + 18;
  return Array.from({ length: n }, (_, i) => [o.x - W + (W - 9 - i * 13) * 2, o.y - (H - (L.shape === "saw" ? 0 : 6)) * 2]);
}
export const lit = (type) => { const L = LOOK[type]; return L && !L.shape?.match(/tent|mine|stalls|wheel|sails/) ? L.tall : 0; };

function site(ctx, b, d) {
  const x = b.c * 32; const y = b.r * 32; const w = d.w * 32; const h = d.h * 32;
  const def = BUILDINGS[b.next || b.type];
  const k = 1 - Math.max(0, b.work) / def.work;
  if (!b.done) {
    ctx.fillStyle = "#6a5b3f"; ctx.fillRect(x + 4, y + 8, w - 8, h - 10); ctx.fillStyle = "#7d6c4b"; ctx.fillRect(x + 8, y + 12, w - 16, h - 20);
    // A obra sobe conforme o trabalho avança.
    if (!def.flat && k > 0.05) { const spr = buildingSprite(b.next || b.type); const cut = Math.max(2, Math.floor(spr.height * k)); ctx.globalAlpha = 0.85; ctx.drawImage(spr, 0, spr.height - cut, spr.width, cut, Math.round(x + w / 2 - spr.width), Math.round(y + h - cut * 2), spr.width * 2, cut * 2); ctx.globalAlpha = 1; }
  }
  if (d.w === 1) { ctx.fillStyle = "#c79a5c"; ctx.fillRect(x + 5, y + h - 12, 22, 4); return; }
  ctx.fillStyle = "#8d5f35";
  for (let i = 0; i <= d.w; i++) ctx.fillRect(x + 2 + i * ((w - 8) / d.w), y + h - 46, 4, 44);
  ctx.fillStyle = "#c79a5c"; ctx.fillRect(x, y + h - 40, w, 4); ctx.fillRect(x, y + h - 20, w, 4);
  let i = 0;
  for (const id of Object.keys(b.need || {})) ctx.drawImage(itemIcon(id), x + 6 + i++ * 20, y + h - 14, 18, 18);
}

const CROPS = [["#7fae52", 5], ["#a9b64a", 9], ["#e0b648", 11], ["#8a7a52", 3]];
const flame = (t, big) => { const f = Math.floor(t * 8) % 4; return cached(`flame:${f}:${big}`, () => sprite(14, 17, (p) => { const h = [0, 2, 1, 3][f] * big; p.oval(6.5, 11 - h / 2, 4 * big, 4 * big + h / 2, "#e8702a"); p.oval(6.5 + (f % 2), 12 - h / 2, 2.6 * big, 3.4 * big, "#ffb53c"); p.oval(6.5, 13, 1.4, 1.6, "#fff2b0"); if (big > 0.8) p(4 + f, 2, 1, 2, "#e8702a"); }, null)); };
const pit = (stone) => cached("pit" + stone, () => sprite(18, 9, (p) => { if (stone) { p.oval(8.5, 4.5, 8.5, 4, "#7b7f78"); p.oval(8.5, 4, 6, 2.4, "#2a2220"); for (const [x, y] of [[1, 3], [5, 0], [11, 0], [15, 3], [12, 6], [5, 6]]) p(x, y, 3, 2, "#a4a89f"); } else { p.oval(8.5, 5, 6, 3, "#2a2220"); for (const x of [0, 5, 11, 15]) p(x, 5 + (x % 2), 2, 2, "#7b7f78"); } p.line(4, 3, 12, 6, "#7a4d2a", 2); p.line(12, 3, 5, 6, "#5f3a20", 2); }));
const post = (kind) => cached("post" + kind, () => (kind === "pole" ? sprite(16, 44, (p) => { p(7, 0, 3, 44, "#6b4a34"); p(7, 0, 1, 44, "#8d6a4c"); p(1, 5, 15, 2, "#6b4a34"); for (const x of [2, 13]) p(x, 2, 2, 3, "#cfe6ea"); }) : sprite(13, 15, (p) => { p(1, 4, 3, 11, "#7a5230"); p(9, 4, 3, 11, "#7a5230"); p(0, 3, 13, 3, "#b98348"); p.oval(6, 4, 3.4, 3.4, "#69747f"); p.oval(6, 4, 1.4, 1.4, "#e3ebf0"); })));
function ground(ctx, b, d, t, season, o) {
  if (d.fire) { stamp(ctx, pit(b.type === "hearth"), o.x, o.y - 2); if (b.fuel > 0.02) stamp(ctx, flame(t + b.id, b.fuel > 6 ? 1 : b.fuel > 2 ? 0.8 : 0.55), o.x, o.y - 8); return; }
  if (d.pole || d.post) { stamp(ctx, post(d.pole ? "pole" : "post"), o.x, o.y - 2); return; }
  const x = b.c * 32; const y = b.r * 32; const w = d.w * 32; const h = d.h * 32;
  const rail = (yy) => { ctx.fillStyle = "#8d5f35"; for (let i = 0; i <= d.w * 2; i++) ctx.fillRect(x + i * ((w - 4) / (d.w * 2)), yy - 12, 4, 14); ctx.fillStyle = "#c79a5c"; ctx.fillRect(x, yy - 9, w, 3); ctx.fillRect(x, yy - 3, w, 2); };
  if (b.type === "plaza") {
    for (let j = 0; j < d.h * 2; j++) for (let i = 0; i < d.w * 2; i++) { ctx.fillStyle = (i + j) % 2 ? "#a3a59a" : "#92948a"; ctx.fillRect(x + i * 16, y + j * 16, 16, 16); ctx.fillStyle = "#7b7d74"; ctx.fillRect(x + i * 16, y + j * 16 + 15, 16, 1); }
    ctx.fillStyle = "#666b63"; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, 26, 18, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#3d84a8"; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2 - 2, 21, 13, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#b2b7ab"; ctx.fillRect(x + w / 2 - 4, y + h / 2 - 26, 8, 26); ctx.fillStyle = "#cfeaf2"; for (let i = 0; i < 6; i++) { const k = (t * 1.4 + i / 6) % 1; ctx.fillRect(Math.round(x + w / 2 + (i % 2 ? 1 : -1) * (4 + k * 13)), Math.round(y + h / 2 - 26 + k * k * 24), 2, 3); }
    return;
  }
  if (b.type === "forestry") {
    ctx.fillStyle = season === 3 ? "#8f9d99" : "#4a5f38"; ctx.fillRect(x, y + 6, w, h - 6);
    for (let i = 0; i < 12; i++) { const X = x + 14 + (i % 6) * 20; const Y = y + 44 + Math.floor(i / 6) * 40; const cut = (i * 5 + Math.floor(t / 90)) % 12 < 2; ctx.fillStyle = "#5f3d22"; ctx.fillRect(X - 2, Y - 8, 5, 8); if (cut) continue; for (let j = 0; j < 4; j++) { ctx.fillStyle = shade(season === 3 ? "#7f9a94" : "#2f5a3c", j * 0.1); ctx.fillRect(X - 9 + j * 2, Y - 14 - j * 8, 19 - j * 4, 8); } }
    ctx.fillStyle = "#8d5f35"; for (let i = 0; i < 3; i++) ctx.fillRect(x + w - 34 + i * 3, y + h - 8 - i * 6, 28 - i * 6, 5);
    return;
  }
  rail(y + 10);
  if (b.type === "pasture") {
    ctx.fillStyle = season === 3 ? "#9aa9a5" : "#5a7a3e"; ctx.fillRect(x + 2, y + 10, w - 4, h - 12);
    const kinds = ["sheep", "chicken", "cow", "chicken", "sheep", "rooster"];
    kinds.slice(0, 3 + b.workers.length * 2).forEach((k, i) => { const s = Math.sin(t * 0.25 + i * 2.1 + b.id); stamp(ctx, animal(k, Math.cos(t * 0.25 + i * 2.1 + b.id) ** 2 > 0.2 ? Math.floor(t * 3 + i) : 0), x + w / 2 + s * (w / 2 - 26), y + 34 + ((i * 29) % (h - 48)), { flip: Math.cos(t * 0.25 + i * 2.1 + b.id) < 0 }); });
  } else {
    const [color, tall] = CROPS[season]; const farm = b.type === "farm";
    for (let j = 0; j < 7; j++) { ctx.fillStyle = "#4f3b2a"; ctx.fillRect(x + 4, y + 12 + j * 12, w - 8, 10); ctx.fillStyle = "#67503a"; ctx.fillRect(x + 4, y + 12 + j * 12, w - 8, 3);
      for (let i = 0; i < 15; i++) { const s = Math.round(Math.sin(t * 1.6 + i + j)); ctx.fillStyle = (i + j) % 3 ? color : shade(color, 0.18); ctx.fillRect(x + 8 + i * 8 + s, y + 20 + j * 12 - tall, 3, tall); if (farm && season === 2) ctx.fillRect(x + 6 + i * 8 + s, y + 20 + j * 12 - tall, 7, 3); } }
    if (farm) { ctx.fillStyle = "#8a4438"; ctx.fillRect(x + w - 36, y - 12, 32, 30); ctx.fillStyle = "#5f2a24"; ctx.fillRect(x + w - 40, y - 18, 40, 8); ctx.fillStyle = "#efe6d2"; ctx.fillRect(x + w - 26, y + 2, 12, 16); }
  }
  rail(y + h);
}
