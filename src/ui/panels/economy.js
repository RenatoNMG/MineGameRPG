import { ITEMS, ITEM_IDS, CATEGORIES } from "../../data/items.js";
import { BUILDINGS } from "../../data/buildings.js";
import { recipeById } from "../../data/recipes.js";
import { TECHS } from "../../data/techs.js";
import { have } from "../../sim/bag.js";
import { costOf, unlocked } from "../../sim/Growth.js";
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
  return `<p class="purse">${g.coins(p.money)} no bolso · caixa do mercado: ${g.coins(m.cash)} · margem ${num(m.spread() * 100)}%${s.gov.tax ? ` · imposto ${num(s.gov.tax * 100)}%` : ""}</p>${near ? "" : '<p class="warn">Você está longe do mercado. Pode consultar os preços, mas precisa ir ${s.city ? "à Prefeitura" : "até lá"} para negociar.</p>'}
    <div class="filters">${[["all", "Tudo"], ["mine", "O que tenho"], ...Object.entries(CATEGORIES)].map(([k, v]) => btn(v, "cat", { id: k }, { cls: k === cat ? "on" : "" })).join("")}</div>
    ${sel ? `<div class="detail">${lineChart("ware", `Preço: ${ITEMS[sel].name}`, (m.past[sel] || []).map((y, i, a) => ({ x: a.length - i, y })), { digits: 1, label: (q) => `há ${q.x} dias` })}<p>${ITEMS[sel].desc}<br><span class="hint">Procura: ${num(m.demand[sel], 1)} por dia. Estoque para ${num(have(m.stock, sel) / Math.max(0.1, m.demand[sel]), 1)} dias. Referência: ${num(ITEMS[sel].base, 1)}.</span></p></div>` : ""}
    <table class="trade"><thead><tr><th>Mercadoria</th><th>Preço</th><th>Estoque</th><th>Você tem</th><th>Vender</th><th>Comprar</th></tr></thead><tbody>${ids.map((id) => {
      const v = m.price(id); const d = v / (m.last[id] || v) - 1; const mine = have(p.inv, id); const st = have(m.stock, id);
      const ratio = v / m.level / ITEMS[id].base; const mark = ratio > 1.5 ? '<small class="up">em falta</small>' : ratio < 0.6 ? '<small class="down">sobrando</small>' : "";
      return `<tr class="${id === sel ? "on" : ""}"><td><button class="ware" data-do="ware" data-id="${id}">${icon(id)}<span>${ITEMS[id].name}</span></button></td><td>${num(v, v < 10 ? 1 : 0)} ${d > 0.03 ? "▲" : d < -0.03 ? "▼" : ""} ${mark}</td><td>${qty(st)}</td><td>${mine ? qty(mine) : "–"}</td>
        <td><div class="row tight">${[1, 5].map((n) => btn(n, "sell", { id, n }, { off: !near || mine < n * 0.98 })).join("")}${btn("tudo", "sell", { id, n: 9999 }, { off: !near || mine < 0.05 })}</div></td><td><div class="row tight">${[1, 5, 10].map((n) => btn(n, "buy", { id, n }, { off: !near || st < n * 0.98 || p.money < m.ask(id) * n * 0.9 })).join("")}</div></td></tr>`;
    }).join("")}</tbody></table>${ids.length ? "" : '<p class="none">Nada aqui por enquanto.</p>'}`;
}

export function build(g) {
  const s = g.s; const p = s.you;
  const groups = {};
  for (const [id, d] of Object.entries(BUILDINGS)) if ((!d.from || d.group === "Moradia") && !d.city) (groups[d.group] ||= []).push([id, d]);
  return `<p class="lead-line">Escolha, marque o lugar e entregue os materiais na obra. Você pode construir com as próprias mãos ou deixar dinheiro no caixa para contratar construtores.</p>${Object.entries(groups).map(([name, list]) => `<h4>${name}</h4>${list.map(([id, d]) => {
    const open = unlocked(s, id); const pub = d.public && !s.gov.youRule;
    const why = !open ? `Exige descobrir ${TECHS.find((t) => t.id === d.tech)?.name || "algo novo"}` : pub ? "Obra pública: decisão de quem governa" : "";
    return `<article class="line${why ? " off" : ""}"><span class="pic">${pic(id)}</span><div><b>${d.name}</b> <small>${d.housing ? `${d.housing} moradores` : d.jobs ? `${d.jobs} vagas` : ""}</small><p>${d.desc}</p>${needs(d.cost, p.inv)}<small>${why || (d.lot ? `Taxa de ${g.coins(d.coin * s.market.level)}. ${d.w} por ${d.h} passos.` : "") || `Custo estimado comprando tudo: ${g.coins(costOf(s, id))}. Existem ${s.doneLine(id)}.`}</small></div>${btn("Construir", "place", { id }, { off: !!why, why, cls: why ? "" : "primary" })}</article>`;
  }).join("")}`).join("")}`;
}

