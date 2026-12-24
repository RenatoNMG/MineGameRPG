import { BUILDINGS } from "../../data/buildings.js";
import { FURNITURE } from "../../data/furniture.js";
import { ITEMS } from "../../data/items.js";
import { SHOPS, PLANTS, KIND, ROLES } from "../../data/companies.js";
import { recipeById } from "../../data/recipes.js";
import { GIGS, clock, isShop, isOpen, priceOf, dayOff, shiftOf, valueOf } from "../../play/CityActions.js";
import { wares, onSale } from "../../city/Shops.js";
import { rentOf } from "../../city/Homes.js";
import { slotsOf, openings } from "../../city/Work.js";
import { profitAvg } from "../../city/Books.js";
import { have } from "../../sim/bag.js";
import { icon, btn, num, qty, esc, meter } from "../html.js";
import { roomsOf, quality } from "./property.js";
import { site } from "./places.js";

/* LUGARES DA CIDADE — a janela de cada imóvel mostra só o que faz sentido ali: comprar, trabalhar, morar, alugar ou administrar. */
export const cbtn = (label, f, d = {}, o = {}) => btn(label, "city", { f, ...d }, o);
export const markBtn = (g, b) => cbtn(g.s.you.mark === b.id ? "Desmarcar" : "Marcar no mapa", "mark", { b: b.id });
export const gate = (g, b) => (g.act.canManage(b) ? "" : '<p class="warn">Você está longe. Administre no local, no seu computador ou em uma mesa de escritório.</p>');

export function hallCard(g, b) {
  const { s, act } = g; const you = s.you; const left = act.gigsLeft();
  return `${act.near(act.townhall) && b.type === "townhall" ? `<h4>Bicos de hoje: ${left} de 3</h4><div class="lines">${Object.entries(GIGS).map(([id, q]) => `<div class="mini"><span><b>${q.name}</b><small>${num(q.hours, 1)} h, ${g.coins(act.gigPay(q))}</small></span>${cbtn("Fazer", "gig", { b: b.id, id }, { off: left < 1, why: left < 1 ? "Acabaram os bicos de hoje" : "" })}</div>`).join("")}
    <div class="mini"><span><b>Entregar um pacote</b><small>paga pela distância, tem prazo</small></span>${cbtn(you.parcel ? "Levando" : "Pegar", "parcel", { b: b.id }, { off: !!you.parcel || left < 1, cls: "primary" })}</div></div>` : ""}<h4>Serviços</h4><div class="row">${b.type === "townhall" ? btn("Banco", "open", { id: "finance" }) + btn("Governo", "open", { id: "society" }) : btn("Negociar", "open", { id: "market" }, { cls: "primary" }) + (s.settled ? btn("Vagas de emprego", "open", { id: "jobs" }) + btn("Imóveis", "open", { id: "property" }) : "")}</div>`;
}

function shopPart(g, b) {
  const { s } = g; const def = SHOPS[b.biz.kind]; const open = isOpen(s, b); const list = wares(b);
  const state = `<p class="${open ? "ok" : "warn"}">${open ? "Aberta." : "Fechada: ninguém no balcão agora."}</p>`;
  if (def.serve) { const id = def.items[0]; return `${state}<div class="mini"><span>${icon(id)}<b>${ITEMS[id].name}</b><small>${g.coins(priceOf(s, b, id))}, ${qty(onSale(b, id))} prontos</small></span>${cbtn("Comer aqui", "dine", { b: b.id }, { off: !open, cls: "primary" })}</div>`; }
  return `${state}<div class="lines">${list.map((id) => { const v = priceOf(s, b, id); const k = v / ITEMS[id].base; return `<div class="mini"><span>${icon(id)}<b>${ITEMS[id].name}</b><small>${g.coins(v)}${k > 1.9 ? ", caro" : k < 1.35 ? ", barato" : ""}, ${qty(onSale(b, id))} na prateleira</small></span><span class="row tight">${[1, 5].map((n) => cbtn(n, "shopAt", { b: b.id, id, n }, { off: !open || s.you.money < v * 0.05 })).join("")}</span></div>`; }).join("") || '<p class="none">Prateleiras vazias.</p>'}</div>`;
}

