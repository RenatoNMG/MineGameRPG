import { Mesh, pose, unit } from "./mesh.js";
import { shade } from "../rendering/paint.js";
import { itemIcon } from "../rendering/ItemIcons.js";

/* PESSOAS E ANIMAIS — corpo articulado em peças brancas, tingidas com as cores de cada um. As mesmas malhas servem a todos. */
const W = "#ffffff";
const PART = {
  leg: (g) => g.cube(0, -13, 0, 5.6, 13, 6, W, ""), boot: (g) => g.cube(0, -17, 1, 6.2, 4.4, 8.4, W, ""),
  body: (g) => g.pat("weave").cube(0, 0, 0, 14.5, 15, 8.4, W, ""), belt: (g) => g.cube(0, 0.6, 0, 15, 2.2, 9, W, ""), placket: (g) => g.box(-1.6, 3, 4.2, 3.2, 11, 0.5, W, ""),
  robe: (g) => g.pat("weave").cone(0, -16, 0, 9.5, 7, 17, W, 8), arm: (g) => g.pat("weave").cube(0, -9.5, 0, 4.6, 10.5, 5.4, W, ""), hand: (g) => g.cube(0, -13, 0, 4.2, 3.8, 4.8, W, ""),
  head: (g) => { g.cube(0, 0, 0, 12.4, 12, 11, W, ""); g.box(-1, 4, 5.5, 2, 2.4, 1.2, [235, 225, 220], ""); }, eyes: (g) => g.box(-4, 5.4, 5.5, 2.2, 2.8, 0.35, W, "").box(1.8, 5.4, 5.5, 2.2, 2.8, 0.35, W, ""),
  hair: (g) => g.cube(0, 9.4, -0.4, 14, 4.4, 12.8, W, "").box(-7, 4, -6.6, 14, 6, 3.4, W, "").box(-7, 6.4, -4, 1.8, 3.6, 7, W, "").box(5.2, 6.4, -4, 1.8, 3.6, 7, W, "").box(-6, 8.6, 5.2, 7.5, 2, 1, W, ""),
  long: (g) => g.box(-7, -5, -7, 14, 11, 3.6, W, "").box(-7.2, -3, -4, 2, 11, 5, W, "").box(5.2, -3, -4, 2, 11, 5, W, ""),
  beard: (g) => g.box(-6.4, -1.6, 0.6, 12.8, 5, 5.6, W, ""), hat: (g) => g.cone(0, 11, 0, 12.5, 11.6, 1.8, W, 10).cone(0, 12.6, 0, 7.6, 6.2, 6.4, W, 8), pad: (g) => g.cube(0, 0, 0, 15, 1, 9, W, "")
};
const part = (id) => () => { const g = new Mesh(); PART[id](g); return g.done(); };
const EYE = [0.14, 0.11, 0.1];

