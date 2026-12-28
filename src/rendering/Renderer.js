import { TILE, clamp, hash2 } from "../core/util.js";
import { T } from "../world/tiles.js";
import { climateAt } from "../world/lands.js";
import { BUILDINGS, sizeOf } from "../data/buildings.js";
import { FURNITURE } from "../data/furniture.js";
import { collectLot, openness } from "./Structures.js";
import { furnSprite } from "./Furniture.js";
import { lotAt } from "../play/furnishing.js";
import { FASHION } from "../data/people.js";
import { placeById } from "../data/places.js";
import { seenAt, stageOf } from "../frontier/explore.js";
import { burning } from "../frontier/fire.js";
import { GATHER, recipeById } from "../data/recipes.js";
import { stamp, PX, sprite, cached } from "./paint.js";
import { itemIcon } from "./ItemIcons.js";
import { human, object, stump, siteSprite } from "./Sprites.js";
import { paintGround, paintTile, paintMinimap } from "./Ground.js";
import { drawBuilding, buildingSprite, chimneys, lit } from "./Buildings.js";

const ICON = { atendente: "jewel", cozinheiro: "meal", operario: "toolIron", gerente: "book", construtor: "toolStone", professor: "book", saude: "medicine", servidor: "book" };
export const TRADER = { hair: "#8a6a44", skin: "#c98f62", shirt: "#7a3f58", trim: "#e0be6c", pants: "#3a3020", boots: "#4a362a", hat: "#5a3a5e", beard: true };
/* RENDER — só lê o estado. Ordem: chão, objetos por profundidade, fumaça, luz, clima, textos. */
const cart = () => cached("cart", () => sprite(26, 17, (p) => { p(2, 5, 15, 7, "#8d5f35"); p(2, 5, 15, 1, "#c79a5c"); p.oval(9, 4, 7, 4, "#e6dcc0"); p.oval(5, 13, 3, 3, "#5f3d22"); p.oval(14, 13, 3, 3, "#5f3d22"); p(17, 9, 3, 1, "#5f3d22"); p(19, 6, 6, 5, "#7a5a42"); p(23, 3, 3, 4, "#7a5a42"); p(19, 11, 1, 4, "#4a362a"); p(23, 11, 1, 4, "#4a362a"); }));

export function lookOf(p, era) {
  if (p.look.era) era = p.look.era; const set = FASHION[era - 1];
  const own = p.look.outfit; const shirt = p.you && !(own < set.length) ? "#4b6e9c" : set[(own ?? p.look.cloth) % set.length];
  const hat = p.age < 14 ? null : { agricultor: "#d8b45c", minerador: era > 4 ? "#e8b830" : null, construtor: era > 4 ? "#e07a30" : null, comerciante: era > 2 && era < 6 ? "#5a3a5e" : null }[p.prof];
  return { hair: p.age > 60 ? "#c9c6be" : p.look.hair, skin: p.look.skin, shirt, trim: p.you ? "#d6b56f" : "#c9b48a", pants: era > 4 ? "#2f3440" : "#4a3a30", boots: "#4a362a", longHair: p.look.long, beard: p.sex === "m" && p.age > (p.look.clan ? 24 : 38) && (p.look.cloth + p.id) % 2 === 0, hat, fem: p.sex === "f" && p.age > 13, style: p.you ? 0 : p.id % 3, tunic: era < 5, ...(p.look.clan || {}) };
}
export const portrait = (p, era) => { const L = lookOf(p, era); return human(`p${Object.values(L).join()}`, L, "down", 0); };

export class Renderer {
  /** `host` é a vista do jogador. */
  constructor(canvas, host = canvas.parentElement) {
    this.canvas = canvas; this.host = host;
    this.ctx = canvas.getContext("2d");
    this.light = document.createElement("canvas");
    this.lctx = this.light.getContext("2d");
    this.userZoom = 1;
    this.resize();
    this.onResize = () => this.resize();
    window.addEventListener("resize", this.onResize);
  }
  destroy() { window.removeEventListener("resize", this.onResize); }

