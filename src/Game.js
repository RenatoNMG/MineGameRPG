import { TILE, clamp, rand } from "./core/util.js";
import { Input } from "./core/Input.js";
import { Audio } from "./core/Audio.js";
import { readSave, writeSave, clearSave } from "./core/Save.js";
import { World } from "./world/World.js";
import { generateValley } from "./world/valley.js";
import { T } from "./world/tiles.js";
import { Society } from "./sim/Society.js";
import { body, remove, ADULT } from "./sim/People.js";
import { Camera } from "./rendering/Camera.js";
import { Renderer } from "./rendering/Renderer.js";
import { Actions } from "./play/Actions.js";
import { GOALS } from "./play/goals.js";
import { BUILDINGS } from "./data/buildings.js";
import { eraOf } from "./data/eras.js";
import { levelOf, PROFESSIONS } from "./data/professions.js";
import { UI } from "./ui/UI.js";

/* GAME — liga entrada, sociedade, câmera e interface. As regras moram em sim/ e as ações do jogador em play/. */
export const SECONDS_PER_HOUR = 5;
export const SPEEDS = [0, 1, 3, 8];

export class Game {
  constructor(canvas) {
    this.mode = "title";
    this.clock = 0; this.speed = 1;
    this.particles = []; this.floaters = [];
    this.tally = {}; this.goalsDone = [];
    this.swingT = 0; this.focus = null; this.buildType = null; this.ghost = { c: 0, r: 0, ok: false };
    this.camera = new Camera();
    this.renderer = new Renderer(canvas);
    this.audio = new Audio();
    this.input = new Input(canvas, (a, v) => this.action(a, v));
    this.act = new Actions(this);
    this.attract();
    this.ui = new UI(this);
    this.ui.title();
    window.addEventListener("pointerdown", () => this.audio.unlock());
    window.addEventListener("keydown", () => this.audio.unlock());
  }

  /** Fundo do título: uma aldeia que já anda sozinha. */
  attract() { this.s = this.society(); this.s.found(); this.s.advance(26); this.ready(); }
  society(on = null) { return new Society(new World(generateValley()), { on: on || (() => {}) }); }
  ready() { this.renderer.setWorld(this.s); this.camera.w = this.renderer.canvas.width; this.camera.h = this.renderer.canvas.height; this.camera.follow(this.s.you, this.s.world, 9); }

  start(resume, who) {
    const data = resume ? readSave() : null;
    this.particles = []; this.floaters = []; this.buildType = null; this.speed = 1;
    const on = (type, d) => this.event(type, d);
    this.mode = "loading";
    if (data) {
      this.s = Society.restore(new World(generateValley()), data.society, on);
      this.tally = data.tally; this.goalsDone = data.goalsDone;
    } else {
      this.s = this.society(on); this.s.found(who); this.tally = {}; this.goalsDone = [];
    }
    const you = this.s.you; Object.assign(you, this.s.world.freeSpot(you.x, you.y)); you.hw = 9; you.hh = 6;
    this.ready();
    this.mode = "play";
    this.ui.begin();
    if (!data) this.ui.intro();
    this.save();
  }
  save() { if (this.mode !== "play") return false; return writeSave({ society: this.s.serialize(), tally: this.tally, goalsDone: this.goalsDone }); }
  erase() { clearSave(); }

  /* ---------- Quadro ---------- */
  frame(dt) {
    this.clock += dt;
    const { s } = this;
    if (this.mode === "title") s.advance((dt * 1.5) / SECONDS_PER_HOUR);
    if (this.mode === "play" && !this.ui.blocking()) this.play(dt);
    for (const list of [this.particles, this.floaters]) for (let i = list.length - 1; i >= 0; i--) { const q = list[i]; q.life -= dt; q.x += (q.vx || 0) * dt; q.y += (q.vy || 0) * dt; if (q.g) q.vy += q.g * dt; if (q.life <= 0) list.splice(i, 1); }
    for (const o of s.world.objects) if (o.shake > 0) o.shake -= dt;
    if (s.you) this.camera.follow(s.you, s.world, dt);
    this.renderer.draw(this);
    this.ui.update(dt);
    this.audio.update(s.era, s.night > 0.5);
  }