export function finance(g) {
  const s = g.s; const p = s.you; const v = s.gov; const a = p.bank;
  const mine = s.buildings.filter((b) => (s.city ? s.bossId(b) : b.owner) === p.id);
  const rows = {}; const days = [...s.ledger.slice(-7), s.ledgerToday];
  days.forEach((d, i) => { for (const [k, q] of Object.entries(d)) if (k !== "d") (rows[k] ||= Array(days.length).fill(0))[i] = q; });
  const sum = days.map((_, i) => Object.values(rows).reduce((n, r) => n + r[i], 0));
  const money = (q) => `<td class="${q > 0.05 ? "up" : q < -0.05 ? "down" : "zero"}">${Math.abs(q) < 0.05 ? "–" : num(q, Math.abs(q) < 10 ? 1 : 0)}</td>`;
  return `<div class="stats">${stat("Dinheiro", g.coins(p.money))}${stat("Patrimônio", g.coins(s.wealthOf(p)), "dinheiro, bens e imóveis")}${stat("Resultado de hoje", num(sum[sum.length - 1], 1))}${stat("Preço da cesta", num(s.market.index()), s.city ? "100 = referência" : "100 = começo do vale")}</div>
    <h3>Seus negócios e imóveis</h3>${mine.length ? mine.map((b) => { const d = BUILDINGS[b.type]; if (s.city) return `<article class="line"><span class="pic">${pic(b.type)}</span><div><b>${esc(s.nameOf(b))}</b> <small>${b.biz || !b.lot ? `lucro médio ${g.coins(b.profit || 0)}/dia, caixa ${g.coins(b.till)}` : b.beds ? `${s.peopleIn(b).length} de ${b.beds} camas ocupadas` : ""}</small></div>${btn("Abrir", "manage", { id: b.id })}</article>`; return `<article class="line"><span class="pic">${pic(b.type)}</span><div><b>${d.name}</b> <small>${b.done ? (d.jobs ? `${b.workers.length} de ${d.jobs} vagas · ${b.recipe ? recipeById[b.recipe].name.toLowerCase() : "parada"} · lucro médio ${g.coins(b.profit || 0)}/dia` : d.housing ? `${d.housing - s.vacancy(b)} moradores` : "") : "em obra"}</small><p>Caixa: ${g.coins(b.till)}</p></div>${btn("Administrar", "manage", { id: b.id })}</article>`; }).join("") : '<p class="none">Você ainda não tem imóveis. ${s.city ? "Uma empresa com equipe" : "Uma roça ou oficina"} trabalha para você todos os dias.</p>'}
    <h3>Livro-caixa</h3><div class="scroll-x"><table class="ledger"><thead><tr><th>Movimento</th>${days.map((d, i) => `<th>${i === days.length - 1 ? "Hoje" : `Dia ${d.d}`}</th>`).join("")}</tr></thead><tbody>${Object.entries(rows).map(([k, r]) => `<tr><th>${k}</th>${r.map(money).join("")}</tr>`).join("")}<tr class="total"><th>Total</th>${sum.map(money).join("")}</tr></tbody></table></div>
    <h3>Banco</h3>${s.techs.has("banking") ? `<p>Depósito: <b>${g.coins(a.deposit)}</b>, rende até ${s.city ? "0,3" : "0,4"}% ao dia. Dívida: <b>${g.coins(a.loan)}</b>, juros de ${s.city ? "0,6% ao dia, com parcela diária de 1,5%" : "1,2% ao dia"}. Limite de crédito: ${g.coins(v.loanLimit())}.</p><div class="row">${[50, 250].map((n) => btn(`Depositar ${n}`, "bank", { kind: "deposit", n })).join("")}${btn("Sacar tudo", "bank", { kind: "withdraw", n: 1e9 })}${[100, 500].map((n) => btn(`Pegar ${n} emprestado`, "bank", { kind: "loan", n })).join("")}${btn("Pagar dívida", "bank", { kind: "pay", n: 1e9 }, { off: a.loan < 0.5 })}</div>` : '<p class="none">Os bancos surgem na Era Industrial.</p>'}`;
}

export function history(g, ui) {
  const h = g.s.history; const label = (q) => dayLabel(q.x);
  const pts = (k) => h.map((r) => ({ x: r.d, y: k === "you" ? r.worth?.[g.s.youId] ?? r.you : r[k] }));
  const S = [["pop", "População"], ["price", "Índice de preços"], ["gdp", "Produção por dia"], ["wage", "Salário por hora", { digits: 1 }], ["joy", "Alegria", { suffix: "%" }], ["treasury", "Cofre público"], ["money", "Dinheiro em circulação"], ["you", "Seu patrimônio"]];
  const every = Math.max(1, Math.ceil(h.length / 24));
  return `<div class="filters">${btn("Gráficos", "table", { v: 0 }, { cls: ui.table ? "" : "on" })}${btn("Tabela", "table", { v: 1 }, { cls: ui.table ? "on" : "" })}</div>${ui.table ? `<div class="scroll-x"><table class="ledger"><thead><tr><th>Quando</th>${S.map(([, n]) => `<th>${n}</th>`).join("")}</tr></thead><tbody>${h.filter((_, i) => (h.length - 1 - i) % every === 0).reverse().map((r) => `<tr><th>Dia ${r.d}</th>${S.map(([k, , o]) => `<td>${num(r[k], o?.digits || 0)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : `<div class="charts">${S.map(([k, n, o]) => lineChart(k, n, pts(k), { ...o, label })).join("")}</div>`}
    <h3>Crônica ${g.s.city ? "da cidade" : "do vale"}</h3><ol class="log">${[...g.s.events].reverse().slice(0, 60).map((e) => `<li class="${e.kind}"><time>Dia ${Math.floor(e.t / 24)}</time>${esc(e.text)}</li>`).join("")}</ol>`;
}
