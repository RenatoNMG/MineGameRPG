import { TECHS } from "../../data/techs.js";
import { ERAS, eraOf } from "../../data/eras.js";
import { BUILDINGS } from "../../data/buildings.js";
import { ITEMS } from "../../data/items.js";
import { FURNITURE } from "../../data/furniture.js";
import { KIND } from "../../data/companies.js";
import { COMMUNITIES, HOME_XY } from "../../data/communities.js";
import { PROFESSIONS, levelOf } from "../../data/professions.js";
import { TRAITS } from "../../data/people.js";
import { have } from "../../sim/bag.js";
import { eraProgress, available } from "../../sim/Growth.js";
import { groupColor, ZONE_COLORS } from "../../rendering/Ground.js";
import { CLASSES, ROLES } from "../../data/companies.js";
import { cbtn } from "./cityPlaces.js";
import { hobbyOf, styleOf } from "../../city/Homes.js";
import { STYLES } from "../../city/Plan.js";
import { icon, face, btn, meter, stat, num, qty, esc } from "../html.js";

/* PAINÉIS DO MUNDO — descobertas, população, sociedade, governo e mapa. */
export function tech(g) {
  const s = g.s; const open = new Set(available(s).map((t) => t.id)); const goal = TECHS.find((t) => t.id === s.goal);
  const say = s.gov.youRule || s.you.rep >= 20;
  const left = goal ? Math.max(0, goal.cost - s.knowledge) : 0;
  return `<p class="purse">Conhecimento: ${num(s.knowledge)} (+${num(s.studyRate, 1)} por dia)${goal ? ` · buscando <b>${goal.name}</b>${meter(s.knowledge / goal.cost)}${left ? `faltam cerca de ${Math.ceil(left / Math.max(0.5, s.studyRate))} dias` : ""}` : " · nada novo ao alcance desta era"}</p>
    <p class="hint">${say ? "O conselho segue sua escolha: clique em uma descoberta disponível para priorizá-la." : `O conselho escolhe o que buscar. Com 20 de prestígio (você tem ${num(s.you.rep)}), sua opinião passa a valer.`} Estude ${s.city ? "na escola" : "junto à fogueira"} ou em Personagem para acelerar.</p>
    <div class="tree">${ERAS.map((e) => `<section class="${e.n > s.era ? "later" : ""}" style="--accent:${e.accent}"><h3>${e.name}</h3>${TECHS.filter((t) => t.era === e.n).map((t) => { const known = s.techs.has(t.id); const can = open.has(t.id); return `<button class="tech ${known ? "known" : can ? "can" : ""}${t.id === s.goal ? " goal" : ""}" data-do="goal" data-id="${t.id}" ${can && say ? "" : 'aria-disabled="true"'}><b>${t.name}</b><small>${known ? "Descoberto" : `${num(t.cost)} de conhecimento`}</small><span>${t.desc}</span>${t.req.length && !known ? `<em>Depende de ${t.req.map((r) => TECHS.find((x) => x.id === r).name).join(" e ")}</em>` : ""}</button>`; }).join("")}</section>`).join("")}</div>`;
}

