import { Mesh, pose, unit } from "./mesh.js";
import { shade } from "../rendering/paint.js";
import { itemIcon } from "../rendering/ItemIcons.js";

/*
 * PESSOAS E ANIMAIS — corpo de formas lisas, com joelhos e cotovelos, em peças brancas tingidas com as cores de cada um.
 * As mesmas malhas servem a todos: o que muda de uma pessoa para outra é cor, cabelo, barba, porte e idade.
 */
const W = "#ffffff"; const THIGH = 8.6; const ARM = 6.6; const SHOULDER = 6.9;
const PART = {
  thigh: (g) => g.loft([[-9.6, 0, 0], [-8.8, 2.3, 2.4], [-4.5, 2.8, 2.9], [0, 3.1, 3.3], [2, 2.6, 2.8], [3, 0, 0]], W, 9),
  shin: (g) => g.loft([[-8, 1.7, 1.8], [-3.4, 2.3, 2.5, 0, -0.3], [0, 2.3, 2.4], [1.4, 1.4, 1.5], [1.9, 0, 0]], W, 8),
  boot: (g) => g.loft([[-8.4, 2.1, 2.2], [-4.2, 2.6, 2.7, 0, -0.1], [-3.6, 2.9, 3, 0, -0.1], [-3.2, 0, 0]], W, 8).loft([[-8.7, 0, 0, 0, 1.4], [-8.7, 2.4, 4, 0, 1.5], [-7.6, 2.7, 4.4, 0, 1.6], [-6.2, 2.2, 3.4, 0, 1], [-5.2, 0, 0, 0, 0]], W, 10),
  body: (g) => g.pat("weave").loft([[-2.4, 0, 0], [-1.6, 4.6, 3.5], [0.6, 5.2, 3.7], [4, 4.9, 3.4], [8.5, 6, 3.9, 0, 0.1], [12, 6.5, 3.8], [14, 5.2, 3.3], [15.2, 2.6, 2.5], [15.8, 0, 0]], W, 12),
  bodyF: (g) => g.pat("weave").loft([[-2.4, 0, 0], [-1.6, 4.8, 3.7], [0.6, 5.3, 3.9], [4.6, 4.2, 3.1], [9, 5.4, 3.8, 0, 0.2], [12, 5.7, 3.5], [14, 4.5, 3], [15.2, 2.3, 2.3], [15.8, 0, 0]], W, 12),
  tunic: (g) => g.pat("weave").loft([[-6.4, 6.4, 5.1], [-6.2, 6.8, 5.5], [-2, 6, 4.6], [2, 5.4, 4]], W, 12), robe: (g) => g.pat("weave").loft([[-15.6, 7.6, 6.8], [-15, 8, 7.2], [-6, 6.6, 5.4], [2, 5.5, 4.1]], W, 12),
  belt: (g) => g.loft([[0.2, 5.3, 3.9], [0.5, 5.7, 4.3], [2.1, 5.6, 4.2], [2.4, 5.2, 3.8]], W, 12).cube(0, 0.4, 4.2, 2.6, 2, 0.7, [255, 225, 150], ""), collar: (g) => g.loft([[12.9, 4.9, 3.6], [14, 4.5, 3.4], [15.4, 2.8, 2.7], [15.8, 2.3, 2.3]], W, 12),
  sash: (g) => g.pat("weave").quad([-5.6, 12.4, 3.2], [-3.4, 13.6, 3], [5.6, 2.6, 4.2], [4, 1.4, 4.4], W, null, [0, 0, 1]).quad([-5.6, 12.4, -3.2], [-3.4, 13.6, -3], [5.6, 2.6, -4.2], [4, 1.4, -4.4], W, null, [0, 0, -1]),
  cape: (g) => g.pat("weave").loft([[-10, 7.2, 6.4, 0, -1], [2, 6.8, 5, 0, -0.4], [11, 7, 4.4], [14.4, 4.4, 3.5], [15.6, 2.7, 2.7]], W, 10, 0.47, 1.03),
  neck: (g) => g.loft([[13.6, 2.3, 2.2], [18, 1.9, 2]], W, 8), arm: (g) => g.pat("weave").loft([[-7.2, 0, 0], [-6.8, 1.7, 1.8], [-2.6, 2, 2.1], [0, 2.4, 2.5], [1.6, 1.9, 2], [2.5, 0, 0]], W, 8), fore: (g) => g.pat("weave").loft([[-5.4, 1.4, 1.4], [-5.2, 1.7, 1.7], [-2, 1.8, 1.9], [0.4, 1.7, 1.8], [1.4, 0, 0]], W, 8),
  hand: (g) => g.ball(0, -6.8, 0.3, 1.45, 2, 1.8, W, 5, 8).ball(0, -6.2, 1.7, 0.7, 1.1, 0.7, W, 3, 6),
  head: (g) => g.loft([[0.3, 0, 0, 0, 0.9], [0.8, 2.2, 2.2, 0, 1], [2.4, 4, 4.1, 0, 0.6], [5, 5.1, 5.2, 0, 0.1], [8, 5.4, 5.5], [10.6, 4.7, 4.9, 0, -0.2], [12.4, 2.8, 3, 0, -0.3], [13.1, 0, 0, 0, -0.3]], W, 12).ball(0, 5, 5.5, 0.85, 1.1, 0.95, [255, 238, 228], 4, 7).ball(-5.2, 5.8, -0.2, 0.8, 1.5, 1.1, [250, 232, 222], 4, 6).ball(5.2, 5.8, -0.2, 0.8, 1.5, 1.1, [250, 232, 222], 4, 6),
  face: (g) => { for (const x of [-2.1, 2.1]) g.ball(x, 6.7, 4.75, 1.15, 1.3, 0.7, "#fbf7ee", 4, 7).ball(x * 0.97, 6.6, 5.2, 0.72, 0.95, 0.5, "#2a201c", 4, 6).cube(x * 0.97 + 0.3, 6.9, 5.6, 0.4, 0.4, 0.2, "#ffffff", ""); g.box(-1.3, 2.9, 5.05, 2.6, 0.55, 0.3, "#8f4a40", ""); },
  brow: (g) => { for (const s of [-1, 1]) g.rod([s * 1.1, 8.3, 5.3], [s * 3.3, 8.5, 4.6], 0.36, W, 4); },
  hair: (g) => g.loft([[4.4, 4.6, 3.4, 0, -2.2], [7.2, 5.9, 5.2, 0, -1.2], [9.4, 5.9, 5.7, 0, -0.5], [11.8, 4.9, 5, 0, -0.2], [13.6, 2.6, 2.8, 0, -0.3], [14.2, 0, 0, 0, -0.3]], W, 12).ball(-1.6, 10.6, 3.5, 3.8, 1.7, 2.3, W, 5, 8).ball(2.6, 10.4, 3.4, 2.8, 1.5, 2, W, 5, 8),
  curls: (g) => { g.loft([[4.4, 4.6, 3.4, 0, -2.2], [8, 5.8, 5.4, 0, -0.9], [11.6, 4.8, 4.9, 0, -0.3], [13.6, 0, 0, 0, -0.3]], W, 10); for (let i = 0; i < 9; i++) { const t = i * 0.7; g.ball(Math.cos(t) * 4.4, 10.4 + (i % 2) * 1.3, Math.sin(t) * 4.3 - 0.4, 2.3, 2.2, 2.3, W, 4, 7); } g.ball(0, 13.2, 0, 3, 2, 3, W, 4, 8).ball(-4.8, 7.8, -2.4, 1.8, 2.2, 2.2, W, 4, 7).ball(4.8, 7.8, -2.4, 1.8, 2.2, 2.2, W, 4, 7); },
  long: (g) => g.loft([[-6, 0, 0, 0, -4.2], [-5, 3.4, 1.4, 0, -4.4], [1, 5, 2.4, 0, -3.8], [6, 5.8, 3.8, 0, -2.2], [10, 5.6, 5, 0, -0.9]], W, 10).ball(-5.2, 3.4, 0.4, 1.1, 5, 1.9, W, 6, 7).ball(5.2, 3.4, 0.4, 1.1, 5, 1.9, W, 6, 7), tail: (g) => g.ball(0, 9.6, -6, 1.8, 1.8, 1.8, W, 4, 7).loft([[-4, 0, 0, 0, -7], [-1.5, 1.6, 1.3, 0, -7.2], [4, 2, 1.7, 0, -7.4], [8.6, 1.2, 1.2, 0, -6.4]], W, 8), bun: (g) => g.ball(0, 13.6, -2.6, 2.8, 2.6, 2.8, W, 5, 8),
  beard: (g) => g.loft([[-2.6, 0, 0, 0, 3], [-1.4, 2.2, 1.6, 0, 3], [1, 3.9, 3, 0, 2.2], [3, 4.8, 3.8, 0, 1.3], [5.4, 5.4, 4, 0, 0.2]], W, 10).ball(-1.1, 4, 5.3, 1.5, 0.5, 0.6, W, 3, 6).ball(1.1, 4, 5.3, 1.5, 0.5, 0.6, W, 3, 6),
  hat: (g) => g.pat("straw").loft([[9.9, 5, 5], [10, 10.6, 10.6], [10.9, 10.2, 10.2], [11.2, 5.9, 5.9], [15, 5, 5], [16.4, 3.4, 3.4], [16.8, 0, 0]], W, 12), feather: (g) => g.tri([-4.4, 10, -2.4], [-6, 19, -5.4], [-3, 17, -5.4], W, null, [-1, 0, 0]).tri([-4.4, 10, -2.4], [-6, 19, -5.4], [-7.6, 16, -4], [220, 220, 220], null, [-1, 0, 0]).pat("weave").loft([[8.8, 5.8, 5.7, 0, -0.2], [10, 5.8, 5.7, 0, -0.2]], [235, 215, 180], 12),
  cane: (g) => g.pat("bark").rod([0, -17, 0], [0, 4, 0], 0.7, "#7a5230", 5)
};
const part = (id) => () => { const g = new Mesh(); PART[id](g); return g.done(); };
const PURE = [1, 1, 1]; const HALF = Math.PI / 2;

