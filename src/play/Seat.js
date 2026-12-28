import { TILE, clamp, rand, swings } from "../core/util.js";
import { Input } from "../core/Input.js";
import { T } from "../world/tiles.js";
import { body, remove, ADULT } from "../sim/People.js";
import { Camera } from "../rendering/Camera.js";
import { makeRenderer } from "../render3d/make.js";
import { FrontierActions, defOf } from "./FrontierActions.js";
import { reckon } from "../frontier/wonders.js";
import { scout } from "../frontier/explore.js";
import { put } from "../sim/bag.js";
import { pet, greet } from "./folkActions.js";
import { COMMANDS } from "../ui/commands.js";
import { ITEMS } from "../data/items.js";
import { PROFESSIONS } from "../data/professions.js";
import { UI } from "../ui/UI.js";

/*
 * LUGAR À MESA — tudo o que é de UM jogador: personagem, câmera, tela, controles, interface e obra em curso.
 * O mundo é um só e mora em Game. Cada convidado da sessão tem um lugar sem tela em quem criou o jogo (net/Session.js)
 * e um lugar que só manda pedidos no próprio aparelho (net/Link.js). O que muda o mundo passa por `order`.
 */
export const RUN = 1.55;
/** Tudo o que um jogador pede ao mundo. Devolve texto quando é recusado. */
export const ORDERS = {
  eat: (g) => g.act.askEat(), stop: (g) => { g.stopBusy(); }, pet: (g) => pet(g), place: (g, type, c, r) => g.act.place(type, c, r),
  talk: (g, id) => { const p = g.s.person(id); if (!p) return; if (g.s.folk.includes(p)) greet(g, p); else g.act.talk(p); }, trader: (g) => { g.act.haggleTalk(); },
  heir: (g, id) => { const p = g.s.person(id); if (p) g.inherit(p); }, do: (g, d, ui) => COMMANDS[d.do](g, d, ui)
};

export class Seat {
  constructor(game, root) {
    this.game = game; this.root = root; this.pid = null;
    this.particles = []; this.floaters = [];
    this.tally = {};
    this.swingT = 0; this.focus = null; this.buildType = null; this.ghost = { c: 0, r: 0, ok: false };
    this.busy = null; this.clock = 0;
    this.camera = new Camera();
    this.equip(root);
    this.act = new FrontierActions(this);
  }
  /** Tela, controles e interface. */
  equip(root) {
    const canvas = root.querySelector("canvas.world");
    this.renderer = makeRenderer(canvas, root);
    this.input = new Input(canvas, (a, v) => this.as(() => this.action(a, v))  );
    this.ui = new UI(this);
    this.input.onDevice = () => this.ui.deviceChanged();
  }
  destroy() { this.input.destroy(); this.renderer.destroy(); this.root.remove(); }

  get s() { return this.game.s; }
  get you() { return this.s.person(this.pid); }
  get mode() { return this.game.mode; }
  get audio() { return this.game.audio; }
  get speed() { return this.game.speed; }
  /** Durante `f`, "você" é o personagem deste lugar. */
  as(f) { const { s } = this; const old = s?.youId; if (s && this.pid) s.youId = this.pid; try { return f(); } finally { if (s && s === this.s && old != null && s.person(old)) s.youId = old; } }

  /** Assume um personagem que já está na sociedade. */
  sit(id) {
    this.pid = id; this.act = new FrontierActions(this);
    const you = this.you; Object.assign(you, this.s.world.freeSpot(you.x, you.y)); you.hw = 9; you.hh = 6;
    this.camera.goal = null; this.camera.pitch = 0.3; this.camera.yaw = { down: 0, left: -Math.PI / 2, right: Math.PI / 2 }[you.dir] ?? Math.PI; // A câmera começa às costas.
    this.particles = []; this.floaters = []; this.buildType = null; this.busy = null; this.builder = null; this.ui.tools(null);
    this.view();
  }
  view() { this.renderer.setWorld(this.s); const { w, h } = this.renderer.size; this.camera.w = w; this.camera.h = h; if (this.you) this.camera.follow(this.you, this.s.world, 9); this.renderer.cut?.(this); }
  /** Câmera atrás do personagem. Para construir, e no desenho plano, vale a vista de cima. */
  get chase() { return this.mode === "play" && !!this.renderer.is3d && this.camera.behind && !this.builder && !this.buildType; }
  /** Direção que é "para a frente" nos comandos. */
  get heading() { return this.chase ? this.camera.yaw : Math.PI; }

