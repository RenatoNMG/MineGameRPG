import { TILE, clamp } from "../core/util.js";
import { WALLS, FLOORS, ROOFS } from "../data/walls.js";
import { FURNITURE } from "../data/furniture.js";
import { sizeOf } from "../data/buildings.js";
import { DOOR, WINDOW } from "../world/Structure.js";
import { brush, cached, shade, stamp } from "./paint.js";
import { furnSprite } from "./Furniture.js";
import { itemIcon } from "./ItemIcons.js";

/*
 * IMÓVEIS DE PEÇAS — de fora vê-se a fachada e o telhado; ao entrar, o telhado some e as paredes baixam.
 * Alturas em pixels do mundo. Tudo aqui só lê a camada de estruturas.
 */
const TALL = 44; const BACK = 38; const LOW = 12;

const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
/** Face de um tile de parede, 16 de largura por h/2 de altura. */
function face(mat, cut, h, flags = "") {
  return cached(`wall:${mat}:${cut}:${h}:${flags}`, () => {
    const H = h / 2; const c = canvas(16, H); const p = brush(c.getContext("2d")); const [, a, d] = WALLS[mat].look; const { art } = WALLS[mat];
    p(0, 0, 16, H, a);
    if (art === "log") for (let y = 0; y < H; y += 4) { p(0, y, 16, 1, d); p(3 + ((y * 3) % 9), y + 2, 3, 1, d); }
    if (art === "board") for (let x = 0; x < 16; x += 4) p(x, 0, 1, H, d);
    if (art === "brick") for (let y = 0; y < H; y += 3) { p(0, y, 16, 1, d); for (let x = (y / 3) % 2 ? 2 : 6; x < 16; x += 8) p(x, y, 1, 3, d); }
    if (art === "panel") { p(0, Math.floor(H / 2), 16, 1, d); p(8, 0, 1, H, d); }
    if (art === "glass") { p(0, 0, 16, 1, d); p(0, 0, 1, H, d); p(2, 1, 3, Math.max(1, H - 4), shade(a, 0.4)); }
    p(0, H - 2, 16, 2, shade(d, -0.25)); p(0, 0, 16, 1, shade(a, 0.2));
    if (cut === WINDOW && H > 8) { const lit = flags.includes("l"); p(3, 4, 10, 9, "#3a2a20"); p(4, 5, 8, 7, lit ? "#ffd27a" : "#7fa9bd"); p(4, 5, 8, 2, lit ? "#ffe9b0" : "#b5d3de"); p(8, 5, 1, 7, "#5a4030"); p(2, 13, 12, 1, shade(a, 0.35)); }
    if (cut === DOOR && H > 8) {
      p(2, 1, 12, H - 1, "#3a2a20");
      if (flags.includes("o")) { p(3, 2, 10, H - 2, "#17110d"); p(3, 2, 3, H - 2, "#8a5a34"); } else { p(3, 2, 10, H - 2, flags.includes("g") ? "#8fb6c4" : "#7a4d2a"); if (!flags.includes("g")) { p(5, 4, 6, 5, "#8f5f36"); p(5, 11, 6, H - 14, "#8f5f36"); } else p(8, 2, 1, H - 2, "#4f6470"); p(11, Math.floor(H / 2) + 2, 1, 2, "#e8c25c"); }
    }
    return c;
  });
}

export function paintFloor(p, mat, h) {
  const { look: [a, d], art } = FLOORS[mat];
  p(0, 0, 16, 16, a);
  if (art === "board") { for (let y = 3; y < 16; y += 4) p(0, y, 16, 1, d); for (let i = 0; i < 4; i++) p(Math.floor(h(i) * 15), i * 4, 1, 3, d); }
  if (art === "tile") { p(0, 7, 16, 1, d); p(0, 15, 16, 1, d); p(7, 0, 1, 16, d); p(15, 0, 1, 16, d); }
  if (art === "spots") for (let i = 0; i < 6; i++) p(Math.floor(h(i) * 14), Math.floor(h(i + 9) * 14), 2, 1, d);
  if (art === "weave") for (let y = 0; y < 16; y += 2) for (let x = (y / 2) % 2; x < 16; x += 4) p(x, y, 1, 1, d);
  if (art === "parquet") for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x += 8) p(x + (y % 8 ? 4 : 0), y, 1, 4, d), p(0, y, 16, 1, d);
}

