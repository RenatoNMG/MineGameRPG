import { TILE, clamp } from "../core/util.js";
import { biomeOf, climateAt } from "../world/lands.js";
import { Mesh } from "./mesh.js";
import { pose } from "./mesh.js";
import { beast } from "./people.js";

/* VIDA SOLTA — cachorro, veados, coelhos, pássaros, borboletas e a estrela que cai. Só enfeite: nada aqui muda a sociedade. */
const WHITE = [1, 1, 1]; const TURN = Math.PI * 2; const KEEP = 1000;
const HOPS = { deer: ["plain", 34, 210, 150], rabbit: ["plain", 26, 170, 92] };
const arc = (a) => { const v = ((a % TURN) + TURN) % TURN; return v > Math.PI ? v - TURN : v; };
const spark = () => { const g = new Mesh(); g.pat(0).lit(1).cube(0, -0.5, 0, 1, 1, 1, "#ffd9a0", ""); return g.done(); };

export class Wildlife {
  constructor() { this.herd = []; this.flock = []; this.flies = []; this.next = 0; }
  draw(r, game, s, t, dt) { dt = Math.min(dt, 0.1); this.pet(r, s, t); if (r.behind || r.quality >= 0.6) { this.graze(r, s, t, dt); this.fly(r, s, t); } this.star(r, game, t); }

  pet(r, s, t) {
    const q = s.pet; if (!q || !r.seen(q)) return; const run = q.go * Math.abs(Math.sin(t * 13)) * 2.4; const down = q.rest ? -4.4 : 0; const a = q.yaw - Math.PI / 2; const bark = q.bark > r.game.clock ? Math.abs(Math.sin(t * 22)) * 2 : 0;
    r.put("beast:dog", () => beast("dog"), pose(q.x, run + down + bark, q.y, a, 0.92, 0.92, 0.92, 0, Math.sin(t * 13) * 0.07 * q.go));
    const wag = q.tame && !q.rest ? Math.sin(t * (q.nose ? 18 : 11)) * 0.6 : 0; r.put("beast:tail", () => beast("tail"), pose(q.x - Math.sin(q.yaw) * 7.6, 9.4 + run + down, q.y - Math.cos(q.yaw) * 7.6, a + wag, 0.92));
  }

  /* Bichos do chão: pastam, olham em volta e fogem de quem chega perto. */
  graze(r, s, t, dt) {
    const you = s.you; if (!you) return; const w = s.world;
    if (t > this.next) {
      this.next = t + 1.2; this.herd = this.herd.filter((q) => Math.hypot(q.x - you.x, q.y - you.y) < KEEP * 1.5);
      if (this.herd.length < 9) { const a = Math.random() * TURN; const n = 430 + Math.random() * 480; const x = you.x + Math.sin(a) * n; const y = you.y + Math.cos(a) * n; const land = biomeOf(Math.floor(x / TILE), Math.floor(y / TILE)); const crowd = s.outposts.some((b) => Math.hypot(b.c * TILE - x, b.r * TILE - y) < 260) || s.buildings.some((b) => Math.hypot(b.c * TILE - x, b.r * TILE - y) < 300);
        if (!crowd && !["ash", "beach", "sea", "desert"].includes(land) && x > 60 && y > 60 && x < w.width - 60 && y < w.height - 60 && !w.blocked(x, y)) { const kind = Math.random() < 0.45 ? "deer" : "rabbit"; for (let i = 0; i < (kind === "deer" ? 3 : 2); i++) { const at = w.freeSpot(x + i * 34, y + (i % 2) * 40, 8, 6); this.herd.push({ kind, x: at.x, y: at.y, hw: 8, hh: 6, yaw: Math.random() * TURN, go: 0, till: 0, v: 0, k: 0.86 + Math.random() * 0.2, id: Math.random() * 9 }); } } }
    }
    for (const q of this.herd) {
      const [, slow, fast, fear] = HOPS[q.kind]; const d = Math.hypot(q.x - you.x, q.y - you.y);
      if (d < fear) { q.want = Math.atan2(q.x - you.x, q.y - you.y) + Math.sin(q.id * 7) * 0.5; q.v = fast; q.till = t + 1.4; } else if (t > q.till) { q.v = Math.random() < 0.4 ? slow : 0; q.want = q.yaw + (Math.random() - 0.5) * 3; q.till = t + 1 + Math.random() * 3.5; }
      if (q.v) { const x = q.x; const y = q.y; q.yaw += arc(q.want - q.yaw) * Math.min(1, dt * 7); w.move(q, Math.sin(q.yaw) * q.v * dt, Math.cos(q.yaw) * q.v * dt); if (Math.hypot(q.x - x, q.y - y) < q.v * dt * 0.3) q.want += 1.4; }
      q.go += ((q.v ? 1 : 0) - q.go) * Math.min(1, dt * 7); if (!r.seen(q)) continue; const pace = q.kind === "deer" ? 9 : 14; const hop = q.go * Math.abs(Math.sin(t * pace + q.id)) * (q.kind === "deer" ? (q.v > 100 ? 7 : 1.4) : 5);
      r.put("beast:" + q.kind, () => beast(q.kind), pose(q.x, hop, q.y, q.yaw - Math.PI / 2, q.k, q.k, q.k, 0, Math.sin(t * pace + q.id) * 0.1 * q.go));
    }
  }