  /* ---------- Quadro ---------- */
  frame(dt) {
    this.clock += dt;
    const { s } = this; const { you } = this;
    this.input.building = !!this.buildType || !!this.builder;
    this.input.poll(this.game.pads, this.ui.blocking() ? this.ui.nav : null);
    if (this.mode === "play" && you && !this.game.paused() && !(this.ui.blocking() && !this.busy)) this.play(dt);
    for (const list of [this.particles, this.floaters]) for (let i = list.length - 1; i >= 0; i--) { const q = list[i]; q.life -= dt; q.x += (q.vx || 0) * dt; q.y += (q.vy || 0) * dt; if (q.g) q.vy += q.g * dt; if (q.life <= 0) list.splice(i, 1); }
    this.input.orbit = this.chase; const look = this.mode === "play" && !this.ui.blocking() ? this.input.look() : null; const turn = look && this.chase; if (turn && (look.x || look.y)) this.camera.turn(look.x * 2.7 * dt, look.y * 1.6 * dt);
    if (you) this.camera.follow(this.builder?.target || you, s.world, dt, turn ? null : look);
    this.renderer.draw(this);
    this.ui.update(dt);
  }

  play(dt) {
    const { s, you } = this;
    const hours = this.game.hoursPassed;
    if (this.busy) { this.keepBusy(hours); return; }
    this.live(hours);
    // Uma obra concluída ou árvore que rebrotou pode ocupar o lugar onde o jogador estava.
    if (s.world.blocked(you.x, you.y, you.hw, you.hh)) Object.assign(you, s.world.freeSpot(you.x, you.y));
    if (this.builder) { this.builder.play(dt); return; }
    this.discover(); this.reckon(dt);
    const a = this.steer(this.input.axis());
    this.walk(a, dt);
    this.swingT = Math.max(0, this.swingT - dt);
    this.focus = this.act.focus();
    if (this.buildType) { this.aim(); if (this.buildType === "road" && this.input.held && this.ghost.ok && `${this.ghost.c}:${this.ghost.r}` !== this.paved) this.pave(); }
    else if (this.input.held && this.swingT <= 0 && this.focus?.node) this.gather(this.focus);
  }
  /** O corpo com o passar das horas. */
  live(hours) { if (hours > 0) body(this.s, this.you, hours, false); this.checkBody(); }
  /** Metas e feitos, conferidos duas vezes por segundo. */
  reckon(dt) { if ((this.reckonT = (this.reckonT || 0) - dt) <= 0) { this.reckonT = 0.4; reckon(this.s, this.you); } }
  walk(a, dt) {
    const { s, you } = this; this.moving = !!(a.x || a.y);
    this.running = this.moving && this.input.running && you.rest > 5;
    if (this.moving && this.swingT < 0.2) {
      const road = s.world.tile(Math.floor(you.x / TILE), Math.floor(you.y / TILE));
      const v = 158 * (road === T.ROAD ? 1.3 : road === T.PATH ? 1.15 : 1) * (you.rest < 8 ? 0.65 : 1) * (this.running ? RUN : 1) * this.act.pace(road);
      s.world.move(you, a.x * v * dt, a.y * v * dt);
      if (this.running && !this.act.driving) you.rest = Math.max(0, you.rest - 0.28 * dt); // Correr cansa: uns 10 pontos a cada 36 segundos.
      you.dir = Math.abs(a.x) > Math.abs(a.y) ? (a.x < 0 ? "left" : "right") : a.y < 0 ? "up" : "down";
      if (this.chase) this.camera.trail(Math.atan2(a.x, a.y), dt);
    }
  }

  /** Do comando para o mundo: frente é para onde a câmera olha. */
  steer(a) { if (!a.x && !a.y) return a; const y = this.heading; const s = Math.sin(y); const c = Math.cos(y); return { x: -c * a.x - s * a.y, y: s * a.x - c * a.y }; }

