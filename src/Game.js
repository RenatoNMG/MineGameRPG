import { Audio } from "./core/Audio.js";
import { Pads } from "./core/Pads.js";
import { readSave, writeSave, clearSave } from "./core/Save.js";
import { World } from "./world/World.js";
import { generateWilds } from "./world/wilds.js";
import { createPerson } from "./sim/People.js";
import { startSite, finish } from "./sim/Growth.js";
import { Frontier } from "./frontier/Frontier.js";
import { romp } from "./frontier/wonders.js";
import { Seat } from "./play/Seat.js";

/* GAME — dono do mundo, do relógio e do save. O que é de cada jogador mora em play/Seat.js; as regras, em sim/, city/ e frontier/. */
export const SPEEDS = [0, 1, 3, 8];

export class Game {
  constructor(host) {
    this.host = host;
    this.mode = "title";
    this.clock = 0; this.speedIndex = 1; this.hoursPassed = 0;
    this.audio = new Audio();
    this.pads = new Pads();
    this.attract();
    this.seats = [];
    this.addSeat({ keys: true, pad: "any" });
    this.one.sit(this.s.youId);
    this.one.ui.title();
    window.addEventListener("pointerdown", () => this.audio.unlock());
    window.addEventListener("keydown", () => this.audio.unlock());
  }
  get one() { return this.seats[0]; }
  get speed() { return SPEEDS[this.speedIndex]; }
  setSpeed(i) { this.speedIndex = i; for (const q of this.seats) q.ui.dirty = true; }

  addSeat(o) {
    const root = document.getElementById("view").content.firstElementChild.cloneNode(true);
    root.dataset.seat = this.seats.length + 1;
    this.host.append(root);
    const seat = new Seat(this, root, { index: this.seats.length, ...o });
    this.seats.push(seat);
    this.layout();
    return seat;
  }
  dropSeats() { while (this.seats.length > 1) this.seats.pop().destroy(); this.padKey = null; Object.assign(this.one.input, { useKeys: true, pad: "any" }); this.layout(); }
  layout() { this.host.classList.toggle("split", this.seats.length > 1); for (const q of this.seats) q.renderer.resize(); }

  /** Fundo do título: uma pessoa, um fogo e a mata em volta. */
  attract() {
    this.s = this.make(); const { s } = this; s.found(); const { center: c } = s.world; s.quiet = true; const b = startSite(s, "campfire", c.c + 1, c.r, s.youId); b.need = {}; finish(s, b); s.quiet = false; b.fuel = 1e6; s.t = 18.2;
  }
  make(on = () => {}) { return new Frontier(new World(generateWilds()), { on }); }

  /** `two`: nome e aparência do segundo jogador, ou true para retomar o que está no save. */
  start(resume, who = {}, two = null) {
    const data = resume ? readSave() : null;
    const on = (type, d) => this.event(type, d);
    this.speedIndex = 1;
    this.mode = "loading";
    this.dropSeats();
    const { one } = this;
    if (data) {
      this.s = Frontier.restore(new World(generateWilds()), data.society, on); this.second = data.second || null; for (const p of this.s.people) if (p.you && p.id !== this.s.youId) p.away = true;
      one.tally = data.tally;
    } else {
      this.s = this.make(on); this.s.found(who); one.tally = {}; this.second = null;
    }
    one.sit(this.s.youId);
    this.mode = "play";
    one.ui.begin();
    if (!data) one.ui.intro();
    if (two) this.join(two);
    this.save();
  }
  /** Segundo jogador na mesma tela: personagem, câmera, dinheiro e metas próprios; o mundo é um só. */
  join(who = {}) {
    if (this.seats.length > 1 || this.mode !== "play") return null;
    const { s, one } = this; const old = this.second && s.person(this.second.pid); let p = old;
    if (!p) { p = createPerson(s, { you: true, name: who.name || "Mira", sex: who.sex || "f", age: 18, trait: "sociavel", dream: "comerciante", xp: {}, money: 0, inv: {}, cls: 0, adult: true, food: 75, rest: 80, hyg: 70, fun: 60, x: one.you.x + 40, y: one.you.y }); s.people.push(p); }
    delete p.away; const seat = this.addSeat({ keys: false, pad: null }); seat.tally = this.second?.tally || {}; seat.sit(p.id); seat.ui.begin(); this.layout(); this.assignPads(); seat.view(); one.view(); return seat;
  }
  part() { const q = this.seats[1]; if (!q) return; this.second = this.pack(q); if (q.you) q.you.away = true; q.busy = null; this.dropSeats(); this.one.view(); this.save(); }
  pack(q) { return { pid: q.pid, tally: q.tally }; }
  /** Dois controles: um para cada. Um só: fica com o jogador 2, e o 1 usa teclado e mouse. */
  assignPads() {
    if (this.seats.length < 2) return; const ids = this.pads.states.map((p) => p.index); const key = ids.join(); if (this.padKey === key) return; this.padKey = key;
    this.seats[0].input.pad = ids.length > 1 ? ids[0] : null; this.seats[1].input.pad = ids.length ? ids[ids.length > 1 ? 1 : 0] : null;
    this.seats[1].ui.padNotice(!ids.length);
  }
  save() {
    if (this.mode !== "play") return false;
    this.s.youId = this.one.pid;
    return writeSave({ society: this.s.serialize(), tally: this.one.tally, second: this.seats[1] ? this.pack(this.seats[1]) : this.second });
  }
  erase() { clearSave(); }

  /* ---------- Quadro ---------- */
  paused() { return this.seats.length === 1 ? this.one.ui.blocking() : this.seats.some((q) => q.ui.stops()); }
  frame(dt) {
    this.clock += dt;
    const { s } = this;
    this.pads.poll(); this.assignPads();
    this.hoursPassed = 0;
    if (this.mode === "title") s.advance((dt * 1.5) / s.secondsPerHour);
    if (this.mode === "play" && !this.paused()) {
      const busy = this.seats.every((q) => q.busy);
      this.hoursPassed = (dt * (busy ? Math.max(24, this.speed) : this.speed)) / s.secondsPerHour;
      s.youId = this.one.pid;
      if (this.hoursPassed > 0) s.advance(this.hoursPassed);
      if ((this.saveTimer = (this.saveTimer ?? 45) - dt) <= 0) { this.saveTimer = 45; this.save(); }
    }
    for (const { you } of this.seats) if (you) s.world.within(you.x - 1100, you.y - 1100, you.x + 1100, you.y + 1100, (o) => { if (o.shake > 0) o.shake -= dt; });
    if (this.mode === "play" && !this.paused()) romp(s, Math.min(dt, 0.1), this.clock);
    for (const q of [...this.seats]) q.as(() => q.frame(dt));
    this.audio.update(s.era, s.night > 0.5);
  }
  event(type, d) {
    if (this.mode !== "play") return;
    for (const q of this.seats) q.as(() => q.event(type, d));
  }
}

// Atalhos para o primeiro jogador: usados por testes e pelo console.
for (const k of ["act", "ui", "input", "renderer", "camera", "focus", "tally", "buildType", "builder", "swingT"]) Object.defineProperty(Game.prototype, k, { get() { return this.one[k]; }, set(v) { this.one[k] = v; } });
for (const k of ["pass", "toast", "coins", "action", "setBuild", "inherit"]) Game.prototype[k] = function (...a) { return this.one.as(() => this.one[k](...a)); };
Game.prototype.leave = function () { this.mode = "title"; this.dropSeats(); this.one.ui.title(); };