export function people(g, ui) {
  const s = g.s; const sort = ui.sort || "name";
  const doing = (p) => { if (p.age < 14) return "Criança"; const b = s.building(p.job?.b); if (s.city) return p.you ? "Outro jogador" : p.job?.role ? `${ROLES[p.job.role]}, ${s.nameOf(b)}` : p.job?.item ? "Vive de bicos" : p.age > 66 ? "Aposentado" : "Procurando emprego"; return p.job?.rest ? "Convive e troca ideias" : p.job?.site ? "Em obra" : b ? BUILDINGS[b.type].name : p.job?.item ? `Busca ${ITEMS[p.job.item].name.toLowerCase()}` : "Procurando trabalho"; };
  const key = { name: (a, b) => a.name.localeCompare(b.name), age: (a, b) => b.age - a.age, money: (a, b) => b.money - a.money, joy: (a, b) => a.joy - b.joy, rel: (a, b) => (b.rel[s.youId] || 0) - (a.rel[s.youId] || 0) }[sort];
  const list = s.people.filter((p) => p.id !== s.youId).sort(key); const kids = s.people.filter((p) => p.age < 14).length; const old = s.people.filter((p) => p.age > 60).length;
  return `<div class="stats">${stat("Habitantes", s.people.length, `${kids} crianças, ${old} idosos`)}${stat("Moradia", `${s.people.filter((p) => p.home != null).length} de ${s.people.length}`, `${s.city ? s.buildings.reduce((n, b) => n + (b.beds || 0), 0) : s.capacity()} lugares`)}${stat("Alegria", num(s.avgJoy) + "%")}${stat("Com fome", num(s.hungry * 100) + "%")}</div>
    <div class="filters">${[["name", "Nome"], ["age", "Idade"], ["money", "Dinheiro"], ["joy", "Menos felizes"], ["rel", "Amizade"]].map(([k, n]) => btn(n, "sort", { id: k }, { cls: k === sort ? "on" : "" })).join("")}</div>
    <table class="folk"><thead><tr><th>Morador</th><th>Idade</th><th>Ofício</th><th>Agora</th><th>Dinheiro</th><th>Alegria</th><th>Amizade</th></tr></thead><tbody>${list.map((p) => `<tr><td><button class="ware" data-do="person" data-id="${p.id}">${face(p, s.era)}<span>${esc(p.name)} ${esc(p.family)}${p.id === s.gov.leader ? " (governa)" : ""}</span></button></td><td>${Math.floor(p.age)}</td><td>${p.age < 14 ? "–" : `${PROFESSIONS[p.prof].name} ${levelOf(p.xp[p.prof])}`}</td><td>${p.sick ? "Doente" : doing(p)}</td><td>${num(p.money)}</td><td>${meter(p.joy / 100, "joy")}</td><td>${meter((p.rel[s.youId] || 0) / 100, "love")}</td></tr>`).join("")}</tbody></table>`;
}