  checkBody() {
    const { s, you } = this;
    if (you.food < 18 && s.t > (you.autoEat || 0)) { you.autoEat = s.t + 1; this.act.eat() || this.toast("Você comeu o que tinha na mochila."); }
    if (you.health > 0) return;
    // Cair não encerra o jogo, mas custa: horas perdidas, parte da carga e do dinheiro.
    const alone = s.people.length < 2; const fee = you.money * 0.25; you.money -= fee; if (fee) s.finance("Perdido ao desabar", -fee); s.market.cash += fee; const lost = [];
    for (const [id, q] of Object.entries(you.inv)) if (!ITEMS[id].tool && ITEMS[id].cat !== "equip" && q > 0.5) { put(you.inv, id, -q * 0.3); lost.push(id); }
    const why = you.food <= 0 ? "de fome" : you.sick ? "doente" : "de frio"; Object.assign(you, { health: 45, food: Math.max(you.food, 40), sick: 0, rest: 50 });
    this.pass(12, () => { Object.assign(you, { health: Math.max(40, you.health), food: Math.max(30, you.food) }); if (s.hearth || you.home != null) Object.assign(you, s.world.freeSpot(...s.shelterSpot())); this.ui.message("Você desabou " + why, `${alone ? "Ninguém viu. Meio dia depois você acordou, tremendo, com frutas que nem lembra de ter comido." : "Encontraram você caído e o trouxeram para perto do fogo."} ${lost.length || fee > 0.5 ? `Pelo caminho se perderam parte da carga${fee > 0.5 ? ` e ${this.coins(fee)}` : ""}.` : ""}`); }, null, true);
  }

  /**
   * Passa horas de uma vez. Sozinho, a tela escurece e o tempo corre. Com convidados o mundo não pode pular:
   * o personagem fica ocupado e o relógio só acelera quando todos estão ocupados.
   * `each(h)` roda a cada meia hora e pode interromper devolvendo false.
   */
  pass(hours, done, each = null, asleep = false, text = asleep ? "Dormindo" : "Ocupado") {
    if (this.game.seats.length > 1) { this.ui.closePanels(); this.busy = { left: hours, all: hours, done, each, asleep, text, acc: 0 }; this.you.asleep = asleep; return; }
    const { s } = this;
    this.ui.fade(() => this.as(() => {
      let left = hours;
      while (left > 0.001) {
        const h = Math.min(0.5, left);
        s.advance(h);
        const { you } = this;
        body(s, you, h, asleep);
        if (you.food < 22) this.act.eat();
        if (each && each(h) === false) break;
        left -= h;
      }
      done?.();
      this.ui.dirty = true;
    }));
  }
  keepBusy(h) {
    const b = this.busy; const { you, s } = this;
    body(s, you, h, b.asleep); if (you.food < 22) this.act.eat();
    b.left -= h; b.acc += h;
    let stop = b.left <= 0;
    if (b.acc >= 0.5 || stop) { const q = b.acc; b.acc = 0; if (b.each && b.each(q) === false) stop = true; }
    const a = this.input.axis(); if (Math.hypot(a.x, a.y) > 0.8 && (b.push = (b.push || 0) + 1) > 40) stop = true;
    if (stop) this.stopBusy();
  }
  stopBusy() { if (!this.busy) return; const b = this.busy; this.busy = null; this.you.asleep = false; b?.done?.(); this.ui.dirty = true; }