function workPart(g, b) {
  const { s, act } = g; const you = s.you; const slots = slotsOf(s, b); const open = openings(s, b); const [from, to] = shiftOf(b); const at = you.job?.b === b.id;
  const crew = b.workers.map((id) => s.person(id)).filter(Boolean); if (!slots.length) return "";
  let html = `<h4>Trabalho</h4><p>${crew.length ? crew.map((p) => `${p.you ? "você" : esc(p.name)} (${ROLES[p.job?.role]?.toLowerCase() || "equipe"})`).join(", ") : "Ninguém trabalha aqui"}. Turno das ${clock(from)} às ${clock(to)}, ${num(b.wage || s.wageAvg, 1)} por hora.</p>`;
  if (act.mine(b) || b.site?.payer === you.id) { const roles = [...new Set(slots.map((q) => q.role))]; return `${html}<div class="row">${roles.map((r) => [2, 6].map((h) => cbtn(`${ROLES[r]}, ${h} h`, "help", { b: b.id, h, role: r })).join("")).join("")}</div><p class="hint">Na sua empresa você não recebe salário: o que produzir ou vender fica no caixa dela.</p>`; }
  if (at) html += `<div class="row">${dayOff(s, you) ? '<span class="hint">Hoje é a sua folga.</span>' : cbtn("Cumprir o turno", "work", { b: b.id }, { cls: "primary" }) + cbtn("Trabalhar 3 horas", "work", { b: b.id, h: 3 })}${cbtn("Pedir demissão", "resign", { b: b.id })}</div>${you.owed > 0.1 ? `<p class="hint">A receber hoje às 20h30: ${g.coins(you.owed)}.</p>` : ""}`;
  else html += `<div class="row">${cbtn(open ? `Candidatar-se: ${ROLES[(slots[b.workers.length] || slots[0]).role].toLowerCase()}` : "Sem vagas", "apply", { b: b.id }, { off: !open, cls: open ? "primary" : "" })}</div>`;
  return html;
}

function homePart(g, b) {
  const { s, act } = g; const you = s.you; const mine = b.owner === you.id; const folk = s.people.filter((p) => p.home === b.id); const lives = you.home === b.id;
  const free = s.vacancy(b); const rent = rentOf(s, b); const letting = b.owner === "town" || b.rentOut === true || (b.rentOut !== false && s.person(b.owner)?.home !== b.id);
  return `${roomsOf(b)}<dl class="facts"><dt>Conforto</dt><dd>${quality(b.comfort)} (${num(b.comfort, 1)})</dd><dt>Camas</dt><dd>${b.beds || 0}, ${Math.max(0, free)} livres${folk.length ? `. Moram: ${folk.map((p) => (p === you ? "você" : esc(p.name))).join(", ")}` : ""}</dd></dl>
    <div class="row">${lives ? btn("Dormir", "sleep", {}, { cls: "primary" }) : ""}${mine && !lives ? btn("Morar aqui", "movein", { b: b.id }, { off: free < 1, why: "Precisa de uma cama sob um telhado" }) : ""}${!mine && !lives && letting ? cbtn(`Alugar cama: ${g.coins(rent)} por dia`, "rentBed", { b: b.id }, { off: free < 1, why: "Não há cama livre", cls: "primary" }) : ""}${!mine && lives ? cbtn("Sair daqui", "leaveHome", { b: b.id }) : ""}</div>
    ${mine ? `<div class="row">${btn(b.rentOut ? "Aceita inquilinos" : "Só sua família", "rent", { b: b.id }, { cls: b.rentOut ? "on" : "" })}${b.rentOut ? `<span>Aluguel: ${g.coins(rent)}</span>${cbtn("−10%", "askRent", { b: b.id, k: 0.9 })}${cbtn("+10%", "askRent", { b: b.id, k: 1.1 })}` : ""}</div>` : ""}`;
}

function sitePart(g, b) {
  const q = b.site; const k = q.i / Math.max(1, q.list.length); const mine = g.act.mine(b);
  return `<h4>Obra em andamento</h4><p>${meter(k)} ${num(k * 100)}% das peças. ${b.workers.length} ${b.workers.length === 1 ? "construtor" : "construtores"}.${q.why && b.till < 5 ? ` Parada: ${q.why}` : ""}</p>${mine ? `<p>Caixa da obra: <b>${g.coins(b.till)}</b></p><div class="row">${[20, 100].map((n) => cbtn(`Pôr ${n}`, "capital", { b: b.id, n }, { off: g.s.you.money < n })).join("")}</div>` : ""}`;
}

