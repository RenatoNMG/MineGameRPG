import { ITEMS, CATEGORIES } from "../../data/items.js";
import { RECIPES } from "../../data/recipes.js";
import { PROFESSIONS, levelOf, xpFor, rankOf, MAX_LEVEL } from "../../data/professions.js";
import { TRAITS } from "../../data/people.js";
import { CLASSES, ROLES } from "../../data/companies.js";
import { have } from "../../sim/bag.js";
import { bestTool } from "../../sim/Labor.js";
import { ITEM_IDS } from "../../data/items.js";
import { haveIn } from "../../frontier/stores.js";
import { icon, face, btn, meter, needs, stat, num, qty, esc } from "../html.js";

/* PAINÉIS DO PERSONAGEM — quem você é, o que carrega, o que sabe fazer. */
/** Tudo o que está à mão: mochila mais estoques seus por perto. */
export const bagOf = (g) => { const bags = g.act.bags(); return Object.fromEntries(ITEM_IDS.map((id) => [id, haveIn(bags, id)]).filter((x) => x[1] > 0)); };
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
    <div class="row">${btn("Comer", "eat")}${btn("Dormir", "sleep")}</div></div>
    <div><div class="stats">${stat("Dinheiro", g.coins(p.money))}${stat("Patrimônio", g.coins(s.wealthOf(p)))}${stat("Prestígio", num(p.rep), "decide as eleições")}</div>
    <h3>Vida</h3><dl class="facts">${s.settled ? `<dt>Classe</dt><dd>${CLASSES[p.cls || 0].name}: ${CLASSES[p.cls || 0].text}</dd>` : ""}${p.job?.role ? `<dt>Trabalho</dt><dd>${ROLES[p.job.role]} em ${esc(s.nameOf(s.building(p.job.b)))}</dd>` : ""}<dt>Casa</dt><dd>${home ? esc(s.nameOf(home)) : "Sem teto: dorme ao relento"}</dd><dt>Família</dt><dd>${mate ? `${esc(mate.name)}${kids.length ? ` e ${kids.map((k) => esc(k.name)).join(", ")}` : ""}` : kids.length ? kids.map((k) => esc(k.name)).join(", ") : "Ainda não formou"}</dd><dt>Ferramenta</dt><dd>${tool ? `${ITEMS[tool].name} (${num(ITEMS[tool].tool, 2)}× a produção, ${num(have(p.inv, tool) * 100)}% de uso restante)` : "Mãos nuas"}</dd>
    ${Object.entries(p.wants).filter(([, t]) => t > s.t).map(([k, t]) => `<dt>${SLOTS[k]}</dt><dd>dura mais ${Math.ceil((t - s.t) / 24)} dias</dd>`).join("")}</dl>
    <h3>Amizades</h3>${friends.length ? `<ul class="plain">${friends.map(([id, v]) => `<li><span>${esc(s.person(+id)?.name || "")}</span>${meter(v / 100, "love")}</li>`).join("")}</ul>` : '<p class="none">Ninguém por enquanto. Amizade traz companhia, ajuda e família.</p>'}</div></div>`;
}

export function bag(g, ui) {
  const s = g.s; const p = s.you; const load = g.act.load(); const cap = g.act.carry();
  const ids = Object.keys(p.inv).filter((id) => p.inv[id] >= 0.05);
  if (!ids.includes(ui.item)) ui.item = ids[0] || null;
  const it = ITEMS[ui.item];
  const groups = Object.entries(CATEGORIES).map(([cat, name]) => { const list = ids.filter((id) => ITEMS[id].cat === cat); return list.length ? `<h4>${name}</h4><div class="grid">${list.map((id) => `<button class="slot${id === ui.item ? " on" : ""}" data-do="pick" data-id="${id}" aria-label="${ITEMS[id].name}" title="${ITEMS[id].name}">${icon(id)}<em>${qty(p.inv[id])}</em></button>`).join("")}</div>` : ""; }).join("");
  const uses = it ? RECIPES.filter((r) => r.in[ui.item] && s.knows(r)).map((r) => r.name) : [];
  return `<div class="two wide-left"><div><p class="purse">${g.coins(p.money)} · carga ${num(load)} de ${num(cap)} ${meter(load / cap)}</p>${groups || '<p class="none">Sua mochila está vazia. Pegue galhos e pedras no chão para começar.</p>'}</div>
    <aside class="card">${it ? `${icon(ui.item, "big")}<h3>${it.name}</h3><p>${it.desc}</p><p class="hint">${it.carry ? `Aumenta a carga em ${it.carry}. ` : ""}${it.tool ? `Força ${num(it.tool, 2)}×. ` : ""}${s.deeds["met:trader"] ? `Vale cerca de ${g.coins(s.market.price(ui.item))} cada. ` : ""}${it.spoil > 0.02 ? "Estraga com os dias." : ""}${uses.length ? ` Serve para: ${uses.slice(0, 4).join(", ").toLowerCase()}.` : ""}</p><div class="row">${it.food || it.heal || it.want ? btn(it.food ? "Comer" : it.heal ? "Tomar" : "Usar", "use", { id: ui.item }, { cls: "primary" }) : ""}${btn("Largar 1", "drop", { id: ui.item })}</div>` : ""}</aside></div>`;
}

const AT = { all: "Tudo", food: "Comida", tool: "Ferramentas e equipamentos", material: "Materiais", good: "Produtos" };
export function craft(g, ui) {
  const s = g.s; const cat = ui.craftCat || "all"; const bag = bagOf(g); const group = (r) => { const it = ITEMS[Object.keys(r.out)[0]]; return it.food ? "food" : it.tool || it.cat === "equip" ? "tool" : it.cat === "good" || it.want || it.heal ? "good" : "material"; };
  const list = RECIPES.filter((r) => s.knows(r) && Object.keys(r.in).length && r.at.some((x) => ["hand", "fire", "m"].includes(x)) && (cat === "all" || group(r) === cat));
  const rows = list.map((r) => {
    const no = g.act.craftBlock(r); const out = Object.entries(r.out)[0]; const q = no ? null : g.act.bench(r);
    const max = Math.min(20, ...Object.entries(r.in).map(([id, n]) => Math.floor((bag[id] || 0) / n + 0.001))); const h = q ? g.act.craftHours(r, 1, q) : 0; const many = q ? Math.min(max, Math.floor(10 / Math.max(0.05, h))) : 0;
    return [no ? (no.startsWith("Falta:") ? 1 : 2) : 0, `<article class="line${no ? " off" : ""}">${icon(out[0])}<div><b>${r.name}</b> <small>rende ${Object.entries(r.out).map(([id, n]) => `${num(n, 1)} ${ITEMS[id].name.toLowerCase()}`).join(", ")}${q ? `, ${h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : `${num(h, 1)} h`}${q.o ? ` em: ${q.d.name.toLowerCase()}` : ""}` : ""}</small>${needs(r.in, bag)}${no ? `<small class="warn">${no}</small>` : ""}</div><div class="row">${btn("Fazer 1", "craft", { id: r.id, n: 1 }, { off: !!no, why: no || "", cls: no ? "" : "primary" })}${many > 1 ? btn(`Fazer ${many}`, "craft", { id: r.id, n: many }) : ""}</div></article>`];
  }).sort((a, b) => a[0] - b[0]).map((x) => x[1]).join("");
  return `<p class="lead-line">Fabricar gasta horas do dia. Conta o que está na mochila e nos seus estoques por perto, e as bancadas ao alcance da mão.</p><div class="filters">${Object.entries(AT).map(([k, n]) => btn(n, "set", { k: "craftCat", v: k }, { cls: k === cat ? "on" : "" })).join("")}</div>${rows || '<p class="none">Vocês ainda não sabem fazer nada disto. Colha, experimente, observe.</p>'}`;
}

export function jobs(g) {
  const s = g.s; const p = s.you;
  return `<p class="lead-line">Você evolui fazendo. Cada nível rende 8% mais produção.</p><div class="cards">${Object.entries(PROFESSIONS).map(([id, d]) => {
    const xp = p.xp[id] || 0; const l = levelOf(xp); const from = xpFor(l); const to = xpFor(l + 1);
    const folk = s.adults().filter((q) => q.prof === id && !q.you); const pay = folk.reduce((n, q) => n + q.income, 0) / Math.max(1, folk.length);
    const top = [...folk].sort((a, b) => (b.xp[id] || 0) - (a.xp[id] || 0))[0];
    return `<article class="job"><header><h3>${d.name}</h3><span>${l ? `${rankOf(l)}, nível ${l}` : "Sem experiência"}</span></header>${meter(l >= MAX_LEVEL ? 1 : (xp - from) / (to - from))}<p>${d.desc} ${d.perk}</p><small>${folk.length} ${folk.length === 1 ? "morador" : "moradores"}${folk.length ? `, ganham ${g.coins(pay)} por dia` : ""}${top ? `. Melhor: ${esc(top.name)}` : ""}</small></article>`;
  }).join("")}</div>`;
}
