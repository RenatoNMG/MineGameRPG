import { createPerson } from "../sim/People.js";
import { Camera } from "../rendering/Camera.js";
import { Seat, ORDERS } from "../play/Seat.js";
import { Builder } from "../play/Builder.js";
import { COMMANDS } from "../ui/commands.js";
import { clamp, swings } from "../core/util.js";
import { listen, newCode, newKey } from "./Wire.js";
import { Mirror } from "./Mirror.js";

/*
 * SESSÃO — quem cria o jogo roda o mundo inteiro. Cada convidado tem aqui um lugar sem tela: os pedidos dele chegam pela rede,
 * passam pelas mesmas regras de quem joga aqui, e o que a tela dele deve mostrar volta como mensagem.
 */
export const PROTOCOL = 1; export const MAX = 4;
export const DIRS = ["down", "up", "left", "right"];
/** Janelas e filtros são assunto do aparelho de cada um: estes comandos nem viajam. */
export const HERE = new Set(["clan", "open", "pick", "ware", "cat", "sort", "table", "set", "haul-set", "machine", "design", "tool-tab", "tool-pick", "tool-turn", "tool-close", "firm", "firm-pick", "estate", "place", "manage", "person", "place-sel", "load"]);
const RULER = new Set(["tax", "aid", "focus", "mint"]);
/** O que os botões da cidade podem pedir. Qualquer outro nome é recusado. */
const CITY = new Set("apply askRent buyPlace capital contract deliver dine endLease fix gig giveMoney help lease leaveHome mark openFirm order parcel price recipe rename rentBed resign restock sellNow shelve shopAt slots stash supply take toggle treat turn wage work".split(" "));
const plain = (v) => /^[\p{L}\d_:., -]{0,60}$/u.test(v);
const nameOf = (t) => String(t || "").replace(/[^\p{L}\p{N} '-]/gu, "").trim().slice(0, 14) || "Visitante";
const bag = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => /^\w{1,30}$/.test(k) && Number.isFinite(+v)).slice(0, 60).map(([k, v]) => [k, clamp(+v, 0, 1e5)]));

/** Interface de quem está longe: cada chamada vira uma mensagem. O que não faz sentido lá é ignorado. */
function farUI(seat) {
  const tell = (name, ...a) => seat.tell("ui", name, a); const id = (name) => (o) => tell(name, o?.id ?? null); const none = () => {};
  return { place: null, cargo: {}, order: {}, dirty: false, heir: null,
    closePanels: () => tell("closePanels"), message: (t, x) => tell("message", t, x), open: (t) => tell("open", t), trader: () => tell("trader"), reward: (q) => tell("reward", { prize: q.prize }), site: (q) => tell("site", q),
    found: id("found"), building: id("building"), person: id("person"), furniture: id("furniture"), clan: id("clan"), explored: (p, stage, finds, hurt) => tell("explored", p.id, p.stages.indexOf(stage), finds, hurt),
    succession(list) { this.heir = list.map((p) => p.id); tell("succession", this.heir); }, set firm(v) { tell("firm", v); }, toast: (t) => seat.toast(t), tools: none, update: none, render: none, begin: none, resume: none, fade: (work) => work(), blocking: () => false, sure: () => true, $: () => ({ value: seat.typed || "" }) };
}

export class FarSeat extends Seat {
  constructor(game, link) { super(game, null); this.wire = link; this.box = []; this.warp = 0; this.goal = null; this.swings = 0; }
  equip() {
    const map = () => this.tell("map"); const none = () => {}; this.box = []; this.renderer = { is3d: false, size: { w: 960, h: 540 }, refreshMinimap: map, setWorld: map, resize: none, destroy: none };
    this.input = { held: false, device: "keys", pointer: { active: false }, axis: () => ({ x: 0, y: 0 }), look: none, rumble: none, reset: none, destroy: none, poll: none, label: () => "Esc" }; this.camera = new Camera(); this.ui = farUI(this);
  }
  destroy() {}
  tell(...m) { this.box?.push(m); if (this.box?.length > 400) this.box.shift(); }
  sfx(n) { this.tell("sfx", n); }
  toast(t) { this.tell("toast", t); }
  floater(x, y, text, color, big) { this.tell("floater", [x, y, text, color, big]); }
  burst(x, y, color, n) { this.tell("burst", [x, y, color, n]); }
  event(type, d) { super.event(type, d); if (type === "star" && this.star) this.tell("star", [d.x, d.y]); if (this.mapOld) { this.mapOld = false; this.tell("map"); } }

