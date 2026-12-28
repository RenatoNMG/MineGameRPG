import { TILE, clamp, hash2, swings } from "../core/util.js";
import { T } from "../world/tiles.js";
import { BUILDINGS, sizeOf } from "../data/buildings.js";
import { FURNITURE } from "../data/furniture.js";
import { placeById } from "../data/places.js";
import { stageOf } from "../frontier/explore.js";
import { burning } from "../frontier/fire.js";
import { lotAt } from "../play/furnishing.js";
import { Renderer, lookOf, TRADER } from "../rendering/Renderer.js";
import { paintGround, paintTile } from "../rendering/Ground.js";
import { LOOK, lit } from "../rendering/Buildings.js";
import { arc } from "../rendering/Camera.js";
import { Engine, mul, perspective, ortho, lookAt } from "./gl.js";
import { Mesh, pose, unit } from "./mesh.js";
import { Terrain } from "./terrain.js";
import { nature, natureKey, TALL, LEAFY } from "./nature.js";
import { biomeOf, climateAt } from "../world/lands.js";
import { person, icon, beast, cart } from "./people.js";
import { furniture, SEAT, SHELF } from "./furniture.js";
import { Wildlife } from "./wildlife.js";
import * as B from "./buildings.js";
import { walls, roof, leaf, doorsIn } from "./lots.js";

/*
 * CENA 3D — lê o mesmo estado que o desenho plano e nada muda nele: posição (x, y) do jogo vira (x, z) no chão.
 * O que é igual nos dois (minimapa, textos, ícone de cada trabalho) vem de Renderer. Se o aparelho não tiver WebGL2, o jogo usa aquele.
 */
const FOV = 0.56; const YAW = { down: 0, up: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }; const P = Renderer.prototype; const WHITE = [1, 1, 1]; const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const WARM = [1, 0.66, 0.3]; const COLD = [0.78, 0.9, 1]; const CRYSTAL = [0.45, 0.85, 1]; const GLOWS = { crystal: 0.95, chest: 0.9, meteor: 1.4, lava: 1.8, icerock: 0.4, obsidian: 0.5 };
/** Cor do ar em cada terra: tinge a neblina e o céu. */
const AIR = { snow: [1.12, 1.14, 1.16], desert: [1.26, 1.06, 0.8], savanna: [1.14, 1.04, 0.84], jungle: [0.8, 1.02, 0.86], gold: [1.16, 1.02, 0.84], ash: [0.72, 0.6, 0.58] };

/** Capim das terras novas, por piso: [quanto cobre, cor, tamanho]. */
const LAWN = { [T.DRY]: [0.42, [1.62, 1.08, 0.72], 1.4], [T.LUSH]: [0.7, [0.62, 0.86, 0.66], 1.35], [T.GOLD]: [0.5, [1.9, 1.12, 0.55], 1.15], [T.DUNE]: [0.05, [1.9, 1.4, 0.9], 0.9], [T.SNOW]: [0.04, [1.6, 1.5, 1.9], 0.9] };
const slabMesh = () => { const g = new Mesh(); g.pat(0).box(0, 0, 0, 1, 1, 1, "#ffffff"); return g.done(); };

export class Renderer3D {
  constructor(canvas, host = canvas.parentElement, soft = false) {
    this.engine = new Engine(canvas, soft); this.canvas = canvas; this.host = host; this.is3d = true; this.tries = 0;
    this.over = document.createElement("canvas"); this.over.className = "labels"; canvas.after(this.over); this.ctx = this.over.getContext("2d"); canvas.classList.add("deep");
    this.userZoom = 1; this.near = 1; this.quality = 1; this.slow = 0; this.frames = 0; this.eye = [0, 100, 100]; this.vp = null; this.at = { x: 0, z: 0 }; this.lean = 0; this.rise = 0; this.reach = 165; this.fwd = [0, -1]; this.yaw = Math.PI; this.fov = FOV; this.wild = new Wildlife(); this.veils = new Map();
    this.terrain = new Terrain(this.engine); this.engine.onRestore = () => { this.terrain.keys = null; this.lotKeys.clear(); this.engine.setGround(this.ground); this.terrain.use(this.world, this.season); };
    this.lotKeys = new Map(); this.opened = new Map(); this.doors = new Map(); this.body = new WeakMap(); this.born = new WeakMap();
    this.resize(); this.onResize = () => this.resize(); window.addEventListener("resize", this.onResize);
  }
  destroy() { window.removeEventListener("resize", this.onResize); this.engine.destroy(); this.over.remove(); }

  /* ---------- Tela e câmera ---------- */
  resize() {
    const w = this.host.clientWidth || 960; const h = this.host.clientHeight || 540; this.cw = w; this.ch = h;
    this.base = Math.max(1, Math.round(Math.max(Math.min(w / 900, h / 520), h / 760) * 4) / 4); const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.max(1, Math.round(w * dpr * this.quality)); this.canvas.height = Math.max(1, Math.round(h * dpr * this.quality)); this.over.width = Math.round(w * dpr); this.over.height = Math.round(h * dpr); this.dpr = dpr;
  }
  get zoom() { return Math.max(0.5, this.base * this.near); }
  /** Tamanho da vista em unidades do mundo, para a câmera que segue o jogador. */
  get size() { return { w: this.cw / this.zoom, h: this.ch / this.zoom }; }
  zoomBy(k) { this.userZoom = clamp(Math.round((this.userZoom + k) * 4) / 4, 0.5, 2); }
  /** Atrás do jogador (1) ou de cima (0). Construir pede a vista de cima; a passagem entre as duas é suave. */
  wants(game) { return game.chase ? 1 : 0; }
  cut(game) { this.lean = this.wants(game); this.rise = 0; this.reach = 165 / this.near; this.veils.clear(); }
  /** Montanha atrás de você: primeiro a câmera sobe, depois se aproxima. */
  avoid(cam, dt) {
    const want = 165 / this.near; let best = 0; let most = -1;
    for (let i = 0; i < 5; i++) { const d = this.free(cam, cam.pitch + i * 0.25, want); if (d > most + 8) { most = d; best = i * 0.25; } if (d >= Math.min(want, 115)) break; }
    this.rise += (best - this.rise) * (1 - Math.exp(-6 * dt)); const d = this.free(cam, cam.pitch + this.rise, want); this.reach += (d - this.reach) * (1 - Math.exp(-(d < this.reach ? 22 : 4) * dt));
  }
  free(cam, pitch, want) { const p = Math.min(1.35, pitch); const c = Math.cos(p); const n = Math.sin(p); for (let s = 14; s <= want; s += 9) if (this.terrain.at(cam.px - Math.sin(cam.yaw) * c * s, cam.py - Math.cos(cam.yaw) * c * s) + 8 > 44 + n * s) return Math.max(42, s - 9); return want; }
  /** Vista de cima: perto, a câmera desce e olha mais de frente; longe, vê mais do alto. */
  aim(cam) {
    const x = cam.x + this.cw / this.zoom / 2; const z = cam.y + this.ch / this.zoom / 2 + 10; const pitch = 0.9 + (1 - this.near) * (this.near > 1 ? 0.27 : 0.3); const d = this.ch / this.zoom / 2 / Math.tan(FOV / 2);
    let p = [x, 14, z, pitch, d, FOV, Math.max(8, d * 0.12), 0]; const k = this.lean * this.lean * (3 - 2 * this.lean); if (k > 0) p = mix(p, [cam.px, 46, cam.py, Math.min(1.35, cam.pitch + this.rise), this.reach, this.ch > this.cw ? 1.08 : 0.92, 4, arc(cam.yaw - Math.PI)], k);
    const yaw = Math.PI + p[7]; const f = (this.fwd = [Math.sin(yaw), Math.cos(yaw)]); const c = Math.cos(p[3]) * p[4]; this.yaw = yaw; this.fov = p[5]; this.at = { x: p[0], z: p[2] }; this.eye = [p[0] - f[0] * c, p[1] + Math.sin(p[3]) * p[4], p[2] - f[1] * c]; this.dist = p[4];
    const V = lookAt(this.eye, [p[0], p[1], p[2]]); this.V = V; this.vp = mul(perspective(this.fov, this.cw / this.ch, p[6], p[4] * 4 + 3200), V);
  }
  /** Onde o ponto da tela toca o chão. */
  pick(mx, my, cam) {
    if (cam) this.aim(cam); const t = Math.tan(this.fov / 2); const a = ((mx / this.cw) * 2 - 1) * t * (this.cw / this.ch); const b = (1 - (my / this.ch) * 2) * t; const { V } = this; const d = [V[0] * a + V[1] * b - V[2], V[4] * a + V[5] * b - V[6], V[8] * a + V[9] * b - V[10]];
    const far = 9000; const k = d[1] < -0.001 ? Math.min(far, -this.eye[1] / d[1]) : far; return { x: this.eye[0] + d[0] * k, y: this.eye[2] + d[2] * k, dx: d[0], dy: d[2] };
  }
  /** Ponto do mundo (altura `h`) na tela. */
  project(x, y, h = 0) { const m = this.vp; if (!m) return { x: 0, y: 0, front: false, w: 0 }; const w = m[3] * x + m[7] * h + m[11] * y + m[15]; return { x: ((m[0] * x + m[4] * h + m[8] * y + m[12]) / w * 0.5 + 0.5) * this.cw, y: (0.5 - (m[1] * x + m[5] * h + m[9] * y + m[13]) / w * 0.5) * this.ch, front: w > 0, w }; }
  /** Etiqueta de ação: no desenho plano o ponto já vem erguido acima do alvo. */
  tag(f) { return this.project(f.x, f.y + 34, 40); }

