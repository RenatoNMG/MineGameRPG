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
    default: return cached("missing", () => sprite(12, 12, (p) => p(0, 0, 12, 12, "#c0f")));
  }
}
