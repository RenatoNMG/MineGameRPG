import { BUILDINGS } from "../../data/buildings.js";
import { FURNITURE } from "../../data/furniture.js";
import { ITEMS } from "../../data/items.js";
import { SHOPS, ROLES } from "../../data/companies.js";
import { recipeById } from "../../data/recipes.js";
import { levelOf } from "../../data/professions.js";
import { isShop, priceOf, costOf, partsCost, recipesFor } from "../../play/CityActions.js";
import { onSale, clerks, kitchens } from "../../city/Shops.js";
import { fieldRecipes, roomOf, margin } from "../../city/Industry.js";
import { slotsOf, openings } from "../../city/Work.js";
import { LABELS, profitOf, profitAvg, POWER } from "../../city/Books.js";
import { total, have } from "../../sim/bag.js";
import { icon, btn, num, qty, esc, stat, meter } from "../html.js";
import { cbtn, gate } from "./cityPlaces.js";

/* EMPRESAS — o escritório do jogador: preços, compras, máquinas, equipe e contas de cada negócio. */
export function company(g, ui) {
  const { s, act } = g; const list = act.firms();
  if (!list.length) return `<p class="lead-line">Você ainda não tem empresa. O caminho: um terreno seu com cômodo fechado, balcão e prateleiras ou máquinas, e capital para salários e insumos. Depois, abra as portas na janela do terreno.</p><h3>O que está faltando no povoado</h3><p class="hint">Quanto maior a barra, mais espaço há para um negócio novo desse tipo.</p>${demand(g)}<div class="row">${btn("Ver pontos e terrenos", "open", { id: "property" }, { cls: "primary" })}</div>`;
  const b = list.find((x) => x.id === ui.firm) || list[0]; ui.firm = b.id; const today = b.books?.today || {}; const z = b.biz; const net = profitAvg(b);
  return `<div class="filters">${list.map((x) => btn(`${esc(s.nameOf(x))}${x.trouble > 1 ? " ⚠" : ""}`, "firm-pick", { b: x.id }, { cls: x === b ? "on" : "" })).join("")}</div>
    ${gate(g, b)}${b.trouble > 1 ? `<p class="warn">Em perigo: ${b.trouble} de 6 dias sem pagar as contas. No sexto, a empresa vai à falência.</p>` : ""}
    <div class="stats">${stat("Caixa", g.coins(b.till))}${stat("Hoje", num(profitOf(today), 1), "vendas menos custos")}${stat("Média de 7 dias", num(net, 1), "por dia")}${z && isShop(b) ? stat("Clientes hoje", z.guests || 0, `${z.lost || 0} desistiram`) : ""}${stat("Estoque", `${num(total(b.stock))} de ${num(roomOf(b))}`)}</div>
    <div class="row">${[20, 100, 500].map((n) => cbtn(`Pôr ${n}`, "capital", { b: b.id, n }, { off: s.you.money < n })).join("")}${[-20, -100].map((n) => cbtn(`Retirar ${-n}`, "capital", { b: b.id, n }, { off: b.till < -n })).join("")}${cbtn("Retirar tudo", "capital", { b: b.id, n: -1e9 }, { off: b.till < 0.1 })}</div>
    ${status(g, b)}
    ${z && isShop(b) && z.kind !== "depot" ? shop(g, b) : ""}${b.machines?.length || !b.lot ? plant(g, b) : ""}${stock(g, b)}${team(g, b)}${books(g, b)}
    ${b.lot ? `<h3>Imóvel</h3><p>${b.tenant != null ? `Alugado por ${g.coins(s.leaseOf(b))} ao dia.` : "Prédio próprio."}</p><div class="row"><input id="firm-name" class="text" maxlength="28" value="${esc(s.nameOf(b))}" aria-label="Nome da empresa">${cbtn("Mudar nome", "rename", { b: b.id })}${btn("Ampliar ou mobiliar", "design", { b: b.id }, { off: !act.near(b), why: act.near(b) ? "" : "Vá até o imóvel" })}${btn("Encerrar empresa", "close-firm", { b: b.id }, { cls: "danger" })}</div>` : ""}`;
}

