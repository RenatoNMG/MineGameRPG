import { ITEMS, CATEGORIES } from "../../data/items.js";
import { RECIPES } from "../../data/recipes.js";
import { PROFESSIONS, levelOf, xpFor, rankOf, MAX_LEVEL } from "../../data/professions.js";
import { BUILDINGS } from "../../data/buildings.js";
import { TRAITS } from "../../data/people.js";
import { CLASSES, ROLES } from "../../data/companies.js";
import { have } from "../../sim/bag.js";
import { bestTool, techMult } from "../../sim/Labor.js";
import { icon, face, btn, meter, needs, stat, num, qty, esc } from "../html.js";

/* PAINÉIS DO PERSONAGEM — quem você é, o que carrega, o que sabe fazer. */
const SLOTS = { clothes: "Roupa", pottery: "Cerâmica", furniture: "Móveis", book: "Livro", jewel: "Joia", appliance: "Eletrodoméstico", soap: "Higiene", car: "Veículo" };

export function you(g) {
  const s = g.s; const p = s.you;
  const home = s.building(p.home); const mate = s.person(p.partner);
  const kids = s.people.filter((k) => k.parents.includes(p.id));
  const tool = bestTool(p);
  const friends = Object.entries(p.rel).filter(([, v]) => v > 15).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return `<div class="two"><div class="who">${face(p, s.era)}<h2>${esc(p.name)}</h2><p>${Math.floor(p.age)} anos · ${TRAITS[p.trait].name.toLowerCase()}: ${TRAITS[p.trait].desc}</p>
    <dl class="bars-list"><dt>Saúde</dt><dd>${meter(p.health / 100, "hp")}${num(p.health)}</dd><dt>Comida</dt><dd>${meter(p.food / 100, "food")}${num(p.food)}</dd><dt>Energia</dt><dd>${meter(p.rest / 100, "rest")}${num(p.rest)}</dd><dt>Higiene</dt><dd>${meter(p.hyg / 100, "rest")}${num(p.hyg)}</dd><dt>Diversão</dt><dd>${meter(p.fun / 100, "love")}${num(p.fun)}</dd><dt>Alegria</dt><dd>${meter(p.joy / 100, "joy")}${num(p.joy)}</dd></dl>
    <p class="hint">Alegria aumenta sua produção. Comida variada, casa, higiene, diversão, amigos e bens elevam a alegria.</p>
    <div class="row">${btn("Comer", "eat")}${btn("Estudar 2 horas", "study")}</div></div>
    <div><div class="stats">${stat("Dinheiro", g.coins(p.money))}${stat("Patrimônio", g.coins(s.wealthOf(p)))}${stat("Prestígio", num(p.rep), "decide as eleições")}</div>
    <h3>Vida</h3><dl class="facts">${s.city ? `<dt>Classe</dt><dd>${CLASSES[p.cls || 0].name}: ${CLASSES[p.cls || 0].text}</dd><dt>Trabalho</dt><dd>${p.job?.role ? `${ROLES[p.job.role]} em ${esc(s.nameOf(s.building(p.job.b)))}` : "sem emprego fixo"}</dd>` : ""}<dt>Casa</dt><dd>${home ? esc(s.nameOf?.(home) || BUILDINGS[home.type].name) : s.city ? "Sem teto: dorme na rua" : "Sem teto: dorme junto à fogueira"}</dd><dt>Família</dt><dd>${mate ? `${esc(mate.name)}${kids.length ? ` e ${kids.map((k) => esc(k.name)).join(", ")}` : ""}` : kids.length ? kids.map((k) => esc(k.name)).join(", ") : "Ainda não formou"}</dd><dt>Ferramenta</dt><dd>${tool ? `${ITEMS[tool].name} (${num(ITEMS[tool].tool, 2)}× a produção, ${num(have(p.inv, tool) * 100)}% de uso restante)` : "Mãos nuas"}</dd>
    ${Object.entries(p.wants).filter(([, t]) => t > s.t).map(([k, t]) => `<dt>${SLOTS[k]}</dt><dd>dura mais ${Math.ceil((t - s.t) / 24)} dias</dd>`).join("")}</dl>
    <h3>Amizades</h3>${friends.length ? `<ul class="plain">${friends.map(([id, v]) => `<li><span>${esc(s.person(+id)?.name || "")}</span>${meter(v / 100, "love")}</li>`).join("")}</ul>` : '<p class="none">Converse com os moradores: amizade traz empregados, votos e família.</p>'}</div></div>`;
}