  /** O corpo do convidado: a posição vem dele, o resto da vida acontece aqui. */
  frame(dt) {
    const { you, s } = this; if (!you) return; this.clock += dt; this.swingT = Math.max(0, this.swingT - dt); const g = this.goal;
    if (this.stood && (you.x !== this.stood[0] || you.y !== this.stood[1])) this.move(); // Alguma regra o mudou de lugar.
    if (g && !this.busy) { const far = Math.hypot(g.x - you.x, g.y - you.y); const k = far > 220 ? 1 : 1 - Math.exp(-16 * dt); you.x += (g.x - you.x) * k; you.y += (g.y - you.y) * k; you.moving = g.moving; } else you.moving = false;
    this.stood = [you.x, you.y]; if (this.ui.heir || this.game.speed === 0) return;
    const hours = this.game.hoursPassed; if (g?.running && g.moving && !this.busy) you.rest = Math.max(0, you.rest - 0.28 * dt);
    if (this.busy) this.keepBusy(hours); else { this.live(hours); this.discover(); this.reckon(dt); }
    if (you.x !== this.stood[0] || you.y !== this.stood[1]) this.move();
  }
  move() { const { you } = this; this.warp++; this.goal = null; this.stood = [you.x, you.y]; this.tell("at", you.x, you.y, this.warp); }
}

export class Session {
  constructor(game) {
    this.game = game; const old = game.invite; this.max = MAX; this.far = []; this.fastT = 0; this.slowT = 0; this.beat = 0; this.state = "Abrindo a sessão…"; this.ready = false; this.start(old || { code: newCode(), key: newKey() });
  }
  start(pass) {
    this.game.invite = pass; this.code = pass.code; this.door = listen(pass.code, pass.key, { peer: (ch) => this.arrive(ch), state: (text, ready, taken) => { if (taken) { this.door.close(); this.start({ code: newCode(), key: newKey() }); return; } this.state = text; this.ready = ready; this.changed(); } });
  }
  key() { return `${this.code}:${this.state}:${this.far.length}`; }
  changed() { this.game.one.ui.netChanged(); }
  guests() { return this.far.map((q) => ({ id: q.pid, name: q.you?.name || "" })); }
  close() { for (const q of [...this.far]) { q.wire.send(["bye", "Quem criou a sessão encerrou o jogo."]); this.leave(q, true); } this.door.close(); }
  kick(id) { const q = this.far.find((x) => x.pid === id); if (!q) return; q.wire.send(["bye", "Você foi tirado da sessão."]); this.leave(q); }

  /* ---------- Chegada e saída ---------- */
  arrive(ch) {
    let seat = null; ch.onmessage = (m) => { if (!Array.isArray(m)) return; try { if (seat) this.hear(seat, m); else if (m[0] === "hello") seat = this.welcome(ch, m[1] || {}); } catch (e) { console.warn("Pedido recusado:", e.message); } }; ch.onclose = () => { if (seat) this.leave(seat); }; setTimeout(() => { if (!seat) ch.close(); }, 15000);
  }
  welcome(ch, q) {
    const no = (t) => { ch.send(["bye", t]); setTimeout(() => ch.close(), 500); return null; }; const { game } = this; const { s } = game; if (game.mode !== "play") return no("O jogo ainda não começou.");
    if (q.v !== PROTOCOL || q.native !== s.world.native) return no("As versões do jogo são diferentes. Recarregue a página nos dois aparelhos."); if (this.far.length + 1 >= MAX) return no(`A sessão está cheia: são até ${MAX} jogadores.`);
    const key = String(q.key || "").slice(0, 40); if (key.length < 10) return no("Pedido inválido."); const twin = this.far.find((x) => x.friend.key === key); if (twin) { twin.wire.send(["bye", "Você entrou por outra janela."]); this.leave(twin); }
    const name = nameOf(q.name); const alive = (f) => f && s.people.some((p) => p.id === f.pid && p.you); let f = game.friends.find((x) => x.key === key && alive(x)) || game.friends.find((x) => !x.key && alive(x) && x.name?.toLowerCase() === name.toLowerCase()); let p = f && s.person(f.pid); const { one } = game; const back = !!p;
    if (!p) { const sex = q.sex === "m" ? "m" : "f"; p = createPerson(s, { you: true, name, sex, family: "de Eldor", age: 18, trait: "sociavel", dream: "comerciante", xp: {}, money: 0, inv: {}, cls: 0, adult: true, food: 75, rest: 80, hyg: 70, fun: 60, x: one.you.x + 40, y: one.you.y, look: { hair: ["#59402f", "#2e2420", "#a8713a", "#7a3b26"][s.nextId % 4], skin: ["#e0b184", "#c98f64", "#8d5a3c", "#f0c9a0"][s.nextId % 4], cloth: 7 + (s.nextId % 40), long: sex === "f" } }); s.people.push(p); f = { key, pid: p.id, tally: {}, name }; game.friends = [...game.friends.filter((x) => x.key !== key), f]; }
    f.key = key; p.away = false; delete p.away; p.asleep = false; const seat = new FarSeat(game, ch); seat.friend = f; seat.tally = f.tally || {}; f.tally = seat.tally; seat.as(() => seat.sit(p.id)); seat.box = []; seat.stood = [p.x, p.y]; seat.sent = new Map();
    // Quem já está recebe o que falta antes, para todos partirem do mesmo ponto.
    if (this.mirror) this.flush(true); else this.mirror = new Mirror(s); const all = new Mirror(s); const docs = all.collect(true); if (!this.far.length) this.mirror = all;
    ch.send(["welcome", { pid: p.id, owner: one.you.name, back, save: s.serialize(), docs, at: [p.x, p.y], speed: game.speedIndex }]); this.far.push(seat); game.seats.push(seat);
    one.toast(`${p.name} ${back ? "voltou" : "entrou na sessão"}.`); one.sfx("quest"); for (const o of this.far) if (o !== seat) o.toast(`${p.name} ${back ? "voltou" : "entrou na sessão"}.`); game.save(); this.changed(); return seat;
  }
  leave(seat, quiet = false) {
    const { game } = this; if (!this.far.includes(seat)) return; this.far.splice(this.far.indexOf(seat), 1); game.seats.splice(game.seats.indexOf(seat), 1); const p = seat.you; seat.busy = null; if (seat.builder) seat.as(() => seat.builder.close()); if (p) { p.away = true; p.asleep = false; p.moving = false; } this.note(); seat.wire.onclose = null; setTimeout(() => seat.wire.close(), 300);
    if (!this.far.length) this.mirror = null; if (quiet) return; if (p) { game.one.toast(`${p.name} saiu da sessão.`); for (const q of this.far) q.toast(`${p.name} saiu da sessão.`); } game.save(); this.changed();
  }
  /** Quem herda outro personagem continua sendo o mesmo convidado. */
  note() { for (const q of this.far) { q.friend.pid = q.pid; q.friend.name = q.you?.name; } }
  swung(pid, icon, but = null) { for (const q of this.far) if (q !== but) q.tell("swing", pid, icon); }

