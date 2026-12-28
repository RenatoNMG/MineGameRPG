import { Audio } from "./core/Audio.js";
import { Pads } from "./core/Pads.js";
import { readSave, writeSave, clearSave } from "./core/Save.js";
import { World } from "./world/World.js";
import { generateWilds } from "./world/wilds.js";
import { startSite, finish } from "./sim/Growth.js";
import { Frontier } from "./frontier/Frontier.js";
import { romp } from "./frontier/wonders.js";
import { Seat } from "./play/Seat.js";
import { Session } from "./net/Session.js";
import { Link } from "./net/Link.js";

/* GAME — dono do mundo, do relógio e do save. O que é de cada jogador mora em play/Seat.js; as regras, em sim/, city/ e frontier/; o jogo pela internet, em net/. */
export const SPEEDS = [0, 1, 3, 8];

export class Game {
  constructor(host) {
    this.host = host;
    this.mode = "title";
    this.clock = 0; this.speedIndex = 1; this.hoursPassed = 0;
    this.audio = new Audio();
    this.pads = new Pads();
    this.session = null; // Sessão aberta por quem joga aqui: os convidados entram nela.
    this.link = null; // Ligação com a sessão de outra pessoa: aqui só há uma cópia do mundo dela.
    this.friends = []; // Quem já jogou neste mundo: { key, pid, tally, name }.
    this.attract();
    this.seats = [];
    this.addSeat();
    this.one.sit(this.s.youId);
    this.one.ui.title();
    window.addEventListener("pointerdown", () => this.audio.unlock());
    window.addEventListener("keydown", () => this.audio.unlock());
  }
  get one() { return this.seats[0]; }
  get speed() { return SPEEDS[this.speedIndex]; }
  get online() { return !!(this.session || this.link); }
  setSpeed(i) { if (this.link) { this.one.toast("O tempo é de quem criou a sessão."); return; } this.speedIndex = i; for (const q of this.seats) q.ui.dirty = true; }

  addSeat(Kind = Seat) {
    const root = document.getElementById("view").content.firstElementChild.cloneNode(true);
    this.host.append(root); const seat = new Kind(this, root); this.seats.unshift(seat); seat.renderer.resize(); return seat;
  }
  /** Troca o jogador desta tela: quem entra na sessão de outro usa um lugar que manda pedidos em vez de agir. */
  swapSeat(Kind) { const old = this.seats.shift(); old?.destroy(); return this.addSeat(Kind); }

  /** Fundo do título: uma pessoa, um fogo e a mata em volta. */
  attract() {
    this.s = this.make(); const { s } = this; s.found(); const { center: c } = s.world; s.quiet = true; const b = startSite(s, "campfire", c.c + 1, c.r, s.youId); b.need = {}; finish(s, b); s.quiet = false; b.fuel = 1e6; s.t = 18.2;
  }
  make(on = () => {}) { return new Frontier(new World(generateWilds()), { on }); }

  start(resume, who = {}) {
    const data = resume ? readSave() : null;
    const on = (type, d) => this.event(type, d);
    this.unplug(); this.speedIndex = 1;
    this.mode = "loading";
    const { one } = this;
    if (data) {
      this.s = Frontier.restore(new World(generateWilds()), data.society, on); for (const p of this.s.people) if (p.you && p.id !== this.s.youId) p.away = true;
      one.tally = data.tally; this.friends = data.friends || []; this.invite = data.pass || null;
      // Nos jogos antigos havia um jogador 2 na mesma tela: o personagem espera por quem entrar com o mesmo nome.
      if (data.second) this.friends.push({ key: null, pid: data.second.pid, tally: data.second.tally, name: this.s.person(data.second.pid)?.name });
    } else {
      this.s = this.make(on); this.s.found(who); one.tally = {}; this.friends = []; this.invite = null;
    }
    one.sit(this.s.youId);
    this.mode = "play";
    one.ui.begin();
    if (!data) one.ui.intro();
    this.save();
  }
  save() {
    if (this.mode !== "play" || this.link) return false; // O mundo dos outros não se salva aqui.
    this.s.youId = this.one.pid; this.session?.note();
    return writeSave({ society: this.s.serialize(), tally: this.one.tally, friends: this.friends, pass: this.invite });
  }

  /* ---------- Jogo pela internet ---------- */
  /** Abre este mundo para convidados. O código é o mesmo enquanto a sessão não for encerrada de propósito. */
  open() { if (!this.session && this.mode === "play" && !this.link) this.session = new Session(this); return this.session; }
  /** Entra no mundo de outra pessoa. `tell(texto)` acompanha o andamento; a promessa falha com o motivo. */
  async enter(code, who, tell) { this.unplug(); const link = new Link(this); this.trying = link; try { await link.enter(code, who, tell); } finally { if (this.trying === link) this.trying = null; } }
  unplug() { this.session?.close(); this.session = null; this.trying?.close(); this.trying = null; const { link } = this; this.link = null; link?.close(); if (link && this.seats.length) { this.mode = "title"; this.attract(); this.swapSeat(Seat); this.one.sit(this.s.youId); } }
  erase() { clearSave(); }

  /* ---------- Quadro ---------- */
  /** Sozinho, abrir uma janela para o tempo. Com gente conectada o mundo não espera por ninguém. */
  paused() { return this.seats.length === 1 && !this.link && this.one.ui.blocking(); }
  frame(dt) {
    this.clock += dt;
    const { s } = this;
    this.pads.poll();
    this.hoursPassed = 0;
    if (this.mode === "title") s.advance((dt * 1.5) / s.secondsPerHour);
    if (this.link) this.link.frame(dt);
    else if (this.mode === "play" && !this.paused()) {
      const busy = this.seats.every((q) => q.busy);
      this.hoursPassed = (dt * (busy ? Math.max(24, this.speed) : this.speed)) / s.secondsPerHour;
      s.youId = this.one.pid;
      if (this.hoursPassed > 0) s.advance(this.hoursPassed);
      if ((this.saveTimer = (this.saveTimer ?? 45) - dt) <= 0) { this.saveTimer = 45; this.save(); }
    }
    for (const { you } of this.seats) if (you) s.world.within(you.x - 1100, you.y - 1100, you.x + 1100, you.y + 1100, (o) => { if (o.shake > 0) o.shake -= dt; });
    if (this.mode === "play" && !this.link && !this.paused()) romp(s, Math.min(dt, 0.1), this.clock);
    for (const q of [...this.seats]) q.as(() => q.frame(dt));
    this.session?.frame(dt);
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
Game.prototype.leave = function () { this.unplug(); this.mode = "title"; this.one.ui.title(); };