  /* ---------- Intenções ---------- */
  action(name, value) {
    const { game, you } = this;
    if (name === "mute") { this.toast(game.audio.toggle() ? "Som desligado." : "Som ligado."); return; }
    if (game.mode !== "play") return;
    if (this.builder && this.builder.action(name, value)) return;
    if (name === "escape") { if (this.buildType) this.setBuild(null); else if (this.busy) this.order("stop"); else this.ui.escape(); return; }
    if (name === "escape-soft") { if (this.busy) this.order("stop"); return; }
    if (this.builder) return;
    if (name === "panel") { this.setBuild(null); this.ui.toggle(value); return; }
    if (this.ui.blocking() || this.busy) return;
    if (name === "speed") game.setSpeed(value);
    if (name === "faster") game.setSpeed(clamp(game.speedIndex + value, 0, 3));
    if (name === "turn") { if (this.chase) this.camera.turn(value[0] * 0.0052, value[1] * 0.0042); return; }
    if (name === "view") { this.flipView(); return; }
    if (name === "run") { this.input.lockRun = !this.input.lockRun; this.ui.dirty = true; return; }
    if (name === "zoom") this.renderer.zoomBy(value);
    if (name === "zoom-cycle") this.renderer.zoomBy(this.renderer.userZoom >= 1.5 ? -0.75 : 0.25);
    if (name === "eat") this.order("eat");
    if (name === "tap" && this.buildType) { this.aim(); return; }
    if (name === "rotate") { if (this.chase) this.camera.goal = { down: 0, up: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }[you.dir]; return; }
    if (name === "act" || name === "interact") {
      if (this.buildType === "road") { this.aim(); this.pave(); return; } if (this.buildType) { this.aim(); this.order("place", [this.buildType, this.ghost.c, this.ghost.r], (e) => { if (e) this.say(e); else this.setBuild(null); }); return; }
      const f = this.focus;
      if (!f) return;
      if (f.node) { if (this.swingT <= 0) this.gather(f); } else if (f.person) this.ui.person(f.person); else if (f.building) this.ui.building(f.building); else if (f.pet) this.order("pet"); else if (f.use) this.say(f.use());
    }
  }
  flipView() { if (!this.renderer.is3d) { this.toast("A câmera de trás precisa do desenho em 3D."); return; } this.camera.flip(); this.toast(this.camera.behind ? "Câmera atrás de você." : "Câmera de cima."); }
  pave() { this.paved = `${this.ghost.c}:${this.ghost.r}`; this.order("place", ["road", this.ghost.c, this.ghost.r], (e) => { if (e) this.sayOnce(e); }); this.input.rumble(0.2, 50); }
  /** Abre a neblina e reconhece lugares conforme o jogador anda. */
  discover() {
    const q = scout(this.s, this.you); if (!q) return; if (q.place) { this.sfx("quest"); this.toast(`Você encontrou: ${q.place.name}.`); } else if (q.region) this.toast(q.region); this.ui.dirty = true;
  }
  gather(f) { if (f.locked) { this.sayOnce(f.label); return; } const e = this.act.swing(f.node); if (e) { this.input.held = false; this.say(e); } else { swings.set(this.you, { icon: this.swingIcon, until: performance.now() + 340 }); this.game.session?.swung(this.pid, this.swingIcon); this.input.rumble(0.2, 60); } }
  /** Um pedido que muda o mundo. Aqui ele acontece na hora; na sessão de outra pessoa, viaja até ela. */
  order(name, args = [], then = (e) => this.say(e)) { then(ORDERS[name](this, ...args)); }
  setBuild(type) { this.buildType = type; if (type && this.input.device === "touch") this.input.pointer.active = false; if (type) { this.ui.closePanels(); this.toast(this.input.device === "touch" ? `${defOf(type).name}: ande ou toque no lugar e depois em Colocar.` : `${defOf(type).name}: escolha o lugar e confirme com ${this.input.label("act")}${this.input.device === "keys" ? " ou clique" : ""}. ${this.input.label("back")} cancela.`); } this.ui.dirty = true; }
  aim() {
    const d = defOf(this.buildType); const { you } = this; const m = this.input.pointer;
    let c; let r;
    if (m.active) { const q = this.renderer.pick(m.x, m.y, this.camera); c = Math.floor(q.x / TILE - d.w / 2 + 0.5); r = Math.floor(q.y / TILE - d.h / 2 + 0.5); } else { const f = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[you.dir]; c = Math.floor(you.x / TILE + f[0] * (d.w / 2 + 1) - d.w / 2 + 0.5); r = Math.floor(you.y / TILE + f[1] * (d.h / 2 + 1.5) - d.h / 2 + 0.5); }
    this.ghost = { c, r, ok: this.act.canPlace(this.buildType, c, r) };
  }

  /* ---------- Acontecimentos da sociedade ---------- */
  event(type, d) {
    const { s, pid } = this;
    if (type === "log") { if (["idea", "tech", "gov", "bad", "trade", "folk", "find"].includes(d.kind) || (d.kind === "build" && d.text.includes("(sua)"))) this.toast(d.text); this.ui.dirty = true; }
    if (type === "met") { this.sfx("level"); this.ui.dirty = true; } if (type === "visit") this.sfx("quest");
    if (type === "goal" && d.p.id === pid) { this.sfx("coin"); this.ui.reward(d.g); } if (type === "feat" && d.p.id === pid) this.sfx("level");
    if (type === "star") { this.star = { x: d.x, y: d.y, at: this.clock }; this.sfx("fall"); this.mapOld = true; } if (type === "bark" && Math.hypot(d.q.x - this.you.x, d.q.y - this.you.y) < 500) this.sfx("bark"); if (type === "happening" || type === "feast") this.sfx("quest"); if (type === "stage" && d.c.met) this.sfx("era");
    if (type === "note" && d.p.id === pid) this.toast(d.text);
    if (type === "level" && d.p.id === pid) { this.sfx("level"); this.toast(`${PROFESSIONS[d.prof].name} nível ${d.level}. ${PROFESSIONS[d.prof].perk}`); }
    if (type === "built") { this.mapOld = true; this.sfx("build"); const { b } = d; if (b.owner === pid && b.beds && !b.use && this.you.home == null) { this.you.home = b.id; this.toast("Esta agora é a sua casa."); } }
    if (type === "idea" || type === "guest" || type === "trader") { this.sfx("quest"); if (type === "guest") this.toast(`${d.p.name} chegou, atraído pela fumaça. Fale antes que siga viagem.`); }
    if (type === "birth" && d.p.parents.includes(pid)) this.ui.message("Nasceu " + d.p.name, "Sua família cresceu. Um dia, esta criança pode continuar a sua história.");
    if (type === "sick" && d.p.id === pid) this.toast("Você adoeceu. Remédio e comida ajudam.");
    if (type === "bankrupt" && d.p.id === pid) this.ui.message(`${d.name} faliu`, "A empresa passou seis dias sem honrar as contas. O estoque foi vendido, a equipe saiu e o imóvel ficou vago. O que você aprendeu continua com você.");
    if (type === "class" && d.p.id === pid) this.sfx(d.up ? "level" : "deny");
    if (type === "site") this.mapOld = true;
    if (type === "caravanBack") this.sfx("coin");
    if (type === "youDied" && d.p.id === pid) this.succession();
    if (type === "day") this.ui.dirty = true;
  }

