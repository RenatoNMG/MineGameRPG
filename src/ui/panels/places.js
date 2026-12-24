import { BUILDINGS } from "../../data/buildings.js";
import { FURNITURE } from "../../data/furniture.js";
import { ITEMS } from "../../data/items.js";
import { MACHINES, recipeById } from "../../data/recipes.js";
import { SHOPS, PLANTS } from "../../data/companies.js";
import { siteReady } from "../../sim/Growth.js";
import { have, total } from "../../sim/bag.js";
import { fieldRecipes, roomOf } from "../../city/Industry.js";
import { valueOf } from "../../sim/Property.js";
import { burning, capOf } from "../../frontier/fire.js";
import { capacity, holds, haveIn } from "../../frontier/stores.js";
import { AUTO, flow } from "../../frontier/energy.js";
import { partsOf } from "../../frontier/tasks.js";
import { stageOf, demands, danger, placeById, FINDS } from "../../frontier/explore.js";
import { icon, btn, needs, num, qty, esc, meter } from "../html.js";
import { roomsOf, quality } from "./property.js";
import { cbtn, markBtn } from "./cityPlaces.js";
import { bagOf } from "./self.js";

/* LUGARES SEUS — fogo, obra, depósito, roça, fonte de força, oficina de peças e os lugares antigos a explorar. */
export function fireCard(g, b) {
  const { s } = g; const lit = burning(b); const h = (b.fuel || 0) / (s.season === 3 ? 1.25 : 1); const wood = haveIn(g.act.bags(), "wood"); const next = g.act.nextOf(b); const mine = b.owner === s.youId;
  return { title: BUILDINGS[b.type].name, sub: lit ? `acesa por mais ${num(Math.ceil(h))} horas` : "apagada", html: `<p>${meter((b.fuel || 0) / capOf(b), "food")} ${lit ? "Aquece, ilumina e assa. A fumaça se vê de longe." : "Só cinzas. Ponha lenha para reacender."}</p>
    <div class="row">${[4, 12].map((n, i) => btn(`${icon("wood")}Pôr ${n}`, "stoke", { b: b.id, n }, { off: wood < 0.1, cls: i ? "" : "primary" })).join("")}<span class="hint">Você tem ${qty(wood)} de madeira por perto.</span></div>
    <div class="row">${btn("Cozinhar e fabricar", "open", { id: "craft" }, { off: !lit })}${btn("Dormir junto ao fogo", "sleep")}</div>${b.need ? site(g, b) : ""}
    ${mine ? `<div class="row end">${next && s.knowsBuild(next) && !b.need ? btn(`Melhorar: ${BUILDINGS[next].name}`, "upgrade", { b: b.id }) : ""}${btn("Desmanchar", "demolish", { b: b.id }, { cls: "danger" })}</div>` : ""}` };
}

