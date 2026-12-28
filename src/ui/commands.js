import { take } from "../sim/bag.js";
import { recipeById } from "../data/recipes.js";
import { FOLK } from "../play/folkActions.js";
import { Builder } from "../play/Builder.js";
import { HOME_USES } from "../play/furnishing.js";

/* COMANDOS — cada botão com data-do="x" chama a função x. Devolver texto mostra o motivo da recusa. */
const b = (g, d) => g.s.building(+d.b);
const who = (g, d) => g.s.person(+d.p);
const piece = (g, d) => g.s.world.st.furn.get(+d.o);
export const COMMANDS = {
  folk: (g, d) => FOLK[d.f](g, d), clan: (g, d, ui) => { ui.closePanels(); ui.clan(g.s.clans.find((c) => c.id === d.id)); },
  open: (g, d, ui) => { ui.closePanels(); ui.open(d.id); },
  pick: (g, d, ui) => { ui.item = d.id; }, ware: (g, d, ui) => { ui.ware = ui.ware === d.id ? null : d.id; }, cat: (g, d, ui) => { ui.cat = d.id; }, sort: (g, d, ui) => { ui.sort = d.id; }, table: (g, d, ui) => { ui.table = d.v === "1"; },
  eat: (g) => g.act.askEat(), use: (g, d) => g.act.useItem(d.id), drop: (g, d) => { take(g.s.you.inv, d.id, 1); },
  set: (g, d, ui) => { ui[d.k] = d.v; },
  experiment: (g, d) => g.act.experiment(d.id), explore: (g, d) => g.act.explore(d.id), stoke: (g, d) => g.act.stoke(b(g, d), +d.n), toil: (g, d) => g.act.toil(b(g, d), +d.h),
  invite: (g, d) => g.act.invite(who(g, d)), "let-go": (g, d, ui) => ui.sure(d, "Dispensar") && g.act.letGo(who(g, d)), raise: (g, d) => g.act.raisePay(who(g, d), +d.k),
  task: (g, d) => { if (!d.kind) return g.act.task(who(g, d), null); const t = { kind: d.kind }; if (d.item) t.item = d.item; if (d.r) { t.r = d.r; t.max = 60; } if (d.b) t.b = +d.b; if (d.kind === "haul") { t.from = +d.from; t.to = +d.to; if (!t.from || !t.to || t.from === t.to) return "Escolha dois lugares diferentes."; } return g.act.task(who(g, d), t); },
  "task-max": (g, d) => { const t = who(g, d).task; if (t) t.max = +d.n; }, "haul-set": (g, d, ui) => { (ui.haul ||= {})[d.k] = +d.id; },
  stock: (g, d) => g.act.stock(b(g, d), d.id, +d.n), "stock-all": (g, d) => g.act.stockAll(b(g, d)), machine: (g, d, ui) => { const o = piece(g, d); if (!o) return "A máquina não está mais aqui."; ui.furniture(o); },
  repair: (g, d) => g.act.repair(b(g, d), piece(g, d)), auto: (g, d) => g.act.setAuto(b(g, d), piece(g, d)), "auto-recipe": (g, d) => g.act.setRecipe(b(g, d), piece(g, d), d.id), link: (g, d) => g.act.link(b(g, d), d), unlink: (g, d) => g.act.unlink(+d.i),
  sleep: (g, d, ui) => { const e = g.act.sleep(); if (!e) ui.closePanels(); return e; },
  sell: (g, d) => g.act.sell(d.id, +d.n), buy: (g, d) => g.act.buy(d.id, +d.n),
  craft: (g, d) => g.act.craft(recipeById[d.id], +d.n),
  design: (g, d, ui) => { const x = b(g, d); if (g.s.bossId(x) !== g.s.youId) return "Este imóvel não é seu."; if (x.site) return "Espere a obra terminar."; if (!g.act.near(x)) return "Vá até o imóvel para construir."; ui.closePanels(); new Builder(g, x); },
  "tool-tab": (g, d) => { g.builder?.setTab(d.id); }, "tool-pick": (g, d) => { g.builder?.choose(d.id); }, "tool-turn": (g) => { g.builder?.action("rotate"); }, "tool-close": (g) => { g.builder?.close(); },
  furn: (g, d, ui) => {
    const o = g.s.world.st.furn.get(+d.o); if (!o) return "Este móvel não está mais aqui."; const lot = g.s.building(o.b);
    if (d.use === "keep") return HOME_USES.store(g, lot, d.id, 1e9); if (d.use === "take") return HOME_USES.store(g, lot, d.id, -1e9); if (d.use === "snack") return HOME_USES.snack(g, lot);
    const e = HOME_USES[d.use](g, o); if (!e && !["dress", "dine"].includes(d.use)) ui.closePanels(); return e;
  },
  city: (g, d, ui) => (g.act[d.f] ? g.act[d.f](b(g, d), d, ui) : "Isto não dá para fazer aqui."),
  firm: (g, d, ui) => { ui.firm = +d.b; ui.closePanels(); ui.open("company"); }, "firm-pick": (g, d, ui) => { ui.firm = +d.b; }, estate: (g, d, ui) => { ui.estate = d.id; },
  "close-firm": (g, d, ui) => ui.sure(d, "Encerrar a empresa") && g.act.closeFirm(b(g, d)),
  place: (g, d) => { g.setBuild(d.id); },
  manage: (g, d, ui) => { ui.closePanels(); ui.building(g.s.building(+d.id)); },
  person: (g, d, ui) => { ui.closePanels(); ui.person(g.s.person(+d.id), false); },
  gift: (g, d) => g.act.gift(g.s.person(+d.p), d.id), hire: (g, d) => g.act.hire(g.s.person(+d.p)), propose: (g, d) => g.act.propose(g.s.person(+d.p)),
  give: (g, d) => g.act.give(b(g, d)), 
  movein: (g, d) => g.act.moveIn(b(g, d)), rent: (g, d) => { const x = b(g, d); if (x.owner !== g.s.youId) return "Não é seu."; x.rentOut = !x.rentOut; },
  order: (g, d) => { const x = b(g, d); x.order = d.id || null; if (d.id) x.recipe = d.id; }, autosell: (g, d) => { const x = b(g, d); x.autosell = x.autosell === false; },
  dismiss: (g, d) => g.act.dismiss(b(g, d), g.s.person(+d.p)), upgrade: (g, d) => g.act.upgrade(b(g, d)),
  sellb: (g, d, ui) => ui.sure(d, "Confirmar venda") && (ui.closePanels(), g.act.sellBuilding(b(g, d))),
  demolish: (g, d, ui) => ui.sure(d, "Demolir de verdade") && (ui.closePanels(), g.act.demolish(b(g, d))),
  bank: (g, d) => g.act.bank(d.kind, +d.n), donate: (g, d) => g.act.donate(+d.n),
  tax: (g, d) => { g.s.gov.setTax(g.s.gov.tax + +d.n); }, aid: (g) => { g.s.gov.aid = !g.s.gov.aid; }, focus: (g, d) => { g.s.gov.focus = d.v || null; }, mint: (g) => { g.s.gov.mint(100 * g.s.market.level); },
  "place-sel": (g, d, ui) => { ui.place = d.id; ui.cargo = {}; ui.order = {}; },
  load: (g, d, ui) => { const bag = ui[d.kind]; const max = d.kind === "cargo" ? Math.floor(g.s.you.inv[d.id] || 0) : 60; const v = Math.max(0, Math.min(max, (bag[d.id] || 0) + +d.n)); if (v) bag[d.id] = v; else delete bag[d.id]; },
  caravan: (g, d, ui) => {
    const t = g.s.trade; const p = t.places.find((x) => x.id === ui.place);
    const cost = Object.entries(ui.order).reduce((n, [id, q]) => n + t.price(p, id) * 1.12 * q, 0);
    const e = g.act.caravan(ui.place, ui.cargo, ui.order, cost); if (!e) { ui.cargo = {}; ui.order = {}; g.toast("A caravana partiu."); } return e;
  }
};