  play(dt) {
    const { s } = this;
    const you = s.you;
    const hours = (dt * this.speed) / SECONDS_PER_HOUR;
    if (hours > 0) { s.advance(hours); body(s, you, hours, false); }
    if (this.act.nearFire()) you.warm = true;
    this.checkBody();
    // Uma obra concluída ou árvore que rebrotou pode ocupar o lugar onde o jogador estava.
    if (s.world.blocked(you.x, you.y, you.hw, you.hh)) Object.assign(you, s.world.freeSpot(you.x, you.y));
    const a = this.input.axis();
    this.moving = !!(a.x || a.y);
    if (this.moving && this.swingT < 0.2) {
      const road = s.world.tile(Math.floor(you.x / TILE), Math.floor(you.y / TILE));
      const v = 158 * (road === T.ROAD ? 1.4 : road === T.PATH ? 1.15 : 1) * (you.rest < 8 ? 0.65 : 1);
      s.world.move(you, a.x * v * dt, a.y * v * dt);
      you.dir = Math.abs(a.x) > Math.abs(a.y) ? (a.x < 0 ? "left" : "right") : a.y < 0 ? "up" : "down";
    }
    this.swingT = Math.max(0, this.swingT - dt);
    this.focus = this.act.focus();
    if (this.buildType) this.aim();
    else if (this.input.held && this.swingT <= 0 && this.focus?.node) this.gather(this.focus);
    if ((this.goalTimer = (this.goalTimer || 0) - dt) <= 0) { this.goalTimer = 0.5; this.goals(); }
    if ((this.saveTimer = (this.saveTimer ?? 45) - dt) <= 0) { this.saveTimer = 45; this.save(); }
  }

  checkBody() {
    const { s } = this; const you = s.you;
    if (you.food < 18 && s.t > (you.autoEat || 0)) { you.autoEat = s.t + 1; this.act.eat() || this.toast("Você comeu o que tinha na mochila."); }
    if (you.health > 0) return;
    // Quem cai é socorrido: custa dinheiro e um dia, não o jogo.
    const fee = you.money * 0.25; you.money -= fee; s.gov.collect(fee);
    const why = you.food <= 0 ? "de fome" : you.sick ? "doente" : "de frio";
    Object.assign(you, { health: 45, food: 55, sick: 0, rest: 60 }); if (fee) s.finance("Socorro", -fee);
    this.pass(12, () => { Object.assign(you, { health: Math.max(45, you.health), food: Math.max(50, you.food) }); Object.assign(you, s.world.freeSpot((s.world.center.c + 1) * TILE, (s.world.center.r + 3) * TILE)); this.ui.message("Você desabou " + why, `Os vizinhos te encontraram e cuidaram de você junto à fogueira. O socorro custou ${this.coins(fee)}.`); }, null, true);
  }

  /** Passa horas de uma vez, com a tela escurecida. `each(h)` roda a cada meia hora e pode interromper. */
  pass(hours, done, each = null, asleep = false) {
    const { s } = this;
    this.ui.fade(() => {
      let left = hours;
      while (left > 0.001) {
        const h = Math.min(0.5, left);
        s.advance(h);
        const you = s.you;
        body(s, you, h, asleep);
        if (you.food < 22) this.act.eat();
        if (each && each(h) === false) break;
        left -= h;
      }
      done?.();
      this.ui.dirty = true;
    });
  }

