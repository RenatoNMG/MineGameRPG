import { Mesh, hex } from "./mesh.js";
import { shade } from "../rendering/paint.js";
import { furnSprite } from "../rendering/Furniture.js";

/*
 * MÓVEIS E MÁQUINAS — peças que se veem de cima (camas, mesas, sofás, tanques) têm modelo próprio. As demais nascem do
 * desenho do jogo: a frente vira relevo e o corpo ganha fundo. Assim um móvel novo já aparece em 3D sem código extra.
 * Origem no centro da área ocupada, frente para o sul.
 */
const W = "#8d5f35", WL = "#b98348", WD = "#5f3d22", N = "#5a3220", NL = "#8a5230", ND = "#3c2015", S = "#aab6c2", SD = "#69747f", G = "#e0be6c", K = "#24282d";
const legs = (g, w, d, h, c, t = 2.4) => { for (const x of [-w / 2 + 2, w / 2 - 2]) for (const z of [-d / 2 + 2, d / 2 - 2]) g.cube(x, 0, z, t, h, t, c); };
const top = (g, w, d, h, c, l = WD, t = 3) => { g.pat("board").cube(0, h - t, 0, w, t, d, c, "").pat(0); legs(g, w, d, h - t, l); };
const bed = (w, frame, cover, pillow, head, h = 11) => (g) => { const n = w > 40 ? 2 : 1; g.pat("board").cube(0, 2, 0, w, h - 5, 29, frame, "").cube(0, 0, -14, w, head, 2.4, frame).cube(0, 0, 14, w, h + 1, 2, frame); g.pat("weave").cube(0, h - 3, -0.5, w - 2, 3, 26, pillow).cube(0, h - 2.4, 3.6, w - 1, 3.4, 18, cover).cube(0, h + 0.8, -4.4, w - 1, 0.6, 3, shade(cover, 0.3)); for (let i = 0; i < n; i++) g.cube((i - (n - 1) / 2) * (w / n), h, -10, w / n - 8, 2.6, 6.6, "#fffaf0"); g.pat(0); };
const sofa = (w, c) => (g) => { g.pat("weave").cube(0, 2, 2, w, 7, 20, c).cube(0, 2, -9, w, 19, 5, shade(c, -0.08)).cube(-w / 2 + 2.6, 2, 1, 5, 12, 20, shade(c, 0.06)).cube(w / 2 - 2.6, 2, 1, 5, 12, 20, shade(c, 0.06)); const n = w > 40 ? 2 : 1; for (let i = 0; i < n; i++) g.cube((i - (n - 1) / 2) * ((w - 10) / n), 9, 2.4, (w - 10) / n - 1, 2.6, 17, shade(c, 0.18)); g.pat(0); legs(g, w, 20, 2, WD); };
const screen = (g, x, y, z, w, h) => { g.cube(x, y, z, w, h, 3, K, "").lit(0.7).box(x - w / 2 + 1, y + 1, z + 1.55, w - 2, h - 2, 0.2, "#3f7f9f").box(x - w / 2 + 2, y + h - 3.4, z + 1.8, w * 0.45, 1.2, 0.2, "#a9ecff").box(x + 1, y + 2.4, z + 1.8, w * 0.25, 1.2, 0.2, "#e08ab4").lit(0); };
const fire = (g, x, y, z, w, h) => { g.lit(0).box(x - w / 2, y, z, w, h, 0.4, "#1d1512").lit(1).box(x - w / 2 + 1, y + 0.4, z + 0.3, w - 2, h * 0.5, 0.5, "#f08a2c").box(x - w / 4, y + 0.4, z + 0.6, w / 2, h * 0.32, 0.5, "#ffd866").lit(0); };
const wheel = (g, x, y, z, r, c, t = 3) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; const b = ((i + 1) / 10) * 6.283; g.rod([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], t / 2, c, 4); if (i % 2) g.rod([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], t / 3, c, 3); } };

