import { World } from "../src/world/World.js";
import { generateCity } from "../src/city/map.js";
import { City } from "../src/city/City.js";
import { classOf } from "../src/city/Classes.js";
import { CLASSES } from "../src/data/companies.js";
import { profitAvg } from "../src/city/Books.js";

/** Roda a Cidade sem tela. O jogador existe, mas só ocupa um banco da praça (fica imortal e parado). */
export function createCity(seed = 1) { const s = new City(new World(generateCity()), { seed }); s.found(); const you = s.you; s.people.splice(s.people.indexOf(you), 1); s.byId.clear(); s.youId = null; return s; }
const n = (v) => Math.round(v * 10) / 10;
export function report(s) {
  const firms = s.firms(); const shops = s.shops();
  return `d${s.day} pop${s.people.length} adultos${s.adults().length} ocioso${n(s.idle * 100)}% fome${n(s.hungry * 100)}% joy${n(s.avgJoy)} sal${n(s.wageAvg)} idx${n(s.market.index())} gov${n(s.gov.cash)} emit${n(s.gov.minted)} $${n(s.money())} imp${n(s.market.trade.in)} exp${n(s.market.trade.out)} varejo${n(s.retailAvg)} pib${n(s.gdp)} faliu${s.failed} sobe${s.moves.up} cai${s.moves.down} tec${s.techs.size}
  classes ${s.classes.map((k, i) => `${CLASSES[i].name.slice(0, 12)}:${k}`).join(" ")} semteto ${s.people.filter((p) => p.home == null).length} obras ${s.buildings.filter((b) => b.site).map((b) => b.site.what + Math.round((100 * b.site.i) / b.site.list.length) + "%").join(" ")}
  lojas ${shops.map((b) => `${b.biz.kind}[eq${b.workers.length} cli${n(b.biz.guestsAvg || 0)} perd${b.biz.lostYesterday || 0} $${Math.round(b.till)} l${n(profitAvg(b))} m${n(b.biz.markup)}]`).join(" ")}
  prod ${firms.filter((b) => !shops.includes(b)).map((b) => `${b.biz?.kind || b.type}[${b.workers.length}/${b.lot ? (b.machines || []).filter((o) => !o.off).map((o) => o.recipe).join(",") : b.recipe} $${Math.round(b.till)} l${n(profitAvg(b))} w${n(b.wage)}]`).join(" ")}
  mortes ${JSON.stringify(s.deaths)}`;
}
export { classOf };