  /** Bandos em círculos largos de dia; borboletas perto do chão quando faz calor. */
  fly(r, s, t) {
    if (s.night > 0.5) return; const { x, z } = r.at; const cx = Math.round(x / 900) * 900; const cz = Math.round(z / 900) * 900;
    if (r.behind) for (let i = 0; i < 7; i++) { const a = t * 0.16 + (i % 4) * 0.13 + (i > 3 ? 2.6 : 0); const R = 420 + (i > 3 ? 150 : 0) + (i % 3) * 22; const X = cx + Math.sin(a) * R; const Z = cz + Math.cos(a) * R; const y = 210 + (i % 3) * 14 + Math.sin(t + i) * 8; const yaw = a + Math.PI / 2 - Math.PI / 2; const f = Math.sin(t * 9 + i * 1.7) * 0.7; r.put("beast:bird", () => beast("bird"), pose(X, y, Z, yaw, 1.5)); r.put("beast:wing", () => beast("wing"), pose(X, y, Z, yaw, 1.5, 1.5, 1.5, f)); r.put("beast:wing", () => beast("wing"), pose(X, y, Z, yaw, 1.5, 1.5, -1.5, -f)); }
    if (climateAt(x, z, s.season) > 1) return;
    for (let i = 0; i < 8; i++) { const gx = Math.round(x / 340) * 340 + Math.sin(i * 2.4) * 230; const gz = Math.round(z / 340) * 340 + Math.cos(i * 2.4) * 230; const X = gx + Math.sin(t * 0.7 + i * 3) * 34; const Z = gz + Math.cos(t * 0.9 + i) * 28; if (!r.seen({ x: X, y: Z })) continue; const y = 14 + Math.sin(t * 2.1 + i) * 6; const yaw = Math.sin(t * 0.7 + i) * 3; const f = 0.3 + Math.abs(Math.sin(t * 15 + i)) * 1.1; const c = [[1, 0.72, 0.3], [0.6, 0.8, 1], [1, 0.95, 0.7], [0.95, 0.6, 0.8]][i % 4]; r.put("beast:fly", () => beast("fly"), pose(X, y, Z, yaw, 1, 1, 1, -f), c); r.put("beast:fly", () => beast("fly"), pose(X, y, Z, yaw, 1, 1, -1, f), c); }
  }

  /** Dois segundos de fogo no céu até o chão. */
  star(r, game, t) {
    const q = game.star; if (!q) return; const k = (game.clock - q.at) / 2; if (k > 1.35) { game.star = null; return; } const fall = clamp(k, 0, 1); const X = q.x + (1 - fall) * 760; const Y = 6 + (1 - fall) * 380; const Z = q.y - (1 - fall) * 320;
    if (k < 1) { for (let i = 0; i < 16; i++) { const m = i * 0.018; r.put("spark", spark, pose(X + m * 760, Y + m * 380, Z - m * 320, t * 5 + i, 22 * (1 - i / 17)), i < 3 ? WHITE : [1, 0.62, 0.3], 1, 1); } r.engine.light(X, Math.max(30, Y * 0.4), Z, 900, [1.2, 0.7, 0.35], 1.6); } else { const o = (k - 1) / 0.35; for (let i = 0; i < 18; i++) { const a = i * 0.35; r.put("spark", spark, pose(q.x + Math.sin(a) * o * 90, 8 + Math.sin(o * 3.1) * (18 + (i % 4) * 12), q.y + Math.cos(a) * o * 90, i, 7 * (1 - o)), [1, 0.6, 0.3], 1, 1); } r.engine.light(q.x, 40, q.y, 700, [1.3, 0.7, 0.3], 1.6 * (1 - o)); }
  }
}