/** O que está impedindo o negócio de andar, em frases curtas. */
function status(g, b) {
  const { s } = g; const out = []; const slots = slotsOf(s, b).filter((q) => !q.off);
  if (b.biz?.open === false) out.push("Portas fechadas por sua ordem.");
  if (b.biz && isShop(b) && !b.workers.some((id) => s.person(id)?.job?.role === "atendente") && clerks(s, b) < 1) out.push("Sem atendente: ninguém consegue comprar. Contrate ou fique no balcão.");
  if ((b.machines?.length || !b.lot) && !b.workers.length) out.push("Sem equipe: as máquinas estão paradas.");
  if ((b.machines || []).some((o) => FURNITURE[o.type].drive && !s.hasForce(b, o))) out.push("Há máquina sem força: ligue uma fonte de energia."); if ([...(b.machines || []), ...kitchens(b)].some((o) => o.broken)) out.push("Há máquina quebrada."); if (total(b.stock) > roomOf(b) * 0.95) out.push("Estoque lotado: venda ou ponha caixotes.");
  const need = Object.entries(g.act.feedPlan(b, 1)).filter(([id, q]) => have(b.stock, id) < q * 0.3).map(([id]) => ITEMS[id].name.toLowerCase()); if (need.length) out.push(`Faltam insumos: ${need.join(", ")}.`);
  const boss = slots.some((q) => q.role === "gerente") ? (b.biz?.managed >= s.day ? "O gerente cuida de compras, preços livres e consertos." : "Contrate um gerente e as compras e consertos ficam por conta dele.") : b.lot ? "Uma mesa de escritório abre a vaga de gerente: ele compra, repõe e conserta sozinho." : "";
  return `${out.length ? `<ul class="alerts">${out.map((t) => `<li>${t}</li>`).join("")}</ul>` : ""}${boss ? `<p class="hint">${boss}</p>` : ""}`;
}

function shop(g, b) {
  const { s } = g; const z = b.biz; const def = SHOPS[z.kind]; const off = !g.act.canManage(b);
  const cook = kitchens(b).filter((o) => o.broken || (o.wear || 0) > 0.05).map((o) => `<div class="mini"><span><b>${FURNITURE[o.type].name}</b><small>${o.broken ? "quebrado: a cozinha parou" : `gasto ${num(o.wear * 100)}%`}</small></span>${cbtn(`Consertar: ${g.coins(partsCost(s, o) * Math.max(0.2, o.wear || 0))}`, "fix", { b: b.id, o: o.id }, { off })}</div>`).join("");
  return `${cook ? `<h3>Cozinha</h3><div class="lines">${cook}</div>` : ""}<h3>Vitrine e preços</h3><div class="row">${cbtn(z.open === false ? "Fechada" : "Aberta", "toggle", { b: b.id }, { cls: z.open === false ? "" : "on" })}${def.serve ? "" : [["manhã", "8h às 17h"], ["meio", "9h30 às 18h30"], ["tarde", "11h30 às 20h30"]].map(([v, n]) => cbtn(n, "turn", { b: b.id, v }, { off, cls: (z.turn || "meio") === v ? "on" : "" })).join("")}${def.serve ? "" : cbtn("Repor prateleiras", "restock", { b: b.id }, { off })}</div>
    <div class="scroll-x"><table class="trade priced"><thead><tr><th>Produto</th><th>Custo</th><th>Seu preço</th><th>Vende por dia</th><th>Exposto</th><th>Estoque</th>${def.serve ? "" : "<th>Comprar</th>"}</tr></thead><tbody>${def.items.map((id) => { const c = costOf(s, id); const v = priceOf(s, b, id); const m = v / c - 1; return `<tr><td><span class="ware">${icon(id)}<span>${ITEMS[id].name}</span></span></td><td>${num(c, 1)}</td><td><div class="row tight">${cbtn("−", "price", { b: b.id, id, k: 0.95 }, { off })}<b class="${m < 0 ? "down" : ""}">${num(v, 1)}</b>${cbtn("+", "price", { b: b.id, id, k: 1.05 }, { off })}<small>${m >= 0 ? "+" : ""}${num(m * 100)}%</small></div></td><td>${num(z.sold?.[id], 1)}${z.miss?.[id] ? ` <small class="up">faltou ${num(z.miss[id])}</small>` : ""}</td><td>${qty(onSale(b, id))}</td><td>${qty(b.stock[id] || 0)}</td>${def.serve ? "" : `<td><div class="row tight">${[5, 20].map((n) => cbtn(n, "order", { b: b.id, id, n }, { off })).join("")}</div></td>`}</tr>`; }).join("")}</tbody></table></div>`;
}

