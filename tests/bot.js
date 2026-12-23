import { TILE } from "../src/core/util.js";
import { recipeById } from "../src/data/recipes.js";
import { BUILDINGS } from "../src/data/buildings.js";
import { have } from "../src/sim/bag.js";
import { bestTool } from "../src/sim/Labor.js";
import { unlocked, siteReady } from "../src/sim/Growth.js";
import { COMMANDS } from "../src/ui/commands.js";

/*
 * ROBÔ — joga pelos mesmos caminhos de uma pessoa: anda com o direcional, colhe quadro a quadro
 * e usa as ações do jogador. Não altera dinheiro, itens nem tecnologia.
 */
export function createBot(game) {
  const log = []; const problems = [];
  const draw = game.renderer.draw;
  game.ui.fade = (work) => { work(); game.ui.dirty = true; };
  const frame = (n = 1) => { for (let i = 0; i < n; i++) { if (game.ui.modal && !game.ui.heir) { const { x, y } = game.input.stick; game.ui.resume(); Object.assign(game.input.stick, { x, y }); } if (game.ui.heir) game.ui.choose({ id: game.ui.heir[0].id }); game.frame(1 / 30); } };
  const you = () => game.s.you;
  const note = (t) => log.push(`d${game.s.day} ${String(Math.floor(game.s.hour)).padStart(2, "0")}h ${t}`);
  const must = (e, what) => { if (e) problems.push(`${what}: ${e}`); return !e; };

  function walk(x, y, near = 1) {
    const w = game.s.world; const p = you();
    const path = w.finder.find(Math.floor(p.x / TILE), Math.floor(p.y / TILE), Math.floor(x / TILE), Math.floor((y - 4) / TILE), near);
    if (!path) return false;
    for (const k of path) {
      const tx = ((k % w.cols) + 0.5) * TILE; const ty = (Math.floor(k / w.cols) + 0.6) * TILE;
      for (let i = 0; i < 40; i++) { const dx = tx - you().x; const dy = ty - you().y; const d = Math.hypot(dx, dy); if (d < 7) break; game.input.stick.x = dx / d; game.input.stick.y = dy / d; frame(); }
    }
    const p2 = you(); const d = Math.hypot(x - p2.x, y - p2.y) || 1;
    game.input.stick.x = ((x - p2.x) / d) * 0.3; game.input.stick.y = ((y - p2.y) / d) * 0.3; frame(2);
    game.input.stick.x = game.input.stick.y = 0;
    // Chegar de verdade: sem isto o robô "colheria" de longe e o teste não provaria nada.
    const left = Math.hypot(x - you().x, y - you().y);
    if (left > (near + 2) * TILE) { problems.push(`não chegou: faltaram ${Math.round(left)} px`); return false; }
    return true;
  }
  const fire = () => { const c = game.s.world.center; return walk((c.c + 0.5) * TILE, (c.r + 3) * TILE, 0); };
  function market() { const s = game.s; const m = s.buildings.find((b) => b.done && (b.type === "market" || b.type === "hall")); return m ? walk((m.c + 2) * TILE, (m.r + 4) * TILE + 10) : fire(); }

  /** Mochila cheia do que ninguém compra: larga o excesso, como faria uma pessoa. */
  function lighten() { for (const id of Object.keys(you().inv)) while (game.act.load() > game.act.carry() * 0.6 && have(you().inv, id) > 5) COMMANDS.drop(game, { id }); }
  function gather(type, item, n) {
    if (game.act.load() > game.act.carry() * 0.8) lighten();
    const bad = new Set(); const goal = have(you().inv, item) + n;
    for (let i = 0; i < 40 && have(you().inv, item) < goal - 0.05; i++) {
      care();
      const o = game.s.world.nearestNode(type, you().x, you().y, bad);
      if (!o) return false;
      if (!walk(o.x, o.y, type === "shoal" ? 2 : 1)) { bad.add(o.id); continue; }
      let hits = 0;
      while (o.amount > 0.01 && o.cells && have(you().inv, item) < goal - 0.05 && hits++ < 40) { game.focus = game.act.focus(); if (Math.hypot(o.x - you().x, o.y - you().y) > 4 * TILE) { bad.add(o.id); break; } const e = game.act.swing(o); if (e) { if (e.includes("exausto")) { sleep(); break; } return must(e, `colher ${type}`); } frame(11); }
      if (hits > 39) bad.add(o.id);
    }
    return have(you().inv, item) >= goal - 0.1;
  }
  function sleep() { const s = game.s; const h = s.building(you().home); if (h) walk((h.c + 1.5) * TILE, (h.r + BUILDINGS[h.type].h + 0.8) * TILE); else fire(); if (s.hour > 7 && s.hour < 18 && you().rest > 55) return; must(game.act.sleep(), "dormir"); frame(); }
  function care() { const s = game.s; if (you().food < 45) { if (game.act.eat() && s.hour < 21) { game.busy || (game.busy = true, gather("bush", "berry", 8), game.busy = false, game.act.eat()); } } if (s.hour > 20.5 || s.hour < 5) sleep(); }

  function build(type) {
    const s = game.s; const d = BUILDINGS[type];
    const site = s.world.findSite(type); if (!site) return must("sem lugar", type);
    walk((site.c + d.w / 2) * TILE, (site.r + d.h + 1) * TILE);
    game.setBuild(type);
    if (!must(game.act.place(type, site.c, site.r), "marcar " + type)) return false;
    game.setBuild(null);
    const b = s.buildings[s.buildings.length - 1];
    for (let day = 0; day < 12 && !b.done; day++) {
      care();
      for (const id of Object.keys(b.need || {})) { const node = { wood: "tree", fiber: "reed", stone: "rock", clay: "claypit" }[id]; const lack = have(b.need, id) - have(you().inv, id); if (lack > 0 && node) gather(node, id, lack + 0.2); }
      walk((b.c + d.w / 2) * TILE, (b.r + d.h + 0.8) * TILE);
      if (Object.keys(b.need || {}).length) game.act.give(b);
      if (!b.done && siteReady(b)) { if (you().rest < 20) sleep(); if (you().food < 20) { gather("bush", "berry", 10); game.act.eat(); } must(game.act.shift(b, 4), "obra " + type); frame(); }
    }
    note(`${d.name} ${b.done ? "pronta" : "INACABADA"}`);
    return b.done ? b : false;
  }

  function opening() {
    gather("branch", "wood", 2); gather("pebble", "stone", 2);
    must(game.act.craft(recipeById.toolStone, 1), "ferramenta"); frame();
    note(`ferramenta ${bestTool(you())}`);
    gather("bush", "berry", 20); market();
    const money = you().money; must(game.act.sell("berry", 10), "vender"); note(`vendeu frutas por ${(you().money - money).toFixed(1)}`);
    let n = 0; for (const p of [...game.s.people]) { if (p.you || p.age < 5 || n >= 3) continue; walk(p.x, p.y); game.act.talk(p); n++; }
    gather("tree", "wood", 11); gather("reed", "fiber", 7);
    build("shelter"); sleep(); frame(20);
    note(`metas ${game.goalsDone.join(",")}; casa ${you().home}`);
    return state();
  }
  /** Vive `days` dias: trabalha, vende, estuda, constrói negócios e segue as melhores oportunidades. */
  function live(days) {
    const end = game.s.day + days;
    while (game.s.day < end) {
      const s = game.s; care();
      const biz = s.buildings.filter((b) => b.owner === s.youId && BUILDINGS[b.type].jobs);
      const next = ["field", "workshop", "pasture", "bakery"].find((t) => unlocked(s, t) && !biz.some((b) => b.type === t || BUILDINGS[b.type].from === t));
      if (next && you().money > 60 * s.market.level && biz.every((b) => b.done)) { const b = build(next); if (b) game.act.invest(b, you().money * 0.4); }
      const best = [["tree", "wood"], ["rock", "stone"], ["bush", "berry"], ["claypit", "clay"], ["burrow", "meat"], ["reed", "fiber"]].sort((a, b) => s.market.bid(b[1]) * { wood: 1, stone: 0.9, berry: 1.7, clay: 1.1, meat: 0.5, fiber: 1.4 }[b[1]] - s.market.bid(a[1]) * { wood: 1, stone: 0.9, berry: 1.7, clay: 1.1, meat: 0.5, fiber: 1.4 }[a[1]])[0];
      if (!bestTool(you())) { gather("branch", "wood", 2); gather("pebble", "stone", 2); game.act.craft(recipeById.toolStone, 1); }
      gather(...best, 12);
      market(); for (const id of Object.keys(you().inv)) if (!["toolStone", "toolCopper", "toolIron", "berry"].includes(id) && have(you().inv, id) > 1) game.act.sell(id, 999);
      if (have(you().inv, "berry") > 14) game.act.sell("berry", have(you().inv, "berry") - 10);
      if (you().rest > 40 && s.hour < 20) { game.act.study(); frame(); }
      for (const p of s.people.filter((q) => !q.you && q.age > 16).slice(0, 2)) game.act.talk(p);
      if (s.hour > 18.5 || you().rest < 20) sleep(); frame(5);
    }
    return state();
  }
  const state = () => JSON.stringify({ dia: game.s.day, era: game.s.era, pop: game.s.people.length, dinheiro: +you().money.toFixed(1), patrimonio: Math.round(game.s.wealthOf(you())), saude: Math.round(you().health), rep: +you().rep.toFixed(1), metas: game.goalsDone.length, negocios: game.s.buildings.filter((b) => b.owner === game.s.youId).map((b) => `${b.type}${b.done ? "" : "*"}:${b.workers.length}:${Math.round(b.profit || 0)}`), log: log.splice(0), problems: problems.splice(0) });
  return { opening, live, gather, build, sleep, market, fire, walk, frame, state, fast: (on) => { game.renderer.draw = on ? () => {} : draw; } };
}