/** Desenha uma pessoa. `a`: { x, y (altura), z, yaw, k (tamanho), step (fase do passo, null parado), lie, sit, work (fase do gesto), item, breath }. */
export function person(e, L, a) {
  const { x, z, yaw, k = 1 } = a; const h = a.y || 0; const walk = a.step != null; const s = walk ? Math.sin(a.step) : 0; const bob = walk ? Math.abs(Math.cos(a.step)) * 1.2 : Math.sin(a.breath || 0) * 0.25; const cy = Math.cos(yaw); const sy = Math.sin(yaw);
  const alpha = a.alpha ?? 1; const put = (id, c, m) => e.batch("p:" + id, part(id)).push(m, c[0], c[1], c[2], alpha, 0, 0, a.flash || 0);
  const shirt = unit(L.shirt); const skin = unit(L.skin); const hair = unit(L.hair); const pants = unit(L.pants); const boots = unit(L.boots); const trim = unit(L.trim || L.shirt); const sleeve = unit(shade(L.shirt, -0.12));
  if (a.lie) { // Deitado: corpo sob a coberta, cabeça no travesseiro (ao norte).
    const P = (id, c, y, zz, sx = k, ss = k, t = -Math.PI / 2) => put(id, c, pose(x, h + y, z + zz, 0, sx, ss, k, t)); P("body", shirt, 4, 1, k, -k); P("head", skin, 4, -2); P("hair", hair, 4, -2); if (L.longHair) P("long", hair, 4, -2); if (L.beard) P("beard", hair, 4, -2); P("eyes", EYE, 4, -2);
    if (!a.cover) for (const q of [-3.4, 3.4]) { put("leg", pants, pose(x + q, h + 4, z + 15 * k, 0, k, k, k, -Math.PI / 2)); put("boot", boots, pose(x + q, h + 4, z + 15 * k, 0, k, k, k, -Math.PI / 2)); } return;
  }
  const hip = h + (a.sit ? 5 : 17) * k + bob * k; const off = (dx, dz) => [x + (dx * cy + dz * sy) * k, z + (-dx * sy + dz * cy) * k]; const lean = a.run ? 0.16 : a.bend || 0;
  for (const q of [-1, 1]) { const [lx, lz] = off(q * 3.5, a.sit ? 3 : 0); const t = a.sit ? -Math.PI / 2 : s * q * 0.62; const m = pose(lx, hip, lz, yaw, k, k, k, t); put("leg", pants, m); put("boot", boots, m); }
  const body = pose(x, hip, z, yaw, k, k, k, lean); put("body", shirt, body); put("belt", trim, body); put("placket", trim, body); if (L.robe) put("robe", shirt, body);
  const [nx, nz] = off(0, Math.sin(lean) * 15); const top = hip + 15 * k * Math.cos(lean);
  for (const q of [-1, 1]) {
    const [ax, az] = off(q * 9.6, Math.sin(lean) * 13); const act = q === 1 && a.work != null; const t = act ? -1.5 + Math.sin(a.work) * 0.75 : a.sit ? -0.6 : a.hold && q === 1 ? -0.9 : -s * q * 0.6; const m = pose(ax, hip + 13.4 * k, az, yaw, k, k, k, t); put("arm", sleeve, m); put("hand", skin, m);
    if ((act || (a.hold && q === 1)) && a.item) { const r = 14 * k; const f = Math.sin(-t) * r; const [ix, iz] = off(q * 9.6, Math.sin(lean) * 13 + f / k + 3); e.batch("i:" + a.item, () => icon(a.item)).push(pose(ix, hip + 13.4 * k - Math.cos(t) * r - 2, iz, yaw + Math.PI / 2, 0.95, 0.95, 0.95, 0, act ? -t - 1.2 : 0), 1, 1, 1, alpha, 0, 0, 0); }
  }
  const head = pose(nx, top, nz, yaw + (a.look || 0), k, k, k, a.nod || 0); put("head", skin, head); put("eyes", EYE, head); put("hair", hair, head); if (L.longHair) put("long", hair, head); if (L.beard) put("beard", hair, head); if (L.hat) put("hat", unit(L.hat), head);
}

/** Ícone de item em blocos, com 2 de espessura. */
export function icon(id) { const s = itemIcon(id); return solidPixels(s, 1, 1.4); }
export function solidPixels(spr, scale, thick) {
  const { width: w, height: h } = spr; const d = spr.getContext("2d").getImageData(0, 0, w, h).data; const pix = new Array(w * h).fill(null); const seen = new Map();
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 120 && !(d[i * 4] === 21 && d[i * 4 + 1] === 18)) { const k = (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2]; if (!seen.has(k)) seen.set(k, [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]); pix[i] = seen.get(k); }
  const g = new Mesh(); g.voxels(pix, w, h, scale, -thick, () => thick); return g.done();
}