export function personCard(g, p) {
  if (g.s.city) return neighbour(g, p);
  const s = g.s; const you = s.you; const mate = s.person(p.partner); const kids = s.people.filter((k) => k.parents.includes(p.id));
  const skills = Object.entries(p.xp).map(([k, v]) => [k, levelOf(v)]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const items = Object.keys(p.inv).filter((id) => p.inv[id] >= 0.1).slice(0, 8);
  const gifts = Object.keys(you.inv).filter((id) => you.inv[id] >= 0.98 && (ITEMS[id].food || ITEMS[id].cat === "good" || ITEMS[id].tool)).slice(0, 8);
  const near = Math.hypot(p.x - you.x, p.y - you.y) < 90;
  const owns = s.buildings.filter((b) => b.owner === p.id && b.done).map((b) => BUILDINGS[b.type].name);
  return { title: `${p.name} ${p.family}`, sub: `${Math.floor(p.age)} anos · ${p.age < 14 ? "criança" : PROFESSIONS[p.prof].name.toLowerCase()} · ${TRAITS[p.trait].name.toLowerCase()}`, face: face(p, s.era), html: `${near ? `<p class="speech">“${speech(g, p)}”</p>` : '<p class="hint">Chegue perto para conversar.</p>'}
    <dl class="facts"><dt>Família</dt><dd>${mate ? esc(mate.name) : "sem companheiro"}${kids.length ? `, ${kids.length} ${kids.length > 1 ? "filhos" : "filho"}` : ""}</dd><dt>Sabe</dt><dd>${skills.length ? skills.map(([k, l]) => `${PROFESSIONS[k].name.toLowerCase()} ${l}`).join(", ") : "ainda aprende"}</dd><dt>Ganha</dt><dd>${g.coins(p.income)} por dia, tem ${g.coins(p.money)}${owns.length ? `, dono de ${owns.join(", ").toLowerCase()}` : ""}</dd><dt>Mora em</dt><dd>${p.home != null ? BUILDINGS[s.building(p.home)?.type]?.name || "–" : "sem teto"}</dd>
    <dt>Carrega</dt><dd>${items.length ? items.map((id) => `<span class="chip" title="${ITEMS[id].name}">${icon(id)}${qty(p.inv[id])}</span>`).join("") : "nada"}</dd><dt>Amizade</dt><dd>${meter((p.rel[you.id] || 0) / 100, "love")} ${num(p.rel[you.id] || 0)}</dd></dl>
    ${near ? `${gifts.length ? `<h4>Presentear</h4><div class="row">${gifts.map((id) => `<button class="slot small" data-do="gift" data-id="${id}" data-p="${p.id}" title="${ITEMS[id].name}" aria-label="Dar ${ITEMS[id].name}">${icon(id)}</button>`).join("")}</div>` : ""}
    <div class="row">${p.age >= 14 ? btn("Contratar", "hire", { p: p.id }) : ""}${!you.partner && !p.partner && p.age >= 18 ? btn("Formar família", "propose", { p: p.id }, { off: (p.rel[you.id] || 0) < 65, why: "Precisa de 65 de amizade" }) : ""}</div>` : ""}` };
}

/** Morador da Cidade: classe, emprego, casa, gosto e carreira. */
function neighbour(g, p) {
  const s = g.s; const you = s.you; const near = Math.hypot(p.x - you.x, p.y - you.y) < 110; const mate = s.person(p.partner); const kids = s.people.filter((k) => k.parents.includes(p.id)); const b = s.building(p.job?.b); const home = s.building(p.home); const rel = p.rel[you.id] || 0;
  const firms = s.buildings.filter((x) => (x.biz || !x.lot) && s.bossId(x) === p.id); const gifts = Object.keys(you.inv).filter((id) => you.inv[id] >= 0.98 && (ITEMS[id].food || ITEMS[id].cat === "good" || ITEMS[id].tool)).slice(0, 8); const child = p.age < 14;
  return { title: `${p.name} ${p.family}`, sub: `${Math.floor(p.age)} anos · ${CLASSES[p.cls || 0].name}${p.you ? " · outro jogador" : ` · ${TRAITS[p.trait].name.toLowerCase()}`}`, face: face(p, s.era), html: `${near ? (p.you ? "" : `<p class="speech">“${citySpeech(g, p)}”</p>`) : '<p class="hint">Chegue perto para conversar.</p>'}
    <dl class="facts">${child ? "" : `<dt>Trabalho</dt><dd>${b ? `${ROLES[p.job.role] || "Equipe"} em ${esc(s.nameOf(b))}, ${num(s.wageFor(b, p, { prof: p.prof, role: p.job.role }), 1)} por hora` : firms.length ? "administra os negócios" : p.job?.item ? "vive de catar e vender" : "procura emprego"}</dd>`}${firms.length ? `<dt>Dono de</dt><dd>${firms.map((x) => esc(s.nameOf(x))).join(", ")}</dd>` : ""}<dt>Dinheiro</dt><dd>${g.coins(p.money)}, ganha ${g.coins(p.income)} por dia${p.loan > 1 ? `, deve ${g.coins(p.loan)}` : ""}</dd><dt>Mora em</dt><dd>${home ? `${esc(s.nameOf(home))}, ${s.zoneName(home)}` : "lugar nenhum"}</dd><dt>Família</dt><dd>${mate ? esc(mate.name) : "sem companheiro"}${kids.length ? `, ${kids.length} ${kids.length > 1 ? "filhos" : "filho"}` : ""}</dd>${child || p.you ? "" : `<dt>Gosta de</dt><dd>${HOBBIES[hobbyOf(p)] || hobbyOf(p)} e casa em estilo ${STYLES[styleOf(p)].name}${p.saving ? `. Junta para comprar: ${FURNITURE[p.saving].name.toLowerCase()}` : ""}</dd>`}<dt>Alegria</dt><dd>${meter(p.joy / 100, "joy")}</dd><dt>Amizade</dt><dd>${meter(rel / 100, "love")} ${num(rel)}</dd></dl>
    ${p.career?.length ? `<h4>Empregos anteriores</h4><ul class="plain wide">${[...p.career].reverse().slice(0, 4).map((c) => `<li><span>${c.role} em ${esc(c.name)}</span><small>${c.why}</small></li>`).join("")}</ul>` : ""}
    ${near ? `${gifts.length ? `<h4>Dar um item</h4><div class="row">${gifts.map((id) => `<button class="slot small" data-do="gift" data-id="${id}" data-p="${p.id}" title="${ITEMS[id].name}" aria-label="Dar ${ITEMS[id].name}">${icon(id)}</button>`).join("")}</div>` : ""}<div class="row">${[5, 20, 100].map((n) => cbtn(`Dar ${n}`, "giveMoney", { p: p.id, n }, { off: you.money < n })).join("")}${!child && !p.you ? btn("Contratar", "hire", { p: p.id }) : ""}${!you.partner && !p.partner && p.age >= 18 && !p.you ? btn("Formar família", "propose", { p: p.id }, { off: rel < 65, why: "Precisa de 65 de amizade" }) : ""}</div>` : ""}` };
}
const HOBBIES = { tv: "televisão", leitura: "ler", jogos: "videogame", musica: "música", computador: "computador", arte: "arte" };
function citySpeech(g, p) {
  const s = g.s; if (p.age < 14) return ["Hoje tem aula? Tomara que não.", "Quero ser dona de uma loja de doces.", "Meu pai disse que a fábrica paga bem."][p.id % 3]; if (p.food < 25) return "Não como direito desde ontem. Você teria algo?"; if (p.sick) return "Estou doente e a farmácia vive sem remédio."; if (p.home == null) return "Perdi o quarto na pensão. A praça é fria à noite.";
  const b = s.building(p.job?.b); const miss = Object.entries(s.unmet).sort((x, y) => y[1] - x[1])[0]; const top = s.demandByKind()[0]?.[0];
  const lines = [b && p.unpaid && `Não me pagaram ontem. Se continuar assim, saio de ${s.nameOf(b)}.`, b && !p.unpaid && `Trabalho em ${s.nameOf(b)}. ${p.joy > 60 ? "Dá para viver bem." : "Paga as contas, e só."}`, !b && p.age < 67 && "Olho os classificados todo dia. Está difícil.", miss && miss[1] > 0.4 && `Rodei a cidade atrás de ${ITEMS[miss[0]].name.toLowerCase()} e não achei.`, top && s.people.length > 30 && `Alguém devia abrir ${KIND(top).name.toLowerCase()} por aqui.`, p.saving && `Estou juntando para comprar ${FURNITURE[p.saving].name.toLowerCase()}.`, p.cls >= 5 && "Quem tem empresa bem cuidada dorme tranquilo.", p.cls <= 1 && "O aluguel come metade do que ganho."].filter(Boolean); return lines[(p.id + s.day) % lines.length] || "Bom dia!";
}

function speech(g, p) {
  const s = g.s; const m = s.market;
  if (p.age < 14) return ["Quando eu crescer, vou ser o melhor do vale!", "Você viu os peixes no rio?", "A gente estava brincando perto do fogo."][p.id % 3];
  if (p.food < 25) return "Não como direito desde ontem. Você teria algo para dividir?";
  if (p.sick) return "Estou doente. Dizem que ervas ajudam, quando alguém sabe prepará-las.";
  if (p.home == null) return "Durmo ao relento. Se alguém erguesse mais um abrigo…";
  if (p.cold) return "Este inverno está de rachar. A lenha não dura nada.";
  const dear = Object.keys(ITEMS).filter((id) => s.canMake(id) && m.demand[id] > 0.4).sort((a, b) => m.price(b) / ITEMS[b].base - m.price(a) / ITEMS[a].base)[0];
  const cheap = Object.keys(ITEMS).filter((id) => have(m.stock, id) > 8).sort((a, b) => m.price(a) / ITEMS[a].base - m.price(b) / ITEMS[b].base)[0];
  const goal = TECHS.find((t) => t.id === s.goal);
  const lines = [
    dear && `Está faltando ${ITEMS[dear].name.toLowerCase()} no mercado. Quem trouxer vende por ${g.coins(m.price(dear))}.`,
    cheap && `Não adianta mais trazer ${ITEMS[cheap].name.toLowerCase()}. Já tem tanto que ninguém paga.`,
    goal && `O pessoal anda pensando em ${goal.name.toLowerCase()}. Imagine só.`,
    p.joy > 65 ? "A vida anda boa por aqui. Meus avós não acreditariam." : "Trabalho muito e sobra pouco. Mas já foi pior.",
    s.gov.tax > 0.12 && "Com esse imposto, trabalho metade do dia para o cofre.",
    p.trait === "ambicioso" && "Estou juntando dinheiro. Um dia terei o meu próprio negócio.",
    s.people.length > 40 && "Lembro de quando éramos doze em volta da fogueira."
  ].filter(Boolean);
  return lines[(p.id + s.day) % lines.length];
}

export function society(g) {
  const s = g.s; const v = s.gov; const e = eraOf(s.era); const q = eraProgress(s); const leader = s.person(v.leader);
  const made = Object.entries(s.output).sort((a, b) => b[1] * ITEMS[b[0]].base - a[1] * ITEMS[a[0]].base).slice(0, 8);
  const owned = s.buildings.filter((b) => b.done && s.person(b.owner)).length; const done = s.buildings.filter((b) => b.done).length;
  return `<ol class="eras">${ERAS.map((x) => `<li class="${x.n < s.era ? "past" : x.n === s.era ? "now" : ""}" style="--accent:${x.accent}"><b>${x.name}</b><span>${x.place}</span></li>`).join("")}</ol>
    ${q ? `<h3>Rumo à ${q.era.name}</h3><ul class="checks">${q.list.map((x) => `<li class="${x.n >= x.of ? "ok" : ""}"><span>${x.label}</span>${meter(x.n / x.of)}<b>${Math.min(x.n, x.of)} de ${x.of}</b></li>`).join("")}</ul>` : `<h3>${e.place} de Eldor</h3><p>O vale chegou à era mais avançada. A partir daqui, a história é de vocês.</p>`}
    <div class="stats">${stat("Produção por dia", num(s.gdp), "a preços de referência")}${stat("Preço da cesta", num(s.market.index()), "100 = começo do vale")}${stat("Salário médio", `${num(s.wageAvg, 1)}/h`)}${stat("Construções", done, `${owned} particulares`)}${stat("Estradas", s.roads, "trechos calçados")}${stat("Comércio exterior", num(s.trade.exports - s.trade.imports), "vendas menos compras")}</div>
    <h3>O que o vale mais produz</h3><ul class="made">${made.map(([id, n]) => `<li>${icon(id)}<span>${ITEMS[id].name}</span><b>${num(n, n < 10 ? 1 : 0)}/dia</b></li>`).join("")}</ul>
    <h3>Governo</h3><p>${leader ? `${leader.you ? "Você governa" : `${esc(leader.name)} governa`} o vale.` : "Um conselho informal decide junto à fogueira. A prefeitura traz eleições a cada quatro anos."} Cofre: <b>${g.coins(v.cash)}</b>. Entram ${num(v.income, 1)} e saem ${num(v.spent, 1)} por dia. Imposto: <b>${num(v.tax * 100)}%</b>.</p>
    ${v.youRule ? `<div class="gov"><div class="row"><span>Imposto</span>${btn("−1%", "tax", { n: -0.01 })}${btn("+1%", "tax", { n: 0.01 })}<span class="hint">Mais imposto enche o cofre e reduz a alegria.</span></div><div class="row"><span>Ajuda aos pobres</span>${btn(v.aid ? "Ligada" : "Desligada", "aid", {}, { cls: v.aid ? "on" : "" })}</div><div class="row"><span>Prioridade das obras</span>${[["", "Equilíbrio"], ["Moradia", "Moradia"], ["Campo", "Campo"], ["Produção", "Produção"], ["Comércio", "Comércio"], ["Público", "Público"]].map(([k, n]) => btn(n, "focus", { v: k }, { cls: (v.focus || "") === k ? "on" : "" })).join("")}</div><div class="row"><span>Moeda</span>${btn(`Emitir ${num(100 * s.market.level)}`, "mint", {})}<span class="hint">Dinheiro novo sem produção vira inflação.</span></div></div>` : ""}
    <div class="row">${[10, 50, 200].map((n) => btn(`Doar ${n} ao cofre`, "donate", { n }, { off: s.you.money < n })).join("")}<span class="hint">Doações financiam obras e dão prestígio.</span></div>`;
}

export function map(g, ui) {
  const s = g.s; const t = s.trade; const sel = t.places.find((p) => p.id === ui.place) || t.places[0]; ui.place = sel.id; const d = t.def(sel.id);
  const plan = (ui.cargo ||= {}); const want = (ui.order ||= {}); const p = s.you;
  const mine = Object.keys(p.inv).filter((id) => p.inv[id] >= 0.98);
  const gain = Object.entries(plan).reduce((n, [id, q]) => n + t.price(sel, id) * 0.94 * q, 0); const cost = Object.entries(want).reduce((n, [id, q]) => n + t.price(sel, id) * 1.06 * q, 0);
  const pos = (x, y) => `left:${x * 100}%;top:${y * 100}%`;
  return `<div class="two wide-left"><div><h3>${s.city ? "Cidade" : "Vale"} de Eldor</h3><canvas id="bigmap" width="416" height="312" aria-label="Mapa do vale"></canvas><p class="legend">${s.city ? ZONE_COLORS.map(([k, n]) => `<span><i style="background:${k}"></i>${n}</span>`).join("") : ["Moradia", "Campo", "Produção", "Comércio", "Público"].map((k) => `<span><i style="background:${groupColor(k)}"></i>${k}</span>`).join("")}<span><i style="background:#fff"></i>Você</span></p></div>
    <div><h3>Comunidades vizinhas</h3><div class="region">${`<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="river" d="M66 0 C62 26 74 40 70 62 S 78 88 74 100"/>${COMMUNITIES.map((c) => `<path d="M${HOME_XY.x * 100} ${HOME_XY.y * 100} L${c.x * 100} ${c.y * 100}"/>`).join("")}</svg>`}<span class="pin home" style="${pos(HOME_XY.x, HOME_XY.y)}">${eraOf(s.era).place} de Eldor</span>${COMMUNITIES.map((c) => btn(c.name, "place-sel", { id: c.id }, { cls: `pin${c.id === sel.id ? " on" : ""}` }).replace("<button", `<button style="${pos(c.x, c.y)}"`)).join("")}${t.caravans.map((c) => { const to = t.def(c.place); const half = (c.back - c.from) / 2; const k = 1 - Math.abs((s.t - c.from) / half - 1); return `<span class="dot" title="Caravana" style="${pos(HOME_XY.x + (to.x - HOME_XY.x) * k, HOME_XY.y + (to.y - HOME_XY.y) * k)}"></span>`; }).join("")}</div>
    <p><b>${d.name}</b>: ${d.desc} ${num(sel.pop)} habitantes, ${num(t.days(sel.id), 1)} dia${t.days(sel.id) > 1 ? "s" : ""} de viagem ida e volta.</p><p class="hint">Tem de sobra: ${Object.keys(d.cheap).filter((id) => s.canMake(id)).map((id) => ITEMS[id].name.toLowerCase()).join(", ")}. Paga bem por: ${Object.keys(d.dear).filter((id) => s.canMake(id)).map((id) => ITEMS[id].name.toLowerCase()).join(", ")}.</p></div></div>
    <h3>Montar caravana</h3>${t.open ? `<div class="two"><div><h4>Levar para vender</h4>${mine.length ? mine.map((id) => load(g, sel, id, plan[id] || 0, "cargo", `paga ${num(t.price(sel, id) * 0.94, 1)}, aqui ${num(s.market.price(id), 1)}`)).join("") : '<p class="none">Sua mochila não tem unidades inteiras.</p>'}</div><div><h4>Encomendar</h4>${Object.keys(d.cheap).filter((id) => s.canMake(id)).map((id) => load(g, sel, id, want[id] || 0, "order", `custa ${num(t.price(sel, id) * 1.06, 1)}, aqui ${num(s.market.price(id), 1)}`)).join("")}</div></div><div class="row"><span>Venda estimada ${num(gain)}, compras ${num(cost)}.</span>${btn("Enviar caravana", "caravan", {}, { cls: "primary" })}</div>` : '<p class="none">Descubra Caravanas, na Era Artesanal, para negociar com os vizinhos.</p>'}`;
}
const load = (g, place, id, n, kind, text) => `<div class="load">${icon(id)}<span>${ITEMS[id].name}<small>${text}</small></span>${btn("−", "load", { kind, id, n: -5 }, { off: !n })}<b>${qty(n)}</b>${btn("+", "load", { kind, id, n: 5 })}</div>`;