export function bag(g, ui) {
  const s = g.s; const p = s.you; const load = g.act.load(); const cap = g.act.carry();
  const ids = Object.keys(p.inv).filter((id) => p.inv[id] >= 0.05);
  if (!ids.includes(ui.item)) ui.item = ids[0] || null;
  const it = ITEMS[ui.item];
  const groups = Object.entries(CATEGORIES).map(([cat, name]) => { const list = ids.filter((id) => ITEMS[id].cat === cat); return list.length ? `<h4>${name}</h4><div class="grid">${list.map((id) => `<button class="slot${id === ui.item ? " on" : ""}" data-do="pick" data-id="${id}" aria-label="${ITEMS[id].name}" title="${ITEMS[id].name}">${icon(id)}<em>${qty(p.inv[id])}</em></button>`).join("")}</div>` : ""; }).join("");
  const uses = it ? RECIPES.filter((r) => r.in[ui.item] && s.knows(r)).map((r) => r.name) : [];
  return `<div class="two wide-left"><div><p class="purse">${g.coins(p.money)} · carga ${num(load)} de ${num(cap)} ${meter(load / cap)}</p>${groups || '<p class="none">Sua mochila está vazia. Pegue galhos e pedras no chão para começar.</p>'}</div>
    <aside class="card">${it ? `${icon(ui.item, "big")}<h3>${it.name}</h3><p>${it.desc}</p><p class="hint">Vale cerca de ${g.coins(s.market.price(ui.item))} cada no mercado${it.spoil > 0.02 ? ". Estraga com os dias" : ""}.${uses.length ? ` Serve para: ${uses.slice(0, 4).join(", ").toLowerCase()}.` : ""}</p><div class="row">${it.food || it.heal || it.want ? btn(it.food ? "Comer" : it.heal ? "Tomar" : "Usar", "use", { id: ui.item }, { cls: "primary" }) : ""}${btn("Largar 1", "drop", { id: ui.item })}</div>` : ""}</aside></div>`;
}

export function craft(g) {
  const s = g.s; const p = s.you;
  const list = RECIPES.filter((r) => s.knows(r) && Object.keys(r.in).length);
  const rows = list.map((r) => {
    const no = g.act.craftBlock(r); const out = Object.entries(r.out)[0];
    const max = Math.min(10, ...Object.entries(r.in).map(([id, q]) => Math.floor(have(p.inv, id) / q + 0.001)));
    return [no ? 1 : 0, `<article class="line${no ? " off" : ""}">${icon(out[0])}<div><b>${r.name}</b> <small>rende ${Object.entries(r.out).map(([id, q]) => `${num(q, 1)} ${ITEMS[id].name.toLowerCase()}`).join(", ")}</small>${needs(r.in, p.inv)}${no ? `<small class="warn">${no}</small>` : ""}</div><div class="row">${btn("Fazer 1", "craft", { id: r.id, n: 1 }, { off: !!no, cls: no ? "" : "primary" })}${max > 1 ? btn(`Fazer ${max}`, "craft", { id: r.id, n: max }, { off: !!no }) : ""}</div></article>`];
  }).sort((a, b) => a[0] - b[0]).map((x) => x[1]).join("");
  return `<p class="lead-line">Fabricar gasta horas do dia. Ferramentas e experiência reduzem esse tempo. ${s.city ? "Use a máquina certa: em casa, na sua empresa ou à mão." : "Oficinas de outros cobram uma pequena taxa."}</p>${rows}`;
}

export function jobs(g) {
  const s = g.s; const p = s.you;
  return `<p class="lead-line">Você evolui fazendo. Cada nível rende 8% mais produção, e as descobertas multiplicam o ofício de todos.</p><div class="cards">${Object.entries(PROFESSIONS).map(([id, d]) => {
    const xp = p.xp[id] || 0; const l = levelOf(xp); const from = xpFor(l); const to = xpFor(l + 1);
    const folk = s.adults().filter((q) => q.prof === id && !q.you); const pay = folk.reduce((n, q) => n + q.income, 0) / Math.max(1, folk.length);
    const top = [...folk].sort((a, b) => (b.xp[id] || 0) - (a.xp[id] || 0))[0];
    return `<article class="job"><header><h3>${d.name}</h3><span>${l ? `${rankOf(l)}, nível ${l}` : "Sem experiência"}</span></header>${meter(l >= MAX_LEVEL ? 1 : (xp - from) / (to - from))}<p>${d.desc} ${d.perk}</p><small>${folk.length} ${folk.length === 1 ? "morador" : "moradores"}${folk.length ? `, ganham ${g.coins(pay)} por dia` : ""}${top ? `. Melhor: ${esc(top.name)}` : ""}. Técnica: ${num(techMult(s, id), 1)}×</small></article>`;
  }).join("")}</div>`;
}
