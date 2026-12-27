import { hash2 } from "../core/util.js";
import { Mesh } from "./mesh.js";

/* NATUREZA — árvores, pedras, plantas e tudo o que se colhe. `v` é a variação, `s` a estação. */
const LEAVES = [
  [["#2f6b3f", "#4a8a50", "#e7a9c0"], ["#37703a", "#559048", "#8fbf5c"], ["#22504e", "#31695f", "#478574"]],
  [["#28533a", "#3a6d47", "#538a56"], ["#2f5c35", "#467a3f", "#669a4c"], ["#22504e", "#31695f", "#478574"]],
  [["#94501f", "#bd7527", "#dfa241"], ["#86632a", "#ab8a35", "#cfb252"], ["#285048", "#3a6956", "#50846a"]],
  [["#8b9a9e", "#b3c1c5", "#e6eef0"], ["#87958f", "#aebab6", "#e6eef0"], ["#31555a", "#8ba6a8", "#e6eef0"]]
];
const trunk = (g, h, r, c = "#6e4d38") => { g.pat("bark").cone(0, 0, 0, r * 1.7, r, 7, c, 6).cone(0, 7, 0, r, r * 0.72, h - 7, c, 6); };
const lode = (m, l, a, b) => (g) => { g.pat("rock").blob(1, 6, 0, 15, 12, 12, m, 0.22, 3, 4, 7).blob(-7, 5, 5, 8, 7, 7, l, 0.25, 5, 4, 6).blob(9, 3, 6, 6, 5, 5, m, 0.25, 7, 3, 5); g.pat(0); for (const [x, y, z, k] of [[-8, 12, 9, 1], [2, 15, 8, 1.2], [9, 10, 9, 1], [0, 7, 12, 1.1], [-3, 18, 0, 1], [12, 14, 0, 1]]) g.blob(x, y, z, 2.6 * k, 2.6 * k, 2 * k, a, 0.3, x + 20, 2, 5).cube(x + 1, y + 1.6 * k, z + 1.2, 1.2, 1.2, 1.2, b); };
const tuft = (g, list, w = 2) => { for (const [x, z, h, c, lean = 0] of list) { g.tri([x - w, 0, z], [x + w, 0, z], [x + lean, h, z], c, null, "up"); g.tri([x, 0, z - w], [x, 0, z + w], [x + lean, h, z], c, null, "up"); } };

