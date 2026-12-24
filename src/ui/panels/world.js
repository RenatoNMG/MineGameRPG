import { ITEMS } from "../../data/items.js";
import { COMMUNITIES, HOME_XY } from "../../data/communities.js";
import { PLACES } from "../../data/places.js";
import { groupColor, ZONE_COLORS } from "../../rendering/Ground.js";
import { regionOf, stageOf } from "../../frontier/explore.js";
import { where } from "./work.js";
import { icon, btn, num, qty } from "../html.js";

/* MAPA — só o que já se viu, os lugares conhecidos e, com estradas de comércio, os vizinhos. */
/** Lugar antigo como se fosse um prédio, para reaproveitar a descrição de distância. */
const spot = (p) => ({ type: "campfire", c: p.c, r: p.r - 1, w: 1, h: 1 });
function around(g) {
  const s = g.s; const list = PLACES.filter((p) => s.known[p.id]).sort((a, b) => !stageOf(s, a.id) - !stageOf(s, b.id));
  return `<h3>Lugares conhecidos</h3>${list.length ? `<ul class="plain wide">${list.map((p) => `<li><span>${s.known[p.id] === 2 ? p.name : `${p.name} (rumor)`}</span><small>${regionOf(p.c, p.r)}, ${where(g, spot(p))}${stageOf(s, p.id) ? "" : ", já explorado"}</small></li>`).join("")}</ul>` : '<p class="none">Ande para abrir o mapa. Há ruínas, grutas e acampamentos velhos por aí.</p>'}`;
}
export function map(g, ui) {
  const s = g.s; const t = s.trade; const legend = s.settled ? ZONE_COLORS.map(([k, n]) => `<span><i style="background:${k}"></i>${n}</span>`).join("") : ["Moradia", "Campo", "Produção", "Comunidade", "Energia"].map((k) => `<span><i style="background:${groupColor(k)}"></i>${k}</span>`).join("");
  const chart = `<h3>${regionOf(Math.floor(s.you.x / 32), Math.floor(s.you.y / 32))}</h3><canvas id="bigmap" width="528" height="396" aria-label="Mapa do que já foi visto"></canvas><p class="legend">${legend}<span><i style="background:#ffd23f"></i>Lugar a explorar</span><span><i style="background:#fff"></i>Você</span></p>`;
  if (!t.open) return `<div class="two wide-left"><div>${chart}</div><div>${around(g)}</div></div>`;
  const sel = t.places.find((p) => p.id === ui.place) || t.places[0]; ui.place = sel.id; const d = t.def(sel.id);
  const plan = (ui.cargo ||= {}); const want = (ui.order ||= {}); const p = s.you;
  const mine = Object.keys(p.inv).filter((id) => p.inv[id] >= 0.98);
  const gain = Object.entries(plan).reduce((n, [id, q]) => n + t.price(sel, id) * 0.94 * q, 0); const cost = Object.entries(want).reduce((n, [id, q]) => n + t.price(sel, id) * 1.06 * q, 0);
  const pos = (x, y) => `left:${x * 100}%;top:${y * 100}%`;
  return `<div class="two wide-left"><div>${chart}${around(g)}</div>
    <div><h3>Comunidades vizinhas</h3><div class="region">${`<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="river" d="M66 0 C62 26 74 40 70 62 S 78 88 74 100"/>${COMMUNITIES.map((c) => `<path d="M${HOME_XY.x * 100} ${HOME_XY.y * 100} L${c.x * 100} ${c.y * 100}"/>`).join("")}</svg>`}<span class="pin home" style="${pos(HOME_XY.x, HOME_XY.y)}">Eldor</span>${COMMUNITIES.map((c) => btn(c.name, "place-sel", { id: c.id }, { cls: `pin${c.id === sel.id ? " on" : ""}` }).replace("<button", `<button style="${pos(c.x, c.y)}"`)).join("")}${t.caravans.map((c) => { const to = t.def(c.place); const half = (c.back - c.from) / 2; const k = 1 - Math.abs((s.t - c.from) / half - 1); return `<span class="dot" title="Caravana" style="${pos(HOME_XY.x + (to.x - HOME_XY.x) * k, HOME_XY.y + (to.y - HOME_XY.y) * k)}"></span>`; }).join("")}</div>
    <p><b>${d.name}</b>: ${d.desc} ${num(sel.pop)} habitantes, ${num(t.days(sel.id), 1)} dia${t.days(sel.id) > 1 ? "s" : ""} de viagem ida e volta.</p><p class="hint">Tem de sobra: ${Object.keys(d.cheap).filter((id) => s.canMake(id)).map((id) => ITEMS[id].name.toLowerCase()).join(", ")}. Paga bem por: ${Object.keys(d.dear).filter((id) => s.canMake(id)).map((id) => ITEMS[id].name.toLowerCase()).join(", ")}.</p></div></div>
    <h3>Montar caravana</h3>${`<div class="two"><div><h4>Levar para vender</h4>${mine.length ? mine.map((id) => load(g, sel, id, plan[id] || 0, "cargo", `paga ${num(t.price(sel, id) * 0.94, 1)}, aqui ${num(s.market.price(id), 1)}`)).join("") : '<p class="none">Sua mochila não tem unidades inteiras.</p>'}</div><div><h4>Encomendar</h4>${Object.keys(d.cheap).filter((id) => s.canMake(id)).map((id) => load(g, sel, id, want[id] || 0, "order", `custa ${num(t.price(sel, id) * 1.06, 1)}, aqui ${num(s.market.price(id), 1)}`)).join("")}</div></div><div class="row"><span>Venda estimada ${num(gain)}, compras ${num(cost)}.</span>${btn("Enviar caravana", "caravan", {}, { cls: "primary" })}</div>`}`;
}
const load = (g, place, id, n, kind, text) => `<div class="load">${icon(id)}<span>${ITEMS[id].name}<small>${text}</small></span>${btn("−", "load", { kind, id, n: -5 }, { off: !n })}<b>${qty(n)}</b>${btn("+", "load", { kind, id, n: 5 })}</div>`;
