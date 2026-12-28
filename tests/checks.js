import { World } from "../src/world/World.js";
import { generateWilds } from "../src/world/wilds.js";
import { Frontier } from "../src/frontier/Frontier.js";
import { startSite, finish } from "../src/sim/Growth.js";
import { learn } from "../src/frontier/discover.js";
import { DISCOVERIES } from "../src/data/discoveries.js";
import { FURNITURE } from "../src/data/furniture.js";
import { PLACES } from "../src/data/places.js";
import { recipeById, RECIPES } from "../src/data/recipes.js";
import { Builder } from "../src/play/Builder.js";
import { bankrupt } from "../src/city/Books.js";
import { have } from "../src/sim/bag.js";

/* CONFERÊNCIAS — cada função exercita um sistema e devolve o que deu errado. Lista vazia quer dizer tudo certo. */
const T = 32;
const VILLAGE = ["knapping", "fire", "shelter", "cordage", "hides", "basketry", "torch", "embers", "charcoal", "loghouse", "crafts", "carpentry", "joinery", "ceramics", "storage", "masonry", "barter", "currency", "village", "seeds"];
const pause = () => new Promise((r) => setTimeout(r));
export const know = (s, ids = DISCOVERIES.map((d) => d.id)) => { for (const id of ids) if (!s.techs.has(id)) learn(s, id, s.you); };
/** Ergue de graça uma construção pronta, perto da fogueira ou de outro lugar. */
export function put(s, type, near = s.world.center, from = 4) {
  for (let k = from; k < 40; k++) for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.283; const c = Math.round(near.c + Math.cos(a) * k); const r = Math.round(near.r + Math.sin(a) * k); if (!s.world.canPlace(type, c, r)) continue; const b = startSite(s, type, c, r, s.youId); b.need = {}; finish(s, b); return b; } return null;
}

