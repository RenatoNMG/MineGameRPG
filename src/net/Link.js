import { World } from "../world/World.js";
import { generateWilds } from "../world/wilds.js";
import { Frontier } from "../frontier/Frontier.js";
import { Seat, ORDERS } from "../play/Seat.js";
import { Builder } from "../play/Builder.js";
import { discoveryById } from "../data/discoveries.js";
import { placeById } from "../data/places.js";
import { swings } from "../core/util.js";
import { knock, newKey } from "./Wire.js";
import { apply } from "./Mirror.js";
import { PROTOCOL, DIRS, HERE } from "./Session.js";

/*
 * LIGAÇÃO — quem entra com um código. Aqui há só uma cópia do mundo: ela desenha, mostra as janelas e responde o que dá para fazer,
 * mas toda mudança é pedida a quem criou a sessão. Só o andar é imediato, para o jogo não parecer lento.
 */
const SURE = { "let-go": "Dispensar", "close-firm": "Encerrar a empresa", sellb: "Confirmar venda", demolish: "Demolir de verdade" };
const KEY = "minegame-online-key";
function myKey() { try { let k = localStorage.getItem(KEY); if (!k) { k = newKey(); localStorage.setItem(KEY, k); } return k; } catch { return newKey(); } }

export class Link {
  constructor(game) { this.game = game; this.code = ""; this.owner = ""; this.waits = new Map(); this.n = 0; this.warp = 0; this.moveT = 0; this.target = null; this.goals = new Map(); this.stop = false; }
  /** Conecta, recebe o mundo e assume o personagem. Falha com um motivo que se pode mostrar. */
  async enter(code, who, tell) {
    this.code = code; const ch = await knock(code, tell, () => this.stop); if (this.stop) { ch.close(); throw new Error("Cancelado."); } this.ch = ch; tell("Conectado. Recebendo o mundo…"); const world = new World(generateWilds()); const nature = (this.nature = new Map(world.objects.map((o) => [o.id, o])));
    const hello = await new Promise((ok, no) => {
      let got = 0; const slow = setInterval(() => { if (performance.now() - ch.heard > 25000) no(new Error("A conexão parou no meio do caminho. Tente de novo.")); }, 2000); const end = (f) => (v) => { clearInterval(slow); f(v); }; ok = end(ok); no = end(no); ch.onpart = (n) => { if (n - got > 60000) { got = n; tell(`Recebendo o mundo… ${Math.round(n / 1000)} mil letras`); } };
      ch.onclose = () => no(new Error("A conexão caiu. Tente de novo.")); this.early = []; ch.onmessage = (m) => { if (m[0] === "welcome") ok(m[1]); else if (m[0] === "bye") no(new Error(m[1])); else this.early.push(m); };
      const key = myKey() + (new URLSearchParams(location.search).get("me") || ""); ch.send(["hello", { v: PROTOCOL, native: world.native, name: who.name, sex: who.sex, key }]);
    });
    if (this.stop) { ch.close(); throw new Error("Cancelado."); }
    const s = Frontier.restore(world, hello.save, () => {}); s.youId = hello.pid; apply(s, hello.docs, nature); this.owner = hello.owner; const { game } = this; game.s = s; game.link = this; game.trying = null; game.speedIndex = hello.speed; game.mode = "play"; const seat = game.swapSeat(NearSeat); const you = s.person(hello.pid); [you.x, you.y] = hello.at; this.target = s.t; seat.sit(hello.pid); seat.ui.begin();
    ch.onmessage = (m) => this.hear(m); ch.onclose = () => this.lost("A conexão com a sessão caiu."); this.beat = setInterval(() => { if (performance.now() - ch.heard > 20000) this.lost("A sessão parou de responder."); else this.post(true); }, 2000); for (const m of this.early) this.hear(m); this.early = null;
    if (hello.back) seat.toast("Você voltou. Tudo está onde você deixou."); else seat.ui.message(`Bem-vindo ao mundo de ${this.owner}`, `Você é ${you.name}. Mochila, casa e dinheiro são só seus; as descobertas, as metas e o tempo são de todos. Junte coisas, converse e construam lado a lado. O jogo fica salvo com ${this.owner}.`);
  }
  close() { this.stop = true; clearInterval(this.beat); const { ch } = this; if (!ch) return; ch.onclose = ch.onmessage = null; ch.close(); }
  lost(why) { const { game, code } = this; if (game.link !== this) return; game.leave(); game.one.ui.enter({ code, why }); }
  get seat() { return this.game.one; }
  ask(name, args = [], then = null) { const n = ++this.n; if (then) this.waits.set(n, then); this.ch.send(["ask", n, name, args]); }
  post(force = false) { const q = this.seat; const p = q.you; if (!p) return; const m = [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, DIRS.indexOf(p.dir), q.moving && !q.busy ? 1 : 0, q.running ? 1 : 0, this.warp]; const k = m.join(); if (!force && k === this.said) return; this.said = k; this.ch.send(["me", ...m]); }

