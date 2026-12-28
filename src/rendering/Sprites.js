import { sprite, cached, shade } from "./paint.js";
import { seeded } from "../core/util.js";

/* SPRITES — pessoas, animais e natureza. As construções ficam em Buildings.js. */

/* ---------- Pessoas (16 × 23) ---------- */
export function human(key, look, dir, frame) {
  const side = dir === "left" || dir === "right";
  const f = frame % 4;
  return cached(`h:${key}:${side ? "side" : dir}:${f}`, () => sprite(16, 23, (p) => {
    const L = { skin: "#e0b184", pants: "#3b3532", boots: "#4a362a", ...look };
    const shirt = L.shirt;
    const trim = L.trim;
    const dark = shade(shirt, -0.28);
    const skinD = shade(L.skin, -0.2);
    const bob = f % 2;
    const y = bob;
    // pernas
    if (L.robe) {
      p(4, 16, 8, 6, shirt); p(4, 16, 1, 6, dark); p(11, 16, 1, 6, dark); p(4, 21, 8, 1, trim);
      p(5 + (f === 1 ? 1 : 0), 22, 2, 1, L.boots); p(9 - (f === 3 ? 1 : 0), 22, 2, 1, L.boots);
    } else if (side) {
      const a = [0, 2, 0, -2][f];
      p(7 - a, 17, 3, 4, shade(L.pants, -0.25)); p(7 - a, 20, 4, 2, shade(L.boots, -0.2));
      p(6 + a, 17, 3, 4, L.pants); p(6 + a, 21, 4, 2, L.boots);
    } else {
      p(5, 17, 3, f === 1 ? 4 : 5, L.pants); p(8, 17, 3, f === 3 ? 4 : 5, L.pants);
      p(5, f === 1 ? 20 : 21, 3, 2, L.boots); p(8, f === 3 ? 20 : 21, 3, 2, L.boots);
    }
    // tronco
    if (side) {
      p(5, 10 + y, 6, 8, shirt); p(5, 10 + y, 1, 8, dark); p(5, 16 + y, 6, 1, trim);
      const s = [0, -1, 0, 1][f];
      p(7 + s, 11 + y, 2, 5, dark); p(7 + s, 15 + y, 2, 2, L.skin);
    } else {
      p(4, 10 + y, 8, 8, shirt); p(4, 16 + y, 8, 1, dir === "down" ? trim : dark);
      if (dir === "down") { p(7, 10 + y, 2, 6, trim); }
      const s = f === 1 ? 1 : f === 3 ? -1 : 0;
      p(2, 11 + y + s, 2, 4, dark); p(12, 11 + y - s, 2, 4, dark);
      p(2, 15 + y + s, 2, 2, L.skin); p(12, 15 + y - s, 2, 2, L.skin);
    }
    // cabeça
    p(4, 3 + y, 8, 7, L.skin);
    if (dir === "up") {
      p(3, 2 + y, 10, L.longHair ? 11 : 7, L.hair); p(4, 1 + y, 8, 1, L.hair); p(4, 2 + y, 4, 1, shade(L.hair, 0.18));
    } else if (side) {
      p(3, 2 + y, 9, 3, L.hair); p(4, 1 + y, 7, 1, L.hair); p(3, 4 + y, 3, L.longHair ? 9 : 4, L.hair); p(5, 2 + y, 4, 1, shade(L.hair, 0.18));
      p(10, 6 + y, 1, 2, "#241d1a"); p(7, 9 + y, 4, 1, skinD); p(12, 7 + y, 1, 1, L.skin);
      if (L.beard) { p(7, 8 + y, 5, 3, L.hair); }
    } else {
      p(3, 2 + y, 10, 3, L.hair); p(4, 1 + y, 8, 1, L.hair); p(3, 4 + y, 1, L.longHair ? 9 : 3, L.hair); p(12, 4 + y, 1, L.longHair ? 9 : 3, L.hair);
      p(5, 2 + y, 4, 1, shade(L.hair, 0.18)); p(6, 5 + y, 2, 1, L.hair);
      p(5, 6 + y, 2, 2, "#fff"); p(9, 6 + y, 2, 2, "#fff"); p(6, 6 + y, 1, 2, "#241d1a"); p(9, 6 + y, 1, 2, "#241d1a");
      p(4, 9 + y, 8, 1, skinD);
      if (L.beard) { p(4, 8 + y, 8, 3, L.hair); p(7, 8 + y, 2, 1, "#8a4a3a"); }
    }
    if (L.hat) { p(1, 3 + y, 14, 1, shade(L.hat, -0.2)); p(2, 2 + y, 12, 1, L.hat); p(4, 0, 8, 2 + y, L.hat); p(4, 1 + y, 8, 1, "#7a4a35"); }
  }));
}