  /* ---------- Intenções ---------- */
  action(name, value) {
    if (name === "mute") { this.toast(this.audio.toggle() ? "Som desligado." : "Som ligado."); return; }
    if (this.mode !== "play") return;
    if (name === "escape") { if (this.buildType) this.setBuild(null); else this.ui.escape(); return; }
    if (name === "panel") { this.setBuild(null); this.ui.toggle(value); return; }
    if (this.ui.blocking()) return;
    if (name === "speed") { this.speed = SPEEDS[value]; this.ui.dirty = true; }
    if (name === "zoom") this.renderer.zoomBy(value);
    if (name === "eat") this.say(this.act.eat());
    if (name === "tap" && this.buildType) { this.aim(); return; }
    if (name === "act" || name === "interact") {
      if (this.buildType) { this.aim(); const e = this.act.place(this.buildType, this.ghost.c, this.ghost.r); if (e) this.say(e); else this.setBuild(null); return; }
      const f = this.focus;
      if (!f) return;
      if (f.node) { if (this.swingT <= 0) this.gather(f); } else if (f.person) this.ui.person(f.person); else if (f.building) this.ui.building(f.building); else if (f.fire) this.ui.fire();
    }
  }
  gather(f) { if (f.locked) { this.sayOnce(f.label); return; } const e = this.act.swing(f.node); if (e) { this.input.held = false; this.say(e); } }
  setBuild(type) { this.buildType = type; if (type) { this.ui.closePanels(); this.toast(`${BUILDINGS[type].name}: escolha o lugar e confirme com E ou clique. Esc cancela.`); } this.ui.dirty = true; }
  aim() {
    const d = BUILDINGS[this.buildType]; const you = this.s.you; const m = this.input.pointer;
    let c; let r;
    if (m.active) { const z = this.renderer.zoom; c = Math.floor((m.x / z + this.camera.x) / TILE - d.w / 2 + 0.5); r = Math.floor((m.y / z + this.camera.y) / TILE - d.h / 2 + 0.5); } else { const f = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[you.dir]; c = Math.floor(you.x / TILE + f[0] * (d.w / 2 + 1) - d.w / 2 + 0.5); r = Math.floor(you.y / TILE + f[1] * (d.h / 2 + 1.5) - d.h / 2 + 0.5); }
    this.ghost = { c, r, ok: this.s.world.canPlace(this.buildType, c, r) };
  }

  /* ---------- Acontecimentos ---------- */
  event(type, d) {
    if (this.mode !== "play") return;
    const { s } = this;
    if (type === "log") { if (["era", "tech", "gov", "bad", "trade"].includes(d.kind) || (d.kind === "build" && d.text.includes("(sua)"))) this.toast(d.text); this.ui.dirty = true; }
    if (type === "level" && d.p.you) { this.sfx("level"); this.toast(`${PROFESSIONS[d.prof].name} nível ${d.level}. ${PROFESSIONS[d.prof].perk}`); }
    if (type === "built") { this.renderer.refreshMinimap(s); this.sfx("build"); if (d.b.owner === s.youId && BUILDINGS[d.b.type].housing && s.you.home == null) { s.you.home = d.b.id; this.toast("Esta agora é a sua casa."); } }
    if (type === "tech") this.sfx("quest");
    if (type === "era") { this.sfx("era"); this.ui.era(d.era); this.save(); }
    if (type === "birth" && d.p.parents.includes(s.youId)) this.ui.message("Nasceu " + d.p.name, "Sua família cresceu. Um dia, esta criança pode continuar a sua história.");
    if (type === "sick" && d.p.you) this.toast("Você adoeceu. Remédio e comida ajudam.");
    if (type === "caravanBack") this.sfx("coin");
    if (type === "youDied") this.succession();
    if (type === "day") this.ui.dirty = true;
  }