/* Animais, olhando para +x. */
const BEAST = {
  sheep: (g) => { g.pat("leaf").blob(0, 14, 0, 13, 9, 8.5, "#efeadc", 0.12, 3, 5, 8).pat(0).cube(13, 14, 0, 7, 7, 6, "#3a332e", "").cube(12, 19, 0, 5, 3, 7, "#fffaf0"); for (const [x, z] of [[-7, -4], [-7, 4], [7, -4], [7, 4]]) g.cube(x, 0, z, 2.6, 8, 2.6, "#3a332e"); },
  cow: (g) => { g.pat(0).cube(0, 9, 0, 28, 14, 13, "#a5673f", "").box(-9, 14, -6.7, 9, 9.2, 13.4, "#efe6d2", "").cube(17, 14, 0, 9, 10, 9, "#a5673f", "").cube(21.5, 14, 0, 3, 5, 7, "#e6c3a8", "").cube(16, 24, -4, 2, 4, 2, "#efe6d2").cube(16, 24, 4, 2, 4, 2, "#efe6d2"); for (const [x, z] of [[-10, -4], [-10, 4], [10, -4], [10, 4]]) g.cube(x, 0, z, 3.4, 9, 3.4, "#5a3f2e"); },
  chicken: (g) => fowl(g, "#f3ece0", "#cfc4b2"), rooster: (g) => fowl(g, "#b5542f", "#27554a")
};
function fowl(g, a, b) { g.pat(0).blob(0, 8, 0, 7, 5.4, 5, a, 0.05, 2, 4, 7).cube(6, 10, 0, 4, 7, 4, a, "").cube(9, 13, 0, 3, 1.6, 1.8, "#e8a63c").cube(6, 17, 0, 4, 2, 1.4, "#d23b3b").cube(8.4, 11, 0, 1, 2, 1.4, "#d23b3b").tri([-5, 8, -3], [-5, 8, 3], [-12, 16, 0], b, null, [0, 1, 0]).tri([-5, 4, 0], [-5, 12, 0], [-12, 16, 0], b, null, [0, 0, 1]); for (const z of [-2, 2]) g.cube(0, 0, z, 1.2, 4, 1.2, "#e08a3a"); }
export const beast = (k) => { const g = new Mesh(); BEAST[k](g); return g.done(); };
export function cart() {
  const g = new Mesh(); g.pat("board").cube(-6, 9, 0, 32, 3, 18, "#8d5f35", "").box(-22, 12, -9, 32, 7, 1.6, "#a8743c").box(-22, 12, 7.4, 32, 7, 1.6, "#a8743c").box(-22, 12, -9, 1.6, 7, 18, "#a8743c").pat("weave").blob(-6, 17, 0, 14, 9, 8, "#e6dcc0", 0.12, 4, 4, 8).pat(0); for (const z of [-10, 10]) { for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; const b = ((i + 1) / 10) * 6.283; g.rod([-8 + Math.cos(a) * 8.6, 8.6 + Math.sin(a) * 8.6, z], [-8 + Math.cos(b) * 8.6, 8.6 + Math.sin(b) * 8.6, z], 1.2, "#5f3d22", 4); if (i % 2) g.rod([-8, 8.6, z], [-8 + Math.cos(a) * 8, 8.6 + Math.sin(a) * 8, z], 0.8, "#8d5f35", 3); } }
  g.rod([10, 11, -6], [26, 14, -5], 1, "#5f3d22", 4).rod([10, 11, 6], [26, 14, 5], 1, "#5f3d22", 4); g.cube(31, 11, 0, 20, 11, 9, "#7a5a42", "").cube(43, 17, 0, 6, 12, 6, "#7a5a42", "").cube(47, 23, 0, 8, 5, 5, "#6a4c36", "").cube(41, 26, 0, 2.4, 5, 7, "#3a2a20"); for (const [x, z] of [[24, -3], [24, 3], [38, -3], [38, 3]]) g.cube(x, 0, z, 2.8, 11, 2.8, "#4a362a"); return g.done();
}
