import { TILE, clamp } from "../core/util.js";
import { SEASONS } from "../sim/time.js";
import { PLACES } from "../data/places.js";
import { seenAt, stageOf, regionOf, placeById, FINDS } from "../frontier/explore.js";
import { near } from "../frontier/discover.js";
import { icon, face, btn, meter, esc, num } from "./html.js";
import { isFire, burning } from "../frontier/fire.js";
import { bindCharts } from "./charts.js";
import { COMMANDS } from "./commands.js";
import { PadNav } from "./PadNav.js";
import { clanDef } from "../data/clans.js";
import { readSave } from "../core/Save.js";
import * as self from "./panels/self.js";
import * as economy from "./panels/economy.js";
import * as world from "./panels/world.js";
import { ownCard, fireCard, placeAncient, traderCard } from "./panels/places.js";
import { tech, foundText } from "./panels/knowledge.js";
import { people, personCard } from "./panels/team.js";
import { feats } from "./panels/feats.js";
import { goalNow } from "../frontier/wonders.js";
import { ITEMS } from "../data/items.js";
import { clans, clanCard, folkCard } from "./panels/clans.js";
import { greet } from "../play/folkActions.js";
import { furnitureCard, toolsBar } from "./panels/property.js";
import { placeCard } from "./panels/cityPlaces.js";
import { company } from "./panels/company.js";
import { jobs, property, classes } from "./panels/work.js";