/**
 * Desenha uma pessoa. `a`: { x, y (altura), z, yaw, k (tamanho), step (fase do passo, null parado), run, lie, sit, work (fase do gesto), item, hold, breath, look (giro da cabeça), nod, wave (fase do aceno), old }.
 */
export function person(e, L, a) {
  const { x, z, yaw, k = 1 } = a; const h = a.y || 0; const alpha = a.alpha ?? 1; const put = (id, c, m) => e.batch("p:" + id, part(id)).push(m, c[0], c[1], c[2], alpha, 0, 0, a.flash || 0);
  const shirt = unit(L.shirt); const skin = unit(L.skin); const hair = unit(L.hair); const pants = unit(L.pants); const boots = unit(L.boots); const trim = unit(L.trim || L.shirt); const sleeve = unit(shade(L.shirt, -0.1)); const big = k < 1 ? 1 + (1 - k) * 0.42 : 1; const body = L.fem ? "bodyF" : "body"; const mane = L.style === 1 ? "curls" : "hair"; const extra = L.longHair ? ["long", "tail", "bun"][L.style || 0] : null;
  const face = (m) => { put("head", skin, m); put("face", PURE, m); put("brow", hair, m); put(mane, hair, m); if (extra) put(extra, hair, m); if (L.beard) put("beard", hair, m); if (L.hat) put("hat", unit(L.hat), m); else if (L.feather) put("feather", unit(L.feather), m); };
  if (a.lie) { // Deitado de costas, cabeça ao norte: o corpo em pé tombado para trás.
    const at = (dx, dz) => pose(x + dx * k, h + 4.4 * k, z + dz * k, 0, k, k, k, -HALF); put(body, shirt, at(0, 14)); put("neck", skin, at(0, 14)); face(pose(x, h + 4.4 * k, z - 1.6 * k, 0, k * big, k * big, k * big, -HALF)); if (a.cover) return;
    put("belt", trim, at(0, 14)); for (const q of [-1, 1]) { put("thigh", pants, at(q * 2.7, 15)); put("shin", pants, at(q * 2.9, 15 + THIGH)); put("boot", boots, at(q * 2.9, 15 + THIGH)); put("arm", sleeve, at(q * SHOULDER, 1.4)); put("fore", sleeve, at(q * SHOULDER, 1.4 + ARM)); put("hand", skin, at(q * SHOULDER, 1.4 + ARM)); } return;
  }
  const walk = a.step != null; const s = walk ? Math.sin(a.step) : 0; const c = walk ? Math.cos(a.step) : 0; const bob = walk ? Math.abs(c) * (a.run ? 1.7 : 1) : Math.sin(a.breath || 0) * 0.22; const cy = Math.cos(yaw); const sy = Math.sin(yaw);
  const hip = h + (a.sit ? 5 : 17.2) * k + bob * k; const off = (dx, dz) => [x + (dx * cy + dz * sy) * k, z + (-dx * sy + dz * cy) * k]; const lean = a.run ? 0.2 : (a.bend || 0) + (a.old ? 0.16 : 0) + (walk ? 0.05 : 0); const wide = a.run ? 0.86 : 0.58;
  /** Dois ossos em sequência: devolve a ponta do primeiro, onde o segundo se prende. */
  const limb = (dx, y, dz, t, bend, len, one, two, cone, ctwo) => { const [px, pz] = off(dx, dz); const m = pose(px, y, pz, yaw, k, k, k, t); put(one, cone, m); const jz = dz - Math.sin(t) * len; const jy = y - Math.cos(t) * len * k; const [qx, qz] = off(dx, jz); const n = pose(qx, jy, qz, yaw, k, k, k, t + bend); for (const [id, col] of two) put(id, col, n); return [dx, jy, jz, t + bend]; };
  for (const q of [-1, 1]) limb(q * 2.8, hip, a.sit ? 1.5 : 0, a.sit ? -HALF : s * q * wide, a.sit ? HALF : walk ? Math.max(0, -c * q) * (a.run ? 1.5 : 0.95) + 0.06 : 0.02, THIGH, "thigh", [["shin", pants], ["boot", boots]], pants);
  const trunk = pose(x, hip, z, yaw + (walk ? s * 0.08 : 0), k, k, k, lean); put(body, shirt, trunk); put("neck", skin, trunk); put("collar", trim, trunk); if (L.robe) put("robe", shirt, trunk); else if (L.tunic && !a.sit) put("tunic", shirt, trunk); put("belt", trim, trunk); if (L.sash) put("sash", unit(L.sash), trunk); if (L.cape) put("cape", unit(L.cape), trunk);
  const up = hip + 12.8 * k * Math.cos(lean); const fz = Math.sin(lean) * 12.8;
  for (const q of [-1, 1]) {
    const act = q === 1 && a.work != null; const hold = a.hold && q === 1; const wave = q === -1 && a.wave != null; const swing = act ? Math.sin(a.work) : 0; const t = act ? -1.35 + swing * 0.8 : wave ? -2.75 : a.sit ? -0.55 : hold ? -0.35 : a.old && q === 1 ? -0.4 : -s * q * (a.run ? 0.95 : 0.5); const bend = act ? -0.55 - swing * 0.3 : wave ? Math.sin(a.wave) * 0.45 - 0.1 : a.sit ? -0.7 : hold ? -1.15 : a.old && q === 1 ? -0.7 : a.run ? -1.25 : walk ? -0.32 : -0.14;
    const [dx, jy, jz, f] = limb(q * (L.fem ? SHOULDER - 0.8 : SHOULDER), up, fz, t, bend, ARM, "arm", [["fore", sleeve], ["hand", skin]], sleeve); const [gx, gz] = off(dx, jz - Math.sin(f) * 7.4); const gy = jy - Math.cos(f) * 7.4 * k;
    if ((act || hold) && a.item) e.batch("i:" + a.item, () => icon(a.item)).push(pose(gx, gy - 5 * k, gz, yaw + HALF, 0.95 * k, 0.95 * k, 0.95 * k, 0, act ? -f - 0.9 : 0), 1, 1, 1, alpha, 0, 0, 0); else if (a.old && q === 1 && !act) put("cane", PURE, pose(gx, h + 17 * k, gz, yaw, k));
  }
  const [nx, nz] = off(0, Math.sin(lean) * 16); face(pose(nx, hip + 16 * k * Math.cos(lean), nz, yaw + (a.look || 0), k * big, k * big, k * big, a.nod || 0));
}

