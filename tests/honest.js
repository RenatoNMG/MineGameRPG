import { helper } from "./cityplay.js";
import { isOpen } from "../src/city/Shops.js";
import { FURNITURE } from "../src/data/furniture.js";
import { HOME_USES } from "../src/play/furnishing.js";

/* VIDA HONESTA — joga dias inteiros na Cidade sem mexer em dinheiro nem em necessidades.
   Devolve a curva de dinheiro e saúde, para conferir se começar do zero é difícil e possível. */
const FOODS = ["bread", "vegetable", "berry", "meal", "snack"];

export function honest(g, days = 30) {
  const h = helper(g);
  const { at, you } = h;
  const s = () => g.s;
  const hall = h.pub("hall");
  const log = [];
  const errs = {};
  const err = (k, e) => {
    if (e) errs[`${k}: ${e}`] = (errs[`${k}: ${e}`] || 0) + 1;
    return e;
  };
  const run = (hours) => {
    for (let i = 0; i < 4000 && hours > 0; i++) { g.frame(0.1); hours -= g.hoursPassed; }
  };
  const idle = () => {
    for (let i = 0; i < 3000 && g.one.busy; i++) g.frame(0.1);
    if (g.ui.modal) g.ui.resume();
  };
  const eat = () => {
    for (let k = 0; k < 5 && you().food < 70; k++) {
      const own = FOODS.find((id) => you().inv[id] >= 0.98);
      if (own) { g.act.useItem(own); continue; }
      const sells = (o) => o.n >= 1 && FOODS.includes(o.item);
      const shop = s().shops().find((b) => b.biz.kind === "grocery" && isOpen(s(), b) && b.furn.some(sells));
      if (!shop) { err("comida", `nenhuma loja aberta às ${Math.floor(s().hour)}h`); break; }
      at(shop);
      if (err("comprar comida", g.act.shopAt(shop, { id: shop.furn.find(sells).item, n: 1 }))) break;
    }
  };
  const lodging = (b) => !b.use && !b.pub && b.lot && (b.owner === "town" || b.rentOut) && s().vacancy(b) > 0;

  g.ui.resume();
  g.setSpeed(3);
  for (let d = 0; d < days; d++) {
    const start = s().day;
    if (!you().job?.role) {
      at(hall);
      for (const b of s().workplaces()) if (!b.site && g.act.inTouch(b) && g.act.apply(b) == null) break;
    }
    while (s().hour < 8) run(0.5);
    eat();
    const job = you().job?.role ? s().building(you().job.b) : null;
    if (job) { at(job); err("trabalhar", g.act.work(job, { h: 8 })); idle(); }
    eat();
    for (const id of ["unload", "clerk", "sweep"]) {
      if (s().hour > 19 || you().rest < 25 || g.act.gigsLeft() < 1) continue;
      at(hall);
      err("bico", g.act.gig(null, { id }));
      idle();
    }
    eat();
    if (you().home == null) {
      const bed = s().buildings.find((b) => lodging(b) && b.beds > 3) || s().buildings.find(lodging);
      if (bed) err("quarto", g.act.rentBed(bed));
    }
    while (s().hour < 21 && s().day === start) run(0.5);
    const home = s().building(you().home);
    if (home) at(home);
    const tub = (home || hall).furn.filter((o) => FURNITURE[o.type].hyg).sort((a, b) => FURNITURE[b.type].hyg - FURNITURE[a.type].hyg)[0];
    if (tub) { you().x = (tub.c + 0.5) * 32; you().y = (tub.r + 1.4) * 32; err("banho", HOME_USES.wash(g.one, tub)); idle(); } else err("banho", "sem onde se lavar");
    err("dormir", g.act.sleep(home));
    idle();
    for (let i = 0; i < 60 && s().day === start; i++) run(0.5);
    if (d % 3 === 0) log.push(`d${s().day} $${you().money.toFixed(1)} comida ${you().food | 0} energia ${you().rest | 0} saúde ${you().health | 0} higiene ${you().hyg | 0} ${you().job?.role || "-"} casa ${you().home ?? "-"} classe ${you().cls}`);
  }
  return { log, errs };
}