export function site(g, b) {
  const d = BUILDINGS[b.next || b.type]; const k = d.work ? 1 - b.work / d.work : 1; const miss = Object.keys(b.need).length; const team = g.s.people.filter((p) => p.boss === g.s.youId && p.task?.kind === "build").length;
  return `<h4>${b.next ? `Melhoria: ${d.name}` : "Obra"}</h4><p>${meter(k)} ${num(k * 100)}% do trabalho.${team ? ` ${team} ${team > 1 ? "ajudantes constroem" : "ajudante constrói"}.` : ""}</p>${miss ? `<p>Ainda falta trazer (por perto / necessário):</p>${needs(b.need, bagOf(g))}` : '<p class="ok">Todo o material está na obra.</p>'}
    <div class="row">${miss ? btn("Entregar materiais", "give", { b: b.id }) : ""}${[2, 5].map((h, i) => btn(`Construir por ${h} horas`, "toil", { b: b.id, h }, { off: !siteReady(b) && !Object.keys(b.need).some((id) => haveIn(g.act.bags(), id) > 0.1), cls: i ? "" : "primary" })).join("")}</div><p class="hint">O trabalho avança conforme o material chega. Ajudantes com a tarefa “Construir” cuidam disso sozinhos.</p>`;
}
/** Guardar e retirar. Vale para depósito, terreno, abrigo, roça e casa de força. */
export function stock(g, b) {
  const you = g.s.you; const near = g.act.near(b); const cap = holds(b) ? capacity(b) : b.lot ? roomOf(b) : BUILDINGS[b.type].store || 30; const ids = Object.keys(b.stock).filter((id) => b.stock[id] >= 0.05); const mine = Object.keys(you.inv).filter((id) => have(you.inv, id) >= 0.05); const move = (id, n, label) => btn(label, "stock", { b: b.id, id, n }, { cls: "link" });
  return `<h4>Estoque: ${num(total(b.stock))} de ${num(cap)}</h4><div class="chips">${ids.map((id) => `<span class="chip" title="${ITEMS[id].name}">${icon(id)}${qty(b.stock[id])} <small>${ITEMS[id].name.toLowerCase()}</small>${near ? `${move(id, -5, "5")}${move(id, -1e9, "tudo")}` : ""}</span>`).join("") || '<span class="hint">Vazio.</span>'}</div>
    ${near && mine.length ? `<details class="more" open><summary>Guardar da mochila</summary><div class="row">${btn("Guardar tudo, menos a comida do dia", "stock-all", { b: b.id }, { cls: "primary" })}${mine.map((id) => btn(`${icon(id)}${qty(you.inv[id])}`, "stock", { b: b.id, id, n: 1e9 }, { why: ITEMS[id].name })).join("")}</div></details>` : near ? "" : '<p class="hint">Vá até lá para mexer no estoque.</p>'}`;
}
function links(g, b) {
  const { s, act } = g; if (!s.techs.has("conveyors")) return ""; const here = s.links.map((l, i) => [l, i]).filter(([l]) => l.from === b.id || l.to === b.id); const to = s.buildings.filter((x) => x !== b && x.owner === b.owner && x.done && (x.lot || x.type === "depot" || BUILDINGS[x.type].gen?.burn || BUILDINGS[x.type].jobs)).map((x) => [x, act.linkCost(b, x)]).filter(([x, q]) => q.n <= 16 && !here.some(([l]) => l.from === b.id && l.to === x.id));
  return `<h4>Esteiras</h4>${here.map(([l, i]) => `<div class="mini"><span><b>${l.from === b.id ? `Leva para ${esc(s.nameOf(s.building(l.to)).toLowerCase())}` : `Traz de ${esc(s.nameOf(s.building(l.from)).toLowerCase())}`}</b><small>${l.on ? "andando" : "parada: sem força ou sem carga"}</small></span>${btn("Tirar", "unlink", { i })}</div>`).join("")}${to.map(([x, q]) => `<div class="mini"><span><b>Ligar a ${esc(s.nameOf(x).toLowerCase())}</b><small>${Object.entries(q.goods).map(([id, n]) => `${n} ${ITEMS[id].name.toLowerCase()}`).join(", ")}</small></span>${btn("Montar", "link", { b: b.id, to: x.id })}</div>`).join("") || (here.length ? "" : '<p class="hint">Nenhum outro lugar seu ao alcance de uma esteira.</p>')}<p class="hint">A esteira leva só o que este lugar produz e precisa de força em uma das pontas.</p>`;
}
export function netInfo(g, b) {
  const list = g.s.netOf.get(b.id) || g.s.nets?.filter((n) => n.list.includes(b)) || []; if (!list.length) return ""; return list.map((n) => `<p>${n.kind === "m" ? "Força de eixo" : "Eletricidade"}: ${meter(n.out ? n.use / n.out : 0, n.use > n.out ? "hp" : "")} ${num(n.use, 1)} em uso de ${num(n.out, 1)}.${n.k < 0.98 && n.out > 0 && n.use > 0 ? ` <span class="warn">Falta força: tudo gira a ${num(n.k * 100)}%.</span>` : !n.out ? ' <span class="warn">Parada: nenhuma fonte gera agora.</span>' : ""}</p>`).join("");
}
function helpers(g, b) { const list = g.s.people.filter((p) => p.boss === g.s.youId && p.task?.b === b.id); return `<p>${list.length ? `Cuidam daqui: ${list.map((p) => esc(p.name)).join(", ")}.` : "Nenhum ajudante cuida daqui."}</p>`; }