/** Ícone de item em blocos, com 2 de espessura. */
export function icon(id) { const s = itemIcon(id); return solidPixels(s, 1, 1.4); }
export function solidPixels(spr, scale, thick) {
  const { width: w, height: h } = spr; const d = spr.getContext("2d").getImageData(0, 0, w, h).data; const pix = new Array(w * h).fill(null); const seen = new Map();
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 120 && !(d[i * 4] === 21 && d[i * 4 + 1] === 18)) { const k = (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2]; if (!seen.has(k)) seen.set(k, [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]); pix[i] = seen.get(k); }
  const g = new Mesh(); g.voxels(pix, w, h, scale, -thick, () => thick); return g.done();
}

/* Animais, olhando para +x. `legs` são quatro patas; o corpo é uma forma torneada deitada. */
const legs = (g, xs, zs, h, r, c, hoof = c) => { for (const x of xs) for (const z of zs) g.loft([[0, r * 0.9, r * 0.9, x, z], [1.6, r * 0.8, r * 0.8, x, z]], hoof, 6).loft([[1.6, r * 0.75, r * 0.75, x, z], [h * 0.6, r * 0.8, r * 0.8, x, z], [h, r * 1.3, r * 1.3, x, z], [h + 2, 0, 0, x, z]], c, 6); };
const eye = (g, x, y, z, r = 0.7) => { for (const q of [-z, z]) g.ball(x, y, q, r, r, r * 0.7, "#1c1512", 3, 6); };
const BEAST = {
  sheep: (g) => { g.pat("leaf").blob(0, 14, 0, 13, 9, 8.5, "#efeadc", 0.12, 3, 5, 8).pat(0).ball(14, 16, 0, 5, 3.8, 3.2, "#3a332e", 5, 8).ball(11, 17.6, -4, 1.2, 0.9, 2.2, "#3a332e", 3, 6).ball(11, 17.6, 4, 1.2, 0.9, 2.2, "#3a332e", 3, 6).ball(10.6, 20, 0, 3.6, 2.4, 3.6, "#fffaf0", 4, 7); legs(g, [-7, 7], [-4, 4], 8, 1.7, "#3a332e"); },
  cow: (g) => { g.pat(0).ball(0, 15, 0, 15.5, 7.6, 7.2, "#a5673f", 7, 12).ball(-4, 16, 3, 6, 5.2, 5.2, "#efe6d2", 5, 8).ball(6, 17, -3.4, 5, 4.4, 4.6, "#efe6d2", 5, 8).ball(17, 19, 0, 5.6, 4.6, 4.2, "#a5673f", 6, 9).ball(21.4, 17.4, 0, 2.6, 2.8, 3.2, "#e6c3a8", 5, 8).ball(14.6, 21, -5, 1.4, 1, 2.6, "#8f5634", 3, 6).ball(14.6, 21, 5, 1.4, 1, 2.6, "#8f5634", 3, 6).rod([15, 22.6, -2.4], [16, 26, -4.6], 0.9, "#efe6d2", 5).rod([15, 22.6, 2.4], [16, 26, 4.6], 0.9, "#efe6d2", 5).rod([-14, 18, 0], [-17, 7, 0], 0.7, "#8f5634", 4); eye(g, 19.6, 20.6, 3.4); legs(g, [-10, 10], [-4, 4], 9, 2.1, "#a5673f", "#3a2a20"); },
  dog: (g) => { const C = "#b9854e"; const D = "#8d5f35"; g.pat(0).ball(0, 9.4, 0, 9.4, 3.6, 3.5, C, 6, 10).ball(4.6, 9.4, 0, 4.6, 4.3, 3.9, C, 6, 9).ball(3.6, 7.6, 0, 4, 2.6, 3, "#efe0c4", 4, 8).rod([7, 10.5, 0], [10.4, 14.6, 0], 2.5, C, 8).ball(11.6, 15.8, 0, 3.6, 3.3, 3.2, C, 6, 9).ball(15, 14.7, 0, 2.7, 1.6, 1.6, "#efe0c4", 5, 8).ball(17.4, 15.2, 0, 0.8, 0.7, 0.8, "#1c1512", 3, 6).ball(9.8, 17.6, -2.8, 1, 2.6, 1.2, D, 4, 6).ball(9.8, 17.6, 2.8, 1, 2.6, 1.2, D, 4, 6).loft([[9.6, 2.8, 2.8, 8.6, 0], [11.2, 2.8, 2.8, 8.9, 0]], "#c8483e", 9); eye(g, 14, 16.7, 1.9, 0.6); legs(g, [-6, 5.4], [-2.1, 2.1], 7, 1.2, C, "#efe0c4"); },
  tail: (g) => { g.pat(0).ball(-3.4, 2.6, 0, 4.2, 1.2, 1.2, "#b9854e", 4, 7).ball(-6.4, 4.4, 0, 1.6, 1.6, 1.2, "#efe0c4", 4, 6); },
  deer: (g) => { const C = "#a9743f"; g.pat(0).ball(0, 20, 0, 12.4, 5.6, 4.8, C, 7, 11).ball(-1, 17.4, 0, 9, 3.6, 3.8, "#d9b788", 5, 9).rod([9, 21, 0], [14, 31, 0], 2.6, C, 8).ball(16, 33, 0, 4.2, 2.9, 2.6, C, 6, 9).ball(19.4, 32, 0, 2, 1.6, 1.7, "#5a3f2a", 4, 7).ball(13, 35.4, -3, 1, 2.3, 1.2, C, 4, 6).ball(13, 35.4, 3, 1, 2.3, 1.2, C, 4, 6).ball(-12, 22, 0, 2, 2, 1.6, "#fff6e6", 4, 7); for (const s of [-1, 1]) g.rod([14, 35, s * 1.4], [11, 44, s * 6], 0.7, "#e0cda4", 4).rod([12.6, 39, s * 3.6], [16, 45, s * 4.6], 0.6, "#e0cda4", 4).rod([11, 44, s * 6], [13, 49, s * 4.6], 0.55, "#e0cda4", 4); for (let i = 0; i < 6; i++) g.ball(-6 + i * 2.4, 23 + (i % 2), (i % 2 ? 1 : -1) * 3.4, 0.8, 0.8, 0.8, "#f2dcb4", 3, 5); eye(g, 17, 34, 2.2); legs(g, [-8, 8], [-2.6, 2.6], 16, 1.3, C, "#3a2a20"); },
  rabbit: (g) => { const C = "#b8a486"; g.pat(0).ball(0, 4.4, 0, 5, 3.8, 3.4, C, 6, 9).ball(4.8, 7.4, 0, 2.7, 2.5, 2.3, C, 5, 8).ball(3.6, 11.6, -1.1, 0.8, 3, 0.9, C, 5, 6).ball(3.6, 11.6, 1.1, 0.8, 3, 0.9, C, 5, 6).ball(-5, 4.6, 0, 1.6, 1.6, 1.6, "#fff8ec", 4, 7).ball(3, 1, 0, 2, 1, 2.4, "#e6d8bc", 3, 7).ball(-2, 1, 0, 3, 1, 3, C, 3, 7); eye(g, 6, 8, 1.7, 0.55); },
  bird: (g) => { g.pat(0).ball(0, 0, 0, 3.6, 1.6, 1.5, "#3b3f4a", 5, 7).ball(3.6, 0.8, 0, 1.4, 1.2, 1.2, "#4a4f5c", 4, 6).tri([4.8, 0.8, 0.4], [4.8, 0.8, -0.4], [6.8, 0.4, 0], "#e8a63c", null, "up").tri([-3, 0, -1], [-3, 0, 1], [-7, 0.4, 0], "#2b2e37", null, "up"); },
  wing: (g) => { g.pat(0).tri([-1.6, 0, 0], [2, 0, 0], [-0.6, 0, 8.4], "#4a4f5c", null, "up").tri([2, 0, 0], [1.4, 0, 4.4], [-0.6, 0, 8.4], "#5c6270", null, "up"); },
  fly: (g) => { g.pat(0).tri([-1.6, 0, 0], [1.8, 0, 0], [1.6, 0, 3.6], W, null, "up").tri([-1.6, 0, 0], [1.6, 0, 3.6], [-1.8, 0, 2.8], [225, 215, 235], null, "up"); },
  chicken: (g) => fowl(g, "#f3ece0", "#cfc4b2"), rooster: (g) => fowl(g, "#b5542f", "#27554a")
};
function fowl(g, a, b) { g.pat(0).ball(0, 8, 0, 7, 5.2, 4.8, a, 6, 9).rod([4, 9, 0], [6.4, 14, 0], 2.2, a, 7).ball(6.6, 15.2, 0, 2.4, 2.4, 2.1, a, 5, 8).cube(9, 13, 0, 3, 1.6, 1.8, "#e8a63c").cube(6, 17, 0, 4, 2, 1.4, "#d23b3b").cube(8.4, 11, 0, 1, 2, 1.4, "#d23b3b").tri([-5, 8, -3], [-5, 8, 3], [-12, 16, 0], b, null, [0, 1, 0]).tri([-5, 4, 0], [-5, 12, 0], [-12, 16, 0], b, null, [0, 0, 1]); for (const z of [-2, 2]) g.cube(0, 0, z, 1.2, 4, 1.2, "#e08a3a"); }
export const beast = (k) => { const g = new Mesh(k === "wing" || k === "fly"); BEAST[k](g); return g.done(); };
export function cart() {
  const g = new Mesh(); g.pat("board").cube(-6, 9, 0, 32, 3, 18, "#8d5f35", "").box(-22, 12, -9, 32, 7, 1.6, "#a8743c").box(-22, 12, 7.4, 32, 7, 1.6, "#a8743c").box(-22, 12, -9, 1.6, 7, 18, "#a8743c").pat("weave").blob(-6, 17, 0, 14, 9, 8, "#e6dcc0", 0.12, 4, 4, 8).pat(0); for (const z of [-10, 10]) { for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; const b = ((i + 1) / 10) * 6.283; g.rod([-8 + Math.cos(a) * 8.6, 8.6 + Math.sin(a) * 8.6, z], [-8 + Math.cos(b) * 8.6, 8.6 + Math.sin(b) * 8.6, z], 1.2, "#5f3d22", 4); if (i % 2) g.rod([-8, 8.6, z], [-8 + Math.cos(a) * 8, 8.6 + Math.sin(a) * 8, z], 0.8, "#8d5f35", 3); } }
  g.rod([10, 11, -6], [26, 14, -5], 1, "#5f3d22", 4).rod([10, 11, 6], [26, 14, 5], 1, "#5f3d22", 4); g.cube(31, 11, 0, 20, 11, 9, "#7a5a42", "").cube(43, 17, 0, 6, 12, 6, "#7a5a42", "").cube(47, 23, 0, 8, 5, 5, "#6a4c36", "").cube(41, 26, 0, 2.4, 5, 7, "#3a2a20"); for (const [x, z] of [[24, -3], [24, 3], [38, -3], [38, 3]]) g.cube(x, 0, z, 2.8, 11, 2.8, "#4a362a"); return g.done();
}
