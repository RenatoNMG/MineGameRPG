import { Audio } from "./core/Audio.js";
import { Pads } from "./core/Pads.js";
import { readSave, writeSave, clearSave } from "./core/Save.js";
import { World } from "./world/World.js";
import { generateValley } from "./world/valley.js";
import { Society } from "./sim/Society.js";
import { Seat } from "./play/Seat.js";

/* GAME — dono do mundo, do relógio e do save. O que é de cada jogador mora em play/Seat.js; as regras, em sim/ e city/. */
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
  dropSeats() { while (this.seats.length > 1) this.seats.pop().destroy(); Object.assign(this.one.input, { useKeys: true, pad: "any" }); this.layout(); }
  layout() { this.host.classList.toggle("split", this.seats.length > 1); for (const q of this.seats) q.renderer.resize(); }

  /** Fundo do título: uma aldeia que já anda sozinha. */
  attract() { this.s = this.make("fire"); this.s.found(); this.s.advance(26); }
  make(kind, on = () => {}) { return new Society(new World(generateValley()), { on }); }
  restore(data, on) { return Society.restore(new World(generateValley()), data.society, on); }

  start(resume, who = {}, kind = who.kind || "fire") {
    const data = resume ? readSave(kind) : null;
    const on = (type, d) => this.event(type, d);
    this.speedIndex = 1; this.kind = kind;
    this.mode = "loading";
    this.dropSeats();
    const { one } = this;
    if (data) {
      this.s = this.restore(data, on);
      one.tally = data.tally; one.goalsDone = data.goalsDone;
    } else {
      this.s = this.make(kind, on); this.s.found(who); one.tally = {}; one.goalsDone = [];
    }
    one.sit(this.s.youId);
    this.mode = "play";
    one.ui.begin();
    if (!data) one.ui.intro();
    this.save();
  }
  save() {
    if (this.mode !== "play") return false;
    this.s.youId = this.one.pid;
    return writeSave(this.kind, { society: this.s.serialize(), tally: this.one.tally, goalsDone: this.one.goalsDone });
  }
  erase(kind = this.kind) { clearSave(kind); }

  /* ---------- Quadro ---------- */
  paused() { return this.seats.length === 1 ? this.one.ui.blocking() : this.seats.some((q) => q.ui.stops()); }
  frame(dt) {
    this.clock += dt;
    const { s } = this;
    this.pads.poll();
    this.hoursPassed = 0;
    if (this.mode === "title") s.advance((dt * 1.5) / s.secondsPerHour);
    if (this.mode === "play" && !this.paused()) {
      const busy = this.seats.every((q) => q.busy);
      this.hoursPassed = (dt * (busy ? Math.max(24, this.speed) : this.speed)) / s.secondsPerHour;
      s.youId = this.one.pid;
      if (this.hoursPassed > 0) s.advance(this.hoursPassed);
      if ((this.saveTimer = (this.saveTimer ?? 45) - dt) <= 0) { this.saveTimer = 45; this.save(); }
    }
    for (const o of s.world.objects) if (o.shake > 0) o.shake -= dt;
    for (const q of [...this.seats]) q.as(() => q.frame(dt));
    this.audio.update(s.era, s.night > 0.5);
  }
  event(type, d) {
    if (this.mode !== "play") return;
    for (const q of this.seats) q.as(() => q.event(type, d));
    if (type === "era") this.save();
  }
}

// Atalhos para o primeiro jogador: usados por testes e pelo console.
for (const k of ["act", "ui", "input", "renderer", "camera", "focus", "tally", "goalsDone", "buildType", "builder", "swingT"]) Object.defineProperty(Game.prototype, k, { get() { return this.one[k]; }, set(v) { this.one[k] = v; } });
for (const k of ["pass", "toast", "coins", "action", "setBuild", "inherit", "nextGoals"]) Game.prototype[k] = function (...a) { return this.one.as(() => this.one[k](...a)); };
Game.prototype.leave = function () { this.mode = "title"; this.dropSeats(); this.one.ui.title(); };