/** Toda tela e todo cartão abrem com conteúdo e sem valores quebrados. */
export function audit(g) {
  const { s, ui } = g; const { you } = s; const bad = []; const at = { x: you.x, y: you.y };
  const look = (name, id) => { const el = ui.$(id); const m = el.innerHTML.match(/.{0,50}(undefined|NaN|\[object|Infinity).{0,30}/); if (m) bad.push(`${name}: ${m[0]}`); if (el.textContent.trim().length < 20) bad.push(`${name}: vazio`); if (id === "book") { const p = ui.$("page"); if (p.scrollWidth > p.clientWidth + 1) bad.push(`${name}: transborda`); } };
  const run = (name, f) => { try { f(); } catch (e) { bad.push(`${name}: ${e.message}`); } };
  ui.resume(); for (const [id] of ui.panels()) run(`painel ${id}`, () => { ui.open(id); look(`painel ${id}`, "book"); const keys = [...new Set([...ui.$("book").querySelectorAll('[data-do="set"]')].map((x) => JSON.stringify({ ...x.dataset })))]; for (const k of keys) { const x = [...ui.$("book").querySelectorAll('[data-do="set"]')].find((q) => JSON.stringify({ ...q.dataset }) === k); if (x) { x.click(); look(`painel ${id} ${k}`, "book"); } } }); ui.closePanels();
  const seen = new Set(); const once = (k) => !seen.has(k) && seen.add(k); const own = (b) => (b.owner === you.id ? "meu" : b.owner === "town" ? "de todos" : "de outro");
  for (const b of s.buildings) { const k = [b.type, own(b), b.biz?.kind, b.site?.what, !!b.area, !!b.need].join(); if (once(k)) run(k, () => { Object.assign(you, { x: (b.c + 1) * T, y: (b.r + (b.h || 3) + 0.5) * T }); ui.building(b); look(`lugar ${k}`, "dialog"); }); for (const o of b.furn || []) if (once(o.type + own(b))) run(o.type, () => { Object.assign(you, { x: (o.c + 0.5) * T, y: (o.r + 1.6) * T }); ui.furniture(o); look(`móvel ${o.type}`, "dialog"); }); }
  for (const p of s.people) if (!p.you) run(p.name, () => { ui.person(p); look(`pessoa ${p.name}`, "dialog"); }); for (const p of PLACES) run(p.id, () => { Object.assign(you, { x: (p.c + 0.5) * T, y: (p.r + 1.7) * T }); ui.site(p.id); look(`lugar antigo ${p.id}`, "dialog"); });
  for (const p of [...(s.folk || [])].filter((q, i) => i % 3 === 0 || q.guide)) run(p.name, () => { Object.assign(you, { x: p.x + 20, y: p.y }); ui.person(p); look(`de fora ${p.name}`, "dialog"); }); for (const c of s.clans || []) run(c.id, () => { ui.clan(c); look(`povo ${c.id}`, "dialog"); });
  Object.assign(you, at); ui.closePanels(); return [...new Set(bad)].slice(0, 15);
}

/** Um povoado sem ajuda: as pessoas comem, constroem, abrem comércio e o dinheiro não explode. */
export async function village(days = 160, seed = 7) {
  const s = new Frontier(new World(generateWilds()), { seed }); s.found({ name: "Ana" }); know(s, VILLAGE); put(s, "campfire"); put(s, "depot"); s.t += 120; let trade = 0;
  for (let d = 0; d < days; d++) { for (const f of s.fires) f.fuel = 24; Object.assign(s.you, { food: 90, rest: 90, health: 100 }); for (let i = 0; i < 48; i++) s.advance(0.5); if (s.shops().length) trade++; if (d % 6 === 0) await pause(); }
  return { pop: s.people.length, hungry: s.hungry, joy: s.avgJoy, homes: s.buildings.filter((b) => b.zone && b.beds).length, common: s.buildings.filter((b) => b.common && b.done).length, trade, wage: s.wageAvg };
}

/** Oficina elétrica completa: central, serra sozinha, esteira até o outro terreno e uma equipe com tarefas e diárias. */
export function industry(g) {
  const { s, act } = g; const { you } = s; const bad = []; const must = (e, name) => { if (e) bad.push(`${name}: ${e}`); }; const want = (ok, name) => { if (!ok) bad.push(name); };
  g.ui.resume(); g.ui.fade = (work) => work(); you.money = 1e5; want(act.craft(recipeById.electronics) != null, "dinheiro bastou para fabricar eletrônicos"); you.money = 4000;
  know(s); const a = put(s, "plotM", s.world.center, 14); const b = put(s, "plotM", a, 11); const d = put(s, "dynamo", { c: a.c + 5, r: a.r + 4 }, 6); if (!a || !b || !d) return ["sem lugar para a oficina"]; d.stock.coal = 100; const depot = put(s, "depot");
  const install = (lot, type) => { const q = new Builder(g.one, lot); Object.assign(you, { rest: 100, food: 100, x: (lot.c + 4) * T, y: (lot.r + 5) * T }); for (const [id, n] of Object.entries(FURNITURE[type].goods)) you.inv[id] = have(you.inv, id) + n; const old = new Set(lot.furn); let e = "não coube"; for (let r = lot.r + 1; r < lot.r + 9 && e; r += 2) for (let c = lot.c + 1; c < lot.c + 9 && e; c++) if (s.world.st.fits(lot, type, c, r)) { [q.c, q.r] = [c, r]; e = q.act({ t: "furn", type, goods: FURNITURE[type].goods }); } q.settle(); q.close(); must(e, `instalar ${type}`); return lot.furn.find((o) => !old.has(o)); };
  const o = install(a, "saw"); install(a, "controller"); install(b, "crate"); if (bad.length) return bad; s.advance(0.1); want(act.setAuto(a, o) != null, "máquina ligou sem receita"); const plank = RECIPES.find((r) => r.out.plank && !act.setRecipe(a, o, r.id)); want(plank, "serra sem receita de tábua"); must(act.setAuto(a, o), "ligar sozinha"); a.stock.wood = 30; you.inv.belt = 30; you.inv.machine = 30; must(act.link(a, { to: b.id }), "esteira"); for (let i = 0; i < 48; i++) s.advance(0.5);
  want(have(b.stock, "plank") > 8, `a esteira levou ${have(b.stock, "plank").toFixed(1)} tábuas`); want(d.stock.coal < 100, "a usina não gastou carvão"); want(o.wear > 0, "a máquina não gastou");
  depot.stock = { berry: 90, fiber: 40, toolIron: 3 }; const jobs = [{ kind: "gather", item: "wood", max: 999 }, { kind: "craft", r: "rope", max: 99 }, { kind: "tend" }]; for (const t of jobs) { put(s, "shelter"); const p = s.newcomer({ x: you.x + 20, y: you.y }); must(act.invite(p), "convidar"); must(act.task(p, t), "tarefa"); }
  const money = you.money; const rope = have(depot.stock, "rope"); for (let i = 0; i < 96; i++) { you.food = you.rest = 90; s.advance(0.5); } want(act.team().length === 3, `sobraram ${act.team().length} de 3 ajudantes`); want(you.money < money - 10, "ninguém recebeu diária"); want(s.buildings.some((x) => x.owner === you.id && have(x.stock, "rope") > rope + 3), "a corda não foi feita"); want(s.buildings.some((x) => x.owner === you.id && have(x.stock, "wood") > 5), "a madeira não chegou"); return bad;
}

/** Sem caixa e sem dono que cubra, a empresa quebra e a equipe vai embora. */
export function broke(g) { const { s, act } = g; know(s); g.ui.resume(); s.you.money = 300; const b = put(s, "plotM", s.world.center, 14); b.use = true; s.startBiz(b, "furniture", s.you); if (!b.biz) return ["a loja não abriu"]; bankrupt(s, b); return b.biz || b.workers.length || act.firms().some((x) => x.biz) ? ["a loja continuou aberta"] : []; }

/** Tela de celular: nada fora da tela, nada por cima de nada, e todo botão cabe no dedo. Lista vazia quando está tudo certo. */
export function phone(g) {
  const bad = []; const { ui, s } = g; ui.touch(true); const W = innerWidth; const H = innerHeight; const at = (e) => e.getBoundingClientRect(); const run = (n = 3) => { for (let i = 0; i < n; i++) g.frame(1 / 60); };
  const shown = (q) => [...ui.root.querySelectorAll(q)].filter((e) => { const b = at(e); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== "hidden"; });
  const look = (name, ids) => {
    run(); const list = ids.flatMap((q) => shown(q).map((e) => [e.id || e.dataset.act || e.className || e.textContent, at(e), e]));
    for (const q of ids) if (!shown(q).length) bad.push(`${name}: falta ${q}`);
    for (const [id, b, e] of list) { if (b.left < -0.5 || b.top < -0.5 || b.right > W + 0.5 || b.bottom > H + 0.5) bad.push(`${name}: ${id} fora da tela`); if (e.tagName === "BUTTON" && (b.width < 40 || b.height < 40)) bad.push(`${name}: ${id} pequeno (${Math.round(b.width)}×${Math.round(b.height)})`); }
    list.forEach(([a, p], i) => list.slice(i + 1).forEach(([b, q]) => { if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) bad.push(`${name}: ${a} sobre ${b}`); }));
  };
  const hud = [".self", ".minimap", "#pace", ".tracker", "#stick > b", "#quick", "#act-btn", "#run-btn"];
  look("jogo", [...hud, ".pad .eat"]);
  const o = s.world.objects.find((q) => q.type === "tree"); Object.assign(s.you, s.world.freeSpot(o.x, o.y + 22)); g.camera.follow(s.you, s.world, 9); look("perto de algo", [...hud, ".pad .eat", ...(shown("#prompt").length ? ["#prompt"] : [])]);
  g.setBuild("campfire"); look("colocar", [...hud, ".pad .cancel"]); g.setBuild(null);
  ui.shelf(true); run(); const box = at(ui.$("toolbar")); if (box.left < -1 || box.right > W + 1 || box.top < 0 || box.bottom > H + 1) bad.push("gaveta fora da tela"); for (const b of shown("#toolbar button")) if (at(b).height < 40 || at(b).width < 40) bad.push(`gaveta: ${b.textContent} pequeno`); ui.shelf(false);
  for (const id of ["you", "bag", "craft", "build", "tech", "map"]) { ui.toggle(id); run(); if (!ui.tab) { bad.push(`${id} não abriu`); continue; } const b = at(ui.root.querySelector(".book")); if (b.left < -1 || b.top < -1 || b.right > W + 1 || b.bottom > H + 1) bad.push(`${id}: janela fora da tela`); const page = ui.root.querySelector(".page"); if (page.scrollWidth > page.clientWidth + 1) bad.push(`${id}: rola para o lado`); ui.closePanels(); }
  return [...new Set(bad)];
}
