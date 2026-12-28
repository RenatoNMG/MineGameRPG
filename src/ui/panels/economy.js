import { ITEMS, ITEM_IDS, CATEGORIES } from "../../data/items.js";
import { BUILDINGS } from "../../data/buildings.js";
import { have } from "../../sim/bag.js";
import { ROAD } from "../../data/buildings.js";
import { bagOf } from "./self.js";
import { SEASONS, seasonOf, yearOf } from "../../sim/time.js";
import { icon, btn, pic, needs, stat, num, qty, esc } from "../html.js";
import { lineChart } from "../charts.js";

/* PAINÉIS DA ECONOMIA — mercado, construções, finanças e histórico. */
const dayLabel = (d) => `${SEASONS[seasonOf(d * 24)]}, ano ${yearOf(d * 24)}`;

export function market(g, ui) {
  const s = g.s; const m = s.market; const p = s.you; const near = g.act.nearMarket();
  const cat = ui.cat || "all";
  const ids = ITEM_IDS.filter((id) => (s.canMake(id) || have(m.stock, id) > 0.05 || have(p.inv, id) > 0.05) && (cat === "all" || (cat === "mine" ? have(p.inv, id) >= 0.05 : ITEMS[id].cat === cat)));
  const sel = ITEMS[ui.ware] ? ui.ware : null;
  if (!m.present) return `<p class="lead-line">Não há com quem negociar agora.</p><p class="none">De tempos em tempos um mascate vê a fumaça de um fogo aceso e para por um dia. ${s.techs.has("barter") ? "Um posto de troca faria deles visita diária." : ""}</p>`;
  return `<p class="purse">${g.coins(p.money)} no bolso · ${m.fixed ? "caixa do posto" : "bolsa do mascate"}: ${g.coins(m.cash)} · margem ${num(m.spread() * 100)}%${s.gov.tax && s.settled ? ` · imposto ${num(s.gov.tax * 100)}%` : ""}</p>${near ? "" : '<p class="warn">Você está longe. Pode ver os preços, mas precisa ir até lá para negociar.</p>'}
    <div class="filters">${[["all", "Tudo"], ["mine", "O que tenho"], ...Object.entries(CATEGORIES)].map(([k, v]) => btn(v, "cat", { id: k }, { cls: k === cat ? "on" : "" })).join("")}</div>
    ${sel ? `<div class="detail">${lineChart("ware", `Preço: ${ITEMS[sel].name}`, (m.past[sel] || []).map((y, i, a) => ({ x: a.length - i, y })), { digits: 1, label: (q) => `há ${q.x} dias` })}<p>${ITEMS[sel].desc}<br><span class="hint">Procura: ${num(m.demand[sel], 1)} por dia. Estoque para ${num(have(m.stock, sel) / Math.max(0.1, m.demand[sel]), 1)} dias. Referência: ${num(ITEMS[sel].base, 1)}.</span></p></div>` : ""}
    <table class="trade"><thead><tr><th>Mercadoria</th><th>Preço</th><th>Estoque</th><th>Você tem</th><th>Vender</th><th>Comprar</th></tr></thead><tbody>${ids.map((id) => {
      const v = m.price(id); const d = v / (m.last[id] || v) - 1; const mine = have(p.inv, id); const st = have(m.stock, id);
      const ratio = v / m.level / ITEMS[id].base; const mark = ratio > 1.5 ? '<small class="up">em falta</small>' : ratio < 0.6 ? '<small class="down">sobrando</small>' : "";
      return `<tr class="${id === sel ? "on" : ""}"><td><button class="ware" data-do="ware" data-id="${id}">${icon(id)}<span>${ITEMS[id].name}</span></button></td><td>${num(v, v < 10 ? 1 : 0)} ${d > 0.03 ? "▲" : d < -0.03 ? "▼" : ""} ${mark}</td><td>${qty(st)}</td><td>${mine ? qty(mine) : "–"}</td>
        <td><div class="row tight">${[1, 5].map((n) => btn(n, "sell", { id, n }, { off: !near || mine < n * 0.98 })).join("")}${btn("tudo", "sell", { id, n: 9999 }, { off: !near || mine < 0.05 })}</div></td><td><div class="row tight">${[1, 5, 10].map((n) => btn(n, "buy", { id, n }, { off: !near || st < n * 0.98 || p.money < m.ask(id) * n * 0.9 })).join("")}</div></td></tr>`;
    }).join("")}</tbody></table>${ids.length ? "" : '<p class="none">Nada aqui por enquanto.</p>'}`;
}