const MAKE = {
  tree(g, v, s) {
    const [a, b, c] = LEAVES[s][v];
    if (v === 2) { trunk(g, 24, 4); g.pat("leaf"); for (let i = 0; i < 4; i++) g.cone(0, 15 + i * 17, 0, 25 - i * 5.2, i === 3 ? 0 : 8 - i * 2, 24 - i, [a, b, b, c][i], 8, i * 0.4); return; }
    trunk(g, 38, 5); g.pat("bark").rod([0, 26, 0], [12, 38, 3], 2.2, "#6e4d38", 4).pat("leaf");
    g.blob(0, 50, 0, 25, 19, 23, a, 0.16, 11 + v, 5, 8).blob(-13, 46, 8, 14, 12, 13, b, 0.2, 23 + v, 4, 7).blob(14, 48, 5, 14, 12, 13, b, 0.2, 31 + v, 4, 7).blob(1, 64, 2, 17, 13, 16, b, 0.18, 43 + v, 4, 7).blob(-4, 72, 4, 9, 6, 8, c, 0.2, 51 + v, 3, 6);
    if (s === 0 && !v) { g.pat(0); for (let i = 0; i < 16; i++) { const t = hash2(i, 3) * 6.28; const y = 42 + hash2(i, 4) * 26; const r = 25 - Math.abs(y - 52) * 0.5; g.cube(Math.cos(t) * r, y, Math.sin(t) * r, 3, 3, 3, i % 3 ? c : "#fbe3ec"); } }
  },
  oldtree(g, v, s) {
    const [a, b, c] = LEAVES[s][1]; g.pat("bark").cone(0, 0, 0, 20, 11, 14, "#5f4232", 7).cone(0, 14, 0, 11, 8, 48, "#5f4232", 7); for (let i = 0; i < 5; i++) { const t = i * 1.26; g.rod([Math.cos(t) * 8, 8, Math.sin(t) * 8], [Math.cos(t) * 24, 0, Math.sin(t) * 22], 3.4, "#4f3628", 5); }
    g.rod([0, 46, 0], [22, 66, 4], 4, "#5f4232", 5).rod([0, 50, 0], [-20, 70, 6], 4, "#5f4232", 5).pat("leaf").blob(0, 82, 0, 38, 24, 34, a, 0.15, 3, 5, 9).blob(-24, 74, 10, 20, 15, 18, b, 0.2, 5, 4, 7).blob(25, 77, 8, 20, 15, 18, b, 0.2, 9, 4, 7).blob(2, 102, 0, 24, 15, 22, b, 0.18, 13, 4, 8).blob(-6, 111, 5, 13, 7, 11, c, 0.2, 17, 3, 6);
  },
  rubbertree(g, v, s) { const [a, b, c] = LEAVES[s === 3 ? 3 : 0][s === 3 ? 0 : 1]; g.pat("bark").cone(0, 0, 0, 7, 4, 52, "#a39e90", 7).pat(0).cube(0, 22, 4.6, 7, 1.4, 1, "#5f5a4e").cube(1, 14, 6, 6, 5, 4, "#8d5f35").cube(1, 18.6, 6, 4.6, 0.8, 3, "#f4efe2").pat("leaf").blob(0, 66, 0, 22, 18, 20, a, 0.17, 21, 5, 8).blob(-9, 60, 8, 12, 10, 11, b, 0.2, 25, 4, 6).blob(9, 74, 4, 12, 9, 11, c, 0.2, 29, 4, 6); },
  stump(g) { g.pat("bark").cone(0, 0, 0, 10, 7.4, 9, "#6e4d38", 8, 0, "#c79b66").pat(0).cone(0, 9.05, 0, 4, 4, 0.2, "#a37a4a", 8); },
  rock: (g) => { g.pat("rock").blob(1, 7, 0, 16, 13, 12, "#8d918c", 0.22, 2, 4, 7).blob(-9, 5, 5, 9, 8, 8, "#a4a89f", 0.25, 5, 4, 6).blob(10, 3, 7, 6, 5, 5, "#7d817c", 0.25, 8, 3, 5); },
  iron: lode("#736d69", "#857e78", "#e08a4c", "#ffd0a0"), copper: lode("#77766a", "#8d8c7c", "#4fae8d", "#e39a62"), coal: lode("#68666a", "#77757a", "#1d1b21", "#6a6870"), tin: lode("#727e86", "#8b99a1", "#d6e4ea", "#ffffff"),
  crystal(g) { g.pat("rock").blob(0, 2, 0, 15, 6, 11, "#5d6078", 0.2, 4, 3, 7).pat("glass").lit(0.35); for (const [x, z, h, r, c, t] of [[0, 0, 40, 6, "#7fd8f8", 0], [-10, 3, 24, 4.4, "#57bfe6", -5], [10, 2, 27, 4.6, "#4fb2dc", 5], [4, 8, 16, 3.4, "#a9ecff", 2], [-4, 8, 13, 3, "#a9ecff", -3]]) { g.at(x + t * 0.2, 0, z).cone(0, 0, 0, r * 0.8, r, h * 0.7, c, 5).cone(0, h * 0.7, 0, r, 0, h * 0.3, "#c8f5ff", 5); } g.at().lit(0); },
  bush(g) { g.pat("leaf").blob(0, 8, 0, 16, 11, 13, "#35663a", 0.2, 6, 4, 8).blob(-7, 11, 5, 9, 8, 8, "#4a8049", 0.2, 8, 4, 6).blob(8, 10, 4, 8, 7, 7, "#4a8049", 0.2, 9, 4, 6).pat(0); for (const [x, y, z] of [[-10, 12, 12], [-3, 17, 9], [4, 12, 12], [10, 15, 9], [0, 8, 13], [12, 9, 9], [-13, 8, 7], [5, 19, 3]]) g.blob(x, y, z, 2.3, 2.3, 2.3, "#d2405a", 0, 1, 3, 5); },
  claypit: (g) => { g.pat("spots").cone(0, 0, 0, 17, 14, 3, "#8d5f45", 10).cone(0, 3, 0, 12, 9, 3, "#a8755a", 9).cone(-2, 6, 0, 6, 4, 2, "#c08f70", 7).pat("rock").blob(12, 3, 5, 4, 3, 3, "#9a6a4e", 0.2, 3, 3, 5); },
  sandpit: (g) => { g.pat("spots").cone(0, 0, 0, 19, 14, 3, "#c4b182", 10).cone(-2, 3, 0, 12, 7, 4, "#d2c090", 9).cone(-3, 7, 0, 6, 1, 3, "#ddcf9f", 7).pat("rock").blob(14, 2, 5, 2.4, 2, 2, "#8a7549", 0.2, 3, 3, 5); },
  salt: (g) => { g.pat("rock").cone(0, 0, 0, 16, 12, 3, "#dfe8ec", 9).pat(0); for (const [x, z, r, h] of [[-4, 1, 4, 13], [4, 2, 3.4, 10], [9, 0, 2.6, 7], [-10, 3, 2.6, 6], [1, 6, 2.4, 6]]) g.cone(x, 2, z, r, r * 0.5, h, "#f6fafc", 4, 0.5); },
  reed: (g) => { tuft(g, [[-10, 1, 20, "#8fa04a", -3], [-7, -3, 26, "#a9b65c", -2], [-4, 3, 30, "#8fa04a", 1], [-1, 0, 34, "#a9b65c", 0], [2, 4, 28, "#c6cf80", 2], [5, -2, 31, "#8fa04a", 2], [8, 2, 25, "#a9b65c", 3], [11, 0, 19, "#8fa04a", 4]], 1.5); g.pat(0); for (const [x, y, z] of [[-4, 29, 3], [-1, 33, 0], [5, 30, -2]]) g.cone(x + 1, y - 2, z, 1.5, 1.2, 7, "#7a5230", 5); },
  burrow: (g) => { g.pat("spots").blob(0, 1, 0, 19, 13, 12, "#8b7350", 0.12, 4, 5, 9).pat(0).blob(1, 3, 9, 7, 6, 4, "#1d1612", 0.05, 1, 4, 8); tuft(g, [[-15, 7, 8, "#5f8a4a"], [15, 6, 9, "#4f7a42"], [-9, 11, 6, "#5f8a4a"]]); },
  shoal: (g) => { g.pat(0); for (const [x, z, t] of [[-10, -4, 0], [6, 2, 1], [-3, 8, 2]]) { g.at(x, 0, z).blob(0, -3, 0, 7, 2.4, 2.6, t === 1 ? "#a9c6d0" : "#7fa6b8", 0, 1, 4, 6).tri([6, -3, 0], [11, -2, -3.4], [11, -2, 3.4], "#5f8ca0", null, [0, 1, 0]); } g.at(); },
  branch: (g) => { g.pat("bark").rod([-13, 2, 3], [12, 3, -3], 2, "#9a6b40", 5).rod([0, 3, 0], [7, 6, -9], 1.4, "#8d5f35", 4).rod([-5, 2, 1], [-9, 3, -6], 1.1, "#8d5f35", 4); },
  pebble: (g) => { g.pat("rock").blob(-4, 2.4, 0, 6.4, 4.4, 5, "#a7aba6", 0.2, 3, 4, 6).blob(6, 1.8, 2, 4.4, 3.2, 3.6, "#b4b8b0", 0.2, 5, 3, 6); },
  herb: (g) => { tuft(g, [[0, 0, 15, "#5f9a4c"], [-4, 1, 11, "#4c7a3e", -3], [4, 1, 11, "#5f9a4c", 3], [0, 4, 9, "#6fae58", 1]]); g.pat(0); for (const [x, y, z, r] of [[0, 17, 0, 3.4], [-7, 12, 1, 2.4], [7, 12, 1, 2.4]]) g.blob(x, y, z, r, r * 0.8, r, "#8fb4f0", 0.1, 2, 3, 6).blob(x, y + r * 0.6, z + 0.6, r * 0.4, r * 0.4, r * 0.4, "#f4e9a8", 0, 1, 2, 5); },
  thicket(g, v, s) { const [a, b] = s === 3 ? ["#7f8078", "#a9b0ac"] : ["#41552c", "#62743a"]; g.pat("leaf").blob(0, 14, 0, 17, 19, 15, a, 0.28, 7 + v, 5, 8).blob(-7, 24, 5, 9, 9, 8, b, 0.3, 9 + v, 4, 6).blob(8, 20, 6, 8, 8, 8, b, 0.3, 11 + v, 4, 6).pat(0); for (let i = 0; i < 12; i++) { const t = hash2(i, v, 5) * 6.28; const y = 8 + hash2(i, v, 6) * 22; g.rod([Math.cos(t) * 10, y, Math.sin(t) * 10], [Math.cos(t) * 21, y + 5, Math.sin(t) * 19], 0.8, "#8a7350", 3); } },
  rubble: (g, v) => { g.pat("brick").cube(-7, 0, 4, 15, 12, 12, "#9da198").cube(8, 0, -2, 14, 16, 14, "#8d918a").pat("rock").blob(0, 8, -2, 15, 13, 13, "#7d817c", 0.3, 3 + v, 4, 7).pat("bark").rod([-15, 4, 10], [10, 26, 0], 2.2, "#7a5230", 4).pat("rock").blob(12, 3, 11, 5, 4, 4, "#a4a89f", 0.3, 5, 3, 5); },
  boulder: (g) => { g.pat("rock").blob(0, 17, 0, 20, 24, 17, "#80838b", 0.16, 4, 6, 8).blob(-8, 28, 6, 9, 9, 8, "#9ea2aa", 0.2, 6, 4, 6).blob(13, 6, 9, 7, 7, 6, "#6c6f77", 0.2, 8, 3, 6); },
  ruinwall: (g, v) => { const h = [36, 48, 24][v % 3]; g.pat("brick").cube(-8, 0, 0, 16, h, 20, "#b0b2a6").cube(8, 0, 0, 16, h * [0.72, 0.8, 0.9][v % 3], 20, "#a3a59a").pat("leaf").blob(-10, h * 0.7, 9, 6, 8, 3, "#5a7a46", 0.3, v + 2, 3, 6).pat("rock").blob(12, 2, 14, 5, 4, 4, "#92948a", 0.2, 5, 3, 5); },
  grass(g, v) { const c = ["#5f9a52", "#6fae58", "#4f8648"]; const list = []; for (let i = 0; i < 6; i++) list.push([(hash2(i, v, 1) - 0.5) * 16, (hash2(i, v, 2) - 0.5) * 12, 5 + hash2(i, v, 3) * 6, c[i % 3], (hash2(i, v, 4) - 0.5) * 5]); tuft(g, list, 1.1); },
  flower(g, v) { const c = ["#e9dc9a", "#d9e4f2", "#d79ab8"][v]; tuft(g, [[-4, 0, 7, "#4f8648"], [4, 2, 8, "#4f8648"], [0, -4, 7, "#4f8648"]], 0.8); g.pat(0); for (const [x, y, z] of [[-4, 7, 0], [4, 8, 2], [0, 7, -4]]) g.cube(x, y, z, 3.4, 1.6, 3.4, c).cube(x, y + 1.6, z, 1.4, 0.8, 1.4, "#e8c25c"); }
};
export const hasNature = (k) => k in MAKE;
export function nature(kind, v = 0, s = 1) { const g = new Mesh(["grass", "flower", "shoal"].includes(kind)); (MAKE[kind] || MAKE.rock)(g, v, s); return g.done(); }
/** O que muda com a estação ou a variação ganha malha própria; o resto divide uma só. */
export const natureKey = (o, s) => { const v = o.v || 0; return o.type === "tree" ? [`n:tree:${v}:${s}`, v, s] : o.type === "oldtree" || o.type === "rubbertree" ? [`n:${o.type}:${s}`, 0, s] : o.type === "thicket" ? [`n:thicket:${v % 2}:${s === 3}`, v % 2, s] : o.type === "rubble" || o.type === "ruinwall" ? [`n:${o.type}:${v % 3}`, v % 3, 1] : [`n:${o.type}`, 0, 1]; };
/** Altura aproximada, para saber quando algo esconde o jogador. */
export const TALL = { tree: 78, oldtree: 116, rubbertree: 84, thicket: 34, boulder: 40, ruinwall: 44, rubble: 28 };