  /* ---------- Quadro: anda quem anda ---------- */
  frame(dt) {
    const { s } = this.game; if ((this.moveT -= dt) <= 0) { this.moveT = 0.07; this.post(); }
    const gap = this.target - s.t; s.t = Math.abs(gap) > 1.5 ? this.target : s.t + gap * Math.min(1, dt * 9); const k = 1 - Math.exp(-11 * dt);
    for (const [p, q] of this.goals) { const far = Math.hypot(q[0] - p.x, q[1] - p.y); if (far > 260) { p.x = q[0]; p.y = q[1]; } else { p.x += (q[0] - p.x) * k; p.y += (q[1] - p.y) * k; } p.moving = q[2] || far > 3; p.path = p.moving ? [] : null; if (!q[2] && far < 0.4) { p.moving = false; p.path = null; this.goals.delete(p); } }
    const d = s.pet; if (d?.to) { const far = Math.hypot(d.to[0] - d.x, d.to[1] - d.y); const j = far > 400 ? 1 : k; d.x += (d.to[0] - d.x) * j; d.y += (d.to[1] - d.y) * j; let a = (d.want - d.yaw) % 6.2832; if (a > 3.1416) a -= 6.2832; if (a < -3.1416) a += 6.2832; d.yaw += a * Math.min(1, dt * 9); }
  }

  /* ---------- O que chega ---------- */
  hear(m) { const { seat } = this; if (!seat || this.game.link !== this) return; seat.as(() => { if (m[0] === "f") this.fast(m); else if (m[0] === "d") this.patch(m[1]); else if (m[0] === "b") for (const q of m[1]) this.one(q); else if (m[0] === "bye") this.lost(m[1]); }); }
  fast([, t, speed, pid, moves, busy, dog]) {
    const { game, seat } = this; const { s } = game; this.target = t; game.speedIndex = speed;
    if (pid !== seat.pid && s.person(pid)) { seat.pid = pid; s.youId = pid; seat.ui.last = {}; } const { you } = seat; if (you) { seat.busy = busy ? { left: busy[0], all: busy[1], text: busy[2], asleep: !!busy[3], push: seat.busy?.push || 0 } : null; you.asleep = !!busy?.[3]; }
    for (let i = 0; i < moves.length; i += 4) { const p = s.person(moves[i]); if (!p || p === you) continue; p.dir = DIRS[moves[i + 3] % 4]; const q = [moves[i + 1], moves[i + 2], moves[i + 3] > 3]; if (!p.x && !p.y) [p.x, p.y] = q; this.goals.set(p, q); }
    if (dog && s.pet) { const [x, y, go, want, rest, bark, name, tame, happy, fed] = dog; Object.assign(s.pet, { to: [x, y], go, want, rest: !!rest, name, tame, happy, fed }); s.pet.yaw ??= want; if (bark) s.pet.bark = game.clock + 0.3; }
  }
  patch(q) { const { s } = this.game; const { seat } = this; if (apply(s, q, this.nature)) seat.mapOld = true; s.youId = seat.pid; for (const p of this.goals.keys()) if (s.person(p.id) !== p) this.goals.delete(p); seat.ui.dirty = true; if (seat.builder) { if (!s.buildings.includes(seat.builder.b)) { seat.builder = null; seat.ui.tools(null); } else if (q.d || q.x || q.c) seat.builder.refresh(); } }
  one([kind, ...a]) {
    const { seat } = this; const { s } = this.game; const { ui } = seat;
    if (kind === "re") { const f = this.waits.get(a[0]); this.waits.delete(a[0]); f?.(a[1], a[2]); } else if (kind === "sfx") seat.sfx(a[0]); else if (kind === "toast") seat.toast(a[0]); else if (kind === "floater") seat.floater(...a[0]); else if (kind === "burst") seat.burst(...a[0]); else if (kind === "map") seat.mapOld = true;
    else if (kind === "star") seat.star = { x: a[0][0], y: a[0][1], at: seat.clock }; else if (kind === "swing") { const p = s.person(a[0]); if (p) swings.set(p, { icon: a[1], until: performance.now() + 340 }); }
    else if (kind === "at") { Object.assign(seat.you, { x: a[0], y: a[1] }); this.warp = a[2]; this.said = null; } else if (kind === "ui") this.show(ui, s, a[0], a[1]);
  }
  show(ui, s, name, a) {
    if (name === "closePanels") ui.closePanels(); else if (name === "message") ui.message(a[0], a[1]); else if (name === "open") { ui.closePanels(); ui.open(a[0]); } else if (name === "firm") ui.firm = a[0]; else if (name === "reward") ui.reward(a[0]); else if (name === "site") ui.site(a[0]); else if (name === "trader") ui.trader();
    else if (name === "found") { const d = discoveryById[a[0]]; if (d) ui.found(d); } else if (name === "explored") { const p = placeById[a[0]]; const q = p?.stages[a[1]]; if (q) ui.explored(p, q, a[2], a[3]); } else if (name === "building") { const b = s.building(a[0]); if (b) ui.building(b); } else if (name === "person") { const p = s.person(a[0]); if (p) ui.person(p, false); }
    else if (name === "furniture") { const o = s.world.st.furn.get(a[0]); if (o) ui.furniture(o); } else if (name === "clan") { const c = s.clans.find((x) => x.id === a[0]); if (c) ui.clan(c); } else if (name === "succession") ui.succession(a[0].map((id) => s.person(id)).filter(Boolean));
  }
}