/** Obras prontas de catálogo, com preço de hoje. */
function catalogue(g, b) {
  const { act } = g; const cost = (kind, o) => act.quote(b, kind, o); const row = (name, sub, kind, o) => { const q = cost(kind, o); return q ? `<div class="mini"><span><b>${name}</b><small>${sub}</small></span>${cbtn(g.coins(q.cost), "contract", { b: b.id, kind, ...o }, { off: g.s.you.money < q.cost, why: g.s.you.money < q.cost ? "Dinheiro insuficiente" : "" })}</div>` : ""; };
  if (!b.use) return [["Barraco", "1 cama, o básico", { tier: 0, beds: 1, style: "rustico" }], ["Casa simples", "2 camas, banheiro", { tier: 1, beds: 2, style: "classico" }], ["Casa confortável", "3 camas, sala equipada", { tier: 2, beds: 3, style: "colorido" }], ["Casa ampla", "4 camas, acabamento fino", { tier: 3, beds: 4, style: "moderno" }], ["Mansão", "4 camas, luxo", { tier: 4, beds: 4, style: "moderno" }]].map(([n, t, o]) => row(n, t, "home", o)).join("");
  return Object.entries(b.zone === "ind" ? { ...PLANTS, depot: SHOPS.depot } : Object.fromEntries(Object.entries(SHOPS).filter(([, d]) => !d.ind))).map(([k, d]) => row(d.name, d.why || d.list.map(([t, n]) => `${n}× ${FURNITURE[t].name.toLowerCase()}`).join(", "), k, {})).join("");
}

function ownerPart(g, b) {
  const { s, act } = g; const you = s.you; const own = b.owner === you.id; let html = "";
  if (b.lot && !b.site) {
    html += `<div class="row">${btn("Construir e mobiliar", "design", { b: b.id }, { cls: b.biz ? "" : "primary" })}${b.biz ? btn("Administrar empresa", "firm", { b: b.id }, { cls: "primary" }) : ""}</div>`;
    if (!b.area) html += `<details class="more" ${g.ui.more ? "open" : ""}><summary>Contratar uma obra pronta</summary><div class="lines">${catalogue(g, b)}</div></details><p class="hint">Construindo com as próprias mãos você paga só o material. A empreiteira cobra também a mão de obra.</p>`;
    if (b.use && b.area && !b.biz) html += `<h4>Abrir empresa aqui</h4><div class="row">${Object.entries({ ...SHOPS, ...PLANTS }).filter(([k]) => !act.ready(b, k)).map(([k, d]) => cbtn(`${icon(d.sign)}${d.name}`, "openFirm", { b: b.id, kind: k })).join("") || `<span class="hint">${act.ready(b, "grocery")} Coloque balcão e prateleiras, um fogão industrial ou máquinas.</span>`}</div>`;
  } else if (!b.lot) html += `<div class="row">${btn("Administrar", "firm", { b: b.id }, { cls: "primary" })}</div>`;
  html += `<div class="row end">${!own && b.tenant === you.id ? cbtn("Encerrar aluguel", "endLease", { b: b.id }, { off: !!b.biz, why: b.biz ? "Feche a empresa antes" : "" }) : ""}${own && !b.site ? btn("Vender imóvel", "sellb", { b: b.id }) : ""}</div>`;
  return html;
}