  resize() {
    const w = this.host.clientWidth || 960;
    const h = this.host.clientHeight || 540;
    this.zoom = Math.max(0.5, (Math.max(1, Math.round(Math.max(Math.min(w / 900, h / 520), h / 760) * 4) / 4)) * this.userZoom);
    this.canvas.width = Math.ceil(w / this.zoom);
    this.canvas.height = Math.ceil(h / this.zoom);
    this.light.width = Math.ceil(this.canvas.width / 2);
    this.light.height = Math.ceil(this.canvas.height / 2);
  }
  /** Tamanho da vista, ponto do chão sob o cursor e ponto do mundo na tela: o mesmo contrato da cena 3D. */
  get size() { return { w: this.canvas.width, h: this.canvas.height }; }
  pick(mx, my, cam) { return { x: mx / this.zoom + cam.x, y: my / this.zoom + cam.y }; }
  tag(f, cam) { return { x: (f.x - cam.x) * this.zoom, y: (f.y - cam.y) * this.zoom }; }
  zoomBy(k) { this.userZoom = clamp(Math.round((this.userZoom + k) * 4) / 4, 0.5, 2); this.resize(); }

  setWorld(s) { this.season = s.season; this.modern = s.world.modern = s.modern; this.ground = paintGround(s.world, s.season); this.refreshMinimap(s); }
  refreshMinimap(s) { this.minimap = paintMinimap(s.world, [...s.buildings, ...s.outposts], BUILDINGS, s.quiet ? null : (c, r) => seenAt(s, c, r)); }

  sync(s) {
    if (this.season !== s.season || this.modern !== s.modern) { this.setWorld(s); s.world.dirtyTiles.length = 0; return; }
    if (!s.world.dirtyTiles.length) return;
    const g = this.ground.getContext("2d");
    for (const [c, r] of s.world.dirtyTiles) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (c + a >= 0 && r + b >= 0 && c + a < s.world.cols && r + b < s.world.rows) paintTile(g, s.world, c + a, r + b, s.season);
    s.world.dirtyTiles.length = 0;
  }

  draw(game) {
    const { ctx, canvas } = this;
    const { camera: cam, s, clock: t } = game;
    const { world } = s;
    this.world = world;
    const you = s.you;
    this.sync(s);
    cam.w = canvas.width; cam.h = canvas.height;
    const ox = Math.round(cam.x);
    const oy = Math.round(cam.y);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#0b0d0a"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(-ox, -oy);
    const sx = Math.max(0, Math.floor(ox / PX));
    const sy = Math.max(0, Math.floor(oy / PX));
    const sw = Math.min(this.ground.width - sx, Math.ceil(canvas.width / PX) + 2);
    const sh = Math.min(this.ground.height - sy, Math.ceil(canvas.height / PX) + 2);
    if (sw > 0 && sh > 0) ctx.drawImage(this.ground, sx, sy, sw, sh, sx * PX, sy * PX, sw * PX, sh * PX);

    const v = { x0: ox - 100, y0: oy - 40, x1: ox + canvas.width + 100, y1: oy + canvas.height + 210 };
    const seen = (o) => o.x > v.x0 && o.x < v.x1 && o.y > v.y0 && o.y < v.y1;
    this.view = v;
    this.water(world, v, t);

    const list = [];
    for (const { o, at } of world.gone) if (at > 0 && o.type === "tree" && seen(o) && !world.taken[Math.floor((o.y - 6) / TILE) * world.cols + Math.floor(o.x / TILE)]) list.push([o.y - 6, () => stamp(ctx, stump(), o.x, o.y)]);
    world.within(v.x0, v.y0, v.x1, v.y1, (o) => list.push([o.b && BUILDINGS[o.b.type].flat ? o.y - 60 : o.type === "shoal" ? -1 : o.y, () => this.object(o, game, t)]));
    this.lots(game, list, v);
    for (const p of s.everyone) {
      if (!seen(p) || p === you || p.away) continue;
      const k = world.st.key(Math.floor(p.x / TILE), Math.floor((p.y - 2) / TILE));
      if (world.st.room[k]) { if (!this.openAt(k)) continue; } else if (p.asleep && p.home != null && !p.pose && !p.out) continue; // Dormindo dentro de casa.
      list.push([p.y, () => this.person(p, game, t)]);
    }
    if (s.pet && seen(s.pet)) list.push([s.pet.y, () => this.pet(s.pet, t)]);
    if (you) list.push([you.y, () => this.you(game, t)]);
    for (const c of s.trade.caravans) { const q = this.caravanSpot(game, c); if (q && seen(q)) list.push([q.y, () => { this.shadow(q.x, q.y, 22); stamp(ctx, cart(), q.x, q.y, { flip: q.flip }); }]); }
    const q = s.trader; if (q && seen(q)) list.push([q.y, () => { this.shadow(q.x, q.y, 20); stamp(ctx, cart(), q.x + 34, q.y - 4); stamp(ctx, human("trader", TRADER, "down", 0), q.x, q.y); }]);
    this.links(s, t);
    list.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());