/** O lugar de quem entrou: anda e olha aqui; o resto pede. */
export class NearSeat extends Seat {
  get link() { return this.game.link; }
  order(name, args = [], then = (e) => this.say(e)) {
    if (!this.link) return; if (name === "do") { const [d, ui] = args; if (HERE.has(d.do)) { then(d.do === "design" ? this.design(d) : ORDERS.do(this, d, ui)); return; } if (SURE[d.do] && !ui.sure(d, SURE[d.do])) return; const typed = ui.$("firm-name")?.value; this.link.ask("do", [{ ...d }, { place: ui.place, cargo: ui.cargo, order: ui.order, typed }], (e) => { if (d.do === "caravan" && !e) { ui.cargo = {}; ui.order = {}; } then(e); }); return; }
    if (name === "trader" && this.s.trader) this.s.trader.met = true; this.link.ask(name, args, then);
  }
  design(d) { const { s, act, ui } = this; const b = s.building(+d.b); if (!b || s.bossId(b) !== this.pid) return "Este imóvel não é seu."; if (b.site) return "Espere a obra terminar."; if (!act.near(b)) return "Vá até o imóvel para construir."; ui.closePanels(); new FarBuilder(this, b); this.link.ask("design", [b.id], (e) => { if (e) { this.builder = null; ui.tools(null); this.say(e); } }); return null; }
  gather(f) {
    if (f.locked) { this.sayOnce(f.label); return; } this.swingT = 0.34; this.swingIcon = f.node.def.item || this.swingIcon; f.node.shake = 0.2; this.input.rumble(0.2, 60);
    this.link.ask("swing", [f.node.type, f.node.x, f.node.y], (e, q) => { if (q?.icon) this.swingIcon = q.icon; if (e) { this.input.held = false; this.swingT = 0; this.sayOnce(e); } });
  }
  /** Fome, frio e metas correm em quem criou a sessão; aqui só o corpo se mexe. */
  live() {} reckon() {} discover() {}
  keepBusy() { const b = this.busy; const a = this.input.axis(); if (Math.hypot(a.x, a.y) > 0.8 && (b.push = (b.push || 0) + 1) > 40) { b.push = -200; this.order("stop"); } }
  save() { return false; }
}

/** Obra à distância: a mira é daqui, cada peça é posta por quem roda o mundo. */
class FarBuilder extends Builder {
  apply(t, quiet = false) { const { c, r, tab, flip, anchor } = this; if (t.t === "erase" && !t.id) t = { t: "erase", id: "erase" }; this.seat.link.ask("piece", [{ tab, id: t.id, t: t.t, c, r, flip, anchor, quiet }], (e, q) => { if (this.seat.builder !== this) return; if (e) this.seat.sayOnce(e); if (q) { this.anchor = q.anchor; this.carry = q.carry; this.flip = q.flip; } this.refresh(); }); }
  drop() { this.carry = null; this.seat.link.ask("drop"); }
  close() { const { seat } = this; if (this.carry) this.drop(); seat.builder = null; seat.ui.tools(null); seat.link?.ask("leaveSite"); Object.assign(seat.you, this.s.world.freeSpot(seat.you.x, seat.you.y)); }
}