  /* ---------- Mundo ---------- */
  setWorld(s) { this.turning = []; this.veils.clear(); this.world = s.world; this.season = s.season; this.modern = s.world.modern = s.modern; this.ground = paintGround(s.world, s.season); this.engine.setGround(this.ground); this.terrain.use(s.world, s.season); s.world.dirtyTiles.length = 0; this.refreshMinimap(s); }
  refreshMinimap(s) { P.refreshMinimap.call(this, s); }
  sync(s) {
    const w = s.world; if (this.world !== w) { this.setWorld(s); return; }
    if (this.season !== s.season || this.modern !== s.modern) { this.season = s.season; this.modern = w.modern = s.modern; this.terrain.use(w, s.season); this.turnSeason(); } if (this.turning.length) this.repaint(s);
    if (!w.dirtyTiles.length) return; const g = this.ground.getContext("2d"); const done = new Set(); const parts = [];
    for (const [c, r] of w.dirtyTiles) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c + a; const y = r + b; const k = y * w.cols + x; if (x < 0 || y < 0 || x >= w.cols || y >= w.rows || done.has(k)) continue; done.add(k); paintTile(g, w, x, y, s.season); parts.push([x * 16, y * 16, 16, 16]); }
    this.engine.setGround(this.ground, parts.length > 160 ? null : parts); this.terrain.touch(w.dirtyTiles); w.dirtyTiles.length = 0;
  }

  /** A estação muda a partir de quem joga para fora, uns quadros de chão por vez: sem travar a tela. */
  turnSeason() { const { cols, rows } = this.world; const list = (this.turning = []); for (let r = 0; r < rows; r += 16) for (let c = 0; c < cols; c += 16) list.push([c, r, Math.hypot((c + 8) * TILE - this.at.x, (r + 8) * TILE - this.at.z)]); list.sort((a, b) => b[2] - a[2]); }
  repaint(s) { const g = this.ground.getContext("2d"); const w = s.world; const parts = []; for (let i = 0; i < 2 && this.turning.length; i++) { const [c0, r0] = this.turning.pop(); const w1 = Math.min(16, w.cols - c0); const h1 = Math.min(16, w.rows - r0); for (let r = r0; r < r0 + h1; r++) for (let c = c0; c < c0 + w1; c++) paintTile(g, w, c, r, s.season); parts.push([c0 * 16, r0 * 16, w1 * 16, h1 * 16]); } this.engine.setGround(this.ground, parts); }

  put(key, make, m, c = WHITE, a = 1, glow = 0, sway = 0, flash = 0) { if (a <= 0.01) return; this.engine.batch(a < 0.99 && key[0] !== "~" ? "~+" + key : key, make).push(m, c[0], c[1], c[2], a, glow, sway, flash); }
  icon(id, x, y, z, k = 1, yaw = 0, a = 1) { this.put("i:" + id, () => icon(id), pose(x, y, z, yaw, k), WHITE, a); }

  /** Aparelho lento: baixa a resolução e a sombra aos poucos, sem mexer no jogo. Se foi só um engasgo, volta depois. */
  pace() {
    const now = performance.now(); const d = now - (this.lastAt ?? now); this.lastAt = now; if (d <= 0 || d > 1500 || document.hidden) return; this.frames++; this.slow += (d - this.slow) * 0.06;
    if (this.frames > 45 && this.slow > 34 && this.quality > 0.4) { this.quality = this.quality > 0.8 ? 0.75 : this.quality - 0.15; this.engine.setShadow(1024); this.frames = 0; this.resize(); }
    else if (this.frames > 500 && this.slow < 21 && this.quality < 1 && this.tries < 2) { this.quality = 1; this.tries++; this.engine.setShadow(2048); this.frames = 0; this.resize(); }
  }

  draw(game) {
    if (this.engine.lost) return; this.pace(); const { s, camera: cam, clock: t } = game; const dt = clamp(t - (this.then ?? t), 0, 0.1); this.then = t; this.dt = dt; this.t = t; this.s = s; this.game = game; const you = s.you;
    this.sync(s); this.near += (this.userZoom - this.near) * (1 - Math.exp(-10 * dt)); if (Math.abs(this.userZoom - this.near) < 0.002) this.near = this.userZoom; cam.w = this.size.w; cam.h = this.size.h; const to = this.wants(game); this.lean = clamp(this.lean + clamp(to - this.lean, -dt * 2.4, dt * 2.4), 0, 1); if (this.lean > 0) this.avoid(cam, dt); this.aim(cam); this.behind = this.lean > 0.5; this.foot = you ? [you.x, you.y] : [this.at.x, this.at.z];
    const e = this.engine; e.begin(); const q = [[0, 0], [this.cw, 0], [this.cw, this.ch], [0, this.ch]].map(([x, y]) => this.pick(x, y)); const reach = this.dist + 1500;
    if (this.lean > 0) this.horizon(q); else this.flatView(q, reach); const { v } = this;
    this.terrain.draw(v); this.carpet(s, v); this.objects(s, t, you); this.lots(game, dt);
    for (const p of s.everyone) this.someone(p, game, t); this.traders(s, t); this.links(s, t); this.wild.draw(this, game, s, t, dt);
    if (game.buildType) this.preview(game); if (game.builder) this.blueprint(game); this.smoke(s, t); this.sparks(game); this.weather(s, t); this.lamps(s, t); e.end(this.sky(s, t)); this.labels(game, t);
  }
  flatView(q, reach) {
    const v = (this.v = { x0: Math.max(Math.min(...q.map((p) => p.x)), this.at.x - reach) - 70, x1: Math.min(Math.max(...q.map((p) => p.x)), this.at.x + reach) + 70, y0: Math.max(q[0].y, this.at.z - reach) - 60, y1: q[2].y + 130 }); this.seen = (o, m = 0) => o.x > v.x0 - m && o.x < v.x1 + m && o.y > v.y0 - m && o.y < v.y1 + m;
  }
  /** Com o horizonte à vista, o mundo vai até a neblina e só se desenha o que cabe no ângulo da câmera. */
  horizon(q) {
    const R = (this.far = this.quality > 0.9 ? 1350 : this.quality > 0.6 ? 1000 : 780); const { eye, V } = this; const xs = [eye[0], this.at.x]; const ys = [eye[2], this.at.z];
    for (const p of q) { const n = Math.hypot(p.x - eye[0], p.y - eye[2]); const l = Math.hypot(p.dx, p.dy) || 1; if (n < R) { xs.push(p.x); ys.push(p.y); } else { xs.push(eye[0] + (p.dx / l) * R); ys.push(eye[2] + (p.dy / l) * R); } }
    const v = (this.v = { x0: Math.min(...xs) - 90, x1: Math.max(...xs) + 90, y0: Math.min(...ys) - 90, y1: Math.max(...ys) + 130 }); const wide = Math.tan(this.fov / 2) * (this.cw / this.ch); const low = (20 - eye[1]);
    this.seen = (o, m = 0) => { if (o.x < v.x0 - m || o.x > v.x1 + m || o.y < v.y0 - m || o.y > v.y1 + m) return false; const x = o.x - eye[0]; const z = o.y - eye[2]; const d = -(V[2] * x + V[6] * low + V[10] * z); return d > -110 - m && d < R + 120 && Math.abs(V[0] * x + V[8] * z) < Math.max(0, d) * wide + 110 + m; };
  }
  /** A reta entre a câmera e o jogador atravessa esta caixa (centro, meias medidas, altura)? */
  hides(x, z, w, h, tall) {
    const { eye, foot } = this; const dx = eye[0] - foot[0]; const dz = eye[2] - foot[1]; if (Math.abs(x - foot[0]) > Math.abs(dx) + w + 8 || Math.abs(z - foot[1]) > Math.abs(dz) + h + 8) return false; let a = 0; let b = 1.04;
    for (const [o, d, c, r] of [[foot[0], dx, x, w], [foot[1], dz, z, h]]) { if (Math.abs(d) < 0.01) { if (Math.abs(o - c) > r) return false; continue; } const p = (c - r - o) / d; const q = (c + r - o) / d; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); }
    return a < b && 18 + (eye[1] - 18) * a < tall;
  }
  /** Lado de dentro do imóvel que fica ao fundo da vista: norte, sul, oeste ou leste. Só ele mantém a parede alta. */
  get side() { const [x, z] = this.fwd; return Math.abs(x) > Math.abs(z) + 0.08 ? (x > 0 ? "e" : "w") : z > 0 ? "s" : "n"; }

  /** Capim e flores soltos: só enfeite, e só perto. */
  carpet(s, v) {
    const w = s.world; const c0 = Math.max(0, Math.floor(v.x0 / TILE)); const c1 = Math.min(w.cols - 1, Math.floor(v.x1 / TILE)); const r0 = Math.max(0, Math.floor(v.y0 / TILE)); const r1 = Math.min(w.rows - 1, Math.floor(v.y1 / TILE)); if ((!this.behind && (c1 - c0) * (r1 - r0) > 4200) || this.quality < 0.6) return; const winter = s.season === 3; const tint = [[0.86, 0.86, 0.86], [0.74, 0.82, 0.74], [1.2, 0.95, 0.52]][s.season] || WHITE;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const k = r * w.cols + c; const k2 = w.tiles[k]; const land = LAWN[k2]; if ((k2 > T.FLOWER ? !land : winter) || w.st.floor[k] || w.st.wall[k] || w.taken[k]) continue; const h = hash2(c, r, 71); if (h > (land ? land[0] : k2 === T.DARK ? 0.62 : 0.34)) continue; let grow = 1; if (this.behind) { const px = c * TILE - this.at.x; const pz = r * TILE - this.at.z; const n = Math.hypot(px, pz); if (n > 620 || !this.seen({ x: c * TILE, y: r * TILE })) continue; grow = Math.min(1, (620 - n) / 150); } const x = (c + 0.2 + hash2(c, r, 72) * 0.6) * TILE; const z = (r + 0.2 + hash2(c, r, 73) * 0.6) * TILE; const n = Math.floor(h * 97) % 3; if (k2 === T.FLOWER && s.season < 2) this.put("flower" + n, () => nature("flower", n), pose(x, 0, z, h * 20, grow), WHITE, 1, 0, 5); else this.put("grass" + n, () => nature("grass", n), pose(x, 0, z, h * 30, (0.8 + h) * grow * (land ? land[2] : 1)), land ? land[1] : tint, 1, 0, 6); }
  }

  objects(s, t, you) {
    const { world: w, season } = s; const { dt } = this;
    for (const { o, at } of w.gone) if (at > 0 && o.type === "tree" && this.seen(o) && !w.taken[Math.floor((o.y - 6) / TILE) * w.cols + Math.floor(o.x / TILE)]) this.put("stump", () => nature("stump"), pose(o.x, 0, o.y - 6, o.id));
    const { v: V } = this; w.within(V.x0 - 60, V.y0 - 60, V.x1 + 60, V.y1 + 60, (o) => {
      if (!this.seen(o, o.b || o.type === "site" ? 60 : 0)) return; if (o.b) { this.building(o.b, o, s, t, you); return; }
      if (o.type === "site") { this.put("site:" + placeById[o.site].look, () => B.siteModel(placeById[o.site].look), pose(o.x, 0, o.y - 18, 0, 0.92), stageOf(s, o.site) ? WHITE : [0.82, 0.82, 0.86], this.veil(o, this.behind && this.hides(o.x, o.y - 18, 38, 30, 84), dt, 0.3)); return; }
      const [key, v, q] = natureKey(o, season); const tall = TALL[o.type] || 0; const back = this.veil(o, you && (this.behind ? tall > 30 && this.hides(o.x, o.y - 7, 18, 18, tall) : tall > 40 && Math.abs(you.x - o.x) < 34 && o.y > you.y && o.y - you.y < tall * 0.95), dt, this.behind ? 0.2 : 0.4); const shake = o.shake > 0 ? Math.sin(o.shake * 70) * 3 : 0; const j = hash2(o.id, 5, 81);
      const free = tall && o.type !== "ruinwall" && o.type !== "rubbertree"; const k = LEAFY.has(o.type) || o.type === "cactus" ? 0.86 + j * 0.3 : 1; const y = o.type === "shoal" ? -3 : 0; const dx = o.type === "shoal" ? Math.sin(t * 0.8 + o.id) * 7 : 0;
      this.put(key, () => nature(o.type, v, q), pose(o.x + shake + dx, y, o.y - 7, free ? j * 6.28 : o.type === "shoal" ? 0 : (j - 0.5) * 0.7, k, k * (0.94 + j * 0.14), k), WHITE, back, GLOWS[o.type] ? GLOWS[o.type] * (0.45 + s.night * 0.55) : 0, LEAFY.has(o.type) ? 1.4 : ["reed", "herb", "bush", "fern"].includes(o.type) ? 3 : 0, 0);
    });
  }

  building(b, o, s, t, you) {
    const d = BUILDINGS[b.type]; const w = d.w * TILE; const h = d.h * TILE; const x = b.c * TILE + w / 2; const z = b.r * TILE + h / 2; const L = LOOK[b.type];
    if (!b.done || b.next) { const n = BUILDINGS[b.next || b.type]; const k = clamp(1 - Math.max(0, b.work) / n.work, 0, 1); const tall = n.flat ? 26 : 62;
      if (d.w > 1) { this.put(`scaf:${d.w}:${d.h}:${tall}`, () => B.scaffold(w, h, tall), pose(x, 0, z)); let i = 0; for (const id of Object.keys(b.need || {})) this.icon(id, x - w / 2 + 16 + i++ * 20, 2, z + h / 2 - 2); } else this.put("plank", () => { const g = new Mesh(); g.pat("board").cube(0, 0, 0, 22, 4, 12, "#c79a5c"); return g.done(); }, pose(x, 0, z));
      if (!b.done && !n.flat && k > 0.05) this.put("b:" + (b.next || b.type), () => B.building(b.next || b.type), pose(x, 0, z, 0, 1, k, 1), WHITE, 0.88); if (!b.done) return; }
    if (d.flat) { this.flat(b, d, s, t, x, z, w, h); return; }
    const tall = L.tall ? L.tall + 40 : 80; const hide = this.veil(b, you && (this.behind ? this.hides(x, z, w / 2 - 4, h / 2 - 8, tall) : Math.abs(you.x - x) < w / 2 + 8 && you.y < z - h / 2 + 16 && z + h / 2 - you.y < h + tall * 0.8), this.dt, this.behind ? 0.3 : 0.4); const glow = s.night > 0.35 ? 1 : 0.12;
    this.put("b:" + b.type, () => B.building(b.type), pose(x, 0, z), WHITE, hide, glow); const on = b.spin ?? 1;
    if (L.shape === "wheel") this.put("rotor:big", () => B.rotor("big"), pose(x - 45, 32, z + 10, 0, 1, 1, 1, 0, -t * on * 1.3), WHITE, hide); if (L.wheel) this.put("rotor:small", () => B.rotor("small"), pose(x, 17, z + h / 2 - 7, 0, 1, 1, 1, 0, -t * on * 1.3), WHITE, hide); if (L.shape === "sails") this.put("rotor:sails", () => B.rotor("sails"), pose(x, 84, z + 40, 0, 0.92, 0.92, 0.92, 0, -t * on * 1.1), WHITE, hide);
    if (L.sign) { const sx = x + w / 2 - 24; const sz = z + h / 2 - 9; this.put("signb", signboard, pose(sx, 38, sz), WHITE, hide); this.icon(L.sign, sx, 39.5, sz + 2.4, 1, 0, hide); }
  }

  flat(b, d, s, t, x, z, w, h) {
    if (d.fire) { const stone = b.type === "hearth"; this.put("pit" + stone, () => B.hearth(stone), pose(x, 0, z + 4)); if (b.fuel > 0.02) { const k = b.fuel > 6 ? 1.15 : b.fuel > 2 ? 0.9 : 0.6; for (let i = 0; i < 2; i++) { const f = 1 + Math.sin(t * 13 + i * 2 + b.id) * 0.16; this.put("flame", B.flame, pose(x + Math.sin(t * 9 + i) * 0.8, 2, z + 4, i * 0.7 + Math.sin(t * 3) * 0.2, k * (1 - i * 0.18), k * f, k * (1 - i * 0.18)), WHITE, 1, 1); } } return; }
    if (d.pole || d.post) { const on = d.pole && s.powered(b); this.put(d.pole ? "pole" : "post", () => B.post(d.pole ? "pole" : "post"), pose(x, 0, z + 4), WHITE, 1, on && s.night > 0.3 ? 1 : 0); return; }
    if (b.type === "plaza") { this.put("plaza", () => B.plaza(w, h), pose(x, 0, z), WHITE, 1, 0.3); for (let i = 0; i < 10; i++) { const k = (t * 1.2 + i / 10) % 1; const a = i * 2.4; this.put("dot", dot, pose(x + Math.cos(a) * (3 + k * 15), 35 + k * 8 - k * k * 32, z + Math.sin(a) * (3 + k * 15), 0, 1.8), [0.75, 0.92, 1]); } return; }
    if (b.type === "forestry") { for (let i = 0; i < 12; i++) { const X = x - w / 2 + 14 + (i % 6) * 20; const Z = z - h / 2 + 30 + Math.floor(i / 6) * 38; if ((i * 5 + Math.floor(t / 90)) % 12 < 2) this.put("stump", () => nature("stump"), pose(X, 0, Z, i, 0.6)); else this.put("sapling" + (s.season === 3), () => B.sapling(s.season), pose(X, 0, Z, i, 0.95 + (i % 3) * 0.12), WHITE, 1, 0, 1.4); } this.put("logs", B.logs, pose(x + w / 2 - 22, 0, z + h / 2 - 12, 0, 0.9)); return; }
    this.put(`fence:${d.w}:${d.h}`, () => B.fence(w, h), pose(x, 0, z));
    if (b.type === "pasture") { ["sheep", "chicken", "cow", "chicken", "sheep", "rooster"].slice(0, 3 + b.workers.length * 2).forEach((k, i) => { const a = t * 0.25 + i * 2.1 + b.id; const go = Math.cos(a); this.put("beast:" + k, () => beast(k), pose(x + Math.sin(a) * (w / 2 - 28), Math.abs(Math.sin(t * 5 + i)) * (go * go > 0.2 ? 1 : 0), z - h / 2 + 22 + ((i * 29) % (h - 44)), go < 0 ? Math.PI : 0, k === "cow" ? 0.95 : 0.85)); }); return; }
    const farm = b.type === "farm"; this.put(`crops:${farm}:${s.season}`, () => B.crops(w, h, s.season, farm), pose(x, 0, z), WHITE, 1, 0, 3); if (farm) this.put("barn", B.barn, pose(x + w / 2 - 22, 0, z - h / 2 + 20));
  }

  /* ---------- Imóveis de peças ---------- */
  lots(game, dt) {
    const { s, v } = { s: this.s, v: this.v }; const { st } = s.world; const { you } = s; const here = you && lotAt(s, you.x, you.y); const k0 = you && st.key(Math.floor(you.x / TILE), Math.floor((you.y - 2) / TILE)); const within = game.builder?.b || (here && (st.room[k0] || (st.wall[k0] && st.cut[k0] === 1)) ? here : null);
    const busy = new Set(); for (const p of s.people) if (this.seen(p)) busy.add(st.key(Math.floor(p.x / TILE), Math.floor((p.y - 2) / TILE))); this.openLots = []; const snow = s.season === 3; const { side } = this; const lived = new Set();
    for (const b of s.buildings) {
      if (!b.lot) continue; const z = sizeOf(b); lived.add(b.id); const x0 = b.c * TILE; const y0 = b.r * TILE; if (x0 + z.w * TILE < v.x0 || x0 > v.x1 || y0 + z.h * TILE < v.y0 || y0 - 60 > v.y1) continue;
      let open = this.opened.get(b.id) || 0; open = clamp(open + (b === within ? dt : -dt) * 5, 0, 1); this.opened.set(b.id, open); if (open > 0.5) this.openLots.push(b); const { sign, awning } = s.signOf?.(b) || {}; const dark = b.dark; const glow = s.night > 0.35 && !dark ? 1 : 0;
      const ver = `${b.ver}:${snow}:${b.roof}`; let q = this.lotKeys.get(b.id); if (!q || q.ver !== ver || q.b !== b) { this.forget(b.id); q = { ver, b, doors: doorsIn(st, b), box: boundsOf(st, b) }; this.lotKeys.set(b.id, q); } const m = pose(x0, 0, y0).slice(); const covered = b.area && !b.site; const { box } = q; const behind = you && b !== within && b.area && (this.behind ? box && this.hides(...box, 96) :  you.x > x0 - 6 && you.x < x0 + z.w * TILE + 6 && you.y > y0 - 34 && you.y < y0 + z.h * TILE - 20 && !st.room[k0]); const veil = this.veil(b, behind, dt, 0.3);
      if (!covered && !b.area) this.stakes(b, z, x0, y0); const show = open > 0.01 || !b.area;
      if (open > 0.01) this.put(`w1${side}:${b.id}`, () => walls(st, b, side), m, WHITE, 1, glow); if (open < 0.99) { this.put(`w0:${b.id}`, () => walls(st, b, null), m, WHITE, (1 - open) * veil, glow); if (b.area) this.put(`rf:${b.id}`, () => roof(st, b, snow), m, WHITE, (1 - open) * veil); }
      for (const d of q.doors) { if (open > 0.5 && !d.out[side]) continue; const want = busy.has(d.k) || busy.has(d.k + st.cols) || busy.has(d.k - st.cols) || (d.ns && (busy.has(d.k - 1) || busy.has(d.k + 1))) ? 1 : 0; let a = this.doors.get(d.k) || 0; a += clamp(want - a, -dt * 5, dt * 5); this.doors.set(d.k, a); const cx = (d.c + 0.5) * TILE; const cz = (d.r + 0.5) * TILE; this.put("leaf" + d.glass, () => leaf(d.glass), d.ns ? pose(cx, 0, cz + 9.3, Math.PI / 2 - a * 1.5) : pose(cx - 9.3, 0, cz, a * 1.5), WHITE, open > 0.5 ? 1 : veil); }
      if (show) this.furnish(s, b, open); if (!b.area) continue; const [c, r, , dr] = b.doors?.[0] || [];
      if (sign && c != null) { const f = dr >= r ? 1 : -1; const zz = (r + 0.5) * TILE + f * 7; this.put("signb", signboard, pose(c * TILE + 16, 49, f > 0 ? zz : zz - 3), WHITE, (1 - open) * veil); if (f > 0) this.icon(sign, c * TILE + 16, 50.5, zz + 2.4, 1, 0, (1 - open) * veil); }
      if (awning && open < 0.99) for (let i = 0; i < z.w; i++) for (let j = z.h - 1; j >= 0; j--) { const k = st.key(b.c + i, b.r + j); if (!st.wall[k]) continue; if (!st.wall[k + st.cols] && !st.room[k + st.cols] && st.cut[k] !== 1) this.put("awning", awningMesh, pose((b.c + i + 0.5) * TILE, 0, (b.r + j + 0.5) * TILE + 5), unit(awning), (1 - open) * veil); break; }
    }
    if (this.lotKeys.size > lived.size + 40) for (const id of this.lotKeys.keys()) if (!lived.has(id)) { this.forget(id); this.lotKeys.delete(id); this.opened.delete(id); }
  }
  forget(id) { for (const k of ["w0:", "w1n:", "w1s:", "w1w:", "w1e:", "rf:"]) { this.engine.drop(k + id); this.engine.drop("~+" + k + id); } }
  /** O que fica entre a câmera e o jogador se torna translúcido aos poucos. */
  veil(o, on, dt, low) { const m = this.veils; if (!on && !m.has(o)) return 1; const v = on ? Math.max(low, (m.get(o) ?? 1) - dt * 5) : Math.min(1, m.get(o) + dt * 4); if (v < 1) m.set(o, v); else m.delete(o); return v; }
  openAt(k) { return P.openAt.call(this, k); }
  stakes(b, z, x0, y0) { const w = z.w * TILE; const h = z.h * TILE; for (const [a, d] of [[5, 5], [w - 5, 5], [5, h - 5], [w - 5, h - 5]]) this.put("stake", () => { const g = new Mesh(); g.pat("bark").cube(0, 0, 0, 4, 17, 4, "#8d5f35").pat(0).cube(0, 15, 0, 5, 3, 5, "#e6dcc0"); return g.done(); }, pose(x0 + a, 0, y0 + d)); const rope = (x, y, n, yaw) => this.put("rope", () => { const g = new Mesh(); g.pat(0).cube(0, 11, 0, 1, 1.1, 1.1, "#d9cdac"); return g.done(); }, pose(x, 0, y, yaw, n, 1, 1)); rope(x0 + w / 2, y0 + 5, w - 10, 0); rope(x0 + w / 2, y0 + h - 5, w - 10, 0); rope(x0 + 5, y0 + h / 2, h - 10, Math.PI / 2); rope(x0 + w - 5, y0 + h / 2, h - 10, Math.PI / 2); }
  furnish(s, b) {
    for (const o of b.furn || []) {
      const d = FURNITURE[o.type]; const x = (o.c + d.w / 2) * TILE; const z = (o.r + d.h / 2) * TILE; const work = d.machine && o.user && s.t < o.till; this.put("f:" + o.type, () => furniture(o.type), pose(x + (work ? Math.sin(this.t * 40) * 0.25 : 0), 0.4, z, 0, o.flip ? -1 : 1, 1, 1), WHITE, 1, d.watts || d.drive === "e" ? (s.powered(b) ? 1 : 0.1) : d.cook || d.machine || d.kitchen ? 0.9 : 1);
      const q = SHELF[o.type]; if (q && o.item && o.n >= 1 && d.cap) { const n = Math.ceil((o.n / d.cap) * 6); for (let i = 0; i < n; i++) { const row = Math.floor(i / q.n) % q.y.length; this.icon(o.item, x + ((i % q.n) - (q.n - 1) / 2) * (24 / q.n), q.y[row], z + q.z + 2, 0.62); } }
      if (o.broken) { const y = 50 + Math.sin(this.t * 5) * 2; this.put("alert", () => { const g = new Mesh(); g.pat(0).lit(1).cube(0, 5, 0, 5, 12, 5, "#ff9d4a", "").cube(0, 0, 0, 5, 3.4, 5, "#ff9d4a", ""); return g.done(); }, pose(x, y, z, this.t), WHITE, 1, 1); }
    }
  }

  /* ---------- Gente ---------- */
  /** Vira o corpo aos poucos, na direção em que se anda de fato. */
  stance(p, moving) {
    let q = this.body.get(p); if (!q) { q = { x: p.x, y: p.y, yaw: YAW[p.dir] ?? 0, step: p.id, go: 0 }; this.body.set(p, q); } const dx = p.x - q.x; const dy = p.y - q.y; const n = Math.hypot(dx, dy); q.x = p.x; q.y = p.y; let want = YAW[p.dir] ?? 0; if (moving && n > 0.05 && n < 60) want = Math.atan2(dx, dy); let a = (want - q.yaw) % (Math.PI * 2); if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; q.yaw += a * (1 - Math.exp(-14 * this.dt));
    q.go += ((moving ? 1 : 0) - q.go) * (1 - Math.exp(-12 * this.dt)); if (moving) q.step += this.dt * clamp(n / Math.max(this.dt, 0.001) / 12, 7, 17); return q;
  }
  someone(p, game, t) {
    const { s } = this; const you = p === s.you; if (p.away || (!you && !this.seen(p))) return; const { world } = s; const { st } = world; const e = this.engine; const L = lookOf(p, s.era); const k = p.age < 14 ? 0.55 + (p.age / 14) * 0.4 : 1;
    if (you) { const q = this.stance(p, game.moving); if (!this.behind) this.put("~ring", ring, pose(p.x, 0.8, p.y, 0, 1), [0.94, 0.77, 0.42], 0.75); const act = game.swingT > 0; person(e, L, { old: p.age > 66,  x: p.x, z: p.y, yaw: q.yaw, step: q.go > 0.3 ? q.step : null, run: game.running && game.moving, breath: t * 2, work: act ? (0.34 - game.swingT) * 16 : null, item: act ? game.swingIcon : null, bend: act ? 0.14 : 0, lie: false }); this.arrow(s, p); return; }
    const tk = st.key(Math.floor(p.x / TILE), Math.floor((p.y - 2) / TILE)); if (st.room[tk]) { if (!this.openAt(tk)) return; } else if (p.asleep && p.home != null && !p.pose && !p.out) return;
    if (p.pose) { const [kind, x, y] = p.pose; const o = st.at.get(st.key(Math.floor(x / TILE), Math.round((y + 13) / TILE))); const h = SEAT[o?.type] ?? 10; const d = o && FURNITURE[o.type]; const z = o ? (o.r + d.h / 2) * TILE : y + 28; if (kind === "lie") person(e, L, { x, y: h - 2, z: z - 3, yaw: 0, k: k * 0.92, lie: true, cover: true }); else person(e, L, { x, y: h - 4, z: z + 3, yaw: 0, k, sit: true, breath: t * 2 + p.id }); return; }
    if (p.age < 2 && p.guardian && !p.asleep) { const g = s.person(p.guardian); if (g && Math.abs(g.x - p.x) < 40) return; } if (p.asleep) { person(e, L, { x: p.x, z: p.y - 4, yaw: 0, k, lie: true }); return; }
    const q = this.stance(p, !!p.moving); const busy = ((p.mode === "work" || p.task) && !p.moving && !p.idle && p.mode !== "sleep" && !p.path && p.busyAt > s.t - 0.4) || (p.mode === "work" && !p.path && p.job && !p.job.rest && !p.idle); const hit = p.you && swings.get(p); const act = hit && hit.until > performance.now(); const load = (p.load && p.path && p.load) || (p.mode === "market" && p.path && p.job?.item);
    person(e, L, { x: p.x, z: p.y, yaw: q.yaw, k, step: q.go > 0.3 ? q.step : null, breath: t * 2 + p.id, work: act ? (340 - hit.until + performance.now()) * 0.016 : busy ? t * 6 + p.id : null, item: act ? hit.icon : busy ? P.workIcon.call(this, s, p) : load || null, hold: !!load, bend: busy || act ? 0.12 : 0, nod: p.talk > s.t ? Math.sin(t * 6 + p.id) * 0.12 : 0, look: this.glance(p, q, s.you), old: p.age > 66, wave: q.hi > t ? t * 11 : null });
  }
  /** Quem está perto vira a cabeça para você e, na primeira vez em que se cruzam, acena. */
  glance(p, q, you) {
    const dx = you ? you.x - p.x : 0; const dy = you ? you.y - p.y : 0; const near = you && Math.hypot(dx, dy) < 130; let a = 0; if (near) { a = (Math.atan2(dx, dy) - q.yaw) % (Math.PI * 2); if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; if (Math.abs(a) > 1.9) a = 0; if (!q.met) { q.met = true; q.hi = this.t + 1.5; } } else if (you && Math.hypot(dx, dy) > 420) q.met = false;
    q.look = (q.look || 0) + (clamp(a, -1, 1) - (q.look || 0)) * (1 - Math.exp(-6 * this.dt)); return q.look;
  }
  arrow(s, p) { const m = s.building(p.mark); if (!m) return; const z = sizeOf(m); const x = (m.c + z.w / 2) * TILE; const y = (m.r + z.h) * TILE; if (Math.hypot(x - p.x, y - p.y) < 130) return; const a = Math.atan2(x - p.x, y - p.y); this.put("arrow", () => { const g = new Mesh(); g.pat(0).lit(1).tri([-8, 0, 0], [8, 0, 0], [0, 0, 17], "#ffd23f", null, [0, 1, 0]).tri([-8, 0, 0], [0, 0, 17], [0, 5, 2], "#ffd23f", null, [-1, 1, 0]).tri([8, 0, 0], [0, 0, 17], [0, 5, 2], "#e8b020", null, [1, 1, 0]); return g.done(); }, pose(p.x + Math.sin(a) * 46, 7 + Math.sin(this.t * 4) * 1.5, p.y + Math.cos(a) * 46, a), WHITE, 1, 0.8); }
  traders(s, t) {
    for (const c of s.trade.caravans) { const q = P.caravanSpot.call(this, { s }, c); if (q && this.seen(q)) this.put("cart", cart, pose(q.x, Math.abs(Math.sin(t * 6)) * 0.7, q.y, q.flip ? Math.PI : 0)); }
    const q = s.trader; if (q && this.seen(q)) { this.put("cart", cart, pose(q.x + 40, 0, q.y - 12)); person(this.engine, TRADER, { x: q.x, z: q.y, yaw: 0, breath: t * 2 }); }
  }
  links(s, t) {
    const mid = (b) => { const z = sizeOf(b); return [(b.c + z.w / 2) * TILE, (b.r + z.h / 2) * TILE]; };
    for (const l of s.links) { const a = s.building(l.from); const b = s.building(l.to); if (!a || !b) continue; const [x0, y0] = mid(a); const [x1, y1] = mid(b); const n = Math.hypot(x1 - x0, y1 - y0); const yaw = Math.atan2(-(y1 - y0), x1 - x0); const X = (d) => x0 + ((x1 - x0) * d) / n; const Y = (d) => y0 + ((y1 - y0) * d) / n; const go = l.on ? t * 26 : 0; const H = 8;
      this.put("belt", () => { const g = new Mesh(); g.pat("weave").cube(0, 5, 0, 1, 2.6, 13, "#2b3036", "").pat(0).cube(0, 4, -7.5, 1, 5, 2, "#7b858d", "").cube(0, 4, 7.5, 1, 5, 2, "#7b858d", ""); return g.done(); }, pose((x0 + x1) / 2, 0, (y0 + y1) / 2, yaw, n, 1, 1)); for (let d = go % 12; d < n; d += 12) this.put("rib", () => { const g = new Mesh(); g.pat(0).cube(0, 7.4, 0, 1.6, 0.6, 12, "#4d555c"); return g.done(); }, pose(X(d), 0, Y(d), yaw)); for (let d = 20; d < n; d += 48) this.put("legs", () => { const g = new Mesh(); g.pat(0).cube(0, 0, -6, 2, 5, 2, "#5d666e").cube(0, 0, 6, 2, 5, 2, "#5d666e"); return g.done(); }, pose(X(d), 0, Y(d), yaw)); if (l.on && l.last) for (let d = go % 64; d < n; d += 64) this.icon(l.last, X(d), H, Y(d), 0.9, 0.3); }
  }

  /* ---------- Obras ---------- */
  slab(x, y, w, h, ok, a = 0.36) { this.put("~slab", slabMesh, pose(x, 0.6, y, 0, w, 1, h), ok ? [0.55, 0.95, 0.45] : [1, 0.36, 0.28], a); }
  frame(x, y, w, h, c, t = 2) { for (const [a, b, n, q] of [[x, y, w, t], [x, y + h - t, w, t], [x, y, t, h], [x + w - t, y, t, h]]) this.put("~slab", slabMesh, pose(a, 1.2, b, 0, n, 0.8, q), c, 0.9); }
  preview(game) {
    const { c, r, ok } = game.ghost; const road = game.buildType === "road"; const d = road ? { w: 1, h: 1, flat: true } : BUILDINGS[game.buildType]; const x = c * TILE; const y = r * TILE; const w = d.w * TILE; const h = d.h * TILE; this.slab(x, y, w, h, ok); this.frame(x, y, w, h, ok ? [0.72, 0.95, 0.6] : [1, 0.6, 0.52]);
    if (!d.flat) this.put("b:" + game.buildType, () => B.building(game.buildType), pose(x + w / 2, 0, y + h / 2), ok ? WHITE : [1, 0.6, 0.55], 0.6, 0.3); else if (d.fire) this.put("pit" + (game.buildType === "hearth"), () => B.hearth(game.buildType === "hearth"), pose(x + 16, 0, y + 20), WHITE, 0.7); else if (d.pole || d.post) this.put(d.pole ? "pole" : "post", () => B.post(d.pole ? "pole" : "post"), pose(x + 16, 0, y + 20), WHITE, 0.7);
  }
  blueprint(game) {
    const { builder } = game; const { b } = builder; const z = sizeOf(b); const x = b.c * TILE; const y = b.r * TILE; const line = (a, d, w, h) => this.put("~slab", slabMesh, pose(a, 0.5, d, 0, w, 0.3, h), WHITE, 0.2);
    for (let i = 1; i < z.w; i++) line(x + i * TILE - 0.5, y, 1, z.h * TILE); for (let i = 1; i < z.h; i++) line(x, y + i * TILE - 0.5, z.w * TILE, 1); this.frame(x, y, z.w * TILE, z.h * TILE, [0.94, 0.91, 0.85]); const g = builder.ghost(); if (!g) return; const good = g.ok && !g.bad; this.slab(g.c * TILE, g.r * TILE, g.w * TILE, g.h * TILE, good, 0.45); this.frame(g.c * TILE, g.r * TILE, g.w * TILE, g.h * TILE, good ? [0.72, 0.95, 0.6] : [1, 0.6, 0.52]);
    if (g.type) this.put("f:" + g.type, () => furniture(g.type), pose((g.c + g.w / 2) * TILE, 1, (g.r + g.h / 2) * TILE, 0, g.flip ? -1 : 1, 1, 1), good ? WHITE : [1, 0.6, 0.55], 0.75, 0.5);
  }

  /* ---------- Fumaça, faíscas, clima ---------- */
  smoke(s, t) {
    const puff = (x, y, z, i, big) => { const k = (t * 0.28 + i / (big ? 6 : 4) + x * 0.01) % 1; const q = ((big ? 6 : 4) + k * (big ? 17 : 10)) * 0.55; const c = big ? 0.32 + k * 0.2 : 0.8; this.put("~puff", puffMesh, pose(x + k * 24 + Math.sin(t + i) * 3, y + k * (big ? 74 : 46), z - k * 4, i + k * 2, q), [c, c, c * 1.02], (1 - k) * (big ? 0.55 : 0.4)); };
    const { v } = this; const list = []; s.world.within(v.x0 - 80, v.y0 - 80, v.x1 + 80, v.y1 + 80, (o) => { if (o.b?.done) list.push(o); });
    for (const o of list) {
      if (!this.seen(o, 80)) continue; const d = BUILDINGS[o.b.type]; const { gen } = d; const L = LOOK[o.b.type]; if (!L?.chimney) continue; const on = gen ? gen.burn && o.b.spin > 0.05 : d.housing ? s.season === 3 || s.night > 0.4 : o.b.workers.length && s.hour > 6 && s.hour < 18; if (!on) continue;
      const cx = (o.b.c + d.w / 2) * TILE; const cz = (o.b.r + d.h / 2) * TILE; for (let n = 0; n < L.chimney; n++) { const [x, y, z] = B.stackAt(o.b.type, n); for (let i = 0; i < (gen ? 6 : 4); i++) puff(cx + x, y, cz + z, i, !!gen); }
    }
    for (const b of [...s.fires, ...s.camps]) if (burning(b) && this.seen({ x: b.c * TILE, y: b.r * TILE })) for (let i = 0; i < 4; i++) puff((b.c + 0.5) * TILE, 20, (b.r + 0.5) * TILE, i, false);
    for (const b of this.openLots) for (const o of b.furn) if (o.type === "furnace" && o.user && s.t < o.till) for (let i = 0; i < 5; i++) puff((o.c + 0.55) * TILE, 90, (o.r + 0.7) * TILE, i, true);
  }
  /** Partículas do jogo: no desenho plano a altura está somada ao y; aqui ela volta a ser altura. */
  sparks(game) { for (const q of game.particles) { let y0 = this.born.get(q); if (y0 == null) this.born.set(q, (y0 = q.y)); const y = Math.max(1, 14 + y0 - q.y); this.put("dot", dot, pose(q.x, y, y0 + 14, q.x, q.size * 1.1), unit(q.color), clamp((q.life / q.max) * 1.6, 0, 1)); } }
  weather(s, t) {
    const feel = climateAt(this.at.x, this.at.z, s.season); if (feel < 2) return; const snow = feel === 3; const R = this.behind ? 430 : clamp(this.size.w * 0.62, 300, 900); const ox = this.at.x + (this.behind ? this.fwd[0] * 260 : 0); const oz = this.at.z + (this.behind ? this.fwd[1] * 260 : 0); const n = snow ? 260 : 34; const wrap = (v) => ((v % (R * 2)) + R * 2) % (R * 2) - R; const top = 230;
    for (let i = 0; i < n; i++) { const fall = snow ? 34 + (i % 5) * 9 : 24; const x = ox + wrap(hash2(i, 1) * R * 2 + Math.sin(t * 0.7 + i) * 26 + t * 14 - ox); const z = oz + wrap(hash2(i, 2) * R * 2 - oz); const y = top - ((hash2(i, 3) * top + t * fall) % top); if (snow) this.put("~flake", dot, pose(x, y, z, 0, 1.6 + (i % 2) * 0.8), WHITE, 0.85); else this.put("fall", () => { const g = new Mesh(true); g.tri([-2.6, 0, 0], [2.6, 0, 0], [0, 0, 4.4], "#ffffff", null, [0, 1, 0]); return g.done(); }, pose(x, y, z, t + i, 1, 1, 1, Math.sin(t * 2 + i), t * 1.5 + i), i % 2 ? [0.86, 0.55, 0.2] : [0.9, 0.7, 0.25]); }
  }

  /* ---------- Luz ---------- */
  sky(s, t) {
    const h = s.hour; const n = s.night; const electric = s.count("power") > 0; const day = clamp((h - 4.5) / 16, 0, 1); const moon = n > 0.55; const az = moon ? 0.7 : (day - 0.5) * 2.1; const el = moon ? 0.95 : 0.52 + Math.sin(day * Math.PI) * 0.5;
    const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el) * 0.8]; const l = Math.hypot(...dir); for (let i = 0; i < 3; i++) dir[i] /= l; const edge = clamp(1 - Math.abs(n - 0.55) * 4, 0, 1); const warm = clamp(1 - Math.min(Math.abs(h - 6.4), Math.abs(h - 18.4)) / 2.2, 0, 1);
    const cold = climateAt(this.at.x, this.at.z, s.season) === 3; const air = AIR[biomeOf(Math.floor(this.at.x / TILE), Math.floor(this.at.z / TILE))] || WHITE; this.air = mix(this.air || air, air, 1 - Math.exp(-1.4 * this.dt)); const tone = (c) => c.map((q, i) => q * (1 + (this.air[i] - 1) * (1 - n))); const sunCol = mix(mix([0.68, 0.65, 0.58], [0.86, 0.56, 0.34], warm), [0.12, 0.16, 0.27], n); const lift = electric ? 1.2 : 1; const sky = mix(cold ? [0.6, 0.65, 0.74] : [0.58, 0.63, 0.68], [0.22 * lift, 0.26 * lift, 0.38 * lift], n); const earth = mix([0.44, 0.43, 0.38], [0.13 * lift, 0.15 * lift, 0.25 * lift], n); const fog = mix(mix(cold ? [0.78, 0.84, 0.88] : [0.62, 0.74, 0.76], [0.8, 0.62, 0.48], warm * 0.6), [0.05, 0.08, 0.16], n);
    const { lean } = this; const near = clamp(Math.max(this.v.x1 - this.v.x0, (this.v.y1 - this.v.y0) * 1.1) * 0.95, 700, 2300); const size = lean > 0.5 ? 1150 : near; const step = size / this.engine.shadowSize; const r = [dir[2], 0, -dir[0]]; const rl = Math.hypot(...r); r[0] /= rl; r[2] /= rl; const u = [dir[1] * r[2], dir[2] * r[0] - dir[0] * r[2], -dir[1] * r[0]];
    // O centro da sombra anda de texel em texel: a beirada não treme quando a câmera se move.
    const c = lean > 0.5 ? [this.at.x + this.fwd[0] * 400, 0, this.at.z + this.fwd[1] * 400] : [this.at.x, 0, (this.at.z * 2 + this.v.y0 + this.v.y1) / 4]; const a = c[0] * r[0] + c[2] * r[2]; const b = c[0] * u[0] + c[2] * u[2]; const da = Math.round(a / step) * step - a; const db = Math.round(b / step) * step - b; const at = [c[0] + r[0] * da + u[0] * db, u[1] * db, c[2] + r[2] * da + u[2] * db]; const V = lookAt([at[0] + dir[0] * 1400, at[1] + dir[1] * 1400, at[2] + dir[2] * 1400], at);
    return { vp: this.vp, sunVP: mul(ortho(size, size, 60, 3000), V), sunDir: dir, sunCol: sunCol.map((v) => v * (1 - edge * 0.5)), sky, earth, fog: tone(fog), eye: this.eye, at: [this.at.x, 0, this.at.z], fogAt: lean > 0 ? [this.far * 0.34 + (1 - lean) * 500, this.far * 0.62 + (1 - lean) * 900] : [this.dist + 420, 1900], dome: lean > 0 ? { V: this.V, t: Math.tan(this.fov / 2), a: this.cw / this.ch, top: mix(mix(cold ? [0.5, 0.63, 0.78] : [0.3, 0.54, 0.82], [0.36, 0.42, 0.66], warm), s.event?.id === "aurora" ? [0.05, 0.34, 0.2] : [0.015, 0.028, 0.085], n).map((q, i) => q * (1 + (this.air[i] - 1) * 0.7)), night: n, moon: moon ? 1 : 0 } : null, time: t, shade: (1 - edge) * (moon ? 0.6 : 0.92) };
  }
  lamps(s, t) {
    const k = s.night; if (k < 0.03) return; const e = this.engine; const electric = s.count("power") > 0; const flick = 1 + Math.sin(t * 11) * 0.03 + Math.sin(t * 17) * 0.03; const add = (x, y, z, r, c, p) => { if (Math.abs(x - this.at.x) < 1500 && Math.abs(z - this.at.z) < 1400) e.light(x, y, z, r, c, p * k); };
    if (s.you) add(s.you.x, 40, s.you.y + 14, 150, [0.75, 0.75, 0.85], 0.62); const lamp = electric ? COLD : WARM;
    for (const b of this.openLots) { for (const o of b.furn) { const d = FURNITURE[o.type]; if (d.light) add((o.c + 0.5) * TILE, 34, (o.r + 0.5) * TILE, d.light * 1.5, WARM, 1); else if (d.cook && !d.watts) add((o.c + 0.5) * TILE, 22, (o.r + 1.3) * TILE, 170, WARM, 0.8 * flick); } if (s.powered(b)) { const z = sizeOf(b); add((b.c + z.w / 2) * TILE, 70, (b.r + z.h / 2) * TILE, z.w * 28, COLD, 0.8); } }
    for (const b of s.buildings) if (b.lot && b.area && (s.powered(b) || P.warmLight(b))) { const [c, r, , dr] = b.doors?.[0] || [b.c, b.r, 0, b.r + 1]; add((c + 0.5) * TILE, 34, (r + 0.5 + (dr >= r ? 0.9 : -0.9)) * TILE, 130, s.powered(b) ? COLD : WARM, 0.9); }
    if (s.trader) add(s.trader.x, 34, s.trader.y + 6, 160, WARM, 0.9); for (const b of [...s.fires, ...s.camps]) if (burning(b)) add((b.c + 0.5) * TILE, 26, (b.r + 0.6) * TILE, (b.fuel > 4 ? 330 : 210) * flick, [1.15, 0.62, 0.26], 1.35 * flick);
    const { x: X, z: Z } = this.at; s.world.within(X - 1500, Z - 1400, X + 1500, Z + 1400, (o) => { if (o.def.light) add(o.x, 20, o.y, o.def.light * flick, o.type === "crystal" ? CRYSTAL : WARM, 1); if (!o.b?.done) return; const d = BUILDINGS[o.b.type]; if (d.pole && s.powered(o.b)) add(o.x, 66, o.y, 230, COLD, 1); else if (lit(o.b.type)) add(o.x, 34, (o.b.r + d.h) * TILE + 8, electric ? 180 : 140, lamp, 0.8); else if (["plaza", "market"].includes(o.b.type)) add(o.x, 40, o.y - 20, 210, lamp, 0.8); });
  }

  /* ---------- Textos ---------- */
  text(str, x, y, color, size = 12) { const { ctx } = this; const k = this.lift || 0; const p = this.project(x, y + k, k); if (!p.front || p.x < -80 || p.y < -40 || p.x > this.cw + 80 || p.y > this.ch + 60) return; if (this.behind && p.w > 560) return; const q = Math.max(11, size * (this.behind ? clamp(250 / p.w, 0.8, 1.5) : Math.min(this.zoom, 2))); ctx.font = `700 ${q}px "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = "center"; ctx.lineWidth = q / 4; ctx.lineJoin = "round"; ctx.strokeStyle = "#15120f"; ctx.strokeText(str, p.x, p.y); ctx.fillStyle = color; ctx.fillText(str, p.x, p.y); }
  labels(game, t) { const { ctx } = this; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.over.width, this.over.height); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.lift = 50; try { P.labels.call(this, this.behind ? { s: game.s, focus: game.focus, floaters: [] } : game, t); } finally { this.lift = 0; } if (this.behind) this.rising(game); }
  /** Textos que sobem: aqui sobem de verdade, em altura. */
  rising(game) { const { ctx } = this; for (const f of game.floaters) { let y0 = this.born.get(f); if (y0 == null) this.born.set(f, (y0 = f.y)); ctx.globalAlpha = clamp(f.life * 2.5, 0, 1); this.lift = 44 + y0 - f.y; this.text(f.text, f.x, y0 + 30 - this.lift, f.color, f.big ? 18 : 13); } this.lift = 0; ctx.globalAlpha = 1; }
}

/** Centro e meias medidas da parte construída de um imóvel. */
function boundsOf(st, b) { const z = sizeOf(b); let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let r = b.r; r < b.r + z.h; r++) for (let c = b.c; c < b.c + z.w; c++) if (st.wall[st.key(c, r)]) { x0 = Math.min(x0, c); x1 = Math.max(x1, c + 1); y0 = Math.min(y0, r); y1 = Math.max(y1, r + 1); } return x1 < 0 ? null : [((x0 + x1) / 2) * TILE, ((y0 + y1) / 2) * TILE, ((x1 - x0) / 2) * TILE - 10, ((y1 - y0) / 2) * TILE - 10]; }
const dot = () => { const g = new Mesh(); g.pat(0).cube(0, -0.5, 0, 1, 1, 1, "#ffffff", ""); return g.done(); };
const puffMesh = () => { const g = new Mesh(); g.pat(0).blob(0, 0, 0, 1, 1, 1, "#ffffff", 0.12, 3, 4, 7); return g.done(); };
const ring = () => { const g = new Mesh(); g.pat(0); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; const b = ((i + 1) / 24) * 6.283; g.quad([Math.cos(a) * 13, 0, Math.sin(a) * 10], [Math.cos(b) * 13, 0, Math.sin(b) * 10], [Math.cos(b) * 15, 0, Math.sin(b) * 12], [Math.cos(a) * 15, 0, Math.sin(a) * 12], "#ffffff", null, [0, 1, 0]); } return g.done(); };
const signboard = () => { const g = new Mesh(); g.pat("board").cube(0, 0, 0, 21, 20, 2, "#5a4030", "").pat(0).cube(0, 1.6, 0.8, 18, 16.8, 1.4, "#efe6d2", ""); return g.done(); };
const awningMesh = () => { const g = new Mesh(); g.pat("weave"); for (let i = 0; i < 4; i++) { const x = -16 + i * 8; const c = i % 2 ? [255, 255, 255] : [255, 255, 255]; g.quad([x, 53, 0], [x + 8, 53, 0], [x + 8, 45, 15], [x, 45, 15], i % 2 ? c : [215, 215, 215], null, [0, 1, 0.5]).quad([x, 45, 15], [x + 8, 45, 15], [x + 8, 41, 15], [x, 41, 15], i % 2 ? c : [215, 215, 215], null, [0, 0, 1]); } return g.done(); };