  /** A velhice não encerra o jogo: alguém da família ou da comunidade continua a história. */
  heirs() {
    const { s, you } = this;
    const kids = s.people.filter((p) => !p.you && p.parents.includes(you.id) && p.age >= 8).sort((a, b) => b.age - a.age);
    const friends = s.people.filter((p) => !p.you && p.age >= ADULT && p.age < 40 && !kids.includes(p)).sort((a, b) => (b.rel[you.id] || 0) - (a.rel[you.id] || 0));
    return [...kids, ...friends].slice(0, 3);
  }
  succession() { if (this.ui.heir) return; this.ui.succession(this.heirs()); }
  inherit(p) {
    const { s } = this; const old = this.you;
    const kin = p.parents.includes(old.id);
    const tax = kin ? 0.05 : 0.2;
    s.log(`${old.name} morreu aos ${Math.floor(old.age)} anos. ${p.name} segue seus passos.`, "family");
    s.gov.collect(old.money * tax); p.money += old.money * (1 - tax); old.money = 0;
    for (const [id, q] of Object.entries(old.inv)) p.inv[id] = (p.inv[id] || 0) + q;
    for (const b of s.buildings) { if (b.owner === old.id) b.owner = p.id; if (b.tenant === old.id) b.tenant = p.id; if (b.site?.payer === old.id) b.site.payer = p.id; } for (const q of s.people) if (q.boss === old.id) q.boss = p.id; if (s.founder === old.id) s.founder = p.id;
    for (const [k, v] of Object.entries(old.xp)) p.xp[k] = Math.max(p.xp[k] || 0, v * (kin ? 0.5 : 0.35));
    p.rep += old.rep * 0.5;
    const ruled = s.gov.leader === old.id;
    if (p.job) { const b = s.building(p.job.b); if (b?.workers.includes(p.id)) b.workers.splice(b.workers.indexOf(p.id), 1); }
    Object.assign(p, { you: true, bank: old.bank, ledger: old.ledger, ledgerToday: old.ledgerToday, job: null, boss: null, deal: null, task: null, guest: null, path: null, asleep: false, mode: "", hw: 9, hh: 6, guardian: null, age: Math.max(16, p.age), health: 100, food: Math.max(60, p.food) });
    this.pid = p.id; s.youId = p.id;
    remove(s, old);
    if (ruled) s.gov.leader = p.id;
    if (p.home == null) p.home = old.home;
    Object.assign(p, s.world.freeSpot(p.x, p.y));
    this.save();
  }

  /* ---------- Utilidades ---------- */
  save() { return this.game.save(); }
  count(id, n) { this.tally[id] = (this.tally[id] || 0) + n; }
  coins(n) { const v = Math.abs(n) < 10 ? Math.round(n * 10) / 10 : Math.round(n); return `${v.toLocaleString("pt-BR")} ${v === 1 ? "moeda" : "moedas"}`; }
  sfx(n) { this.game.audio.play(n); }
  say(e) { if (typeof e === "string" && e) { this.toast(e); this.sfx("deny"); this.input.rumble(0.5, 90); } this.ui.dirty = true; return !e; }
  sayOnce(e) { if (this.clock - (this.saidAt || -9) < 1.5) return; this.saidAt = this.clock; this.say(e); }
  toast(t) { this.ui?.toast(t); }
  floater(x, y, text, color, big) { this.floaters.push({ x, y, text, color, big, vy: -30, life: 1 }); if (this.floaters.length > 24) this.floaters.shift(); }
  burst(x, y, color, n) { for (let i = 0; i < n; i++) { const life = rand(0.3, 0.6); this.particles.push({ x, y, vx: rand(-60, 60), vy: rand(-90, -20), g: 260, life, max: life, color, size: rand(2, 4) }); } }
}