/* ---------- Animais ---------- */
export function animal(kind, frame) {
  const f = frame % 2;
  return cached(`a:${kind}:${f}`, () => {
    if (kind === "chick") return sprite(9, 8, (p) => { p.oval(3.5, 4, 3, 2.6, "#f3d35c"); p(5, 1, 3, 3, "#f9e07e"); p(8, 2, 1, 1, "#e08a3a"); p(6, 2, 1, 1, "#15120f"); p(2 + f, 7, 1, 1, "#e08a3a"); p(5 - f, 7, 1, 1, "#e08a3a"); });
    if (kind === "sheep") return sprite(17, 13, (p) => { p(4 + f, 9, 2, 4, "#3a332e"); p(11 - f, 9, 2, 4, "#3a332e"); p.oval(7.5, 5.5, 6.6, 4.4, "#e9e4d6"); p.oval(6, 4, 4, 2.4, "#fffaf0"); p(12, 3, 4, 4, "#3a332e"); p(15, 4, 1, 1, "#fff"); });
    if (kind === "cow") return sprite(22, 15, (p) => { p(4 + f, 10, 2, 5, "#5a3f2e"); p(14 - f, 10, 2, 5, "#5a3f2e"); p(2, 3, 15, 8, "#a5673f"); p(5, 3, 4, 4, "#efe6d2"); p(12, 6, 3, 4, "#efe6d2"); p(16, 2, 5, 6, "#a5673f"); p(20, 5, 2, 3, "#e0b49a"); p(16, 0, 1, 2, "#efe6d2"); p(20, 0, 1, 2, "#efe6d2"); p(18, 4, 1, 1, "#15120f"); p(1, 4, 1, 6, "#5a3f2e"); });
    const r = kind === "rooster";
    return sprite(15, 14, (p) => {
      const c = r ? "#b5542f" : "#f3ece0";
      const d = r ? "#7a3320" : "#cfc4b2";
      if (r) { p(0, 2, 2, 6, "#27554a"); p(1, 1, 3, 3, "#2f7a62"); p(2, 4, 2, 4, "#1f4038"); } else p(0, 4, 3, 4, d);
      p.oval(6, 7.5, 5, 3.6, c); p(4, 7, 5, 2, d); p(9, 3, 3, 5, r ? "#e09a3e" : c); p(9, 2, 4, 4, c);
      p(9, 0, 1, 2, "#d23b3b"); p(11, 0, 1, 2, "#d23b3b"); p(9, 1, 4, 1, "#d23b3b"); p(13, 4, 2, 1, "#e8a63c"); p(12, 5, 1, 2, "#d23b3b"); p(11, 3, 1, 1, "#15120f");
      p(5 + f, 11, 1, 3, "#e08a3a"); p(8 - f, 11, 1, 3, "#e08a3a");
    });
  });
}

/* ---------- Cenário ---------- */
const LEAVES = [
  [["#1f4a30", "#2f6b3f", "#4a8a50", "#e7a9c0"], ["#23502c", "#37703a", "#559048", "#8fbf5c"], ["#17353a", "#22504e", "#31695f", "#478574"]],
  [["#1c3b2c", "#28533a", "#3a6d47", "#538a56"], ["#20402a", "#2f5c35", "#467a3f", "#669a4c"], ["#17353a", "#22504e", "#31695f", "#478574"]],
  [["#6a3420", "#94501f", "#bd7527", "#dfa241"], ["#5c4020", "#86632a", "#ab8a35", "#cfb252"], ["#1b3634", "#285048", "#3a6956", "#50846a"]],
  [["#4c5a5e", "#6f7f84", "#a3b2b6", "#e6eef0"], ["#4a5552", "#6b7974", "#9eaca8", "#e6eef0"], ["#1f3b40", "#31555a", "#8ba6a8", "#e6eef0"]]
];
export function tree(v, season = 1) {
  return cached("tree:" + v + season, () => {
    const [a, b, c, d] = LEAVES[season][v];
    const rnd = seeded(50 + v);
    return sprite(34, 44, (p) => {
      p(14, 28, 6, 14, "#54392a"); p(14, 28, 2, 14, "#6e4d38"); p(12, 40, 10, 3, "#54392a"); p(11, 42, 3, 1, "#54392a"); p(20, 42, 3, 1, "#54392a");
      if (v === 2) { // pinheiro
        for (let i = 0; i < 4; i++) {
          const y = 2 + i * 8;
          const w = 7 + i * 3.4;
          for (let j = 0; j < 12; j++) { const h = 2 + (w * j) / 11; p(17 - h, y + j, Math.round(h * 2), 1, j > 9 ? a : b); p(17 - h, y + j, Math.max(1, Math.round(h * 0.7)), 1, j > 9 ? b : c); }
          p(14 - i, y + 4, 2, 2, d);
        }
        return;
      }
      p.oval(16.5, 19, 16, 11, a); p.oval(16.5, 13, 13, 12, a);
      p.oval(10, 18, 9, 8, b); p.oval(23, 17, 9, 8, b); p.oval(16, 11, 11, 9, b);
      p.oval(9, 16, 6, 5, c); p.oval(21, 13, 7, 5, c); p.oval(14, 8, 7, 5, c);
      p.oval(12, 6, 3.4, 2.2, d); p.oval(7, 14, 2.4, 1.6, d); p.oval(20, 11, 3, 1.8, d);
      for (let i = 0; i < 34; i++) { const x = 3 + rnd() * 27; const y = 6 + rnd() * 20; p(x, y, 2, 1, rnd() < 0.5 ? a : c); }
    });
  });
}