export function ownCard(g, b) {
  const { s, act } = g; const you = s.you; const d = BUILDINGS[b.type]; const out = []; const next = act.nextOf(b); const near = act.near(b);
  if (b.need) out.push(site(g, b)); if (b.done && !b.lot) out.push(`<p>${d.desc}</p>`);
  if (b.done && d.housing) { const folk = s.peopleIn(b); out.push(`<p>${folk.length} de ${d.housing} camas ocupadas${folk.length ? `: ${folk.map((p) => (p === you ? "você" : esc(p.name))).join(", ")}` : ""}.</p><div class="row">${you.home === b.id ? btn("Dormir", "sleep", {}, { off: !near, cls: "primary" }) : btn("Morar aqui", "movein", { b: b.id }, { off: s.vacancy(b) < 1 })}</div>`); }
  if (b.lot) out.push(lot(g, b));
  if (b.done && d.gen) { const f = flow(s, b); out.push(`${netInfo(g, b)}<p>Gera ${num(d.gen.out * f, 1)} de ${num(d.gen.out, 1)}.${d.gen.wind ? " Depende do vento." : d.gen.burn ? ` Queima até ${num(d.gen.burn * 24)} de carvão por dia.` : s.season === 3 ? " O rio corre fraco no inverno." : ""}</p><p class="hint">${d.gen.kind === "m" ? "O eixo alcança uns 7 passos. Mancais levam a força mais longe." : "Os fios alcançam uns 10 passos. Postes levam a eletricidade mais longe."}</p>`); if (d.gen.burn) out.push(stock(g, b)); }
  if (b.done && (d.pole || d.post)) out.push(netInfo(g, b) || '<p class="warn">Nenhuma fonte ligada a este ponto.</p>');
  if (b.done && !b.lot && d.jobs && !d.public) { const list = fieldRecipes(s, b); out.push(`${helpers(g, b)}<div class="row">${[2, 6].map((h, i) => cbtn(`Trabalhar ${h} horas`, "help", { b: b.id, h }, { off: !near, cls: i ? "" : "primary" })).join("")}</div>${list.length > 1 ? `<h4>O que produzir</h4><div class="row">${list.map((r) => btn(`${icon(Object.keys(r.out)[0])}${r.name}`, "order", { b: b.id, id: r.id }, { cls: b.recipe === r.id ? "on" : "" })).join("")}</div>` : ""}${b.recipe && Object.keys(recipeById[b.recipe]?.in || {}).length ? `<p class="hint">Consome: ${Object.entries(recipeById[b.recipe].in).map(([id, q]) => `${num(q, 1)} ${ITEMS[id].name.toLowerCase()}`).join(", ")} por leva.</p>` : ""}${stock(g, b)}`); }
  if (b.done && (d.store || d.housing)) out.push(stock(g, b)); if (b.done && (b.lot || d.store || d.jobs)) out.push(links(g, b));
  out.push(`<div class="row end">${next && s.knowsBuild(next) && !b.need && !b.lot && b.done ? btn(`Melhorar: ${BUILDINGS[next].name}`, "upgrade", { b: b.id }) : ""}${markBtn(g, b)}${b.done && s.settled ? btn("Vender", "sellb", { b: b.id }) : ""}${btn(b.done ? "Demolir" : "Desistir da obra", "demolish", { b: b.id }, { cls: "danger" })}</div>`);
  return { title: b.done ? s.nameOf(b) : `Obra: ${d.name}`, sub: "Seu", html: out.join("") };
}
function lot(g, b) {
  const { s, act } = g; const you = s.you; const folk = s.peopleIn(b); const wrong = b.rooms?.length ? s.world.st.check(b) : null; const kinds = s.techs.has("currency") && b.area ? Object.entries({ ...SHOPS, ...PLANTS }).filter(([k]) => s.kindKnown(k) && !act.ready(b, k)) : [];
  return `<div class="row">${btn("Construir e mobiliar", "design", { b: b.id }, { off: !act.near(b), why: "Vá até o terreno", cls: "primary" })}${you.home === b.id ? btn("Dormir", "sleep", {}, { off: !act.near(b) }) : btn("Morar aqui", "movein", { b: b.id }, { off: s.vacancy(b) < 1, why: "Precisa de uma cama sob um telhado" })}${s.settled && b.beds ? btn(b.rentOut ? "Aceita inquilinos" : "Só os seus", "rent", { b: b.id }, { cls: b.rentOut ? "on" : "" }) : ""}</div>${roomsOf(b)}${wrong ? `<p class="warn">${wrong}</p>` : ""}
    <dl class="facts"><dt>Conforto</dt><dd>${b.area ? `${quality(b.comfort)} (${num(b.comfort, 1)})` : "ao relento"}</dd><dt>Camas</dt><dd>${b.beds || 0}${folk.length ? `, dormem: ${folk.map((p) => (p.you ? "você" : esc(p.name))).join(", ")}` : ""}</dd><dt>Valor</dt><dd>${g.coins(valueOf(s, b))}</dd></dl>${netInfo(g, b)}
    ${b.machines?.length ? `<h4>Bancadas e máquinas</h4>${b.machines.map((o) => `<div class="mini"><span><b>${FURNITURE[o.type].name}</b><small>${machineState(g, b, o)}</small></span>${btn("Ver", "machine", { o: o.id })}</div>`).join("")}` : ""}${stock(g, b)}
    ${kinds.length ? `<h4>Abrir empresa aqui</h4><p class="hint">Empresa tem caixa próprio, equipe por hora e clientes. O estoque e as máquinas passam a ser dela.</p><div class="row">${kinds.map(([k, d]) => cbtn(`${icon(d.sign)}${d.name}`, "openFirm", { b: b.id, kind: k })).join("")}</div>` : ""}`;
}
export function machineState(g, b, o) {
  const { s } = g; if (o.broken) return '<span class="warn">quebrada</span>'; const r = recipeById[o.recipe]; if (o.auto) return `sozinha: ${r?.name.toLowerCase() || "nada"}${o.stuck ? `, <span class="warn">${o.stuck}</span>` : ""}`; if (!s.hasForce(b, o)) return '<span class="warn">sem força</span>'; const p = s.person(o.worker); return p?.task ? `${esc(p.name)}: ${r?.name.toLowerCase() || "parada"}` : "livre";
}
/** Parte técnica da janela de uma máquina sua fora de empresa. */
export function machinePart(g, o, b) {
  const { s } = g; const d = FURNITURE[o.type]; if (b.biz || b.owner !== s.youId || !(d.machine || d.auto)) return ""; const wear = o.wear || 0; const list = Object.keys(MACHINES).filter((id) => MACHINES[id].includes(o.type) && recipeById[id] && s.knows(recipeById[id])); const heads = b.furn.some((x) => FURNITURE[x.type].auto);
  return `<dl class="facts"><dt>Ritmo</dt><dd>${num(d.machine || 0, 1)}× as mãos</dd>${d.drive ? `<dt>Força</dt><dd>${num(d.power, 1)} de ${d.drive === "m" ? "eixo ou eletricidade" : "eletricidade"}: ${s.hasForce(b, o) ? "ligada" : '<span class="warn">sem força</span>'}</dd>` : ""}<dt>Estado</dt><dd>${meter(1 - wear, wear > 0.6 ? "hp" : "")} ${o.broken ? '<span class="warn">quebrada</span>' : `${num((1 - wear) * 100)}%`}</dd><dt>Agora</dt><dd>${machineState(g, b, o)}</dd></dl>
    ${d.auto ? `<p>Comanda até ${d.auto} máquinas movidas a força neste terreno, dia e noite.</p>` : ""}${wear > 0.1 || o.broken ? `<h4>Conserto</h4>${needs(partsOf(o), bagOf(g))}<div class="row">${btn("Consertar", "repair", { b: b.id, o: o.id }, { cls: "primary" })}</div>` : ""}
    ${d.drive && heads ? `<h4>Trabalho sem operador</h4><div class="row">${list.map((id) => btn(`${icon(Object.keys(recipeById[id].out)[0])}${recipeById[id].name}`, "auto-recipe", { b: b.id, o: o.id, id }, { cls: o.recipe === id ? "on" : "" })).join("")}</div><div class="row">${btn(o.auto ? "Desligar comando" : "Ligar à central", "auto", { b: b.id, o: o.id }, { cls: o.auto ? "on" : "primary" })}</div><p class="hint">Sozinha, rende ${num(AUTO * 100)}%. Usa o estoque deste terreno e para se faltar insumo, espaço ou força.</p>` : `<p class="hint">Faz: ${list.map((id) => recipeById[id].name.toLowerCase()).join(", ") || "nada que se saiba ainda"}.</p>`}`;
}