function plant(g, b) {
  const { s } = g; const off = !g.act.canManage(b);
  if (!b.lot) return `<h3>Produção</h3><div class="row">${cbtn("A mais lucrativa", "recipe", { b: b.id, id: "" }, { off, cls: b.order ? "" : "on" })}${fieldRecipes(s, b).map((r) => cbtn(`${icon(Object.keys(r.out)[0])}${r.name}`, "recipe", { b: b.id, id: r.id }, { off, cls: b.order === r.id ? "on" : "" })).join("")}</div>`;
  return `<h3>Máquinas</h3>${b.machines.map((o) => { const d = FURNITURE[o.type]; const r = recipeById[o.recipe]; const cost = partsCost(s, o) * Math.max(0.2, o.wear || 0); return `<article class="machine"><header><b>${d.name}</b><span>${o.broken ? '<span class="warn">quebrada</span>' : o.off || o.idle ? "parada: daria prejuízo; escolha um produto para insistir" : r ? r.name : "sem receita"}</span><span>${meter(1 - (o.wear || 0))} ${num((1 - (o.wear || 0)) * 100)}%</span>${(o.wear || 0) > 0.05 || o.broken ? cbtn(`Consertar: ${g.coins(cost)}`, "fix", { b: b.id, o: o.id }, { off }) : ""}</header>
    <div class="row">${cbtn("A mais lucrativa", "recipe", { b: b.id, o: o.id, id: "" }, { off, cls: o.order ? "" : "on" })}${recipesFor(s, o.type).map((x) => cbtn(`${icon(Object.keys(x.out)[0])}${x.name}`, "recipe", { b: b.id, o: o.id, id: x.id }, { off, cls: o.order === x.id ? "on" : "" })).join("")}</div><small>${r ? `${Object.entries(r.in).map(([id, q]) => `${num(q, 1)} ${ITEMS[id].name.toLowerCase()}`).join(" + ") || "sem insumo"} viram ${Object.entries(r.out).map(([id, q]) => `${num(q, 1)} ${ITEMS[id].name.toLowerCase()}`).join(", ")}${r.level ? `. Pede nível ${r.level}` : ""}. Hoje deixa ${num(margin(s, r, 4 / r.h) * d.machine * 1.1 - (d.power || 0) * POWER, 1)} por hora antes do salário.` : ""}</small></article>`; }).join("")}`;
}

function stock(g, b) {
  const off = !g.act.canManage(b); const near = g.act.near(b); const need = g.act.feedPlan(b, 1); const ids = [...new Set([...Object.keys(need), ...Object.keys(b.stock).filter((id) => b.stock[id] >= 0.05)])];
  const bring = near ? Object.keys(g.s.you.inv).filter((id) => have(g.s.you.inv, id) >= 0.98).slice(0, 8) : [];
  return `<h3>Estoque</h3>${Object.keys(need).length ? `<div class="row"><span>Insumos para</span>${[1, 3, 7].map((n) => cbtn(`${n} ${n > 1 ? "dias" : "dia"}`, "supply", { b: b.id, n }, { off })).join("")}<small>compra das empresas da cidade e, no que faltar, do atacado</small></div>` : ""}
    <div class="chips">${ids.map((id) => `<span class="chip" title="${ITEMS[id].name}">${icon(id)}${qty(b.stock[id] || 0)}${need[id] ? ` <small>usa ${num(need[id], 1)}/dia</small>` : ""}${near && have(b.stock, id) >= 0.98 ? cbtn("pegar", "stash", { b: b.id, id, n: -5 }, { cls: "link" }) : ""}</span>`).join("") || '<span class="hint">Vazio.</span>'}</div>
    ${bring.length ? `<div class="row"><span>Guardar da mochila</span>${bring.map((id) => cbtn(`${icon(id)}${qty(g.s.you.inv[id])}`, "stash", { b: b.id, id, n: 1e9 })).join("")}</div>` : ""}
    ${(b.machines?.length || !b.lot) && !(b.biz && isShop(b)) ? `<div class="row">${cbtn("Vender produção agora", "sellNow", { b: b.id }, { off })}${btn(b.autosell === false ? "Guarda a produção" : "Vende às 17h, no atacado", "autosell", { b: b.id }, { cls: b.autosell === false ? "" : "on" })}<small>Guardando, outras empresas ainda compram direto de você.</small></div>` : ""}`;
}