export const stump = () => cached("stump", () => sprite(12, 8, (p) => { p(1, 2, 10, 5, "#54392a"); p.oval(5.5, 2, 4.8, 1.8, "#c79b66"); p.oval(5.5, 2, 2.4, 0.9, "#a37a4a"); }));

const rock = (m, l, d, extra) => sprite(17, 14, (p) => { p.oval(8, 8.5, 7.8, 5, m); p.oval(9, 6, 5.4, 5, m); p.oval(6, 6, 4, 3.4, l); p(10, 4, 3, 2, l); p(2, 12, 13, 1, d); p(9, 9, 5, 2, d); p(5, 10, 2, 1, d); extra?.(p); });

/* Lugares a explorar: um desenho por aparência. `done` marca o que já não guarda mais nada. */
const SITE = {
  camp: (p) => { for (let y = 0; y < 18; y++) p(8 - y * 0.35, 8 + y, 4 + y * 0.9, 1, y % 6 === 5 ? "#5f4a34" : "#8a7050"); p.line(9, 4, 14, 26, "#5f3d22", 2); p(28, 22, 10, 3, "#6d716c"); p(31, 19, 4, 3, "#2a2628"); p(24, 25, 5, 1, "#c9bfa8"); p(36, 26, 4, 1, "#c9bfa8"); },
  hollow: (p) => { p(11, 6, 20, 24, "#4a3226"); p(11, 6, 5, 24, "#6b4a38"); p(7, 26, 28, 4, "#4a3226"); p.oval(21, 6, 10, 3, "#8a6a4c"); p.oval(21, 6, 6, 1.6, "#2a1c15"); p.oval(22, 20, 6, 8, "#15100d"); p(9, 12, 4, 3, "#5a7a3e"); p(28, 9, 5, 2, "#5a7a3e"); },
  hut: (p) => { p(6, 14, 30, 16, "#75583c"); for (let x = 6; x < 36; x += 4) p(x, 14, 1, 16, "#4a3626"); for (let y = 0; y < 11; y++) p(17 - y * 1.4, 4 + y, 8 + y * 2.8, 1, y % 4 === 3 ? "#5c5030" : "#857244"); p(17, 19, 8, 11, "#17110d"); p(28, 6, 6, 5, "#17110d"); p(29, 18, 5, 4, "#241d1a"); p(29, 20, 5, 1, "#75583c"); },
  stones: (p) => { for (const [x, h, w] of [[2, 18, 6], [12, 26, 7], [23, 24, 7], [34, 17, 6]]) { p(x, 30 - h, w, h, "#8d918a"); p(x, 30 - h, 2, h, "#b2b7ab"); p(x + w - 1, 31 - h, 1, h - 1, "#5f6463"); p(x + 2, 36 - h, 2, 5, "#6fd3f2"); } p(12, 2, 18, 4, "#999d94"); p(12, 2, 18, 1, "#c0c4b8"); },
  cave: (p) => { p.oval(21, 18, 21, 15, "#4a4250"); p.oval(17, 13, 14, 9, "#625870"); p(0, 20, 42, 10, "#4a4250"); p.oval(21, 24, 10, 10, "#0e0c10"); p(11, 24, 21, 6, "#0e0c10"); p(14, 12, 2, 4, "#352d3e"); p(27, 13, 2, 5, "#352d3e"); p(4, 27, 5, 3, "#6d716c"); },
  mine: (p) => { p.oval(21, 18, 21, 14, "#4a4250"); p(0, 20, 42, 10, "#4a4250"); p(11, 12, 20, 18, "#0e0c10"); p(8, 9, 26, 4, "#7a5230"); p(8, 9, 26, 1, "#a8794a"); p(9, 12, 3, 18, "#6b4529"); p.line(29, 12, 26, 30, "#6b4529", 3); p(13, 27, 16, 1, "#6d7780"); p(4, 24, 5, 5, "#7a5230"); },
  mill: (p) => { p(12, 8, 26, 22, "#8d918a"); for (let y = 8; y < 30; y += 5) p(12, y, 26, 1, "#666b63"); p(12, 4, 9, 5, "#8d918a"); p(30, 6, 8, 3, "#8d918a"); p(24, 17, 7, 13, "#17110d"); p.oval(8, 20, 8, 9, "#5f3d22"); p.oval(8, 20, 5.6, 6.6, "#17110d"); p(7, 11, 2, 18, "#7a5230"); p(0, 19, 16, 2, "#7a5230"); },
  bridge: (p) => { p(0, 14, 14, 5, "#7a5230"); p(0, 14, 14, 1, "#b98348"); p(30, 15, 12, 4, "#7a5230"); p(2, 6, 3, 24, "#5f3d22"); p(10, 8, 3, 22, "#5f3d22"); p(33, 8, 3, 22, "#5f3d22"); p.line(13, 16, 18, 24, "#7a5230", 2); p.line(12, 8, 20, 14, "#c79a5c"); },
  boat: (p) => { p.line(2, 14, 9, 28, "#6b4529", 3); p.line(40, 12, 33, 28, "#6b4529", 3); p(8, 24, 27, 5, "#6b4529"); p(6, 20, 30, 4, "#8a5f3a"); p(6, 20, 30, 1, "#b98348"); p(19, 1, 2, 20, "#5f3d22"); p.line(20, 3, 30, 12, "#cfc4a8", 2); p(12, 21, 6, 4, "#17110d"); },
  tower: (p) => { p(12, 5, 18, 25, "#8d918a"); for (let y = 5; y < 30; y += 5) { p(12, y, 18, 1, "#666b63"); for (let x = 14 + (y % 2) * 3; x < 30; x += 7) p(x, y, 1, 5, "#666b63"); } p(12, 0, 4, 5, "#8d918a"); p(20, 1, 4, 4, "#8d918a"); p(18, 20, 6, 10, "#17110d"); p(20, 9, 2, 5, "#17110d"); p(31, 25, 8, 5, "#7d817c"); },
  ruin: (p) => { for (const [x, h] of [[1, 16], [10, 26], [30, 22]]) { p(x, 30 - h, 6, h, "#a3a59a"); p(x, 30 - h, 2, h, "#c4c6ba"); p(x - 1, 27, 8, 3, "#7b7d74"); } p(9, 3, 28, 4, "#92948a"); p(9, 3, 28, 1, "#c4c6ba"); p(17, 14, 12, 16, "#17110d"); p(18, 26, 10, 1, "#5d5f56"); p(3, 12, 3, 4, "#5a7a3e"); },
  factory: (p) => { p(2, 13, 38, 17, "#8a4a3a"); for (let y = 13; y < 30; y += 4) p(2, y, 38, 1, "#642f26"); for (let k = 0; k < 3; k++) for (let y = 0; y < 7; y++) p(2 + k * 13, 6 + y, 13 * ((y + 2) / 9), 1, "#4d5058"); p(33, 0, 5, 14, "#6c4a40"); p(6, 17, 7, 5, "#1d1a1c"); p(17, 19, 9, 11, "#17110d"); p(29, 17, 7, 5, "#1d1a1c"); p(31, 17, 1, 5, "#8a4a3a"); },
  pyramid: (p) => { for (let i = 0; i < 5; i++) { p(1 + i * 4, 25 - i * 5, 40 - i * 8, 5, i % 2 ? "#cfae6a" : "#dcbf7e"); p(1 + i * 4, 25 - i * 5, 40 - i * 8, 1, "#f0dba4"); } p(17, 21, 8, 9, "#1d1610"); p(20, 16, 3, 3, "#ffc93c"); },
  jungle: (p) => { for (let i = 0; i < 4; i++) { p(2 + i * 4, 24 - i * 6, 38 - i * 8, 6, i % 2 ? "#7d8a72" : "#8d9a80"); p(2 + i * 4, 24 - i * 6, 38 - i * 8, 1, "#a9b59a"); } p(16, 18, 10, 12, "#0f130e"); p(17, 15, 2, 2, "#6fe08a"); p(23, 15, 2, 2, "#6fe08a"); p.oval(6, 20, 5, 3, "#3f7f3f"); p.oval(34, 14, 5, 3, "#3f7f3f"); },
  ice: (p) => { for (const [x, h] of [[1, 18], [9, 25], [29, 26], [37, 20]]) { p(x, 30 - h, 4, h, "#a9dcf2"); p(x, 30 - h, 1, h, "#f2fbff"); } p(12, 10, 18, 20, "#c2e8f6"); p(12, 8, 18, 3, "#e6f8ff"); p(17, 18, 8, 12, "#16303f"); },
  shrine: (p) => { p(1, 26, 40, 4, "#b9bbb0"); p(13, 6, 16, 20, "#c9cbbf"); p(11, 3, 20, 4, "#dcdccf"); p(17, 12, 8, 14, "#6d7780"); [["#a9e6ff", 2], ["#ffd23f", 8], ["#6fe08a", 30], ["#8fb4f0", 36]].forEach(([c, x]) => { p(x, 20, 4, 7, "#a3a59a"); p(x, 17, 4, 3, c); }); p(19, 8, 4, 3, "#ff8a3c"); },
  bunker: (p) => { p.oval(21, 22, 21, 11, "#4c6a36"); p(8, 12, 26, 18, "#8f928d"); p(8, 12, 26, 2, "#b5b8b2"); p(14, 17, 14, 13, "#3f4a52"); p(14, 17, 14, 1, "#6d7780"); p(20, 17, 1, 13, "#24282d"); p(23, 23, 2, 2, "#e0a030"); p(10, 15, 2, 2, "#c8483e"); }
};
export const siteSprite = (look) => cached("site:" + look, () => sprite(42, 31, SITE[look] || SITE.hut));