/** Um lugar antigo: a próxima camada, o que ela pede e o risco. */
export function placeAncient(g, id) {
  const { s } = g; const p = placeById[id]; const n = s.sites[id] || 0; const stage = stageOf(s, id); const past = p.stages.slice(0, n);
  const log = past.map((q) => `<details class="more"><summary>${q.name}</summary><p>${q.lore}</p>${q.finds.length ? `<p class="hint">Achado: ${q.finds.map((f) => FINDS[f]).join(", ")}.</p>` : ""}</details>`).join("");
  if (!stage) return { title: p.name, sub: "já explorado", html: `<p>${p.desc}</p>${log}` }; const list = demands(s, s.you, stage); const k = danger(s.you, stage); const ok = list.every((x) => x.ok);
  return { title: p.name, sub: n ? "ainda guarda algo" : "ninguém entra aqui há muito tempo", html: `<p>${p.desc}</p>${log}<h4>${stage.name}</h4>${list.length ? `<ul class="checks slim">${list.map((q) => `<li class="${q.ok ? "ok" : ""}"><span>${q.text}</span><i></i><b>${q.ok ? "✓" : "falta"}</b></li>`).join("")}</ul>` : ""}<p class="hint">Leva ${num(stage.h, 1)} horas. ${k > 0.3 ? "Muito perigoso." : k > 0.12 ? "Perigoso: dá para se ferir." : k > 0 ? "Pouco perigo." : "Sem perigo."}</p><div class="row">${btn("Explorar", "explore", { id }, { off: !ok, why: ok ? "" : "Ainda falta algo", cls: "primary" })}</div>` };
}
export function traderCard(g, first) {
  const { s } = g; const q = s.trader; if (!q) return null; const rumor = q.rumor && placeById[q.rumor];
  return { title: "O mascate", sub: `fica por mais ${num(Math.max(0, q.until - s.t))} horas`, html: `<p class="speech">“${first && rumor ? `Vim de longe e vi muita coisa. Já ouviu falar de ${rumor.name.toLowerCase()}? Marquei no seu mapa, por cortesia.` : ["Compro barato e vendo caro. É a estrada que cobra.", "Fogo aceso é a melhor placa de comércio que existe.", "Moeda? Lá fora todo mundo usa. Aqui, por enquanto, basta a minha palavra."][q.look % 3]}”</p>
    <p>Ele traz ${g.coins(s.market.cash)} na bolsa e pouca mercadoria. Quando acabar, acabou.</p><div class="row">${btn("Negociar", "open", { id: "market" }, { cls: "primary" })}</div>` };
}