const MAKE = {
  mat: (g) => g.pat("straw").cube(0, 0, 0, 27, 1.4, 29, "#c9b06a").pat("weave").cube(0, 1.4, -10, 20, 2.4, 6, "#e6dcc0"),
  bed1: bed(28, W, "#6f8a5c", "#d9d2bd", 17), bed2: bed(29, WL, "#4b7f9c", "#efe8d8", 20), bedD: bed(58, NL, "#8c4a58", "#efe8d8", 22),
  bedL: (g) => { bed(60, N, "#5a3f7a", "#fffaf0", 30, 12)(g); for (const x of [-29, 29]) g.cube(x, 0, -14, 2.6, 34, 2.6, G).cube(x, 0, 14, 2.6, 16, 2.6, G); g.cube(0, 29, -14, 58, 2, 2.8, G); },
  chair: (g) => { g.pat("board").cube(0, 9, 0, 14, 2, 14, WL).cube(0, 11, -6.4, 14, 13, 1.8, W).pat(0); legs(g, 14, 14, 9, WD, 2); }, armchair: sofa(28, "#a8743c"), sofa1: sofa(60, "#5f7f8c"), sofa2: sofa(60, "#7a4630"),
  table: (g) => { top(g, 28, 26, 17, WL); g.cone(4, 17, 2, 3, 3.6, 3, "#b5623c", 7); }, tableL: (g) => { top(g, 60, 26, 18, NL, ND); g.cone(0, 18, 0, 3, 4, 5, "#efe8d8", 7).blob(0, 25, 0, 4, 3.4, 4, "#c9688a", 0.2, 3, 3, 6); for (const x of [-18, 18]) g.cone(x, 18, 0, 5, 5.4, 0.8, "#fffaf0", 9); },
  rug: (g) => g.pat("weave").box(-30, 0, -14, 60, 0.7, 28, "#8c3f45").box(-26, 0.7, -10, 52, 0.4, 20, "#d9a25c").box(-22, 1.1, -7, 44, 0.3, 14, "#b5533c"),
  bench: (g) => { top(g, 60, 24, 18, WL, WD, 4); g.cube(-20, 18, 2, 12, 5, 7, S).cube(18, 18, -3, 4, 4, 4, "#c8483e").pat("board").cube(4, 18, 4, 20, 1.6, 6, "#d9aa6c").pat("board").cube(0, 5, 0, 52, 2, 18, W); },
  bench0: (g) => { g.pat("bark").rod([-14, 9, 0], [14, 9, 0], 6.4, W, 8).pat(0).cone(14.1, 9, 0, 0.1, 0.1, 0.1, W).cube(-9, 0, 0, 3, 5, 12, WD).cube(9, 0, 0, 3, 5, 12, WD).pat("rock").blob(2, 17, 1, 4.6, 3.6, 4, "#a9ada8", 0.2, 3, 3, 6); },
  basin: (g) => { top(g, 24, 20, 14, W); g.cone(-3, 14, 0, 6, 8, 4, "#b5623c", 10, 0, "#7fb6cc").cone(9, 14, -3, 3, 2, 8, "#c9704a", 7); },
  sink: (g) => { g.pat("plain").cube(0, 0, 0, 28, 16, 22, "#d3dcd4").pat(0).box(-9, 16, -6, 18, 0.6, 13, "#8fa9b4").rod([0, 16, -8], [0, 23, -8], 1.2, S, 5).rod([0, 23, -8], [0, 22, -2], 1.2, S, 5); },
  bath: (g) => { g.pat(0).cube(0, 2, 0, 60, 12, 25, "#eef2f2").box(-27, 14, -10, 54, 0.5, 20, "#8fc6d8").cube(0, 13, -11.4, 60, 2.4, 2.4, "#ffffff").cube(0, 13, 11.4, 60, 2.4, 2.4, "#ffffff").cube(-28.8, 13, 0, 2.4, 2.4, 25, "#ffffff").cube(28.8, 13, 0, 2.4, 2.4, 25, "#ffffff").rod([26, 15, 0], [26, 24, 0], 1.3, G, 5).rod([26, 24, 0], [19, 23, 0], 1.3, G, 5); legs(g, 54, 20, 2, G); },
  toilet: (g) => g.pat(0).cube(0, 0, 2, 9, 9, 11, "#dfe5e5").cone(0, 9, 3, 6.4, 7.4, 4, "#f4f8f8", 10, 0, "#9fc3cc").cube(0, 8, -8, 15, 15, 5, "#eef2f2"),
  shower: (g) => { g.pat("tile").cube(0, 0, 0, 29, 2.4, 27, "#b9d4d8").cube(0, 2, -13, 29, 44, 1.6, "#cfe6ea").pat("glass").cube(-14, 2, 0, 1, 40, 26, "#cfeaf2").pat(0).rod([0, 14, -12], [0, 42, -12], 1, SD, 5).rod([0, 42, -12], [0, 41, -3], 1, SD, 5).cone(0, 38, -3, 4.4, 2, 2.6, S, 8); },
  aquarium: (g) => { g.pat("board").cube(0, 0, 0, 28, 14, 20, NL).pat("glass").lit(0.45).cube(0, 14, 0, 27, 17, 18, "#4a9cc4", "").lit(0.7).pat(0).cube(-5, 24, 9.2, 5, 2.6, 0.6, "#ff9d4a").cube(6, 19, 9.2, 5, 2.6, 0.6, "#ffd34a").lit(0).cube(0, 31, 0, 28, 1.4, 19, K); },
  statue: (g) => g.pat("rock").cube(0, 0, 0, 18, 11, 18, "#a4a89f").pat("glass").lit(0.4).cone(0, 11, 0, 4, 7, 22, "#7fd8f8", 5).cone(0, 33, 0, 7, 0, 11, "#c8f5ff", 5).cone(-7, 11, 2, 2, 4, 14, "#57bfe6", 5).cone(-7, 25, 2, 4, 0, 5, "#a9ecff", 5).cone(7, 11, 1, 2, 3.4, 10, "#57bfe6", 5).cone(7, 21, 1, 3.4, 0, 5, "#a9ecff", 5).lit(0),
  plant: (g) => { g.pat("plain").cone(0, 0, 0, 5.4, 7.6, 12, "#b5623c", 8, 0, "#4f3b2a").pat("leaf").blob(0, 24, 0, 10, 10, 9, "#3d7040", 0.25, 3, 4, 7).blob(-5, 30, 3, 6, 6, 6, "#5a9050", 0.25, 5, 4, 6).blob(6, 28, 2, 6, 7, 6, "#4c8548", 0.25, 7, 4, 6); },
  lamp: (g) => { g.pat(0).cone(0, 0, 0, 6, 5, 1.6, SD, 9).rod([0, 1, 0], [0, 32, 0], 1, SD, 5).lit(1).cone(0, 30, 0, 8.4, 5.4, 11, "#ffd98a", 9).lit(0); },
  mill0: (g) => { g.pat("rock").cone(0, 0, 0, 13, 14, 11, "#8d918c", 9, 0, "#a4a89f").pat(0).cone(0, 11.1, 0, 9, 9, 0.3, "#e6dcc0", 9).rod([3, 11, 1], [10, 30, 4], 1.8, WL, 5); },
  millstone: (g) => { g.pat("board").cube(0, 0, 0, 58, 12, 27, W).pat("rock").cone(0, 12, 0, 13, 13, 6, "#7d817c", 12).cone(0, 18.4, 0, 12.6, 12.6, 6, "#b4b8b0", 12).pat(0).rod([0, 24, 0], [0, 44, 0], 1.8, SD, 6).rod([-15, 42, 0], [15, 42, 0], 1.6, WL, 5).pat("weave").blob(-22, 17, 5, 6, 7, 6, "#e6dcc0", 0.15, 3, 4, 7).blob(22, 16, 4, 6, 6, 6, "#d9cdac", 0.15, 5, 4, 7); },
  saw: (g) => { g.pat("panel").cube(0, 0, 0, 60, 19, 26, "#7f8b95").pat(0).cube(0, 19, 0, 60, 1.4, 26, "#aab6c2"); g.at(0, 21, 2); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; const b = ((i + 1) / 14) * 6.283; g.tri([0, 0, 0], [Math.cos(a) * 12, Math.sin(a) * 12, 0], [Math.cos(b) * 11, Math.sin(b) * 11, 0], "#e3ebf0", null, [0, 0, 1]); } g.at().pat("board").cube(-17, 20.4, 3, 24, 3, 8, "#c79a5c").pat(0).cube(26, 8, 13, 4, 4, 1.4, "#c8483e"); },
  mixer: (g) => { g.pat("panel").cube(0, 0, 0, 56, 10, 24, "#7c7f7b").pat(0).cube(-24, 10, 0, 4, 22, 14, "#5d666e").cube(24, 10, 0, 4, 22, 14, "#5d666e").blob(0, 28, 0, 21, 15, 14, "#d9a23c", 0.02, 3, 6, 10).cone(0, 34, 6, 8, 9, 8, "#f0c46c", 9, 0, K); },
  assembly: (g) => { g.pat("panel").cube(0, 0, 0, 94, 17, 24, "#5d666e").pat("weave").cube(0, 17, 0, 94, 1.4, 15, K).pat(0); for (const [x, c] of [[-30, "#d9a23c"], [18, "#d9a23c"]]) g.cube(x, 17, -9, 6, 24, 5, c).cube(x, 37, -1, 6, 4.4, 20, c).rod([x, 37, 6], [x, 27, 6], 1.6, SD, 5).cube(x, 24, 6, 6, 3, 6, S); for (const x of [-12, 4, 36]) g.cube(x, 18.4, 0, 9, 6, 9, "#aab6c2"); g.lit(0.8).cube(40, 10, 12.2, 5, 2.4, 0.6, "#5fb07a").lit(0); },
  robot: (g) => { g.pat("panel").cube(0, 0, 0, 58, 13, 27, "#3a3f45").pat(0).cube(0, 13, 13, 58, 1.2, 1.4, "#d9a23c").cone(-12, 13, 0, 9, 7, 5, "#c06a2a", 9).rod([-12, 17, 0], [-4, 38, 0], 4, "#e08a3a", 6).rod([-4, 38, 0], [17, 32, 2], 3.4, "#e08a3a", 6).blob(-4, 38, 0, 5.4, 5.4, 5.4, "#5d666e", 0, 3, 4, 7).rod([17, 32, 2], [17, 21, 2], 2, "#e3ebf0", 5).cube(14.6, 17, 2, 1.6, 5, 4, SD).cube(19.4, 17, 2, 1.6, 5, 4, SD).cube(16, 13, 2, 9, 4, 9, S); screen(g, 24, 13, -6, 8, 16); },
  furnace: (g) => { g.pat("brick").cube(0, 0, 0, 60, 34, 54, "#7d6f73").cube(0, 34, -4, 46, 18, 40, "#6d5f63").pat("panel").cube(0, 26, 0, 61.5, 3, 55.5, "#4d4448").pat("brick").cone(-14, 52, -10, 8, 6.4, 38, "#6c4a40", 8).pat(0).cone(-14, 88, -10, 7.6, 7.6, 4, "#4a332c", 8, 0, "#1d1512").rod([20, 10, 20], [27, 40, 6], 2.4, SD, 6); fire(g, 0, 3, 27.2, 26, 20); },
  kiln: (g) => { g.pat("brick").cone(0, 0, 0, 14.6, 14, 16, "#9c5140", 9).cone(0, 16, 0, 14, 5, 13, "#8f4838", 9).cone(0, 29, 0, 4.6, 4, 10, "#743628", 7, 0, "#1d1512"); fire(g, 0, 1, 14, 11, 12); },
  forge0: (g) => { g.pat("rock").cone(0, 0, 0, 15, 11, 26, "#8d918c", 8).cone(0, 26, 0, 9, 5, 12, "#7d817c", 8, 0, "#1d1512").blob(-12, 4, 9, 4, 4, 4, "#a4a89f", 0.2, 3, 3, 5); fire(g, 0, 1, 13.6, 11, 12); },
  crate: (g) => g.pat("board").cube(-1, 0, 0, 26, 17, 22, WL).cube(3, 17, -2, 16, 12, 15, "#c4915a").pat(0).cube(-1, 7, 0, 26.6, 2, 22.6, WD, "").cube(3, 22, -2, 16.6, 1.6, 15.6, WD, ""),
  box: (g) => g.pat("board").cube(0, 0, 0, 24, 14, 18, WL).cube(0, 14, 0, 26, 3, 20, W).pat(0).cube(0, 10, 9.6, 5, 4, 1, "#e6dcc0"),
  pallet: (g) => { g.pat(0); for (const x of [-29, 29]) for (const z of [-11, 11]) g.cube(x, 0, z, 3, 56, 3, "#3f5f86"); for (const y of [2, 21, 40]) g.cube(0, y, -11, 58, 2.4, 2, "#d8702a").cube(0, y, 11, 58, 2.4, 2, "#d8702a").pat("board").cube(0, y + 2, 0, 58, 1, 22, WL).pat(0); const c = ["#c79a5c", "#b98348", "#d9aa6c", "#a87a4a"]; let i = 0; for (const y of [5, 24, 43]) for (const x of [-20, -2, 17]) g.pat("board").cube(x, y, (i % 3) - 1, 15, 9 + (i++ % 3) * 2, 17, c[i % 4]); },
  piano: (g) => { g.pat(0).cube(0, 12, -4, 58, 24, 14, "#2a2326").cube(0, 13, 7, 56, 4, 10, "#2a2326").box(-27, 17, 5, 54, 1, 6.4, "#f6f0e2"); for (let i = -25; i < 26; i += 4) g.box(i, 18, 5, 1.6, 0.8, 3.8, K); legs(g, 56, 22, 13, "#1f1a1c", 3); },
  computer: (g) => { top(g, 28, 22, 17, WL); screen(g, -2, 19, -4, 18, 13); g.cube(-2, 17, -4, 5, 2, 5, K).cube(-2, 17, 5, 15, 1, 5, "#e3ebf0").cube(10, 1, 0, 5, 12, 14, K); },
  tv1: (g) => { g.pat("board").cube(0, 0, 0, 26, 12, 18, W).pat(0); screen(g, 0, 12, 0, 22, 17); g.rod([-2, 29, 0], [-7, 38, 0], 0.6, S, 3).rod([2, 29, 0], [7, 38, 0], 0.6, S, 3); }, tv2: (g) => { g.pat(0).cube(0, 0, 0, 58, 10, 17, "#3a3f45"); screen(g, 0, 11, 0, 50, 27); },
  console: (g) => { g.pat(0).cube(0, 0, 0, 27, 10, 17, "#3a3f45"); screen(g, 0, 11, -2, 22, 16); g.cube(-6, 10, 6, 6, 1.6, 4, "#5fb07a").cube(5, 10, 6, 6, 1.6, 4, "#c8483e"); },
  deskM: (g) => { top(g, 29, 24, 18, NL, ND); g.cube(-6, 18, 3, 8, 0.8, 9, "#f2ead6"); screen(g, 6, 18, -4, 12, 10); }, radio: (g) => { top(g, 26, 18, 15, W); g.pat("board").cube(0, 15, 0, 20, 11, 8, NL).pat(0).cube(-4, 17, 4.2, 8, 7, 0.6, K).cube(6, 20, 4.2, 5, 3, 0.6, G).rod([8, 26, -2], [12, 38, -2], 0.5, S, 3); },
  electro: (g) => { top(g, 60, 24, 18, "#4f8a75", "#28463b"); screen(g, -16, 19, -5, 20, 15); g.cube(10, 18, 3, 18, 1.4, 11, "#2c6b4c").lit(0.7).cube(7, 19.4, 3, 3, 0.8, 3, "#6fd3f2").lit(0).rod([24, 18, -4], [24, 32, -4], 1, S, 5).rod([24, 32, -4], [18, 32, 0], 1, S, 5); },
  chem: (g) => { top(g, 60, 24, 18, "#e3e9eb", "#9aa6ae"); g.pat("glass").lit(0.25).blob(-18, 24, 0, 6, 6, 6, "#5fb07a", 0, 2, 5, 8).cone(-18, 29, 0, 2, 2, 7, "#c9d8d6", 6).cone(0, 18, 2, 5, 1.6, 12, "#c98ae0", 8).cone(14, 18, -2, 3, 3, 13, "#ffb53c", 7).lit(0).pat(0).rod([-18, 35, 0], [0, 34, 2], 0.8, S, 4).rod([0, 34, 2], [0, 29, 2], 0.8, S, 4).cube(24, 18, 0, 6, 12, 6, SD); }
};
const FIRE = new Set(["#e8702a", "#ffb53c", "#f08a2c", "#ffd866", "#ff9d4a", "#e8902a", "#fff2b0"].map((c) => hex(c).join()));
const DEPTH = { rack: 12, painting: 5, loom0: 14, rack0: 14, books: 14, shelf: 16 };
const FACE = { loom: 22, press: 24, cannery: 24, printer: 24, stove2: 24, range: 24 };

