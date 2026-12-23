import { TILE, clamp } from "../core/util.js";
import { eraOf } from "../data/eras.js";
import { SEASONS } from "../sim/time.js";
import { eraProgress } from "../sim/Growth.js";
import { icon, face, btn, meter, esc, num } from "./html.js";
import { bindCharts } from "./charts.js";
import { COMMANDS } from "./commands.js";
import { PadNav } from "./PadNav.js";
import { readSave } from "../core/Save.js";
import * as self from "./panels/self.js";
import * as economy from "./panels/economy.js";
import * as world from "./panels/world.js";
import { buildingCard, fireCard } from "./panels/places.js";
import { lotCard, furnitureCard, toolsBar } from "./panels/property.js";
import { placeCard } from "./panels/cityPlaces.js";
import { company } from "./panels/company.js";
import { jobs, property, classes, classStep } from "./panels/work.js";

/* UI — moldura: HUD, painéis, janelas e telas. O conteúdo vem de panels/ e as ações saem por commands.js. */
export const PANELS = [
  ["you", "Personagem", "H", "clothes", self.you], ["bag", "Mochila", "I", "hide", self.bag], ["craft", "Fabricar", "C", "toolStone", self.craft], ["build", "Construir", "B", "plank", economy.build],
  ["market", "Mercado", "K", "berry", economy.market], ["finance", "Finanças", "F", "jewel", economy.finance], ["jobs", "Profissões", "J", "toolIron", self.jobs], ["tech", "Descobertas", "T", "book", world.tech],
  ["people", "População", "O", "garment", world.people], ["society", "Sociedade", "G", "brick", world.society], ["history", "Histórico", "", "pottery", economy.history], ["map", "Mapa", "M", "crystal", world.map]
];
/** Na Cidade, empresas e imóveis ocupam o lugar da obra pública; "Sociedade" mostra as classes. */
const CITY = [
  PANELS[0], PANELS[1], PANELS[2], ["jobs", "Empregos", "J", "toolIron", jobs], ["property", "Imóveis", "L", "brick", property], ["company", "Empresas", "V", "machine", company], ["market", "Atacado", "K", "berry", economy.market], PANELS[5],
  PANELS[8], ["society", "Sociedade", "G", "suit", classes], PANELS[7], PANELS[10], PANELS[11]
];
const ALIAS = { city: { build: "property" }, fire: { property: "build", company: "finance" } };
const CONTROLS = [["W A S D", "andar"], ["Espaço, E ou clique", "coletar, falar, usar"], ["R", "comer"], ["1 2 3 e P", "velocidade e pausa"], ["Roda do mouse", "aproximar ou afastar"], ["Shift", "correr"], ["I C K F", "mochila, fabricar, mercado, finanças"], ["J L V", "empregos, imóveis, empresas (Cidade)"], ["B T O G M", "construir, descobertas, população, sociedade, mapa"], ["N", "som"], ["Controle", "A agir, X comer, Y mochila, RT correr, LB e RB tempo, Start menu"]];
const controls = () => `<dl class="controls">${CONTROLS.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;

export class UI {
  constructor(game) {
    this.game = game; this.root = game.root; this.nav = new PadNav(this);
    this.dirty = true; this.tab = null; this.card = null; this.last = {};
    this.mini = this.$("minimap").getContext("2d");
    this.menus();
    if (window.matchMedia("(pointer: coarse)").matches) document.body.classList.add("touching");
    window.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") document.body.classList.add("touching"); }, { capture: true });
    this.root.addEventListener("click", (e) => this.game.as(() => this.click(e)));
    bindCharts(this.$("page"));
    setTimeout(() => game.input.bindTouch(this.$("stick"), this.root.querySelectorAll("[data-act]")));
  }

  menus() {
    const list = this.panels(); if (this.menuOf === list) return; this.menuOf = list;
    this.$("toolbar").innerHTML = list.map(([id, name, key, ic]) => `<button data-open="${id}" title="${name}${key ? ` (${key})` : ""}">${icon(ic)}<span>${name}</span></button>`).join("");
    this.$("tabs").innerHTML = list.map(([id, name, , ic]) => `<button data-open="${id}">${icon(ic)}<span>${name}</span></button>`).join("");
    this.root.classList.toggle("city", list === CITY);
  }
  /** Os ids se repetem quando há duas vistas; a busca é sempre dentro da própria. */
  $(id) { return this.root.querySelector("#" + id); }

  click(e) {
    const el = e.target.closest("button");
    if (!el) return;
    const d = el.dataset; const g = this.game;
    if (d.do) {
      if (el.getAttribute("aria-disabled") === "true") { if (el.title) this.toast(el.title); return; }
      const err = COMMANDS[d.do](g, d, this);
      if (typeof err === "string") g.say(err); else if (!["sell", "buy", "eat", "gift", "use"].includes(d.do)) g.sfx("ui");
      this.render();
    } else if (d.open) { if (this.tab === d.open && !el.closest("#tabs")) this.closePanels(); else this.open(d.open); } else if ("close" in d) this.closePanels();
    else if (d.speed) { g.game.setSpeed(+d.speed); } else if (d.menu) this[d.menu](d); else if (el.id === "minimap-btn") this.toggle("map"); else if (el.id === "menu-btn") this.pause();
    else return;
    el.blur?.();
  }
  /** Ações sem volta pedem um segundo clique. */
  sure(d, text) { const k = d.do + d.b; if (this.armed === k) { this.armed = null; return true; } this.armed = k; this.toast(`${text}: clique de novo.`); return false; }

  blocking() { return !!(this.tab || this.card || this.modal || this.fading); }
  /** Com dois jogadores, só estas telas param o mundo para ambos. */
  stops() { return ["pause", "heir", "title"].includes(this.modal); }
  cycle(d) { if (!this.tab || this.modal) return; const list = this.panels(); const i = list.findIndex((p) => p[0] === this.tab); this.nav.clear(); this.open(list[(i + d + list.length) % list.length][0]); }
  back() { this.nav.clear(); if (this.modal === "message" || this.modal === "era" || this.modal === "pause") this.resume(); else if (!this.modal) this.closePanels(); }
  panels() { return this.game.s?.city ? CITY : PANELS; }
  real(id) { return ALIAS[this.game.s.city ? "city" : "fire"][id] || id; }
  padNotice(on) { this.waiting = on; this.dirty = true; }
  deviceChanged() {
    const pad = this.game.input.device === "pad"; const k = (a) => this.game.input.label(a);
    this.root.classList.toggle("on-pad", pad); this.last.prompt = null; this.dirty = true;
    this.$("prompt").firstElementChild.textContent = k("act");
    this.$("pad-hints").hidden = !pad;
    this.$("pad-hints").innerHTML = [["A", "agir"], ["X", "comer"], ["Y", "mochila"], ["RT", "correr"], ["LB RB", "tempo"], ["Start", "menu"]].map(([b, t]) => `<span><kbd>${b}</kbd>${t}</span>`).join("");
    if (!pad) this.nav.clear();
    if (this.game.builder) this.tools(this.game.builder);
  }
  toggle(id) { id = this.real(id); if (this.tab === id) this.closePanels(); else if (!this.modal && !this.fading) this.open(id); }
  open(id) { id = this.real(id); if (this.game.mode !== "play") return; this.card = null; this.tab = id; this.$("dialog").hidden = true; this.$("book").hidden = false; this.game.input.reset(); this.last.page = null; this.render(); this.$("page").scrollTop = 0; const now = this.$("page").querySelectorAll(".tree section")[this.game.s.era - 1]; if (now) now.parentElement.scrollLeft = now.offsetLeft - now.parentElement.offsetLeft - 200; }
  closePanels() { this.tab = null; this.card = null; this.armed = null; this.$("book").hidden = true; this.$("dialog").hidden = true; this.dirty = true; }
  escape() { if (this.tab || this.card) this.closePanels(); else if (this.modal === "pause") this.resume(); else if (!this.modal) this.pause(); }

  person(p, near = true) { if (near) this.game.act.talk(p); this.show(() => world.personCard(this.game, p)); }
  building(b) { this.show(() => (this.game.s.buildings.includes(b) ? (this.game.s.city ? placeCard : b.lot ? lotCard : buildingCard)(this.game, b) : null)); }
  furniture(o) { this.show(() => furnitureCard(this.game, o)); }
  /** Barra do modo obra; null a esconde. */
  tools(q) { const el = this.$("tools"); el.hidden = !q; this.root.classList.toggle("designing", !!q); if (!q) { this.dirty = true; return; } const x = el.querySelector(".tool-list")?.scrollLeft; el.innerHTML = toolsBar(this.game, q); const list = el.querySelector(".tool-list"); if (this.toolTab === q.tab && x) list.scrollLeft = x; this.toolTab = q.tab; const on = list.querySelector(".on"); if (on) { if (on.offsetLeft < list.scrollLeft) list.scrollLeft = on.offsetLeft; else if (on.offsetLeft + on.offsetWidth > list.scrollLeft + list.clientWidth) list.scrollLeft = on.offsetLeft + on.offsetWidth - list.clientWidth; } }
  fire() { this.show(() => fireCard(this.game)); }
  show(make) { this.card = make; this.tab = null; this.$("book").hidden = true; this.game.input.reset(); this.render(); this.$("dialog").scrollTop = 0; }

  render() {
    this.dirty = true;
    const g = this.game;
    if (this.tab) {
      const [, name, , , make] = this.panels().find((p) => p[0] === this.tab);
      const page = this.$("page"); const top = page.scrollTop; const side = page.querySelector(".tree")?.scrollLeft;
      this.$("page-title").textContent = name;
      page.innerHTML = make(g, this); page.scrollTop = top; if (side && page.querySelector(".tree")) page.querySelector(".tree").scrollLeft = side;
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
    const e = eraOf(s.era);
    this.set("money", g.coins(you.money));
    this.width("hp-bar", you.health / 100); this.width("food-bar", you.food / 100); this.width("rest-bar", you.rest / 100);
    const hud = this.$("hud"); hud.classList.toggle("low-food", you.food < 20); hud.classList.toggle("low-rest", you.rest < 12); hud.classList.toggle("low-hp", you.health < 35);
    const m = Math.floor(s.hour * 6) * 10;
    this.set("clock", `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
    this.set("date", `${SEASONS[s.season]}, ano ${s.year}`);
    this.set("place", this.root.clientWidth <= 820 ? `${SEASONS[s.season]}, ano ${s.year}` : g.s.city ? this.district(you) : `${e.place} de Eldor`);
    this.prompt();
    if ((this.miniT = (this.miniT || 0) - dt) <= 0) { this.miniT = 0.2; this.drawMap(this.mini, 120, 96, 56); if (this.last.speed !== g.speed) { this.last.speed = g.speed; this.root.querySelectorAll("[data-speed]").forEach((b) => b.classList.toggle("on", [0, 1, 3, 8][+b.dataset.speed] === g.speed)); } }
    if (this.dirty || (this.slowT = (this.slowT || 0) - dt) <= 0) { this.dirty = false; this.slowT = 0.5; this.slow(e); }
  }
  district(p) { const { s } = this.game; const c = p.x / TILE; const r = p.y / TILE; const b = s.buildings.filter((x) => x.zone).map((x) => [Math.hypot(Math.max(x.c - c, 0, c - x.c - x.w), Math.max(x.r - r, 0, r - x.r - x.h)), x]).sort((a, z) => a[0] - z[0])[0]; return b && b[0] < 7 ? s.zoneName(b[1]) : "Arredores de Eldor"; }
  slow(e) {
    const g = this.game; const s = g.s; const you = s.you; const q = eraProgress(s);
    if (this.last.accent !== e.accent) { this.last.accent = e.accent; this.root.style.setProperty("--accent", e.accent); }
    this.html("portrait", face(you, s.era)); this.set("name", you.name);
    if (s.city) { const c = classStep(s, you); this.set("era-name", c.now.name); this.width("era-bar", c.k); this.set("era-next", c.next ? `Patrimônio para ${c.next.name.toLowerCase()}: ${num(c.goal)}` : "O topo da cidade"); } else {
    this.set("era-name", e.name); this.width("era-bar", q ? q.k : 1);
    this.set("era-next", q ? `${s.people.length} habitantes · ${Math.round(q.k * 100)}% para a ${q.era.name}` : `${s.people.length} habitantes`); }
    const tips = [];
    if (you.cold) tips.push("Está frio: fique junto ao fogo, vista roupas ou guarde lenha em casa.");
    if (you.rest < 12) tips.push(s.city ? (you.home == null ? "Você está exausto. Alugue uma cama ou durma no banco da praça." : "Você está exausto. Volte para casa e durma.") : "Você está exausto. Durma em casa ou junto à fogueira.");
    if (you.food < 20) tips.push(`Você está com fome. Pressione ${g.input.label("eat")} para comer.`);
    if (s.city && you.hyg < 22) tips.push("Você precisa de um banho: ninguém contrata assim.");
    if (you.parcel) { const h = you.parcel.until - s.t; tips.push(h > 0 ? `Pacote para ${s.nameOf(s.building(you.parcel.to))}: ${num(h, 1)} h.` : "O pacote está atrasado."); }
    if (this.waiting) tips.push("Conecte um controle para o jogador 2.");
    this.html("tracker", tips.map((t) => `<div class="tip">${t}</div>`).join("") + g.nextGoals().map((x) => `<div><span>${x.text}</span>${meter(x.k)}</div>`).join(""));
  }

  prompt() {
    const g = this.game; const w = g.busy;
    if (this.$("busy").hidden !== !w) this.$("busy").hidden = !w;
    if (w) { this.set("busy b", w.text); this.width("busy i", 1 - w.left / w.all); this.set("busy small", `${g.input.label("back")} interrompe`); } const el = this.$("prompt");
    const f = !this.blocking() && !g.buildType && !g.builder && !w ? g.focus : null;
    if (el.hidden !== !f) el.hidden = !f;
    if (!f) return;
    if (this.last.prompt !== f.label) { this.last.prompt = f.label; el.lastElementChild.textContent = f.label; el.classList.toggle("locked", !!f.locked); }
    const z = g.renderer.zoom;
    el.style.transform = `translate(-50%,-100%) translate(${Math.round(clamp((f.x - g.camera.x) * z, 110, this.root.clientWidth - 110))}px,${Math.round(clamp((f.y - g.camera.y) * z, 90, this.root.clientHeight - 90))}px)`;
  }

  drawMap(ctx, w, h, span) {
    const { s, renderer: r } = this.game; const { world: map } = s; const you = s.you;
    const k = span ? w / span : Math.min(w / map.cols, h / map.rows);
    const cx = span ? clamp(you.x / TILE, w / k / 2, map.cols - w / k / 2) : map.cols / 2; const cy = span ? clamp(you.y / TILE, h / k / 2, map.rows - h / k / 2) : map.rows / 2;
    const px = (x) => Math.round(w / 2 + (x / TILE - cx) * k); const py = (y) => Math.round(h / 2 + (y / TILE - cy) * k);
    ctx.imageSmoothingEnabled = false; ctx.fillStyle = "#0e110d"; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(r.minimap, px(0), py(0), map.cols * k, map.rows * k);
    const dot = (o, c, q) => { ctx.fillStyle = "#15120f"; ctx.fillRect(px(o.x) - q - 1, py(o.y) - q - 1, q * 2 + 2, q * 2 + 2); ctx.fillStyle = c; ctx.fillRect(px(o.x) - q, py(o.y) - q, q * 2, q * 2); };
    if (!s.city) dot({ x: (map.center.c + 0.5) * TILE, y: map.center.r * TILE }, "#ff9d4a", 2);
    for (const p of s.people) if (!p.you) { ctx.fillStyle = "#f4ead0"; ctx.fillRect(px(p.x) - 1, py(p.y) - 1, 2, 2); }
    const m = s.building(you.mark); if (m) dot({ x: (m.c + 2) * TILE, y: (m.r + 2) * TILE }, "#ffd23f", span ? 3 : 4);
    for (const p of s.people) if (p.you && p !== you && !p.away) dot(p, "#7fd0ff", 2);
    dot(you, "#fff", 2);
  }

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
    this.root.classList.add("in-title");
    const card = (kind, name, text, sub) => { const old = readSave(kind); const you = old?.society.people.find((p) => p.id === old.society.youId); return `<section><h2>${name}</h2><p>${text}</p>${you ? `<div class="row"><button class="primary" data-menu="load" data-kind="${kind}">Continuar com ${esc(you.name)}</button>${old.second ? `<button data-menu="load" data-kind="${kind}" data-two="1">Continuar em dois</button>` : ""}<button data-menu="fresh" data-kind="${kind}">Novo jogo</button></div><p class="hint">${sub(old)}</p>` : `<button class="primary" data-menu="fresh" data-kind="${kind}">Começar</button>`}</section>`; };
    this.screen("title", `<h1>As Minas<br>de Eldor</h1><div class="modes">${card("city", "A Cidade", "Você desce do ônibus sem nada. Trabalhe, alugue um quarto, construa sua casa e abra empresas em uma cidade que vive com ou sem você.", (o) => `Dia ${Math.floor(o.society.t / 24)}, ${o.society.people.length} habitantes`)}${card("fire", "A Fogueira", "Doze pessoas em volta do fogo. Leve um vale inteiro da Idade da Pedra à Era Moderna.", (o) => `${eraOf(o.society.era).name}, dia ${Math.floor(o.society.t / 24)}, ${o.society.people.length} habitantes`)}</div>${controls()}`, "title");
  }
  form(id, name = "Kael", sex = "m") { return `<form id="new"><label>Nome <input name="name" value="${name}" maxlength="14" autocomplete="off"></label><fieldset><legend>Aparência</legend><label><input type="radio" name="sex" value="m" ${sex === "m" ? "checked" : ""}> Cabelo curto</label><label><input type="radio" name="sex" value="f" ${sex === "f" ? "checked" : ""}> Cabelo longo</label></fieldset></form>`; }
  fresh(d) { const kind = d.kind || "city"; const old = readSave(kind); this.screen("title", `<h2>${kind === "city" ? "A Cidade" : "A Fogueira"}</h2>${old ? '<p class="lead">Começar de novo apaga o jogo salvo deste modo neste navegador.</p>' : ""}${this.form()}<div class="row"><button class="primary" data-menu="create" data-kind="${kind}">${kind === "city" ? "Descer do ônibus" : "Acender a fogueira"}</button><button data-menu="title">Voltar</button></div><p class="hint">Para jogar em dois, comece e escolha “Jogar em 2” no menu de pausa.</p>`, "title"); }
  create(d) { const f = new FormData(this.$("new")); const g = this.game.game; const kind = d.kind || "fire"; g.erase(kind); g.start(false, { name: (f.get("name") || "").trim() || "Kael", sex: f.get("sex") }, kind); }
  load(d) { this.game.game.start(true, {}, d.kind || "fire", d.two ? true : null); }
  begin() { this.menus(); this.$("toasts").innerHTML = ""; this.deviceChanged(); this.root.classList.remove("in-title"); this.modal = null; this.heir = false; this.queue = []; this.$("overlay").innerHTML = ""; this.last = {}; this.closePanels(); }
  intro() { if (this.game.s.city) { this.message(`${this.game.s.you.name}, bem-vindo a Eldor`, "Você desceu do ônibus sem dinheiro, sem casa e sem conhecer ninguém. Siga a rua para leste até a Prefeitura, no centro: lá há bicos, vagas de emprego e quartos para alugar. Daqui em diante, tudo o que você tiver será construído por você."); const { you, buildings } = this.game.s; you.mark = buildings.find((b) => b.pub === "hall")?.id; return; } this.message(`Você é ${this.game.s.you.name}`, "Você não tem casa, nem ferramentas, e quase nada para comer. Os outros também não. Pegue galhos e pedras soltas, faça sua primeira ferramenta e venda o que colher junto à fogueira. O resto do vale trabalha, negocia e cresce com você."); }
  pause() { this.closePanels(); this.screen("pause", `<h2>Pausa</h2><div class="row"><button class="primary" data-menu="resume">Continuar</button><button data-menu="keep">Salvar</button><button data-menu="sound">${this.game.audio.muted ? "Ligar" : "Desligar"} som</button>${this.game.game.seats.length > 1 ? `<button data-menu="part">Tirar o jogador 2</button>` : `<button data-menu="pair">Jogar em 2</button>`}<button data-menu="leave">Salvar e sair</button></div><p class="hint">O jogo também salva sozinho a cada 45 segundos e quando você dorme.</p>${controls()}`); }
  pair() { this.screen("pause", `<h2>Jogar em dois</h2><p class="lead">A tela se divide. O jogador 2 usa um controle; com dois controles, cada um fica com o seu. Personagem, dinheiro, casa e metas são separados, e a cidade é a mesma.</p>${this.game.game.second ? "" : this.form("pair", "Mira", "f")}<div class="row"><button class="primary" data-menu="joinTwo">Entrar</button><button data-menu="pause">Voltar</button></div>`); }
  joinTwo() { const f = this.$("new") && new FormData(this.$("new")); const g = this.game.game; this.resume(); g.join(f ? { name: (f.get("name") || "").trim() || "Mira", sex: f.get("sex") } : {}); }
  part() { this.resume(); this.game.game.part(); }
  keep() { this.toast(this.game.save() ? "Progresso salvo." : "O navegador bloqueou o salvamento."); }
  sound() { this.game.audio.toggle(); this.pause(); }
  leave() { this.game.save(); this.game.game.leave(); }
  era(e) {
    const show = () => { this.closePanels(); this.screen("era", `<p class="kicker">Ano ${this.game.s.year}</p><h1 style="color:${e.accent}">${e.name}</h1><p class="lead">${e.text} O lugar agora é ${e.place === "Povoado" || e.place === "Acampamento" ? "um" : "uma"} ${e.place.toLowerCase()}, e o dinheiro se conta em ${e.coin[1]}.</p><button class="primary" data-menu="resume">Continuar</button>`); };
    if (this.modal) (this.queue ||= []).push(show); else show();
  }
  succession(list) {
    this.heir = list; const s = this.game.s;
    this.closePanels();
    this.screen("heir", `<h2>${esc(s.you.name)} descansou aos ${Math.floor(s.you.age)} anos</h2><p class="lead">O vale segue. Quem continua esta história?</p><div class="heirs">${list.map((p) => `<button data-menu="choose" data-id="${p.id}">${face(p, s.era)}<b>${esc(p.name)}</b><span>${Math.floor(p.age)} anos, ${p.parents.includes(s.youId) ? "da sua família" : "da comunidade"}</span></button>`).join("")}</div><p class="hint">Filhos herdam 95% do dinheiro e metade da experiência. Outros herdam 80% e um terço.</p>`);
  }
  choose(d) { const p = this.game.s.person(+d.id); this.heir = false; this.game.inherit(p); this.resume(); this.last = {}; this.toast(`Agora você é ${p.name}.`); }
}
export { btn, num };