/** Telhado inteiro do imóvel, refeito só quando ele muda. */
const roofs = new Map();
function roof(st, b, snow) {
  const key = b.id; const ver = `${b.ver}:${snow}:${b.roof}`; const old = roofs.get(key);
  if (old?.ver === ver && old.b === b) return old.c;
  const z = sizeOf(b); const c = canvas(z.w * 16 + 4, z.h * 16 + 4); const p = brush(c.getContext("2d"), 2, 0);
  const [name, base] = ROOFS[b.roof ?? 1]; const color = snow ? shade(base, 0.62) : base; const flat = name === "Laje" || name === "Zinco";
  const on = (x, y) => { if (x < 0 || y < 0 || x >= z.w || y >= z.h) return false; const k = st.key(b.c + x, b.r + y); return !!(st.wall[k] || st.room[k]); };
  let top = z.h; let low = -1; for (let y = 0; y < z.h; y++) for (let x = 0; x < z.w; x++) if (on(x, y)) { top = Math.min(top, y); low = Math.max(low, y); }
  const mid = (top + low + 1) * 8;
  for (let y = 0; y < z.h; y++) for (let x = 0; x < z.w; x++) {
    if (!on(x, y)) continue;
    const X = x * 16; const Y = y * 16;
    for (let j = 0; j < 16; j++) {
      const up = Y + j < mid; const t = flat ? 0 : up ? 0.12 : -0.1;
      const line = flat ? false : (Y + j) % 5 === 4;
      p(X, Y + j, 16, 1, shade(color, line ? t - 0.22 : t));
      if (!flat && (Y + j) % 5 === 1) p(X + ((Y + j) % 10 ? 3 : 10), Y + j, 1, 3, shade(color, t - 0.14));
    }
    if (name === "Zinco") for (let i = 0; i < 16; i += 4) p(X + i, Y, 1, 16, shade(color, -0.16));
    if (flat && (x * 7 + y * 3) % 11 === 0) { p(X + 3, Y + 4, 9, 7, "#5d666e"); p(X + 4, Y + 5, 7, 4, name === "Zinco" ? "#a9d9ea" : "#8b96a0"); }
    const edge = shade(color, -0.45);
    if (!on(x - 1, y)) p(X - 2, Y, 3, 16, edge); if (!on(x + 1, y)) p(X + 15, Y, 3, 16, edge);
    if (!on(x, y - 1)) p(X - 1, Y, 18, 2, edge); if (!on(x, y + 1)) p(X - 2, Y + 15, 20, 3, edge);
  }
  if (!flat && low > top) p(0, Math.round(mid), 0, 0, color);
  roofs.set(key, { c, ver, b });
  if (roofs.size > 260) roofs.delete(roofs.keys().next().value);
  return c;
}
export const forgetRoofs = () => roofs.clear();

/** Fração de "telhado aberto" de cada imóvel, por vista: dá o esmaecimento ao entrar e sair. */
export function openness(view, b, target, dt) { const m = (view.opened ||= new Map()); let v = m.get(b.id) || 0; v = clamp(v + (target ? dt : -dt) * 5, 0, 1); if (v) m.set(b.id, v); else m.delete(b.id); return v; }