function team(g, b) {
  const { s, act } = g; const off = !act.canManage(b); const slots = slotsOf(s, b); const free = openings(s, b); const next = slots[b.workers.length]; const list = act.candidates(b);
  return `<h3>Equipe</h3><div class="row"><span>Salário: <b>${num(b.wage, 1)}</b> por hora (média da cidade ${num(s.wageAvg, 1)})</span>${cbtn("−5%", "wage", { b: b.id, k: 0.95 }, { off })}${cbtn("+5%", "wage", { b: b.id, k: 1.05 }, { off })}<span>Vagas: ${Math.min(b.hire ?? slots.length, slots.length)} de ${slots.length}</span>${cbtn("−", "slots", { b: b.id, n: -1 }, { off })}${cbtn("+", "slots", { b: b.id, n: 1 }, { off })}</div>
    ${b.workers.length ? `<table><tbody>${b.workers.map((id) => { const p = s.person(id); if (!p) return ""; const q = slots[b.posts?.[id]]; return `<tr><td>${btn(p.you ? "Você" : `${esc(p.name)} ${esc(p.family)}`, "person", { id }, { cls: "link" })}</td><td>${q ? ROLES[q.role] : "sem posto"}, nível ${levelOf(p.xp[q?.prof])}</td><td>${num(s.wageFor(b, p, q), 1)}/h</td><td>${p.unpaid ? '<span class="warn">sem receber</span>' : p.idle ? "parado" : p.post === b.id ? "trabalhando" : "fora do posto"}</td><td>${p.you ? "" : btn("dispensar", "dismiss", { b: b.id, p: id }, { cls: "link" })}</td></tr>`; }).join("")}</tbody></table>` : '<p class="none">Ninguém contratado.</p>'}
    ${free && next ? `<h4>Candidatos a ${ROLES[next.role].toLowerCase()}</h4>${list.length ? `<div class="row">${list.map((p) => cbtn(`${esc(p.name)} ${esc(p.family)}, nível ${levelOf(p.xp[next.prof])}`, "take", { b: b.id, p: p.id }, { off })).join("")}</div>` : '<p class="hint">Ninguém aceita por este salário hoje. Aumente a oferta ou espere: às 5h os moradores também se candidatam sozinhos.</p>'}` : ""}`;
}

function books(g, b) {
  const days = [...(b.books?.hist || []).slice(-6), { d: "Hoje", ...(b.books?.today || {}) }]; const rows = Object.entries(LABELS).filter(([k]) => days.some((d) => Math.abs(d[k] || 0) > 0.05)); const cell = (q) => `<td class="${q > 0.05 ? "up" : q < -0.05 ? "down" : "zero"}">${Math.abs(q || 0) < 0.05 ? "–" : num(q, Math.abs(q) < 10 ? 1 : 0)}</td>`;
  return `<h3>Contas</h3>${rows.length ? `<div class="scroll-x"><table class="ledger"><thead><tr><th></th>${days.map((d) => `<th>${d.d === "Hoje" ? "Hoje" : `Dia ${d.d}`}</th>`).join("")}</tr></thead><tbody>${rows.map(([k, n]) => `<tr><th>${n}</th>${days.map((d) => cell(d[k])).join("")}</tr>`).join("")}<tr class="total"><th>Resultado</th>${days.map((d) => cell(profitOf(d))).join("")}</tr></tbody></table></div>` : '<p class="none">Nenhum movimento ainda.</p>'}`;
}
export function demand(g) {
  const list = g.s.demandByKind().slice(0, 7); const top = Math.max(1, ...list.map((x) => x[1])); return `<ul class="made">${list.map(([k, v]) => { const d = SHOPS[k] || null; return `<li>${icon(kindOf(k).sign)}<span>${kindOf(k).name}${d?.why ? `<small>${d.why}</small>` : ""}</span>${meter(Math.max(0.03, v / top))}</li>`; }).join("")}</ul>`;
}
import { KIND as kindOf } from "../../data/companies.js";
export { BUILDINGS };