  /* ---------- Pedidos ---------- */
  hear(seat, m) {
    const [kind, ...a] = m; const { you } = seat; if (!you) return;
    if (kind === "me") { const [x, y, dir, moving, running, warp] = a; if (warp !== seat.warp || !Number.isFinite(x) || !Number.isFinite(y)) return; const { world: w } = this.game.s; seat.goal = { x: clamp(x, 10, w.width - 10), y: clamp(y, 10, w.height - 10), moving: !!moving, running: !!running }; you.dir = DIRS[dir] || "down"; return; }
    if (kind === "ask") { const [n, name, args] = a; let err = "Isso não deu certo."; let more = null; try { [err, more] = seat.as(() => this.obey(seat, name, Array.isArray(args) ? args : [])); } catch (e) { console.warn("Pedido recusado:", name, e.message); } seat.box.push(["re", n, typeof err === "string" ? err : null, more ?? null]); seat.rush = true; }
  }
  obey(seat, name, a) {
    const { s } = seat; const num = (v) => (Number.isFinite(+v) ? +v : 0); const idle = !seat.busy && !seat.ui.heir;
    if (name === "stop") return [ORDERS.stop(seat)]; if (name === "heir") { if (!seat.ui.heir?.includes(+a[0])) return ["Escolha alguém da lista."]; seat.ui.heir = null; ORDERS.heir(seat, +a[0]); seat.goal = null; seat.move(); this.note(); return [null]; } if (!idle) return ["Espere terminar o que está fazendo."];
    if (name === "eat" || name === "pet" || name === "trader") return [ORDERS[name](seat)]; if (name === "talk") { const p = s.person(num(a[0])); return p && Math.hypot(p.x - seat.you.x, p.y - seat.you.y) < 200 ? [ORDERS.talk(seat, p.id)] : [null]; }
    if (name === "swing") { const [type, x, y] = a; let node = null; s.world.within(x - 2, y - 2, x + 2, y + 2, (o) => { if (o.type === type) node = o; }); if (!node) return [null, { gone: 1 }]; if (Math.hypot(node.x - seat.you.x, node.y - seat.you.y) > 190) return ["Chegue mais perto."]; if (seat.swingT > 0.16) return [null]; const e = seat.act.swing(node); if (e) return [e, { stop: 1 }]; swings.set(seat.you, { icon: seat.swingIcon, until: performance.now() + 340 }); this.swung(seat.pid, seat.swingIcon, seat); return [null, { icon: seat.swingIcon }]; }
    if (name === "place") return typeof a[0] === "string" && s.world && (a[0] === "road" || s.knowsBuild(a[0])) ? [ORDERS.place(seat, a[0], Math.floor(num(a[1])), Math.floor(num(a[2])))] : ["Ainda não se sabe construir isso."];
    if (name === "design") { const b = s.building(num(a[0])); if (!b || s.bossId(b) !== seat.pid || b.site || !seat.act.near(b)) return ["Vá até o imóvel para construir."]; new Builder(seat, b); return [null]; }
    if (name === "leaveSite") { seat.builder?.close(); return [null]; }
    if (name === "drop") { const q = seat.builder; if (q?.carry) q.drop(); return [null]; }
    if (name === "piece") return this.piece(seat, a[0] || {}); if (name === "do") return this.command(seat, a[0] || {}, a[1] || {}); return [null];
  }
  piece(seat, q) {
    const b = seat.builder; if (!b) return ["A obra foi encerrada."]; const { b: lot } = b; const z = { w: lot.w ?? 1, h: lot.h ?? 1 }; b.tab = String(q.tab); b.c = clamp(Math.floor(+q.c) || 0, lot.c, lot.c + z.w - 1); b.r = clamp(Math.floor(+q.r) || 0, lot.r, lot.r + z.h - 1); b.flip = !!q.flip; b.anchor = Array.isArray(q.anchor) ? [clamp(+q.anchor[0] || 0, lot.c, lot.c + z.w - 1), clamp(+q.anchor[1] || 0, lot.r, lot.r + z.h - 1)] : null;
    const t = q.id === "erase" && q.t === "erase" ? { t: "erase" } : b.options().find((o) => o.id === q.id); if (!t) return ["Ainda não se sabe fazer isso."]; b.pick[b.tab] = q.id; b.lastError = null; b.apply(t, !!q.quiet); return [null, { anchor: b.anchor, carry: b.carry && { type: b.carry.type }, flip: b.flip }];
  }
  command(seat, d, ui) {
    const { s } = seat; if (!Object.hasOwn(COMMANDS, d.do) || HERE.has(d.do)) return [null]; const q = {}; for (const [k, v] of Object.entries(d)) { if (!plain(String(v))) return ["Pedido inválido."]; q[k] = String(v); }
    if (RULER.has(q.do) && !s.gov.youRule) return ["Só quem governa decide isso."]; if (q.do === "city" && !CITY.has(q.f)) return ["Pedido inválido."]; if (q.do === "folk" && !["gift", "swap", "help", "teach", "learn", "join"].includes(q.f)) return ["Pedido inválido."];
    seat.typed = String(ui.typed || "").replace(/[<>"&]/g, "").slice(0, 28); Object.assign(seat.ui, { place: String(ui.place || ""), cargo: bag(ui.cargo), order: bag(ui.order) }); return [ORDERS.do(seat, q, seat.ui)];
  }

  /* ---------- Envio ---------- */
  flush(all = false) { if (!this.mirror) return; const q = this.mirror.collect(all); if (Object.keys(q).length) for (const o of this.far) o.wire.send(["d", q]); this.slowT = 0.5; }
  frame(dt) {
    const { game, far } = this; if (!far.length) return; const { s } = game; const now = performance.now(); for (const q of [...far]) if (now - q.wire.heard > 45000) this.leave(q);
    if ((this.slowT -= dt) <= 0 || far.some((q) => q.rush || q.box.some((m) => m[0] === "ui" || m[0] === "map"))) this.flush();
    for (const q of far) { if (q.box.length) { const list = q.box; q.box = []; q.wire.send(["b", list]); } q.rush = false; }
    if ((this.fastT -= dt) > 0) return; this.fastT = 0.1; this.beat++; const { one } = game; if (one.you) one.you.moving = !!one.moving && !one.busy;
    for (const q of far) {
      const { you } = q; const moves = []; if (!you) continue; for (const p of s.everyone) { if (p === you || p.away) continue; const near = Math.abs(p.x - you.x) < 1500 && Math.abs(p.y - you.y) < 1500; if (!near && (p.id + this.beat) % 12) continue; const x = Math.round(p.x); const y = Math.round(p.y); const f = DIRS.indexOf(p.dir) + (p.moving ? 4 : 0); const v = `${x},${y},${f}`; if (q.sent.get(p.id) === v) continue; q.sent.set(p.id, v); moves.push(p.id, x, y, f); }
      const w = q.busy; const d = s.pet; q.wire.send(["f", s.t, game.speedIndex, q.pid, moves, w ? [w.left, w.all, w.text, w.asleep ? 1 : 0] : 0, d ? [Math.round(d.x), Math.round(d.y), d.go, d.want ?? d.yaw, d.rest ? 1 : 0, (d.bark || 0) > game.clock ? 1 : 0, d.name, d.tame ? 1 : 0, d.happy || 0, d.fed || 0] : 0]);
    }
  }
}