/** Enfileira paredes, móveis e telhado de um imóvel. `list` recebe [profundidade, desenho]. */
export function collectLot(ctx, s, b, list, { open, snow, night, busyTiles, sign, awning }) {
  const { st } = s.world; const z = sizeOf(b); const shown = open > 0.5;
  const doorOpen = (k) => busyTiles.has(k) || busyTiles.has(k + st.cols) || busyTiles.has(k - st.cols);
  const lit = night > 0.35 && !b.dark;
  if (shown) {
    for (let r = b.r; r < b.r + z.h; r++) {
      const y = r * TILE;
      let any = false; for (let c = b.c; c < b.c + z.w && !any; c++) any = !!st.wall[st.key(c, r)];
      if (!any) continue;
      list.push([y + TILE - 3, () => {
        for (let c = b.c; c < b.c + z.w; c++) {
          const k = st.key(c, r); const m = st.wall[k];
          if (!m) continue;
          const x = c * TILE; const below = st.wall[k + st.cols]; const north = !st.wall[k - st.cols] && !st.room[k - st.cols];
          const h = north ? BACK : LOW; const cut = st.cut[k]; const look = WALLS[m].look;
          if (cut === DOOR && !north) { ctx.fillStyle = "#4a3a2c"; ctx.fillRect(x, below ? y - LOW : y, TILE, TILE); ctx.fillStyle = "#8a6644"; if (below) { ctx.fillRect(x + 12, y - LOW, 8, 8); ctx.fillRect(x + 12, y + 12, 8, 8); } else { ctx.fillRect(x, y + 20, 5, 12); ctx.fillRect(x + 27, y + 20, 5, 12); } continue; }
          ctx.fillStyle = look[0]; ctx.fillRect(x, y - h, TILE, north && below ? TILE + h - LOW : TILE);
          ctx.fillStyle = shade(look[0], 0.22); if (!st.wall[k - st.cols]) ctx.fillRect(x, y - h, TILE, 2); if (!st.wall[k - 1]) ctx.fillRect(x, y - h, 2, TILE);
          ctx.fillStyle = shade(look[0], -0.3); if (!st.wall[k + 1]) ctx.fillRect(x + TILE - 2, y - h, 2, TILE);
          if (cut === WINDOW) { ctx.fillStyle = "#a9d9ea"; if (below) ctx.fillRect(x + 12, y - h + 2, 8, TILE - 4); else if (!north) ctx.fillRect(x + 4, y - h + 12, TILE - 8, 8); }
          if (!below) ctx.drawImage(face(m, h > 20 ? cut : 0, h, cut === DOOR && doorOpen(k) ? "o" : lit && cut === WINDOW ? "" : ""), x, y + TILE - h, TILE, h);
        }
      }]);
    }
    for (const o of b.furn || []) {
      const d = FURNITURE[o.type];
      const x = (o.c + d.w / 2) * TILE; const y = (o.r + d.h) * TILE - 3;
      list.push([d.flat ? o.r * TILE - 40 : d.on ? y - 14 : y - 2, () => { stamp(ctx, furnSprite(o.type), x, y, { flip: !!o.flip }); if (o.n >= 1) goods(ctx, o, d); if (o.broken) { ctx.fillStyle = "#ff9d4a"; ctx.fillRect(x - 3, y - 52, 6, 10); ctx.fillRect(x - 3, y - 40, 6, 4); } }]);
    }
    if (open >= 1) return;
  }
  // Fachada e telhado, como se vê da rua.
  let bottom = b.r; for (let r = b.r + z.h - 1; r >= b.r; r--) { let hit = false; for (let c = b.c; c < b.c + z.w; c++) if (st.wall[st.key(c, r)]) { hit = true; break; } if (hit) { bottom = r; break; } }
  if (!b.area) { // Paredes ainda abertas ou obra: mostra as peças como estão.
    if (!shown) { for (let r = b.r; r < b.r + z.h; r++) list.push([(r + 1) * TILE - 3, () => { for (let c = b.c; c < b.c + z.w; c++) { const k = st.key(c, r); const m = st.wall[k]; if (!m) continue; const x = c * TILE; const y = r * TILE; ctx.fillStyle = WALLS[m].look[0]; ctx.fillRect(x, y - 26, TILE, TILE); if (!st.wall[k + st.cols]) ctx.drawImage(face(m, st.cut[k], 26), x, y + 6, TILE, 26); } }]); for (const o of b.furn || []) { const d = FURNITURE[o.type]; list.push([(o.r + d.h) * TILE - 5, () => stamp(ctx, furnSprite(o.type), (o.c + d.w / 2) * TILE, (o.r + d.h) * TILE - 3)]); } }
    return;
  }
  const alpha = shown ? 1 - open : 1 - open;
  list.push([(bottom + 1) * TILE - 2, () => {
    ctx.globalAlpha = Math.max(0, alpha);
    for (let r = b.r; r <= bottom; r++) for (let c = b.c; c < b.c + z.w; c++) {
      const k = st.key(c, r); const m = st.wall[k]; const q = k + st.cols;
      if (!m || st.wall[q] || st.room[q]) continue;
      const cut = st.cut[k]; const x = c * TILE; const y = r * TILE;
      ctx.drawImage(face(m, cut, TALL, cut === DOOR ? (doorOpen(k) ? "o" : awning ? "g" : "") : cut === WINDOW && lit ? "l" : ""), x, y + TILE - TALL, TILE, TALL);
      if (awning && cut !== DOOR) { for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? "#efe6d2" : awning; ctx.fillRect(x + i * 8, y - 10, 8, 9); } }
    }
    const spr = roof(st, b, snow);
    ctx.drawImage(spr, b.c * TILE - 4, b.r * TILE - TALL, spr.width * 2, spr.height * 2);
    if (sign && b.doors?.length) { const [c, r, , dr] = b.doors[0]; const x = c * TILE + 4; const y = dr > r ? r * TILE - 34 : r * TILE - 40; ctx.fillStyle = "#2a2018"; ctx.fillRect(x - 3, y - 3, 30, 30); ctx.fillStyle = "#efe6d2"; ctx.fillRect(x - 1, y - 1, 26, 26); ctx.drawImage(itemIcon(sign), x, y, 24, 24); }
    ctx.globalAlpha = 1;
  }]);
}
/** Mercadoria exposta: quanto mais cheia a prateleira, mais ícones. */
function goods(ctx, o, d) {
  if (!o.item || !d.cap) return;
  const n = Math.ceil((o.n / d.cap) * 6); const x = o.c * TILE; const y = (o.r + 1) * TILE;
  const slots = o.type === "rack" ? [[2, -44], [9, -44], [16, -44], [5, -40], [12, -40], [17, -40]] : o.type === "showcase" ? [[3, -40], [13, -40], [8, -42], [3, -38], [13, -38], [8, -38]] : [[2, -47], [14, -47], [2, -33], [14, -33], [2, -19], [14, -19]];
  for (let i = 0; i < n; i++) ctx.drawImage(itemIcon(o.item), x + slots[i][0], y + slots[i][1], 14, 14);
}