const gives = (d) => (d.housing ? `${d.housing} camas` : d.gen ? `${num(d.gen.out, 1)} de ${d.gen.kind === "m" ? "força" : "eletricidade"}` : d.store ? `guarda ${d.store}` : d.lot ? `${d.w} por ${d.h} passos` : d.jobs && !d.public ? `rende com até ${d.jobs} ajudantes` : "");
export function build(g) {
  const s = g.s; const bag = bagOf(g); const groups = {}; let hidden = 0;
  for (const [id, d] of Object.entries(BUILDINGS)) if (!d.from && !d.clan) { if (s.knowsBuild(id)) (groups[d.group] ||= []).push([id, d]); else hidden++; }
  if (s.techs.has(ROAD.tech)) (groups.Comunidade ||= []).push(["road", { name: "Caminho calçado", desc: "Anda-se um terço mais rápido. Segure o botão para calçar em linha.", cost: ROAD.cost }]);
  if (!Object.keys(groups).length) return '<p class="lead-line">Você ainda não sabe erguer nada.</p><p class="none">Junte galhos e fibra e abra as Descobertas: a primeira ideia de abrigo ou de fogo vem do que se tem nas mãos.</p>';
  return `<p class="lead-line">Marque o lugar, leve o material e erga com as próprias mãos ou com ajudantes. O material sai da mochila e dos estoques por perto.</p>${Object.entries(groups).map(([name, list]) => `<h4>${name}</h4>${list.map(([id, d]) => { const why = g.act.buildBlock(id); const hard = why && !why.startsWith("Falta:"); return `<article class="line${hard ? " off" : ""}"><span class="pic">${id === "road" ? icon("stone") : pic(id)}</span><div><b>${d.name}</b> <small>${gives(d)}</small><p>${d.desc}</p>${needs(d.cost, bag)}${why && (hard || d.lot) ? `<small class="warn">${why}</small>` : `<small>${d.work ? `Cerca de ${num(d.work)} horas de obra` : ""}${s.doneLine(id) ? `. Existem ${s.doneLine(id)}` : ""}</small>`}</div>${btn("Construir", "place", { id }, { off: !!why, why: why || "", cls: why ? "" : "primary" })}</article>`; }).join("")}`).join("")}${hidden ? `<p class="hint">Há outras coisas a construir que ninguém aqui imaginou ainda.</p>` : ""}`;
}