  /** A velhice não encerra o jogo: alguém da família ou da comunidade continua a história. */
  heirs() {
    const { s } = this; const you = s.you;
    const kids = s.people.filter((p) => p.parents.includes(you.id) && p.age >= 8).sort((a, b) => b.age - a.age);
    const friends = s.people.filter((p) => !p.you && p.age >= ADULT && p.age < 40 && !kids.includes(p)).sort((a, b) => (b.rel[you.id] || 0) - (a.rel[you.id] || 0));
    return [...kids, ...friends].slice(0, 3);
  }
  succession() { if (this.ui.heir) return; this.ui.succession(this.heirs()); }
  inherit(p) {
    const { s } = this; const old = s.you;
    const kin = p.parents.includes(old.id);
    const tax = kin ? 0.05 : 0.2;
    s.log(`${old.name} morreu aos ${Math.floor(old.age)} anos. ${p.name} segue seus passos.`, "era");
    s.gov.collect(old.money * tax); p.money += old.money * (1 - tax); old.money = 0;
    for (const [id, q] of Object.entries(old.inv)) p.inv[id] = (p.inv[id] || 0) + q;
    for (const b of s.buildings) if (b.owner === old.id) b.owner = p.id;
    for (const [k, v] of Object.entries(old.xp)) p.xp[k] = Math.max(p.xp[k] || 0, v * (kin ? 0.5 : 0.35));
    p.rep += old.rep * 0.5;
    const ruled = s.gov.leader === old.id;
    remove(s, old);
    if (p.job) { const b = s.building(p.job.b); if (b) for (const l of [b.workers, b.builders]) if (l.includes(p.id)) l.splice(l.indexOf(p.id), 1); }
    Object.assign(p, { you: true, job: null, path: null, asleep: false, mode: "", hw: 9, hh: 6, guardian: null, age: Math.max(16, p.age), health: 100, food: Math.max(60, p.food) });
    s.youId = p.id; if (ruled) s.gov.leader = p.id;
    if (p.home == null) p.home = old.home;
    Object.assign(p, s.world.freeSpot(p.x, p.y));
    this.save();
  }

  goals() {
    const s = this.s;
    const ctx = { s, tally: this.tally, best: Math.max(0, ...Object.values(s.you.xp).map(levelOf)) };
    for (const g of GOALS) {
      if (this.goalsDone.includes(g.id) || g.n(ctx) < 1) continue;
      this.goalsDone.push(g.id); s.you.rep += g.rep; this.sfx("quest"); this.toast(`Meta cumprida: ${g.text}. Prestígio +${g.rep}`); this.ui.dirty = true;
    }
  }
  nextGoals(n = 2) { const ctx = { s: this.s, tally: this.tally, best: Math.max(0, ...Object.values(this.s.you.xp).map(levelOf)) }; return GOALS.filter((g) => !this.goalsDone.includes(g.id)).slice(0, n).map((g) => ({ ...g, k: clamp(g.n(ctx), 0, 1) })); }

  /* ---------- Utilidades ---------- */
  count(id, n) { this.tally[id] = (this.tally[id] || 0) + n; }
  coins(n) { const [one, many] = eraOf(this.s.era).coin; const v = Math.abs(n) < 10 ? Math.round(n * 10) / 10 : Math.round(n); return `${v.toLocaleString("pt-BR")} ${v === 1 ? one : many}`; }
  sfx(n) { this.audio.play(n); }
  say(e) { if (e) { this.toast(e); this.sfx("deny"); } this.ui.dirty = true; return !e; }
  sayOnce(e) { if (this.clock - (this.saidAt || -9) < 1.5) return; this.saidAt = this.clock; this.say(e); }
  toast(t) { this.ui?.toast(t); }
  floater(x, y, text, color, big) { this.floaters.push({ x, y, text, color, big, vy: -30, life: 1 }); if (this.floaters.length > 24) this.floaters.shift(); }
  burst(x, y, color, n) { for (let i = 0; i < n; i++) { const life = rand(0.3, 0.6); this.particles.push({ x, y, vx: rand(-60, 60), vy: rand(-90, -20), g: 260, life, max: life, color, size: rand(2, 4) }); } }
}