export function furniture(type) {
  const g = new Mesh(); if (MAKE[type]) { MAKE[type](g); return g.done(); }
  // Do desenho ao volume: a cor de cada pixel vira relevo; o que é muito escuro fica para dentro.
  const spr = furnSprite(type); const w = spr.width - 2; const h = spr.height - 2; const d = spr.getContext("2d").getImageData(1, 1, w, h).data; const pix = new Array(w * h).fill(null); const seen = new Map();
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 120 && !(d[i * 4] === 21 && d[i * 4 + 1] === 18)) { const k = `${d[i * 4]},${d[i * 4 + 1]},${d[i * 4 + 2]}`; if (!seen.has(k)) seen.set(k, [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]); pix[i] = seen.get(k); }
  const deep = DEPTH[type] || FACE[type] || 22; const f = deep / 2; const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  g.voxels(pix, w, h, 1.86, -f, (x, y) => { const c = pix[y * w + x]; return FIRE.has(c.join()) ? f - 1.4 : lum(c) < 50 ? f - 2 : lum(c) > 200 ? f + 0.5 : f; }, (c) => (FIRE.has(c.join()) ? 1 : c.join() === "111,211,242" ? 0.7 : 0), 1.72);
  return g.done();
}
/** Altura do assento ou colchão, para quem usa o móvel. */
export const SEAT = { mat: 1.4, bed1: 11, bed2: 11, bedD: 11, bedL: 12, chair: 11, armchair: 11.6, sofa1: 11.6, sofa2: 11.6, bath: 8 };
export const SHELF = { shelf: { y: [30, 18, 6], z: 8, n: 2 }, cooler: { y: [22, 11], z: 9, n: 3 }, rack: { y: [22], z: 0, n: 6 }, showcase: { y: [20], z: 6, n: 6 } };
export { wheel };
