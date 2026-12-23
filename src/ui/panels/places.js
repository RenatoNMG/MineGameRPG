import { BUILDINGS } from "../../data/buildings.js";
import { ITEMS } from "../../data/items.js";
import { recipeById } from "../../data/recipes.js";
import { recipesOf } from "../../sim/Labor.js";
import { siteReady, unlocked } from "../../sim/Growth.js";
import { have } from "../../sim/bag.js";
import { icon, btn, needs, num, qty, esc, meter } from "../html.js";

/* LUGARES — janelas de construção, obra e fogueira. */
export function buildingCard(g, b) {
  const s = g.s; const you = s.you; const d = BUILDINGS[b.type]; const owner = s.person(b.owner); const mine = b.owner === you.id; const target = BUILDINGS[b.next || b.type];
  const who = mine ? "Sua propriedade" : owner ? `De ${esc(owner.name)}` : "Da comunidade";
  let html = "";
  if (b.need) {
    const missing = Object.keys(b.need).length;
    html += `<h4>${b.next ? `Melhoria: ${target.name}` : "Obra em andamento"}</h4><p>${meter(1 - b.work / target.work)} ${num((1 - b.work / target.work) * 100)}% do trabalho feito.${b.builders.length ? ` ${b.builders.length} ${b.builders.length > 1 ? "construtores" : "construtor"}.` : ""}</p>
      ${missing ? `<p>Faltam na obra (na sua mochila / necessário):</p>${needs(b.need, you.inv)}` : '<p class="ok">Todos os materiais chegaram.</p>'}
      <div class="row">${missing ? btn("Entregar materiais", "give", { b: b.id }, { cls: "primary" }) : ""}${btn("Trabalhar 1 hora", "shift", { b: b.id, h: 1 }, { off: !siteReady(b) })}${btn("Trabalhar 4 horas", "shift", { b: b.id, h: 4 }, { off: !siteReady(b) })}</div>
      ${mine ? `<p class="hint">Com dinheiro no caixa (${g.coins(b.till)}), a obra compra materiais no mercado toda manhã e paga construtores.</p><div class="row">${[10, 50, 200].map((n) => btn(`Investir ${n}`, "invest", { b: b.id, n }, { off: you.money < n })).join("")}${btn("Retirar caixa", "invest", { b: b.id, n: -1e9 }, { off: b.till < 0.1 })}</div>` : '<p class="hint">Materiais entregues são pagos a preço de mercado. Trabalho na obra rende salário e prestígio.</p>'}`;
  }
  if (b.done) {
    html += `<p>${d.desc}</p>`;
    if (d.housing) {
      const folk = s.people.filter((p) => p.home === b.id);
      html += `<p>${folk.length} de ${d.housing} moradores${folk.length ? `: ${folk.map((p) => esc(p.name)).join(", ")}` : ""}.${s.techs.has("housing") ? ` Aluguel: ${g.coins(d.rent * s.market.level)} por pessoa ao dia.` : ""}</p><div class="row">${you.home === b.id ? btn("Dormir", "sleep", {}, { cls: "primary" }) : btn("Morar aqui", "movein", { b: b.id }, { off: s.vacancy(b) < 1 })}${mine ? btn(b.rentOut ? "Aceita inquilinos" : "Só sua família", "rent", { b: b.id }, { cls: b.rentOut ? "on" : "" }) : ""}</div>`;
    }
    if (d.jobs) {
      const r = recipeById[b.recipe];
      html += `<dl class="facts"><dt>Produz</dt><dd>${d.public ? "serviço público" : r ? r.name : "nada: não compensa hoje"}</dd><dt>Equipe</dt><dd>${b.workers.length ? b.workers.map((id) => { const p = s.person(id); return p ? `${esc(p.name)}${mine ? ` ${btn("dispensar", "dismiss", { b: b.id, p: id }, { cls: "link" })}` : ""}` : ""; }).join(", ") : "ninguém"} (${b.workers.length} de ${d.jobs})</dd><dt>Salário</dt><dd>${num(b.wage, 1)} por hora (média da vila: ${num(s.wageAvg, 1)})</dd></dl>
        ${mine && b.wage < s.wageAvg * 0.6 ? `<p class="warn">${b.wage < 0.05 ? "O mercado está cheio do que este lugar produz, então não há margem para salários." : "O salário está bem abaixo da média, então será difícil manter equipe."} Escolha outra produção, melhore o prédio ou leve o excedente em caravanas.</p>` : ""}
        <div class="row">${btn("Trabalhar 2 horas", "shift", { b: b.id, h: 2 }, { cls: mine ? "" : "primary" })}${btn("Trabalhar 6 horas", "shift", { b: b.id, h: 6 })}</div>`;
    }
    if (mine && d.jobs) {
      const r = recipeById[b.recipe];
      html += `<h4>Produção</h4><div class="row">${btn("Automática", "order", { b: b.id, id: "" }, { cls: b.order ? "" : "on" })}${recipesOf(s, b.type).map((x) => btn(`${icon(Object.keys(x.out)[0])}${x.name}`, "order", { b: b.id, id: x.id }, { cls: b.order === x.id ? "on" : "" })).join("")}</div>
        <h4>Caixa e estoque</h4><p>Caixa: <b>${g.coins(b.till)}</b>. Lucro médio: ${g.coins(b.profit || 0)} por dia.</p><div class="row">${[10, 50, 200].map((n) => btn(`Pôr ${n}`, "invest", { b: b.id, n }, { off: you.money < n })).join("")}${btn("Retirar caixa", "invest", { b: b.id, n: -1e9 }, { off: b.till < 0.1 })}${r && Object.keys(r.in).length ? btn("Comprar insumos do dia", "stockup", { b: b.id }) : ""}</div>
        <div class="row">${Object.keys(b.stock).filter((id) => b.stock[id] >= 0.1).map((id) => `<button class="chip" data-do="takeout" data-b="${b.id}" data-id="${id}" title="Pegar ${ITEMS[id].name}">${icon(id)}${qty(b.stock[id])}</button>`).join("") || '<span class="hint">Estoque vazio.</span>'}${r ? Object.keys(r.in).filter((id) => have(you.inv, id) >= 0.1).map((id) => btn(`${icon(id)}Guardar ${qty(you.inv[id])}`, "putin", { b: b.id, id })).join("") : ""}</div>
        <div class="row">${btn(b.autosell === false ? "Guarda a produção" : "Vende a produção no fim do dia", "autosell", { b: b.id }, { cls: b.autosell === false ? "" : "on" })}<span>Salário</span>${[["1", "normal"], ["1.25", "+25%"], ["1.5", "+50%"]].map(([k, n]) => btn(n, "boost", { b: b.id, v: k }, { cls: String(b.payBoost || 1) === k ? "on" : "" })).join("")}</div>
        <p class="hint">O que você põe fica como capital de giro para salários e insumos. O que passar disso vai para o seu bolso no fim do dia. Contrate falando com moradores, ou espere: quem achar o salário bom se candidata.</p>`;
    }
    const next = g.act.nextOf(b);
    if (mine) html += `<div class="row end">${next && !b.next ? btn(`Melhorar para ${BUILDINGS[next].name}`, "upgrade", { b: b.id }, { off: !unlocked(s, next), why: unlocked(s, next) ? "" : "Exige uma descoberta" }) : ""}${btn("Vender imóvel", "sellb", { b: b.id })}</div>`;
    if (b.type === "market" || b.type === "hall") html += `<div class="row">${btn("Abrir mercado", "open", { id: "market" }, { cls: "primary" })}</div>`;
    if (b.type === "school") html += `<div class="row">${btn("Estudar 2 horas", "study")}</div>`;
    if (b.type === "townhall") html += `<div class="row">${btn("Ver a sociedade", "open", { id: "society" })}</div>`;
  }
  if (mine && !b.done) html += `<div class="row end">${btn("Abandonar obra", "demolish", { b: b.id }, { cls: "danger" })}</div>`;
  return { title: b.done ? d.name : `Obra: ${d.name}`, sub: who, html };
}

export function fireCard(g) {
  const s = g.s; const trade = g.act.nearMarket();
  return { title: "Fogueira", sub: "O coração do vale", html: `<p>${trade && !s.count("market") && !s.count("hall") ? "Aqui todos trocam o que têm, assam a caça e contam histórias." : "O fogo aquece, assa a comida e reúne quem volta do trabalho."}</p><div class="row">${trade ? btn("Mercado", "open", { id: "market" }, { cls: "primary" }) : ""}${btn("Assar comida", "open", { id: "craft" })}${btn("Partilhar saberes (2 horas)", "study")}${btn("Dormir junto ao fogo", "sleep")}</div>${s.you.home != null ? "" : '<p class="hint">Dormir ao relento descansa menos. Um abrigo próprio custa 10 madeiras e 6 fibras.</p>'}` };
}