    if (game.buildType) this.preview(game);
    if (game.builder) this.blueprint(game);
    this.smoke(s, t, seen);
    for (const q of game.particles) { ctx.globalAlpha = clamp(q.life / q.max, 0, 1); ctx.fillStyle = q.color; ctx.fillRect(Math.round(q.x), Math.round(q.y), q.size, q.size); }
    ctx.globalAlpha = 1;
    this.lighting(game, ox, oy, t);
    this.weather(s, t);
    this.labels(game, t);
  }

  /** Imóveis de peças: o que o jogador ocupa (ou edita) fica sem telhado. */
  lots(game, list, v) {
    const { s } = game; const { st } = s.world; const { you } = s; const now = game.clock; const dt = Math.min(0.1, now - (this.lotClock ?? now)); this.lotClock = now;
    const here = you && lotAt(s, you.x, you.y); const k = you && st.key(Math.floor(you.x / TILE), Math.floor((you.y - 2) / TILE));
    const within = game.builder?.b || (here && (st.room[k] || (st.wall[k] && st.cut[k] === 1)) ? here : null);
    const busyTiles = new Set(); for (const p of s.people) if (p.x > v.x0 && p.x < v.x1 && p.y > v.y0 && p.y < v.y1) busyTiles.add(st.key(Math.floor(p.x / TILE), Math.floor((p.y - 2) / TILE)));
    this.openLots = [];
    for (const b of s.buildings) {
      if (!b.lot) continue; const z = sizeOf(b);
      if ((b.c + z.w) * TILE < v.x0 || b.c * TILE > v.x1 || (b.r + z.h) * TILE < v.y0 || b.r * TILE - 60 > v.y1) continue;
      const open = openness(this, b, b === within, dt); if (open > 0.5) this.openLots.push(b);
      if (!b.area && !b.site) list.push([b.r * TILE - 50, () => this.stakes(b, z)]);
      collectLot(this.ctx, s, b, list, { open, snow: s.season === 3, night: s.night, busyTiles, ...(s.signOf?.(b) || {}) });
    }
  }
  openAt(k) { const c = k % this.world.cols; const r = Math.floor(k / this.world.cols); return this.openLots.some((b) => { const z = sizeOf(b); return c >= b.c && r >= b.r && c < b.c + z.w && r < b.r + z.h; }); }
  stakes(b, z) { const { ctx } = this; const x = b.c * TILE; const y = b.r * TILE; const w = z.w * TILE; const h = z.h * TILE; ctx.strokeStyle = "#e6dcc066"; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.strokeRect(x + 2, y + 2, w - 4, h - 4); ctx.setLineDash([]); ctx.fillStyle = "#8d5f35"; for (const [a, d] of [[0, 0], [w - 6, 0], [0, h - 6], [w - 6, h - 6]]) ctx.fillRect(x + a, y + d - 8, 6, 14); }
  /** Modo obra: grade, cursor e prévia da peça. */
  blueprint(game) {
    const { ctx } = this; const { builder } = game; const { b } = builder; const z = sizeOf(b); const x = b.c * TILE; const y = b.r * TILE;
    ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i <= z.w; i++) { ctx.moveTo(x + i * TILE + 0.5, y); ctx.lineTo(x + i * TILE + 0.5, y + z.h * TILE); }
    for (let i = 0; i <= z.h; i++) { ctx.moveTo(x, y + i * TILE + 0.5); ctx.lineTo(x + z.w * TILE, y + i * TILE + 0.5); }
    ctx.stroke(); ctx.strokeStyle = "#efe8d8"; ctx.lineWidth = 2; ctx.strokeRect(x, y, z.w * TILE, z.h * TILE);
    const g = builder.ghost(); if (!g) return;
    const good = g.ok && !g.bad;
    ctx.fillStyle = good ? "rgba(140,220,120,.35)" : "rgba(220,90,70,.4)"; ctx.fillRect(g.c * TILE, g.r * TILE, g.w * TILE, g.h * TILE);
    if (g.type) stamp(ctx, furnSprite(g.type), (g.c + g.w / 2) * TILE, (g.r + g.h) * TILE - 3, { alpha: 0.75, flip: g.flip });
    ctx.strokeStyle = good ? "#b8f09c" : "#ff9a86"; ctx.strokeRect(g.c * TILE + 1, g.r * TILE + 1, g.w * TILE - 2, g.h * TILE - 2);
  }

  /** Esteiras entre lugares, com a mercadoria passando. */
  links(s, t) {
    const { ctx } = this; const mid = (b) => { const z = sizeOf(b); return [(b.c + z.w / 2) * TILE, (b.r + z.h / 2) * TILE]; };
    for (const l of s.links) {
      const a = s.building(l.from); const b = s.building(l.to); if (!a || !b) continue; const [x0, y0] = mid(a); const [x1, y1] = mid(b); const n = Math.hypot(x1 - x0, y1 - y0); const go = l.on ? t * 26 : 0;
      ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(y1 - y0, x1 - x0)); ctx.fillStyle = "#24282d"; ctx.fillRect(0, -8, n, 16); ctx.fillStyle = "#5d666e"; ctx.fillRect(0, -8, n, 2); ctx.fillRect(0, 6, n, 2); ctx.fillStyle = "#3a4046"; for (let x = go % 12; x < n; x += 12) ctx.fillRect(x, -6, 2, 12); if (l.on && l.last) for (let x = go % 64; x < n; x += 64) ctx.drawImage(itemIcon(l.last), x - 8, -9, 17, 17); ctx.restore();
    }
  }
  shadow(x, y, r) { const { ctx } = this; ctx.fillStyle = "rgba(8,12,10,.28)"; ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), r, r * 0.38, 0, 0, 7); ctx.fill(); }

  water(world, v, t) {
    const { ctx } = this;
    ctx.fillStyle = "rgba(190,230,240,.5)";
    for (let r = Math.max(0, Math.floor(v.y0 / TILE)); r < Math.min(world.rows, v.y1 / TILE); r++) for (let c = Math.max(0, Math.floor(v.x0 / TILE)); c < Math.min(world.cols, v.x1 / TILE); c++) {
      if (world.tile(c, r) !== T.WATER) continue;
      const k = (t * 0.5 + c * 0.37 + r * 0.61) % 2;
      if (k < 1) ctx.fillRect(c * TILE + 6 + Math.round(k * 12), r * TILE + 8 + ((c * 7 + r * 5) % 14), k < 0.5 ? 6 : 4, 2);
    }
  }

  object(o, game, t) {
    const { ctx } = this;
    const { s } = game;
    const you = s.you;
    if (o.b) {
      const d = BUILDINGS[o.b.type];
      const h = d.flat ? 0 : buildingSprite(o.b.type).height * 2;
      const hide = you && !d.flat && o.b.done && Math.abs(you.x - o.x) < d.w * 16 && you.y < o.y - 30 && you.y > o.y - h - 6;
      if (!d.flat && o.b.done) { ctx.fillStyle = "rgba(8,12,10,.25)"; ctx.fillRect(o.b.c * TILE + 4, o.y - 6, d.w * TILE - 6, 12); }
      drawBuilding(ctx, o.b, o, t, s.season, hide ? 0.45 : 1);
      return;
    }
    if (o.type === "site") { const p = placeById[o.site]; const left = stageOf(s, o.site); ctx.fillStyle = "rgba(8,12,10,.28)"; ctx.fillRect(o.x - 40, o.y - 6, 82, 10); stamp(ctx, siteSprite(p.look), o.x, o.y, { alpha: left ? 1 : 0.82 }); return; }
    if (!["sandpit", "salt", "herb", "claypit", "shoal", "branch", "pebble", "burrow", "mushroom", "shell", "fern", "bones", "lava"].includes(o.type)) this.shadow(o.x, o.y - 2, o.type === "tree" ? 20 : 14);
    const hide = you && o.type === "tree" && Math.abs(you.x - o.x) < 30 && you.y < o.y && you.y > o.y - 78;
    const k = o.shake > 0 ? Math.sin(o.shake * 70) * 3 : 0;
    stamp(ctx, object(o.type, { v: o.v || 0, season: o.s ?? s.season }, t), o.x + k, o.y, { alpha: hide ? 0.45 : 1 });
  }

  person(p, game, t) {
    const { ctx } = this;
    const { s } = game;
    const L = lookOf(p, s.era);
    const child = p.age < 14 ? 1.1 + (p.age / 14) * 0.8 : PX;
    if (p.pose) { this.posed(p, L, child); return; }
    if (p.age < 2 && p.guardian && !p.asleep) { const g = s.person(p.guardian); if (g && Math.abs(g.x - p.x) < 40) return; }
    this.shadow(p.x, p.y, child * 5);
    const spr = human(Object.values(L).join(), L, p.dir, p.moving ? Math.floor(p.id + t * 7) : 0);
    if (p.asleep) { ctx.save(); ctx.translate(Math.round(p.x), Math.round(p.y)); ctx.rotate(Math.PI / 2); stamp(ctx, spr, 0, 10, { scale: child }); ctx.restore(); return; }
    const busy = (p.mode === "work" || p.task) && !p.idle && p.mode !== "sleep" && !p.path && p.busyAt > s.t - 0.4 || p.mode === "work" && !p.path && p.job && !p.job.rest && !p.idle;
    stamp(ctx, spr, p.x, p.y - (busy ? Math.abs(Math.sin(t * 5 + p.id)) * 2 : 0), { flip: p.dir === "left", scale: child });
    if (busy) this.swing(p, this.workIcon(s, p), t + p.id);
    if (p.mode === "market" && p.path && p.job?.item) ctx.drawImage(itemIcon(p.job.item), Math.round(p.x - 8), Math.round(p.y - 62), 16, 16);
  }
  /** Usando um móvel: deitado, só a cabeça no travesseiro; sentado, o corpo sem as pernas. */
  posed(p, L, k) {
    const { ctx } = this; const spr = human(Object.values(L).join(), L, "down", 0); const [kind, x, y] = p.pose;
    const cut = kind === "lie" ? 12 : 19;
    ctx.drawImage(spr, 0, 0, spr.width, cut, Math.round(x - (spr.width * k) / 2), Math.round(y), Math.round(spr.width * k), Math.round(cut * k));
  }
  /** O cachorro, visto de lado. */
  pet(q, t) {
    const { ctx } = this; this.shadow(q.x, q.y, 11); const f = Math.sin(q.yaw) < 0 ? -1 : 1; const y = Math.round(q.y - (q.go > 0.3 ? Math.abs(Math.sin(t * 13)) * 2 : 0)) + (q.rest ? 4 : 0); const box = (x, h, w, d, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(q.x) + (f > 0 ? x : -x - w), y - h, w, d); };
    box(-8, 14, 15, 7, "#b9854e"); box(5, 20, 8, 7, "#b9854e"); box(12, 17, 4, 4, "#efe0c4"); box(5, 22, 3, 4, "#8d5f35"); box(10, 18, 2, 2, "#1d1712"); box(-11, q.tame && Math.sin(t * 11) > 0 ? 20 : 17, 3, 6, "#8d5f35"); if (!q.rest) for (const x of [-7, -3, 2, 5]) box(x, 7, 2, 7 + (q.go > 0.3 ? Math.round(Math.sin(t * 13 + x)) : 0), "#8d5f35");
  }
  workIcon(s, p) {
    if (p.tool) return p.tool; if (!p.task && !p.job) return "wood";
    if (p.task) { const { task: k } = p; if (k.item) return k.item; if (k.r) return Object.keys(recipeById[k.r].out)[0]; return { build: "toolStone", farm: "grain", tend: "wood", fix: "gear", manage: "paper" }[k.kind] || "wood"; }
    if (p.job.item) return p.job.item;
    if (p.job.site) return "toolStone";
    if (p.job.role && ICON[p.job.role]) return ICON[p.job.role];
    const r = recipeById[s.building(p.job.b)?.recipe];
    return r ? Object.keys(r.out)[0] : "book";
  }
  swing(p, icon, t) {
    const { ctx } = this;
    const side = p.dir === "left" ? -1 : 1;
    ctx.save(); ctx.translate(Math.round(p.x + side * 14), Math.round(p.y - 20)); ctx.rotate(Math.sin(t * 5) * 0.5 * side); ctx.drawImage(itemIcon(icon), -8, -9, 17, 17); ctx.restore();
  }

  you(game, t) {
    const { ctx } = this;
    const { s } = game;
    const p = s.you;
    const L = lookOf(p, s.era);
    this.shadow(p.x, p.y, 11);
    ctx.strokeStyle = "#f0c46c"; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.ellipse(p.x, p.y, 14, 6, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    stamp(ctx, human(Object.values(L).join(), L, p.dir, game.moving ? Math.floor(t * 9) : 0), p.x, p.y, { flip: p.dir === "left" });
    const m = s.building(p.mark); // Seta até o lugar marcado.
    if (m) { const z = sizeOf(m); const x = (m.c + z.w / 2) * TILE; const y = (m.r + z.h) * TILE; if (Math.hypot(x - p.x, y - p.y) > 130) { const a = Math.atan2(y - p.y, x - p.x); ctx.save(); ctx.translate(Math.round(p.x + Math.cos(a) * 46), Math.round(p.y - 16 + Math.sin(a) * 34)); ctx.rotate(a); ctx.fillStyle = "#15120f"; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -10); ctx.lineTo(-8, 10); ctx.fill(); ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7); ctx.fill(); ctx.restore(); } }
    if (game.swingT > 0) this.swing(p, game.swingIcon, (0.34 - game.swingT) * 3);
  }

  caravanSpot(game, c) {
    const { s } = game;
    const out = (s.t - c.from) / 3;
    const back = (c.back - s.t) / 3;
    const k = Math.min(out, back);
    if (k > 1 || k < 0) return null;
    const { center } = s.world;
    const a = { x: center.c * TILE, y: (center.r + 3) * TILE };
    const right = c.place === "rioclaro";
    const b = { x: right ? s.world.width - 60 : 60, y: a.y };
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * Math.min(1, k * 4), flip: right !== out < back };
  }

  preview(game) {
    const { ctx } = this;
    const { c, r, ok } = game.ghost;
    const d = game.buildType === "road" ? { w: 1, h: 1, flat: true } : BUILDINGS[game.buildType];
    ctx.fillStyle = ok ? "rgba(140,220,120,.3)" : "rgba(220,90,70,.35)";
    ctx.fillRect(c * TILE, r * TILE, d.w * TILE, d.h * TILE);
    ctx.strokeStyle = ok ? "#b8f09c" : "#ff9a86"; ctx.lineWidth = 2;
    ctx.strokeRect(c * TILE + 1, r * TILE + 1, d.w * TILE - 2, d.h * TILE - 2);
    if (!d.flat) stamp(ctx, buildingSprite(game.buildType), (c + d.w / 2) * TILE, (r + d.h) * TILE - 2, { alpha: 0.6 });
  }

  smoke(s, t, seen) {
    const { ctx } = this;
    const list = []; s.world.within(this.view.x0, this.view.y0, this.view.x1, this.view.y1, (o) => { if (o.b?.done) list.push(o); });
    for (const o of list) {
      const { gen } = BUILDINGS[o.b.type]; const on = gen ? gen.burn && o.b.spin > 0.05 : BUILDINGS[o.b.type].housing ? s.season === 3 || s.night > 0.4 : o.b.workers.length && s.hour > 6 && s.hour < 18;
      if (!on) continue;
      const big = !!gen;
      for (const [x, y] of chimneys(o.b, o)) for (let i = 0; i < (big ? 6 : 4); i++) {
        const k = (t * 0.28 + i / (big ? 6 : 4) + x * 0.01) % 1;
        ctx.globalAlpha = (1 - k) * (big ? 0.5 : 0.35); ctx.fillStyle = big ? "#4a474c" : "#c9c9c4";
        const q = (big ? 6 : 4) + k * (big ? 16 : 9);
        ctx.fillRect(Math.round(x + k * 22 + Math.sin(t + i) * 3 - q / 2), Math.round(y - k * (big ? 70 : 44) - q / 2), q, q);
      }
    }
    ctx.globalAlpha = 1;
  }

  weather(s, t) {
    const { ctx, view: v } = this;
    const feel = climateAt(v.x0 / 2 + v.x1 / 2, v.y0 / 2 + v.y1 / 2, s.season); if (feel < 2) return;
    const snow = feel === 3;
    ctx.fillStyle = snow ? "rgba(255,255,255,.75)" : "rgba(214,140,52,.8)";
    const w = v.x1 - v.x0; const h = v.y1 - v.y0;
    for (let i = 0; i < (snow ? 90 : 14); i++) {
      const fall = snow ? 34 + (i % 5) * 9 : 22;
      const x = (((hash2(i, 1) * w + Math.sin(t * 0.7 + i) * 26 + t * 14 - v.x0) % w) + w) % w;
      const y = (((hash2(i, 2) * h + t * fall - v.y0) % h) + h) % h;
      const z = snow ? 2 + (i % 2) : 3;
      ctx.fillRect(Math.round(v.x0 + x), Math.round(v.y0 + y), z, snow ? z : 2);
    }
  }

  lighting(game, ox, oy, t) {
    const { s } = game;
    const electric = s.count("power") > 0;
    const dark = s.night * (electric ? 0.52 : 0.66);
    if (dark < 0.02) return;
    const { lctx: l, light, ctx } = this;
    l.setTransform(1, 0, 0, 1, 0, 0);
    l.globalCompositeOperation = "source-over";
    l.clearRect(0, 0, light.width, light.height);
    l.globalAlpha = dark; l.fillStyle = "#0b1433"; l.fillRect(0, 0, light.width, light.height);
    l.globalAlpha = 1;
    l.globalCompositeOperation = "destination-out";
    const glows = [];
    const hole = (x, y, r, k = 1, color = null) => {
      const X = (x - ox) / 2; const Y = (y - oy) / 2; const R = r / 2;
      if (X < -R || Y < -R || X > light.width + R || Y > light.height + R) return;
      const g = l.createRadialGradient(X, Y, 0, X, Y, R);
      g.addColorStop(0, `rgba(0,0,0,${k})`); g.addColorStop(0.45, `rgba(0,0,0,${k * 0.7})`); g.addColorStop(1, "rgba(0,0,0,0)");
      l.fillStyle = g; l.fillRect(X - R, Y - R, R * 2, R * 2);
      if (color) glows.push([x - ox, y - oy, r * 0.8, color]);
    };
    const flick = 1 + Math.sin(t * 11) * 0.025 + Math.sin(t * 17) * 0.02;
    if (s.you) hole(s.you.x, s.you.y - 14, 130, 0.9);
    const lamp = electric ? "#dff0ff" : "#ffc36a";
    for (const b of this.openLots || []) for (const o of b.furn) { const d = FURNITURE[o.type]; if (d.light) hole((o.c + 0.5) * TILE, (o.r + 0.5) * TILE, d.light, 0.9, "#ffc36a"); }
    for (const b of s.buildings) if (b.lot && b.area && (s.powered(b) || this.warmLight(b))) { const [c, r] = b.doors?.[0] || [b.c, b.r]; const l = s.powered(b) ? "#dff0ff" : "#ffc36a"; hole((c + 0.5) * TILE, (r + 1) * TILE, 110, 0.75, l); if (this.openLots?.includes(b)) hole((b.c + sizeOf(b).w / 2) * TILE, (b.r + sizeOf(b).h / 2) * TILE, sizeOf(b).w * 26, 0.7); }
    if (s.trader) hole(s.trader.x, s.trader.y - 20, 120, 0.8, "#ffc36a"); for (const b of [...s.fires, ...s.camps]) if (burning(b)) hole((b.c + 0.5) * TILE, b.r * TILE, (b.fuel > 4 ? 240 : 150) * flick, 0.95, "#ff9d4a");
    s.world.within(this.view.x0 - 200, this.view.y0 - 200, this.view.x1 + 200, this.view.y1 + 200, (o) => {
      if (o.b && BUILDINGS[o.b.type].pole && o.b.done && s.powered(o.b)) hole(o.x, o.y - 70, 170, 0.8, "#dff0ff");
      if (o.def.light) hole(o.x, o.y - 14, o.def.light * flick, 0.95, o.def.glow);
      if (o.b?.done && lit(o.b.type)) { hole(o.x - 24, o.y - 30, electric ? 150 : 95, 0.8, lamp); hole(o.x + 24, o.y - lit(o.b.type), electric ? 150 : 80, 0.7, lamp); }
      else if (o.b?.done && ["plaza", "market"].includes(o.b.type)) hole(o.x, o.y + 10, 170, 0.8, lamp);
    });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(light, 0, 0, light.width * 2, light.height * 2);
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = "lighter";
    for (const [x, y, r, color] of glows) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = dark * 0.16; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.translate(-ox, -oy);
  }

  /** Casa habitada sem eletricidade ainda tem um fogo ou vela lá dentro. */
  warmLight(b) { return b.furn.some((o) => FURNITURE[o.type].light || FURNITURE[o.type].cook) && b.ver != null; }
  text(str, x, y, color, size = 12) {
    const { ctx } = this;
    ctx.font = `700 ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
    ctx.textAlign = "center"; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.strokeStyle = "#15120f";
    ctx.strokeText(str, Math.round(x), Math.round(y)); ctx.fillStyle = color; ctx.fillText(str, Math.round(x), Math.round(y));
  }

  labels(game, t) {
    const { s, focus } = game;
    const you = s.you;
    for (const p of s.everyone) {
      if (p === you || p.away || (p.asleep && p.home != null && !p.out)) continue;
      const near = you && Math.hypot(p.x - you.x, p.y - you.y) < 95;
      const h = p.age < 14 ? 36 : 54;
      if (p.guide && !p.talkedAt && p.talkedAt !== 0) this.text("!", p.x, p.y - h - 14 + Math.sin(t * 4) * 2, "#ffd23f", 20); else if (p.guest) this.text("?", p.x, p.y - h - 14 + Math.sin(t * 4) * 2, "#ffd23f", 18); else if (p.sick) this.text("✚", p.x, p.y - h - 12, "#8fe0a0", 15); else if (p.food < 12) this.text("!", p.x, p.y - h - 12, "#ff9a70", 17);
      if (p.talk > s.t) this.text("…", p.x, p.y - h - 6 + Math.sin(t * 5 + p.id) * 2, "#fff", 18);
      if (near || focus?.person === p) this.text(p.name, p.x, p.y - h, s.you.partner === p.id ? "#ffb0c0" : "#e9e4d2", 11); else if (p.you) this.text(p.name, p.x, p.y - h, "#7fd0ff", 12);
    }
    if (s.trader && you && Math.hypot(s.trader.x - you.x, s.trader.y - you.y) < 420) this.text("Mascate", s.trader.x, s.trader.y - 56, "#ffd98a", 12);
    if (you) s.world.within(you.x - 260, you.y - 260, you.x + 260, you.y + 260, (o) => { if (o.type === "site" && Math.hypot(o.x - you.x, o.y - you.y) < 260 && stageOf(s, o.site)) this.text("?", o.x, o.y - 72 + Math.sin(t * 3) * 3, "#ffd23f", 20); });
    for (const f of game.floaters) { this.ctx.globalAlpha = clamp(f.life * 2.5, 0, 1); this.text(f.text, f.x, f.y, f.color, f.big ? 18 : 13); }
    this.ctx.globalAlpha = 1;
  }
}
export { GATHER };