export function placeCard(g, b) {
  const { s, act } = g; const you = s.you; const mine = act.mine(b); const owner = s.person(b.owner); const d = BUILDINGS[b.type]; const ask = act.askPrice(b); const bits = [];
  if (you.parcel?.to === b.id) bits.push(`<div class="row">${cbtn("Entregar o pacote", "deliver", { b: b.id }, { cls: "primary" })}</div>`);
  const open = s.isPublic(b); if (open && b.need) bits.push(site(g, b)); if (open && b.done) bits.push(`<p>${d.desc}</p>`); if (b.done && ["market", "hall", "townhall"].includes(b.type)) bits.push(hallCard(g, b));
  if (b.done && b.type === "clinic") bits.push(`<p>Consulta: ${b.owner === you.id ? "de graça para quem fundou" : g.coins(s.unit * 0.3)}. Sem alguém trabalhando aqui, ninguém é atendido.</p><div class="row">${cbtn("Ser atendido", "treat", { b: b.id }, { cls: you.sick ? "primary" : "" })}</div>`);
  if (b.site) bits.push(sitePart(g, b));
  if (b.biz && isShop(b) && b.biz.kind !== "depot") bits.push(shopPart(g, b));
  if (b.biz && !isShop(b)) { const made = [...new Set((b.machines || []).filter((o) => !o.off && o.recipe).map((o) => recipeById[o.recipe].name.toLowerCase()))]; bits.push(`<p>${made.length ? `Produz: ${made.join(", ")}.` : "Parada no momento."}</p>`); }
  if (!b.lot && !open) bits.push(`<p>${d.desc}${b.recipe ? ` Produz agora: ${recipeById[b.recipe].name.toLowerCase()}.` : ""}</p>`);
  if (!b.use && b.lot && b.area && !b.site) bits.push(homePart(g, b));
  if (s.techs.has("currency") && b.done && (b.site || b.biz || (!b.lot && d.jobs))) bits.push(workPart(g, b));
  if (mine && !open) bits.push(ownerPart(g, b)); const next = act.nextOf(b); if (open && b.owner === you.id && next && s.knowsBuild(next) && b.done && !b.need) bits.push(`<div class="row">${btn(`Melhorar: ${BUILDINGS[next].name}`, "upgrade", { b: b.id }, { cls: "primary" })}</div>`);
  const deals = [];
  if (!mine && b.use && b.area && !b.biz && !b.site && b.tenant == null && !owner?.you) deals.push(cbtn(`Alugar o ponto: ${g.coins(s.leaseOf(b))} por dia`, "lease", { b: b.id }, { cls: "primary" }));
  if (ask != null) deals.push(cbtn(`${b.biz || !b.lot ? "Comprar a empresa" : "Comprar"}: ${g.coins(ask)}`, "buyPlace", { b: b.id }, { off: you.money < ask, why: you.money < ask ? "Dinheiro insuficiente" : "" }));
  if (deals.length) bits.push(`<h4>Negócio</h4><p class="hint">${b.lot ? `${b.w} por ${b.h} passos. ` : ""}Avaliado em ${g.coins(valueOf(s, b))}${b.biz || !b.lot ? `, lucro médio de ${g.coins(profitAvg(b))} por dia` : ""}.</p><div class="row">${deals.join("")}</div>`);
  bits.push(`<div class="row end">${markBtn(g, b)}</div>`);
  return { title: s.nameOf(b), sub: `${b.zone ? s.zoneName(b) : "Eldor"} · ${open ? "da comunidade" : mine ? "seu" : owner ? `de ${esc(owner.name)} ${esc(owner.family)}` : open ? "público" : "do povoado"}`, html: bits.join("") };
}

/** Parte da janela de um móvel que só existe em empresa: prateleiras e máquinas. */
export function firmFurniture(g, o, b) {
  const { s, act } = g; const d = FURNITURE[o.type]; if (!b.biz) return ""; const mine = act.mine(b);
  if (d.cap) {
    const now = o.item ? `<div class="mini"><span>${icon(o.item)}<b>${ITEMS[o.item].name}</b><small>${qty(o.n || 0)} de ${d.cap}, ${g.coins(priceOf(s, b, o.item))} cada</small></span>${mine ? "" : `<span class="row tight">${[1, 5].map((n) => cbtn(n, "shopAt", { b: b.id, id: o.item, n }, { off: !isOpen(s, b) })).join("")}</span>`}</div>` : '<p class="none">Prateleira vazia.</p>'; if (!mine) return now;
    const pick = Object.keys(b.stock).filter((id) => have(b.stock, id) > 0.05 && (!SHOPS[b.biz.kind]?.items.length || SHOPS[b.biz.kind].items.includes(id)));
    return `${now}<h4>Expor aqui</h4><div class="row">${pick.map((id) => cbtn(`${icon(id)}${ITEMS[id].name} (${qty(b.stock[id])})`, "shelve", { b: b.id, o: o.id, id }, { cls: o.fixed && o.item === id ? "on" : "" })).join("") || '<span class="hint">O estoque está vazio: compre mercadoria no painel Empresas.</span>'}${cbtn("Automático", "shelve", { b: b.id, o: o.id, id: "" }, { cls: o.fixed ? "" : "on" })}</div>`;
  }
  if (d.counter) return mine ? `<div class="row">${cbtn("Atender 2 horas", "help", { b: b.id, h: 2, role: "atendente" }, { cls: "primary" })}${btn("Administrar", "firm", { b: b.id })}</div>` : isShop(b) ? shopPart(g, b) : "";
  if ((d.machine || d.kitchen) && mine) return `<p>${o.broken ? '<span class="warn">Quebrada.</span>' : o.recipe ? `Produz: ${recipeById[o.recipe].name}.` : "Sem receita."}</p><div class="row">${cbtn("Operar 2 horas", "help", { b: b.id, h: 2, role: d.kitchen ? "cozinheiro" : "operario" }, { cls: "primary" })}${btn("Administrar", "firm", { b: b.id })}</div>`;
  if (d.office && mine) return `<div class="row">${btn("Administrar empresas", "open", { id: "company" }, { cls: "primary" })}</div>`;
  return "";
}
export { KIND };