/* UI — moldura: HUD, painéis, janelas e telas. O conteúdo vem de panels/ e as ações saem por commands.js. */
/** O último campo diz quando o painel aparece: a tela cresce junto com o que existe no mundo. */
export const PANELS = [
  ["you", "Personagem", "H", "clothes", self.you], ["bag", "Mochila", "I", "basket", self.bag], ["craft", "Fabricar", "C", "toolStone", self.craft], ["build", "Construir", "B", "plank", economy.build], ["tech", "Descobertas", "T", "book", tech],
  ["people", "Gente", "O", "garment", people], ["clans", "Povos", "U", "necklace", clans, (s) => s.deeds.clans], ["market", "Comércio", "K", "berry", economy.market, (s) => s.deeds["met:trader"] || s.market.fixed], ["property", "Imóveis", "L", "brick", property, (s) => s.settled], ["company", "Empresas", "V", "machine", company, (s) => s.techs.has("currency")],
  ["jobs", "Ofícios", "J", "toolIron", (g, ui) => (g.s.settled ? jobs : self.jobs)(g, ui)], ["finance", "Finanças", "F", "jewel", economy.finance, (s) => s.deeds["met:trader"] || s.market.fixed], ["society", "Povoado", "G", "suit", classes, (s) => s.settled], ["feats", "Feitos", "Y", "jewel", feats], ["history", "História", "", "paper", economy.history, (s) => s.day > 1], ["map", "Mapa", "M", "crystal", world.map]
];
const CONTROLS = [["W A S D", "andar"], ["Espaço, E ou clique", "coletar, falar, usar"], ["R", "comer"], ["1 2 3 e P", "velocidade e pausa"], ["Arrastar o mouse", "girar a câmera"], ["Z", "câmera de trás ou de cima"], ["Q", "câmera para as costas"], ["Roda do mouse", "aproximar ou afastar"], ["Shift", "correr"], ["I C K F", "mochila, fabricar, mercado, finanças"], ["B T O M", "construir, descobertas, gente, mapa"], ["U Y", "outros povos, feitos"], ["J L V G", "ofícios, imóveis, empresas, povoado"], ["N", "som"], ["Controle", "A agir, X comer, Y mochila, RT correr, analógico direito gira a câmera, LB e RB tempo, Start menu"]];
const LOCKED = { market: "Você ainda não conhece ninguém com quem negociar.", property: "Ainda não há povoado: a terra é de quem chega.", company: "Sem moeda corrente não há empresa.", finance: "Você ainda não tem o que contar.", society: "Ainda não há povoado.", clans: "Você ainda não conheceu outro povo.", history: "A história mal começou." };
const controls = () => `<dl class="controls">${CONTROLS.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;

export class UI {
  constructor(game) {
    this.game = game; this.root = game.root; this.nav = new PadNav(this);
    this.dirty = true; this.tab = null; this.card = null; this.last = {};
    this.mini = this.$("minimap").getContext("2d");
    this.menus();
    this.coarse = window.matchMedia("(pointer: coarse)").matches; this.touch(this.coarse);
    window.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") this.touch(true); }, { capture: true });
    this.root.addEventListener("click", (e) => this.game.as(() => this.click(e)));
    bindCharts(this.$("page"));
    setTimeout(() => game.input.bindTouch(this.$("stick"), this.root.querySelectorAll("[data-act]")));
  }

  /** Tela de celular: controles na tela, barra de atalhos e painéis em uma gaveta. */
  touch(on) { if (this.touching === on) return; this.touching = on; document.body.classList.toggle("touching", on); this.last = {}; this.dirty = true; }

  menus() {
    const list = this.panels(); const key = list.map((p) => p[0]).join(); if (this.menuOf === key) return; this.menuOf = key;
    this.$("toolbar").innerHTML = list.map(([id, name, key, ic]) => `<button data-open="${id}" title="${name}${key ? ` (${key})` : ""}">${icon(ic)}<span>${name}</span></button>`).join("") + [["pause", "gear", "Pausa e opções"], ...(this.game.renderer.is3d ? [["flip", "lantern", "Trocar câmera"]] : []), ...(document.fullscreenEnabled ? [["full", "glass", "Tela cheia"]] : [])].map(([m, ic, name]) => `<button data-menu="${m}" class="extra">${icon(ic)}<span>${name}</span></button>`).join("");
    const fast = list.filter((p) => ["bag", "craft", "build", "tech"].includes(p[0]));
    this.$("quick").innerHTML = fast.map(([id, name, , ic]) => `<button data-open="${id}">${icon(ic)}<span>${name}</span></button>`).join("") + `<button id="more-btn" aria-expanded="false"><b class="dots" aria-hidden="true"></b><span>Mais</span></button>`;
    this.$("tabs").innerHTML = list.map(([id, name, , ic]) => `<button data-open="${id}">${icon(ic)}<span>${name}</span></button>`).join("");
  }
  /** Os ids se repetem quando há duas vistas; a busca é sempre dentro da própria. */
  $(id) { return this.root.querySelector("#" + id); }

  click(e) {
    if (this.drawer && !e.target.closest("#toolbar, #more-btn")) this.shelf(false);
    const el = e.target.closest("button");
    if (!el) { if (e.target.closest("#tracker")) { this.wide = !this.wide; this.dirty = true; } return; }
    const d = el.dataset; const g = this.game;
    if (d.do) {
      if (el.getAttribute("aria-disabled") === "true") { if (el.title) this.toast(el.title); return; }
      const err = COMMANDS[d.do](g, d, this);
      if (typeof err === "string") g.say(err); else if (!["sell", "buy", "eat", "gift", "use"].includes(d.do)) g.sfx("ui");
      this.render();
    } else if (d.open) { if (this.tab === d.open && !el.closest("#tabs")) this.closePanels(); else this.open(d.open); } else if ("close" in d) this.closePanels();
    else if (d.speed) { g.game.setSpeed(+d.speed); } else if (d.menu) { this.shelf(false); this[d.menu](d); } else if (el.id === "minimap-btn") this.toggle("map"); else if (el.id === "menu-btn") this.pause(); else if (el.id === "more-btn") this.shelf(!this.drawer); else if (el.id === "pace") g.game.setSpeed((g.game.speedIndex + 1) % 4);
    else return;
    el.blur?.();
  }
  /** Ações sem volta pedem um segundo clique. */
  sure(d, text) { const k = d.do + d.b; if (this.armed === k) { this.armed = null; return true; } this.armed = k; this.toast(`${text}: clique de novo.`); return false; }

  blocking() { return !!(this.tab || this.card || this.modal || this.fading || this.drawer); }
  shelf(on) { if (!!this.drawer === on) return; this.drawer = on; this.root.classList.toggle("drawer", on); this.$("more-btn")?.setAttribute("aria-expanded", on); this.game.input.reset(); }
  flip() { this.game.flipView(); if (this.modal === "pause") this.resume(); }
  full() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => this.toast("O navegador não permitiu a tela cheia.")); }
  /** Com dois jogadores, só estas telas param o mundo para ambos. */
  stops() { return ["pause", "heir", "title"].includes(this.modal); }
  cycle(d) { if (!this.tab || this.modal) return; const list = this.panels(); const i = list.findIndex((p) => p[0] === this.tab); this.nav.clear(); this.open(list[(i + d + list.length) % list.length][0]); }
  back() { this.nav.clear(); if (this.modal === "message" || this.modal === "found" || this.modal === "pause") this.resume(); else if (!this.modal) this.closePanels(); }
  panels() { const { s } = this.game; return PANELS.filter((p) => !p[5] || (s?.deeds && p[5](s))); }
  padNotice(on) { this.waiting = on; this.dirty = true; }
  deviceChanged() {
    const { device } = this.game.input; const pad = device === "pad"; if (this.game.input.useKeys) { const other = this.game.game.seats?.some((q) => q.ui !== this && q.input.device === "touch"); this.touch(this.coarse ? !pad || other : device === "touch"); } const k = (a) => this.game.input.label(a);
    this.root.classList.toggle("on-pad", pad); this.last.prompt = null; this.dirty = true;
    this.$("prompt").firstElementChild.textContent = k("act");
    this.$("pad-hints").hidden = !pad;
    this.$("pad-hints").innerHTML = [["A", "agir"], ["X", "comer"], ["Y", "mochila"], ["RT", "correr"], ["LB RB", "tempo"], ["Start", "menu"]].map(([b, t]) => `<span><kbd>${b}</kbd>${t}</span>`).join("");
    if (!pad) this.nav.clear();
    if (this.game.builder) this.tools(this.game.builder);
  }
  toggle(id) { if (this.tab === id) this.closePanels(); else if (!this.modal && !this.fading) this.open(id); }
  open(id) { if (this.game.mode !== "play") return; if (!this.panels().some((p) => p[0] === id)) { this.toast(LOCKED[id] || "Ainda não há nada para ver aqui."); return; } this.shelf(false); this.card = null; this.tab = id; this.$("dialog").hidden = true; this.$("book").hidden = false; this.game.input.reset(); this.last.page = null; this.render(); this.$("page").scrollTop = 0; }
  closePanels() { this.shelf(false); this.tab = null; this.card = null; this.armed = null; this.$("book").hidden = true; this.$("dialog").hidden = true; this.dirty = true; }
  escape() { if (this.tab || this.card || this.drawer) this.closePanels(); else if (this.modal === "pause") this.resume(); else if (!this.modal) this.pause(); }

  clan(c) { this.show(() => clanCard(this.game, c)); }
  person(p, near = true) { if (this.game.s.folk.includes(p)) { if (near) greet(this.game, p); this.show(() => folkCard(this.game, p) || (this.game.s.people.includes(p) ? personCard(this.game, p, this) : null)); return; } if (near) this.game.act.talk(p); this.taskKind = null; this.show(() => personCard(this.game, p, this)); }
  building(b) {
    const { s } = this.game; const kind = () => (isFire(b) ? fireCard : b.owner === s.youId && !b.biz && !b.site && !(s.isPublic(b) && b.done) ? ownCard : placeCard); this.show(() => (s.buildings.includes(b) ? kind()(this.game, b) : null));
  }
  site(id) { this.show(() => placeAncient(this.game, id)); }
  trader() { const first = this.game.act.haggleTalk(); this.show(() => traderCard(this.game, first)); }
  furniture(o) { this.show(() => furnitureCard(this.game, o)); }
  /** Barra do modo obra; null a esconde. */
  tools(q) { const el = this.$("tools"); el.hidden = !q; this.root.classList.toggle("designing", !!q); if (!q) { this.dirty = true; return; } const x = el.querySelector(".tool-list")?.scrollLeft; el.innerHTML = toolsBar(this.game, q); const list = el.querySelector(".tool-list"); if (this.toolTab === q.tab && x) list.scrollLeft = x; this.toolTab = q.tab; const on = list.querySelector(".on"); if (on) { if (on.offsetLeft < list.scrollLeft) list.scrollLeft = on.offsetLeft; else if (on.offsetLeft + on.offsetWidth > list.scrollLeft + list.clientWidth) list.scrollLeft = on.offsetLeft + on.offsetWidth - list.clientWidth; } }
  show(make) { this.shelf(false); this.card = make; this.tab = null; this.$("book").hidden = true; this.game.input.reset(); this.render(); this.$("dialog").scrollTop = 0; }

  render() {
    this.dirty = true;
    const g = this.game;
    if (this.tab) {
      this.menus(); const [, name, , , make] = this.panels().find((p) => p[0] === this.tab);
      const page = this.$("page"); const top = page.scrollTop;
      this.$("page-title").textContent = name;
      page.innerHTML = make(g, this); page.scrollTop = top;
      for (const b of this.$("tabs").children) b.classList.toggle("on", b.dataset.open === this.tab);
      const on = this.$("tabs").querySelector(".on"); if (on && this.root.clientWidth <= 820) this.$("tabs").scrollLeft = on.offsetLeft - this.$("tabs").offsetLeft - 60;
      const big = this.$("bigmap"); if (big) this.drawMap(big.getContext("2d"), big.width, big.height, 0);
    }
    if (this.card) {
      const c = this.card(); const el = this.$("dialog");
      if (!c) { this.closePanels(); return; }
      const top = el.scrollTop; el.hidden = false;
      el.innerHTML = `<header>${c.face || ""}<div><h2>${esc(c.title)}</h2><span>${c.sub}</span></div><button class="close" data-close aria-label="Fechar">✕</button></header><div class="body">${c.html}</div>`; el.scrollTop = top;
    }
  }

  /* ---------- HUD ---------- */
  set(id, v) { if (this.last[id] !== v) { this.last[id] = v; this.$(id).textContent = v; } }
  html(id, v) { if (this.last[id] !== v) { this.last[id] = v; this.$(id).innerHTML = v; } }
  width(id, k) { const v = `${(clamp(k, 0, 1) * 100).toFixed(1)}%`; if (this.last["w" + id] !== v) { this.last["w" + id] = v; this.$(id).style.width = v; } }

  update(dt) {
    const g = this.game; const s = g.s; const you = s.you;
    if (g.mode !== "play" || !you) return;
    this.set("money", you.money >= 0.05 || s.techs.has("currency") ? g.coins(you.money) : "");
    this.width("hp-bar", you.health / 100); this.width("food-bar", you.food / 100); this.width("rest-bar", you.rest / 100);
    const hud = this.$("hud"); hud.classList.toggle("low-food", you.food < 20); hud.classList.toggle("low-rest", you.rest < 12); hud.classList.toggle("low-hp", you.health < 35);
    const m = Math.floor(s.hour * 6) * 10;
    this.set("clock", `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
    this.set("date", `Dia ${s.day + 1}, ${SEASONS[s.season].toLowerCase()}`);
    this.set("place", this.root.clientWidth <= 820 ? `Dia ${s.day + 1}, ${SEASONS[s.season].toLowerCase()}` : this.district(you));
    if (this.touching) this.thumbs(); this.prompt();
    if ((this.miniT = (this.miniT || 0) - dt) <= 0) { this.miniT = 0.2; this.drawMap(this.mini, 120, 96, 56); if (this.last.speed !== g.speed) { this.last.speed = g.speed; this.root.querySelectorAll("[data-speed]").forEach((b) => b.classList.toggle("on", [0, 1, 3, 8][+b.dataset.speed] === g.speed)); } }
    if (this.dirty || (this.slowT = (this.slowT || 0) - dt) <= 0) { this.dirty = false; this.slowT = 0.5; this.slow(); }
  }
  /** Botões do polegar: dizem o que o toque vai fazer agora. */
  thumbs() {
    const g = this.game; const f = this.blocking() || g.busy ? null : g.focus; const label = g.buildType ? "Colocar" : !f ? "Agir" : f.node ? "Coletar" : f.person ? "Falar" : "Abrir"; const placing = !!(g.buildType || g.busy);
    this.set("act-btn", label); this.set("pace b", this.last.clock); this.set("pace span", ["❚❚", "1×", "3×", "8×"][g.game.speedIndex]);
    const key = `${placing}:${!!(f || g.buildType)}:${g.input.lockRun}`; if (this.last.thumbs === key) return; this.last.thumbs = key; this.root.classList.toggle("placing", placing); this.$("act-btn").classList.toggle("ready", !!(f || g.buildType)); this.$("run-btn").setAttribute("aria-pressed", g.input.lockRun);
  }
  district(p) { const { s } = this.game; const c = p.x / TILE; const r = p.y / TILE; const b = s.buildings.filter((x) => x.zone).map((x) => [Math.hypot(Math.max(x.c - c, 0, c - x.c - x.w), Math.max(x.r - r, 0, r - x.r - x.h)), x]).sort((a, z) => a[0] - z[0])[0]; return b && b[0] < 7 && b[1].zone !== "own" ? s.zoneName(b[1]) : regionOf(Math.floor(c), Math.floor(r)); }
  slow() {
    const g = this.game; const s = g.s; const you = s.you; this.menus();
    this.html("portrait", face(you, s.era)); this.set("name", you.name); const fire = s.building(s.hearth);
    const tips = [];
    if (you.cold) tips.push("Está frio: fique junto a um fogo aceso, vista roupas ou durma sob um teto.");
    if (you.rest < 12) tips.push(you.home == null ? "Você está exausto. Durma junto ao fogo ou construa um abrigo." : "Você está exausto. Volte para casa e durma.");
    if (you.food < 20) tips.push(`Você está com fome. ${this.touching ? "Toque em" : "Pressione"} ${g.input.label("eat")} para comer.`);
    if (fire && !burning(fire)) tips.push("O fogo do acampamento apagou."); else if (fire && fire.fuel < 4 && fire.owner === you.id) tips.push(`O fogo apaga em ${num(Math.ceil(fire.fuel))} h.`);
    if (you.hyg < 15) tips.push("Você está imundo: a doença gosta disso. Lave-se em casa.");
    const guest = s.people.find((p) => p.guest); if (guest) tips.push(`${guest.name} está de passagem, junto ao fogo.`); if (s.trader && !s.trader.met) tips.push("Um mascate parou no seu acampamento.");
    const idle = s.people.filter((p) => p.boss === you.id && (!p.task || p.why)); if (idle.length) tips.push(idle.length === 1 ? `${idle[0].name} ${idle[0].task ? `parou: ${idle[0].why}` : "espera uma tarefa"}.` : `${idle.length} ajudantes estão parados.`);
    if (you.parcel) { const h = you.parcel.until - s.t; tips.push(h > 0 ? `Pacote para ${s.nameOf(s.building(you.parcel.to))}: ${num(h, 1)} h.` : "O pacote está atrasado."); }
    if (this.waiting) tips.push("Conecte um controle para o jogador 2.");
    const goal = goalNow(s); this.html("tracker", (goal ? `<div class="goal"><b>${goal.text}</b><span>${goal.of > 1 ? `${num(Math.floor(goal.n))}/${goal.of} ` : ""}${Object.entries(goal.prize).map(([id, n]) => `${icon(id)}${n}`).join(" ")}</span>${goal.of > 1 ? meter(goal.n / goal.of) : ""}</div>` : "") + tips.slice(0, this.touching && !this.wide ? 1 : 4).map((t) => `<div class="tip">${t}</div>`).join("") + near(s, this.touching && !this.wide ? 1 : 2).map((q) => `<div><span>${q.state === "idea" ? `Ideia: ${q.d.name}. Abra Descobertas e experimente.` : `Pista: ${q.d.name}`}</span>${q.state === "idea" ? "" : meter(q.k)}</div>`).join(""));
  }

  prompt() {
    const g = this.game; const w = g.busy;
    if (this.$("busy").hidden !== !w) this.$("busy").hidden = !w;
    if (w) { this.set("busy b", w.text); this.width("busy i", 1 - w.left / w.all); this.set("busy small", `${g.input.label("back")} interrompe`); } const el = this.$("prompt");
    const f = !this.blocking() && !g.buildType && !g.builder && !w ? g.focus : null;
    if (el.hidden !== !f) el.hidden = !f;
    if (!f) return;
    if (this.last.prompt !== f.label) { this.last.prompt = f.label; el.lastElementChild.textContent = f.label; el.classList.toggle("locked", !!f.locked); }
    if (this.touching) { if (el.style.transform) el.style.transform = ""; return; }
    const at = g.renderer.tag(f, g.camera);
    el.style.transform = `translate(-50%,-100%) translate(${Math.round(clamp(at.x, 110, this.root.clientWidth - 110))}px,${Math.round(clamp(at.y, 90, this.root.clientHeight - 90))}px)`;
  }

  drawMap(ctx, w, h, span) {
    if (this.game.mapOld) { this.game.mapOld = false; this.game.renderer.refreshMinimap(this.game.s); }
    const { s, renderer: r } = this.game; const { world: map } = s; const you = s.you;
    const k = span ? w / span : Math.min(w / map.cols, h / map.rows);
    const cx = span ? clamp(you.x / TILE, w / k / 2, map.cols - w / k / 2) : map.cols / 2; const cy = span ? clamp(you.y / TILE, h / k / 2, map.rows - h / k / 2) : map.rows / 2;
    const px = (x) => Math.round(w / 2 + (x / TILE - cx) * k); const py = (y) => Math.round(h / 2 + (y / TILE - cy) * k);
    ctx.imageSmoothingEnabled = false; ctx.fillStyle = "#0e110d"; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(r.minimap, px(0), py(0), map.cols * k, map.rows * k);
    const dot = (o, c, q) => { ctx.fillStyle = "#15120f"; ctx.fillRect(px(o.x) - q - 1, py(o.y) - q - 1, q * 2 + 2, q * 2 + 2); ctx.fillStyle = c; ctx.fillRect(px(o.x) - q, py(o.y) - q, q * 2, q * 2); };
    for (const b of s.fires) if (burning(b)) dot({ x: (b.c + 0.5) * TILE, y: (b.r + 0.5) * TILE }, "#ff9d4a", 2); if (s.trader) dot(s.trader, "#c98ae0", 2);
    for (const q of PLACES) if (s.known[q.id]) { const left = stageOf(s, q.id); dot({ x: (q.c + 0.5) * TILE, y: q.r * TILE }, s.known[q.id] === 1 ? "#8f8a94" : left ? "#ffd23f" : "#6d675c", span ? 2 : 3); }
    for (const f of s.falls) dot(f, "#ff7a3c", span ? 3 : 4); if (s.pet) dot(s.pet, "#d9a05b", 1);
    for (const c of s.clans) if (c.met) dot({ x: (c.c + 0.5) * TILE, y: (c.r + 0.5) * TILE }, clanDef[c.id].color, span ? 3 : 4);
    for (const p of s.everyone) if (!p.you && seenAt(s, Math.floor(p.x / TILE), Math.floor(p.y / TILE))) { ctx.fillStyle = "#f4ead0"; ctx.fillRect(px(p.x) - 1, py(p.y) - 1, 2, 2); }
    const m = s.building(you.mark); if (m) dot({ x: (m.c + 2) * TILE, y: (m.r + 2) * TILE }, "#ffd23f", span ? 3 : 4);
    for (const p of s.people) if (p.you && p !== you && !p.away) dot(p, "#7fd0ff", 2);
    // Você é uma seta: aponta para onde a câmera olha, ou para onde você está virado.
    const way = this.game.chase ? this.game.camera.yaw : { down: 0, up: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }[you.dir]; const q = span ? 1 : 1.5; ctx.save(); ctx.translate(px(you.x), py(you.y)); ctx.rotate(Math.PI - way); ctx.beginPath(); ctx.moveTo(0, -6 * q); ctx.lineTo(4.5 * q, 5 * q); ctx.lineTo(0, 2.5 * q); ctx.lineTo(-4.5 * q, 5 * q); ctx.closePath(); ctx.lineWidth = 2; ctx.strokeStyle = "#15120f"; ctx.stroke(); ctx.fillStyle = "#fff"; ctx.fill(); ctx.restore();
  }

  reward(q) { this.toast(`Feito! Você ganhou ${Object.entries(q.prize).map(([id, n]) => `${n} de ${ITEMS[id].name.toLowerCase()}`).join(" e ")}.`); this.dirty = true; }
  toast(text) {
    const box = this.$("toasts");
    if (box.lastElementChild?.textContent === text) return;
    const d = document.createElement("div"); d.textContent = text; box.append(d);
    while (box.children.length > 3) box.firstElementChild.remove();
    setTimeout(() => { d.classList.add("out"); setTimeout(() => d.remove(), 400); }, 2600 + text.length * 35);
  }
  fade(work) {
    this.fading = true; this.$("fade").classList.add("on");
    setTimeout(() => { try { work(); } finally { this.render(); setTimeout(() => { this.fading = false; this.$("fade").classList.remove("on"); }, 120); } }, 260);
  }

  /* ---------- Telas ---------- */
  screen(name, html, cls = "soft") { this.modal = name; const o = this.$("overlay"); o.className = `overlay ${cls}`; o.innerHTML = `<div>${html}</div>`; o.scrollTop = 0; o.querySelector(".primary")?.focus({ preventScroll: true }); }
  resume() { this.modal = null; this.$("overlay").innerHTML = ""; this.game.input.reset(); if (this.queue?.length) this.queue.shift()(); }
  message(title, text) { if (this.modal || this.heir) { (this.queue ||= []).push(() => this.message(title, text)); return; } this.screen("message", `<h2>${esc(title)}</h2><p class="lead">${esc(text)}</p><button class="primary" data-menu="resume">Continuar</button>`); }

  title() {
    this.root.classList.add("in-title"); const old = readSave(); const you = old?.society.people.find((p) => p.id === old.society.youId); const n = old?.society.people.length;
    this.screen("title", `<h1>As Minas<br>de Eldor</h1><p class="lead">Um mundo selvagem e as suas mãos. O que vier depois, do primeiro fogo à primeira fábrica, é você quem descobre e constrói.</p>${you ? `<div class="row"><button class="primary" data-menu="load">Continuar com ${esc(you.name)}</button>${old.second ? '<button data-menu="load" data-two="1">Continuar em dois</button>' : ""}<button data-menu="fresh">Novo jogo</button></div><p class="hint">Dia ${Math.floor(old.society.t / 24) + 1}, ${n > 1 ? `${n} pessoas` : "sozinho no mato"}, ${old.society.techs.length} descobertas</p>` : '<div class="row"><button class="primary" data-menu="fresh">Novo jogo</button></div>'}${controls()}`, "title");
  }
  form(id, name = "Kael", sex = "m") { return `<form id="new"><label>Nome <input name="name" value="${name}" maxlength="14" autocomplete="off"></label><fieldset><legend>Aparência</legend><label><input type="radio" name="sex" value="m" ${sex === "m" ? "checked" : ""}> Cabelo curto</label><label><input type="radio" name="sex" value="f" ${sex === "f" ? "checked" : ""}> Cabelo longo</label></fieldset></form>`; }
  fresh() { this.screen("title", `<h2>Quem é você?</h2>${readSave() ? '<p class="lead">Começar de novo apaga o jogo salvo neste navegador.</p>' : ""}${this.form()}<div class="row"><button class="primary" data-menu="create">Acordar no mato</button><button data-menu="title">Voltar</button></div><p class="hint">Para jogar em dois, comece e escolha “Jogar em 2” no menu de pausa.</p>`, "title"); }
  create() { const f = new FormData(this.$("new")); const g = this.game.game; g.erase(); g.start(false, { name: (f.get("name") || "").trim() || "Kael", sex: f.get("sex") }); }
  load(d) { this.game.game.start(true, {}, d.two ? true : null); }
  begin() { this.menus(); this.$("toasts").innerHTML = ""; this.deviceChanged(); this.root.classList.remove("in-title"); this.modal = null; this.heir = false; this.queue = []; this.$("overlay").innerHTML = ""; this.last = {}; this.closePanels(); }
  intro() { this.message(`Você é ${this.game.s.you.name}`, "Você acorda sozinho, sem casa, sem ferramentas e sem nada no bolso. Há galhos e pedras soltas pelo chão, frutas nos arbustos e um rio por perto. Junte um pouco de tudo: as ideias vêm do que passa pelas suas mãos, e aparecem em Descobertas. Siga a meta no canto da tela: cada uma dá um prêmio. Um velho anda por perto e sabe muita coisa. E antes da noite, tenha um fogo."); }
  pause() { this.closePanels(); this.screen("pause", `<h2>Pausa</h2><div class="row"><button class="primary" data-menu="resume">Continuar</button><button data-menu="keep">Salvar</button>${this.game.renderer.is3d ? `<button data-menu="flip">Câmera ${this.game.camera.behind ? "de cima" : "de trás"}</button>` : ""}<button data-menu="sound">${this.game.audio.muted ? "Ligar" : "Desligar"} som</button>${this.game.game.seats.length > 1 ? `<button data-menu="part">Tirar o jogador 2</button>` : `<button data-menu="pair">Jogar em 2</button>`}<button data-menu="leave">Salvar e sair</button></div><p class="hint">O jogo também salva sozinho a cada 45 segundos e quando você dorme.</p>${controls()}`); }
  pair() { this.screen("pause", `<h2>Jogar em dois</h2><p class="lead">A tela se divide. O jogador 2 usa um controle; com dois controles, cada um fica com o seu. Personagem, mochila, casa e dinheiro são separados; o mundo e as descobertas são os mesmos.</p>${this.game.game.second ? "" : this.form("pair", "Mira", "f")}<div class="row"><button class="primary" data-menu="joinTwo">Entrar</button><button data-menu="pause">Voltar</button></div>`); }
  joinTwo() { const f = this.$("new") && new FormData(this.$("new")); const g = this.game.game; this.resume(); g.join(f ? { name: (f.get("name") || "").trim() || "Mira", sex: f.get("sex") } : {}); }
  part() { this.resume(); this.game.game.part(); }
  keep() { this.toast(this.game.save() ? "Progresso salvo." : "O navegador bloqueou o salvamento."); }
  sound() { this.game.audio.toggle(); this.pause(); }
  leave() { this.game.save(); this.game.game.leave(); }
  /** Uma descoberta: o que é e o que passa a ser possível. */
  found(d) { const show = () => { this.closePanels(); this.screen("found", `${foundText(d)}<button class="primary" data-menu="resume">Continuar</button>`); }; if (this.modal) (this.queue ||= []).push(show); else show(); }
  explored(p, stage, finds, hurt) { const show = () => this.screen("found", `<p class="kicker">${esc(placeById[p.id].name)}</p><h2>${stage.name}</h2><p class="lead">${stage.lore}</p>${finds.length ? `<p>Achado: <b>${finds.map((f) => FINDS[f]).join(", ")}</b>.</p>` : ""}${Object.keys(stage.items).length ? `<p>Você leva: ${Object.entries(stage.items).map(([id, n]) => `${icon(id)}${num(n)}`).join(" ")}</p>` : ""}${stage.coins ? `<p>Moedas antigas: ${stage.coins}.</p>` : ""}${stage.clue.length ? '<p class="hint">Uma pista de outro lugar foi marcada no mapa.</p>' : ""}${hurt ? `<p class="warn">Você se feriu e perdeu ${num(hurt)} de saúde.</p>` : ""}<button class="primary" data-menu="resume">Continuar</button>`); if (this.modal) (this.queue ||= []).push(show); else show(); }
  succession(list) {
    this.heir = list; const s = this.game.s;
    this.closePanels();
    this.screen("heir", `<h2>${esc(s.you.name)} descansou aos ${Math.floor(s.you.age)} anos</h2><p class="lead">A vida segue. Quem continua esta história?</p><div class="heirs">${list.map((p) => `<button data-menu="choose" data-id="${p.id}">${face(p, s.era)}<b>${esc(p.name)}</b><span>${Math.floor(p.age)} anos, ${p.parents.includes(s.youId) ? "da sua família" : "da comunidade"}</span></button>`).join("")}</div><p class="hint">Filhos herdam 95% do dinheiro e metade da experiência. Outros herdam 80% e um terço.</p>`);
  }
  choose(d) { const p = this.game.s.person(+d.id); this.heir = false; this.game.inherit(p); this.resume(); this.last = {}; this.toast(`Agora você é ${p.name}.`); }
}
export { btn, num };