export function object(type, o = {}, t = 0) {
  switch (type) {
    case "tree": return tree(o.v || 0, o.season);
    case "rock": return cached("rock", () => rock("#7d817c", "#a4a89f", "#5a5e5a"));
    case "iron": return cached("ironrock", () => rock("#66605d", "#857e78", "#47423f", (p) => { for (const [x, y] of [[3, 7], [7, 4], [11, 8], [6, 10], [12, 5]]) { p(x, y, 2, 2, "#e08a4c"); p.dot(x, y, "#ffd0a0"); } }));
    case "crystal": return cached("crystalrock", () => sprite(17, 20, (p) => {
      p.oval(8, 16, 7.6, 3, "#4a4c60"); p(6, 2, 5, 14, "#57bfe6"); p(7, 0, 3, 2, "#a9ecff"); p(6, 3, 2, 12, "#c8f5ff"); p(10, 4, 1, 12, "#2f7fae");
      p(1, 8, 4, 8, "#57bfe6"); p(2, 7, 2, 1, "#a9ecff"); p(1, 8, 1, 7, "#c8f5ff"); p(12, 7, 4, 9, "#3f9cca"); p(13, 6, 2, 1, "#a9ecff"); p(12, 7, 1, 8, "#a9ecff");
    }));
    case "bush": return cached("bush", () => sprite(17, 13, (p) => { p.oval(8, 7, 8, 5, "#29512f"); p.oval(6, 5.5, 5, 3.6, "#3d7040"); p.oval(11, 6, 4, 3, "#3d7040"); p.oval(6, 4, 2.4, 1.4, "#5a9050"); for (const [x, y] of [[4, 7], [8, 4], [12, 8], [10, 10], [6, 9], [13, 5]]) { p(x, y, 2, 2, "#c24a80"); p.dot(x, y, "#ffb3d2"); } }));
    case "copper": return cached("copperrock", () => rock("#6b6a5e", "#8d8c7c", "#4a493f", (p) => { for (const [x, y] of [[3, 7], [7, 4], [11, 8], [6, 10], [12, 5]]) { p(x, y, 2, 2, "#4fae8d"); p.dot(x, y, "#e39a62"); } }));
    case "coal": return cached("coalrock", () => rock("#5c5a5e", "#77757a", "#3c3a40", (p) => { for (const [x, y] of [[3, 7], [6, 4], [10, 8], [6, 10], [12, 5]]) { p(x, y, 3, 2, "#1d1b21"); p.dot(x, y, "#6a6870"); } }));
    case "claypit": return cached("claypit", () => sprite(17, 9, (p) => { p.oval(8, 4.5, 8, 4, "#8d5f45"); p.oval(8, 4, 6, 2.6, "#a8755a"); p.oval(7, 3.6, 3, 1.2, "#c08f70"); p(12, 5, 2, 1, "#6d4633"); }, "#5b3b2b"));
    case "reed": return cached("reed", () => sprite(14, 17, (p) => { for (const [x, h, k] of [[1, 9, 0], [3, 13, 1], [6, 15, 0], [8, 12, 1], [11, 14, 0], [12, 8, 1]]) { p(x, 16 - h, 1, h, k ? "#8fa04a" : "#a9b65c"); if (h > 11) p(x - (k ? 0 : 1), 15 - h, 2, 4, "#7a5230"); } }));
    case "burrow": return cached("burrow", () => sprite(20, 12, (p) => { p.oval(9.5, 7, 9.5, 4.6, "#6f5a3e"); p.oval(9.5, 5.5, 7.5, 3.6, "#8b7350"); p.oval(10, 8, 4, 2.8, "#1d1612"); p(4, 3, 2, 1, "#a68c63"); p(14, 2, 1, 4, "#c9bfa8"); p(16, 3, 1, 3, "#c9bfa8"); }));
    case "shoal": { const f = Math.floor(t * 3) % 4; return cached("shoal:" + f, () => sprite(24, 14, (p) => { for (const [x, y, k] of [[3, 3, 0], [12, 6, 1], [6, 10, 2]]) { const q = x + ((f + k) % 4); p(q, y, 6, 2, "#1d4a66"); p(q + 6, y, 1, 1, "#1d4a66"); p(q - 1, y - 1, 1, 1, "#1d4a66"); p(q - 1, y + 2, 1, 1, "#1d4a66"); p(q + 2, y, 2, 1, "#8fc6d8"); } }, null)); }
    case "branch": return cached("branch", () => sprite(15, 7, (p) => { p.line(1, 5, 12, 2, "#8d5f35", 2); p.line(6, 4, 9, 0, "#8d5f35"); p.line(1, 5, 12, 2, "#b98348"); }));
    case "pebble": return cached("pebble", () => sprite(11, 7, (p) => { p.oval(3.5, 4, 3.2, 2.2, "#8f9390"); p.oval(8, 4.6, 2.2, 1.6, "#a4a89f"); p(2, 3, 2, 1, "#bcc0ba"); }));
    case "herb": return cached("herb", () => sprite(11, 12, (p) => { p.line(5, 11, 5, 4, "#4c7a3e"); p.line(5, 10, 2, 6, "#5f9a4c"); p.line(5, 10, 8, 7, "#5f9a4c"); p(4, 1, 3, 3, "#8fb4f0"); p(1, 4, 2, 2, "#8fb4f0"); p(8, 5, 2, 2, "#8fb4f0"); p.dot(5, 2, "#fff3b0"); }));
    case "campfire": { const f = Math.floor(t * 8) % 4; return cached("fire:" + f, () => sprite(18, 19, (p) => { for (const x of [1, 5, 10, 14]) p(x, 15 + (x % 2), 3, 3, "#7b7f78"); p.line(3, 13, 14, 16, "#7a4d2a", 2); p.line(14, 13, 3, 16, "#5f3a20", 2); const h = [0, 2, 1, 3][f]; p.oval(8.5, 10 - h / 2, 4, 5 + h / 2, "#e8702a"); p.oval(8.5 + (f % 2), 11 - h / 2, 2.6, 3.6, "#ffb53c"); p.oval(8.5, 12, 1.4, 1.8, "#fff2b0"); p(6 + f, 3 - (f > 1 ? 2 : 0), 1, 2, "#e8702a"); })); }
    case "tin": return cached("tinrock", () => rock("#66727a", "#8b99a1", "#46525a", (p) => { for (const [x, y] of [[3, 7], [7, 4], [11, 8], [6, 10], [12, 5]]) { p(x, y, 2, 2, "#d6e4ea"); p.dot(x, y, "#fff"); } }));
    case "salt": return cached("salt", () => sprite(17, 10, (p) => { p.oval(8, 6, 8, 3.4, "#c9d3d6"); p.oval(8, 5, 5.6, 2.6, "#eef3f5"); p(5, 1, 3, 5, "#fff"); p(9, 2, 3, 4, "#dfe8ec"); p(3, 6, 2, 1, "#9fb0b8"); p(12, 7, 2, 1, "#9fb0b8"); }));
    case "sandpit": return cached("sandpit", () => sprite(20, 9, (p) => { p.oval(9.5, 5, 9.5, 3.8, "#9c8759"); p.oval(9.5, 4, 7.6, 2.8, "#c4b182"); p.oval(8, 3, 4, 1.4, "#ddcf9f"); p(13, 5, 2, 1, "#8a7549"); p(4, 6, 2, 1, "#8a7549"); }, "#6d5d38"));
    case "oldtree": return cached("oldtree" + o.season, () => { const [a, b, c, d] = LEAVES[o.season ?? 1][1]; return sprite(46, 60, (p) => { p(17, 34, 12, 23, "#3f2a20"); p(17, 34, 4, 23, "#5f4232"); p(13, 54, 20, 5, "#3f2a20"); p(10, 57, 6, 2, "#3f2a20"); p(30, 57, 6, 2, "#3f2a20"); p(22, 42, 3, 5, "#1d1310"); p.oval(22.5, 24, 22, 15, a); p.oval(22.5, 15, 17, 14, a); p.oval(12, 23, 12, 10, b); p.oval(33, 22, 12, 10, b); p.oval(22, 13, 15, 11, b); p.oval(12, 19, 8, 6, c); p.oval(30, 16, 9, 6, c); p.oval(19, 9, 9, 6, c); p.oval(16, 6, 5, 3, d); p.oval(28, 13, 4, 2.4, d); const rnd = seeded(77); for (let i = 0; i < 50; i++) p(4 + rnd() * 37, 6 + rnd() * 28, 2, 1, rnd() < 0.5 ? a : c); }); });
    case "rubbertree": return cached("rubber" + o.season, () => { const [a, b, c, d] = LEAVES[o.season === 3 ? 3 : 0][0]; return sprite(28, 48, (p) => { p(12, 22, 5, 24, "#8a8577"); p(12, 22, 2, 24, "#b0ab9c"); p(10, 45, 9, 2, "#6d695e"); p.line(12, 31, 16, 34, "#f7f4ea"); p.line(12, 34, 16, 37, "#f7f4ea"); p(13, 37, 4, 4, "#7a4d2a"); p(13, 37, 4, 1, "#f7f4ea"); p.oval(13.5, 13, 13, 10, a); p.oval(9, 12, 8, 7, b); p.oval(18, 10, 8, 7, b); p.oval(13, 7, 7, 4, c); p.oval(8, 9, 3, 2, d === "#e7a9c0" ? "#7fb065" : d); }); });
    case "thicket": return cached("thicket" + (o.v % 2) + o.season, () => sprite(19, 21, (p) => { const c = o.season === 3 ? ["#5a5a50", "#7f8078", "#a9b0ac"] : ["#2a3a20", "#41552c", "#62743a"]; p.oval(9, 12, 9, 8, c[0]); p.oval(7, 9, 6, 5, c[1]); p.oval(13, 11, 5, 5, c[1]); for (const [a, b, d, e] of [[1, 19, 7, 5], [6, 20, 15, 4], [17, 19, 10, 8], [3, 10, 16, 14], [2, 5, 9, 12]]) p.line(a, b, d, e, "#6b4a34"); for (const [x, y] of [[4, 7], [9, 4], [14, 7], [7, 12], [12, 13], [3, 14]]) { p(x, y, 2, 1, c[2]); p.dot(x, y - 1, "#d9c7a0"); } }));
    case "rubble": return cached("rubble" + (o.v % 2), () => sprite(19, 18, (p) => { p.oval(9, 13, 9, 4.6, "#5a5e5a"); p(1, 9, 8, 6, "#8d918a"); p(1, 9, 8, 1, "#b2b7ab"); p(8, 11, 9, 5, "#7d817c"); p(8, 11, 9, 1, "#a4a89f"); p(5, 4, 8, 6, "#999d94"); p(5, 4, 8, 1, "#c0c4b8"); p.line(2, 6, 15, 2, "#6b4a34", 2); p(12, 8, 4, 3, "#666b63"); }));
    case "boulder": return cached("boulder", () => sprite(21, 24, (p) => { p.oval(10, 14, 10, 9, "#5d5f66"); p.oval(9, 11, 8, 8, "#7a7d85"); p.oval(7, 8, 4.6, 4, "#9ea2aa"); p.line(12, 5, 10, 14, "#44464d"); p.line(10, 14, 14, 20, "#44464d"); p(4, 20, 12, 1, "#44464d"); p(3, 16, 3, 2, "#5a7a3e"); }));
    case "ruinwall": return cached("ruinwall" + (o.v % 3), () => sprite(17, [20, 26, 14][o.v % 3], (p) => { const h = [20, 26, 14][o.v % 3]; p(0, 3, 17, h - 3, "#8a8b80"); p(0, 0, 8, 4, "#8a8b80"); p(10, 1, 4, 3, "#8a8b80"); for (let y = 3; y < h; y += 5) { p(0, y, 17, 1, "#5d5f56"); for (let x = (y % 2) * 4 + 2; x < 17; x += 8) p(x, y, 1, 5, "#5d5f56"); } p(0, h - 3, 17, 3, "#4a4c45"); p(1, 6, 3, 5, "#5a7a3e"); p(2, 11, 1, 5, "#5a7a3e"); p(12, h - 7, 4, 4, "#4c6a36"); }));
    case "palm": return cached("palm", () => sprite(34, 40, (p) => { p.line(15, 38, 18, 12, "#8a6c4c", 3); p.line(15, 38, 18, 12, "#a98a64"); for (const [x, y] of [[2, 14], [6, 5], [16, 1], [27, 4], [32, 13], [10, 18], [26, 19]]) { p.line(18, 10, x, y, "#3f8544", 3); p.line(18, 10, x, y, "#5aa852"); } p.oval(16, 13, 2, 2, "#6b4528"); p.oval(20, 14, 2, 2, "#6b4528"); }));
    case "acacia": return cached("acacia", () => sprite(40, 34, (p) => { p.line(19, 32, 19, 18, "#6b5138", 3); p.line(19, 20, 9, 10, "#6b5138", 2); p.line(19, 20, 30, 9, "#6b5138", 2); p.oval(12, 8, 11, 4, "#6d7f36"); p.oval(27, 7, 12, 4, "#7d8f3e"); p.oval(20, 5, 11, 3.4, "#9caa55"); }));
    case "baobab": return cached("baobab", () => sprite(50, 54, (p) => { p(15, 20, 20, 33, "#8a6e54"); p(15, 20, 6, 33, "#a98a6c"); p(11, 47, 28, 6, "#8a6e54"); for (const [x, y] of [[5, 10], [15, 5], [25, 2], [36, 6], [45, 12]]) { p.line(25, 24, x, y, "#8a6e54", 3); p.oval(x, y, 6, 4, "#6d8339"); p.oval(x - 1, y - 1, 3.4, 2, "#8aa04c"); } }));
    case "kapok": return cached("kapok" + (o.v % 2), () => sprite(42, 54, (p) => { p(18, 22, 6, 31, "#6d5e4a"); p(18, 22, 2, 31, "#8f7f68"); p(13, 47, 16, 6, "#6d5e4a"); p.oval(20.5, 16, 20, 10, "#1f5533"); p.oval(12, 14, 11, 7, "#2f7a45"); p.oval(29, 12, 11, 7, "#2f7a45"); p.oval(20, 8, 11, 6, "#3f8f4c"); p.oval(17, 5, 5, 2.4, "#5fae5c"); for (const x of [6, 14, 30, 36]) p(x, 22, 1, 10 + (x % 5), "#4c8a3e"); }));
    case "deadtree": return cached("deadtree", () => sprite(26, 32, (p) => { p.line(12, 31, 13, 14, "#7d7064", 3); p.line(13, 16, 4, 4, "#7d7064", 2); p.line(13, 16, 22, 5, "#8a7d70", 2); p.line(8, 9, 2, 10, "#8a7d70"); p.line(18, 10, 19, 1, "#8a7d70"); }));
    case "fern": return cached("fern", () => sprite(20, 14, (p) => { for (const [x, y] of [[0, 7], [3, 2], [9, 0], [15, 2], [19, 7], [6, 9], [13, 9]]) { p.line(9, 13, x, y, "#2f7340", 2); p.line(9, 13, x, y, "#57a552"); } }));
    case "cactus": return cached("cactus", () => sprite(18, 24, (p) => { p(6, 3, 6, 20, "#4f8648"); p(6, 3, 2, 20, "#6fae60"); p(1, 8, 3, 7, "#4f8648"); p(1, 13, 6, 3, "#4f8648"); p(14, 6, 3, 8, "#4f8648"); p(11, 12, 6, 3, "#4f8648"); p(7, 1, 3, 3, "#d2407a"); p(1, 6, 3, 2, "#d2407a"); p(14, 4, 3, 2, "#d2407a"); }));
    case "mushroom": return cached("mushroom", () => sprite(15, 11, (p) => { p(4, 5, 3, 6, "#efe3cb"); p.oval(5, 4, 4.6, 3, "#c2503f"); p(3, 3, 1, 1, "#ffeedd"); p(6, 2, 1, 1, "#ffeedd"); p(11, 7, 2, 4, "#efe3cb"); p.oval(11.5, 6.5, 3, 2, "#d8705a"); }));
    case "hive": return cached("hive", () => sprite(22, 30, (p) => { p(5, 6, 4, 24, "#6e4d38"); p.line(7, 8, 17, 4, "#6e4d38", 2); p.oval(4, 5, 5, 3.4, "#6f9a42"); p.oval(16, 12, 4.4, 6, "#e0a83c"); p(13, 9, 7, 1, "#b87818"); p(12, 13, 9, 1, "#b87818"); p(15, 14, 2, 2, "#2a1a10"); }));
    case "shell": return cached("shell", () => sprite(15, 9, (p) => { p.oval(4, 5, 3.6, 3, "#f0c8b4"); p(3, 3, 1, 4, "#c98a78"); p(5, 3, 1, 4, "#c98a78"); p.oval(11, 5, 2.8, 2.2, "#ffe8dc"); }));
    case "obsidian": return cached("obsidian", () => sprite(18, 20, (p) => { p(6, 2, 6, 17, "#2d2740"); p(6, 2, 1, 16, "#8a7ab0"); p(1, 9, 5, 10, "#3b3354"); p(1, 9, 1, 9, "#6a5c8c"); p(12, 7, 5, 12, "#241f34"); p(12, 7, 1, 11, "#5c5080"); }));
    case "meteor": return cached("meteor", () => sprite(26, 18, (p) => { p.oval(12.5, 14, 12, 3.6, "#4a3a30"); p.oval(12, 9, 8, 7, "#4a4452"); p.oval(10, 7, 5, 4, "#6d6678"); for (const [x, y] of [[7, 9], [12, 5], [16, 9], [11, 12]]) { p(x, y, 3, 2, "#ff8a30"); p.dot(x + 1, y, "#ffe9a8"); } }));
    case "icerock": return cached("icerock", () => sprite(22, 17, (p) => { p(6, 1, 9, 15, "#bfe6f5"); p(6, 1, 2, 15, "#f2fbff"); p(1, 7, 6, 9, "#a5d6ec"); p(15, 5, 6, 11, "#d5f1fa"); p.oval(10, 15, 10, 2, "#eef6f8"); }));
    case "lava": return cached("lava" + (Math.floor(t * 2) % 2), () => sprite(24, 13, (p) => { p.oval(11.5, 6.5, 11, 5.6, "#3a3236"); p.oval(11.5, 6, 8.6, 4, "#ff7a28"); p.oval(10 + (Math.floor(t * 2) % 2) * 2, 6, 4, 1.8, "#ffd05a"); }));
    case "bones": return cached("bones", () => sprite(26, 10, (p) => { p(1, 6, 18, 2, "#e8dfc8"); for (let i = 0; i < 4; i++) p(4 + i * 4, 2, 1, 5, "#e8dfc8"); p.oval(21, 5, 4, 3.4, "#e8dfc8"); p(21, 4, 2, 2, "#3a3028"); }));
    case "chest": return cached("chest", () => sprite(18, 14, (p) => { p(1, 5, 16, 8, "#8d5f35"); p(1, 1, 16, 5, "#a8743c"); p(1, 1, 16, 1, "#c79a5c"); p(3, 1, 2, 12, "#5d666e"); p(13, 1, 2, 12, "#5d666e"); p(8, 5, 3, 4, "#ffd23f"); }));
    default: return cached("missing", () => sprite(12, 12, (p) => p(0, 0, 12, 12, "#c0f")));
  }
}