export function finance(g) {
  const s = g.s; const p = s.you; const v = s.gov; const a = p.bank;
  const mine = s.buildings.filter((b) => s.bossId(b) === p.id || b.owner === p.id);
  const rows = {}; const days = [...s.ledger.slice(-7), s.ledgerToday];
  days.forEach((d, i) => { for (const [k, q] of Object.entries(d)) if (k !== "d") (rows[k] ||= Array(days.length).fill(0))[i] = q; });
  const sum = days.map((_, i) => Object.values(rows).reduce((n, r) => n + r[i], 0));
  const money = (q) => `<td class="${q > 0.05 ? "up" : q < -0.05 ? "down" : "zero"}">${Math.abs(q) < 0.05 ? "–" : num(q, Math.abs(q) < 10 ? 1 : 0)}</td>`;
  return `<div class="stats">${stat("Dinheiro", g.coins(p.money))}${stat("Patrimônio", g.coins(s.wealthOf(p)), "dinheiro, bens e imóveis")}${stat("Resultado de hoje", num(sum[sum.length - 1], 1))}${stat("Preço da cesta", num(s.market.index()), "100 = referência")}</div>
    <h3>Seus negócios e imóveis</h3>${mine.length ? mine.map((b) => { return `<article class="line"><span class="pic">${pic(b.type)}</span><div><b>${esc(s.nameOf(b))}</b> <small>${b.biz ? `lucro médio ${g.coins(b.profit || 0)}/dia, caixa ${g.coins(b.till)}` : b.beds ? `${s.peopleIn(b).length} de ${b.beds} camas ocupadas` : ""}</small></div>${btn("Abrir", "manage", { id: b.id })}</article>`; }).join("") : '<p class="none">Você ainda não tem imóveis.</p>'}
    <h3>Livro-caixa</h3><div class="scroll-x"><table class="ledger"><thead><tr><th>Movimento</th>${days.map((d, i) => `<th>${i === days.length - 1 ? "Hoje" : `Dia ${d.d}`}</th>`).join("")}</tr></thead><tbody>${Object.entries(rows).map(([k, r]) => `<tr><th>${k}</th>${r.map(money).join("")}</tr>`).join("")}<tr class="total"><th>Total</th>${sum.map(money).join("")}</tr></tbody></table></div>
    <h3>Banco</h3>${s.techs.has("banking") ? `<p>Depósito: <b>${g.coins(a.deposit)}</b>, rende até 0,3% ao dia. Dívida: <b>${g.coins(a.loan)}</b>, juros de 0,6% ao dia, com parcela diária de 1,5%. Limite de crédito: ${g.coins(v.loanLimit())}.</p><div class="row">${[50, 250].map((n) => btn(`Depositar ${n}`, "bank", { kind: "deposit", n })).join("")}${btn("Sacar tudo", "bank", { kind: "withdraw", n: 1e9 })}${[100, 500].map((n) => btn(`Pegar ${n} emprestado`, "bank", { kind: "loan", n })).join("")}${btn("Pagar dívida", "bank", { kind: "pay", n: 1e9 }, { off: a.loan < 0.5 })}</div>` : '<p class="none">Ninguém aqui guarda dinheiro dos outros ainda.</p>'}`;
}

export function history(g, ui) {
  const h = g.s.history; if (h.length < 2) return `<p class="none">Ainda não há história para mostrar.</p>${chron(g)}`; const label = (q) => dayLabel(q.x);
  const pts = (k) => h.map((r) => ({ x: r.d, y: k === "you" ? r.worth?.[g.s.youId] ?? r.you : r[k] }));
  const S = [["pop", "População"], ["price", "Índice de preços"], ["gdp", "Produção por dia"], ["wage", "Salário por hora", { digits: 1 }], ["joy", "Alegria", { suffix: "%" }], ["treasury", "Cofre público"], ["money", "Dinheiro em circulação"], ["you", "Seu patrimônio"]];
  const every = Math.max(1, Math.ceil(h.length / 24));
  return `<div class="filters">${btn("Gráficos", "table", { v: 0 }, { cls: ui.table ? "" : "on" })}${btn("Tabela", "table", { v: 1 }, { cls: ui.table ? "on" : "" })}</div>${ui.table ? `<div class="scroll-x"><table class="ledger"><thead><tr><th>Quando</th>${S.map(([, n]) => `<th>${n}</th>`).join("")}</tr></thead><tbody>${h.filter((_, i) => (h.length - 1 - i) % every === 0).reverse().map((r) => `<tr><th>Dia ${r.d}</th>${S.map(([k, , o]) => `<td>${num(r[k], o?.digits || 0)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : `<div class="charts">${S.map(([k, n, o]) => lineChart(k, n, pts(k), { ...o, label })).join("")}</div>`}${chron(g)}`;
}
const chron = (g) => `<h3>Crônica de Eldor</h3><ol class="log">${[...g.s.events].reverse().slice(0, 60).map((e) => `<li class="${e.kind}"><time>Dia ${Math.floor(e.t / 24)}</time>${esc(e.text)}</li>`).join("")}</ol>`;
