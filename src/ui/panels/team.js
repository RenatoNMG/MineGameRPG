import { ITEMS } from "../../data/items.js";
import { BUILDINGS } from "../../data/buildings.js";
import { FURNITURE } from "../../data/furniture.js";
import { GATHER, RECIPES } from "../../data/recipes.js";
import { OBJECTS } from "../../data/objects.js";
import { KIND, CLASSES, ROLES } from "../../data/companies.js";
import { PROFESSIONS, levelOf } from "../../data/professions.js";
import { TRAITS } from "../../data/people.js";
import { hobbyOf, styleOf } from "../../city/Homes.js";
import { STYLES } from "../../city/Plan.js";
import { fieldRecipes } from "../../city/Industry.js";
import { TASKS, taskText } from "../../frontier/tasks.js";
import { wageAsk, freeBeds } from "../../frontier/settle.js";
import { allBags, haveIn, foodStock, holds, storesOf } from "../../frontier/stores.js";
import { icon, face, btn, meter, stat, num, qty, esc } from "../html.js";
import { cbtn } from "./cityPlaces.js";

/* GENTE — sua equipe, com tarefa, humor e pagamento, e a conversa com cada morador. */
const top = (p) => Object.entries(p.xp).map(([k, v]) => [k, levelOf(v)]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 3);
const skills = (p) => { const l = top(p); return l.length ? l.map(([k, n]) => `${PROFESSIONS[k].name.toLowerCase()} ${n}`).join(", ") : "ainda aprende"; };
export const deal = (g, p) => (p.deal === "wage" ? `${g.coins(p.pay)} por dia, pagas às 20h` : "trabalha por comida e cama");
const state = (g, p) => (p.sick ? "doente" : p.mode === "sleep" || p.asleep ? "dormindo" : !p.task ? "sem tarefa" : p.why ? `parado: ${p.why}` : p.idle ? "descansando" : "trabalhando");

export function people(g, ui) {
  const { s, act } = g; const you = s.you; const team = act.team(); const rest = s.people.filter((p) => p !== you && p.boss !== you.id); const sort = ui.sort || "rel"; const cash = team.reduce((n, p) => n + (p.pay || 0), 0); const beds = freeBeds(s, you.id).reduce((n, b) => n + s.vacancy(b), 0); const food = foodStock(s, you.id);
  const key = { name: (a, b) => a.name.localeCompare(b.name), money: (a, b) => b.money - a.money, joy: (a, b) => a.joy - b.joy, rel: (a, b) => (b.rel[you.id] || 0) - (a.rel[you.id] || 0) }[sort] || (() => 0);
  const doing = (p) => { if (p.guest) return "Viajante, de passagem"; if (p.age < 14) return "Criança"; if (p.you) return "Outro jogador"; if (p.boss != null) return `Ajuda ${s.person(p.boss)?.name || "alguém"}`; const b = s.building(p.job?.b); return p.job?.role ? `${ROLES[p.job.role]}, ${s.nameOf(b)}` : s.buildings.some((x) => x.biz && s.bossId(x) === p.id) ? "Tem negócio próprio" : "Vive por conta própria"; };
  if (s.people.length < 2) return '<p class="lead-line">Só você, o mato e o rio.</p><p class="none">Uma fogueira acesa se vê de longe. Mantenha o fogo, junte comida e construa um abrigo a mais: um dia alguém aparece.</p>';
  return `${team.length ? `<div class="stats">${stat("Equipe", team.length)}${stat("Diárias", cash ? g.coins(cash) : "comida e cama", cash ? "todo dia às 20h" : "")}${stat("Comida guardada", `${num(food / 1)} refeições`, `${num(food / Math.max(1, (team.length + 1) * 2), 1)} dias para todos`)}${stat("Camas livres", beds)}</div>
    ${team.map((p) => `<article class="line">${face(p, s.era)}<div><b>${esc(p.name)}</b> <small>${skills(p)}</small><p>${taskText(s, p)} <span class="${p.why || !p.task ? "warn" : "hint"}">${state(g, p)}</span></p><small>Alegria ${meter(p.joy / 100, "joy")} Fome ${meter(p.food / 100, "food")} ${deal(g, p)}${p.unpaid ? ' <span class="warn">sem receber</span>' : ""}</small></div>${btn("Conversar", "person", { id: p.id })}</article>`).join("")}` : '<p class="hint">Ninguém trabalha com você ainda. Fale com quem chegar e convide a ficar.</p>'}
    ${rest.length ? `<h3>${s.settled ? "Moradores" : "Outras pessoas"}</h3><div class="filters">${[["rel", "Amizade"], ["name", "Nome"], ["money", "Dinheiro"], ["joy", "Menos felizes"]].map(([k, n]) => btn(n, "sort", { id: k }, { cls: k === sort ? "on" : "" })).join("")}</div>
    <table class="folk"><thead><tr><th>Pessoa</th><th>Idade</th><th>Sabe</th><th>Agora</th><th>Dinheiro</th><th>Alegria</th><th>Amizade</th></tr></thead><tbody>${rest.sort(key).map((p) => `<tr><td><button class="ware" data-do="person" data-id="${p.id}">${face(p, s.era)}<span>${esc(p.name)} ${esc(p.family)}${p.id === s.gov.leader && s.count("townhall") ? " (governa)" : ""}</span></button></td><td>${Math.floor(p.age)}</td><td>${p.age < 14 ? "–" : skills(p)}</td><td>${p.sick ? "Doente" : doing(p)}</td><td>${num(p.money)}</td><td>${meter(p.joy / 100, "joy")}</td><td>${meter((p.rel[you.id] || 0) / 100, "love")}</td></tr>`).join("")}</tbody></table>` : ""}`;
}

/** Escolha de tarefa: primeiro o tipo, depois o alvo. Só aparece o que já é possível. */
function tasks(g, ui, p) {
  const { s } = g; const you = s.you; const t = p.task; const kind = ui.taskKind || t?.kind || "gather"; const set = (label, d, on) => btn(label, "task", { p: p.id, kind, ...d }, { cls: on ? "on" : "" }); const own = s.buildings.filter((b) => b.owner === you.id && b.done); const bags = allBags(s, you.id);
  const lists = {
    gather: () => Object.entries(GATHER).filter(([id, q]) => { const o = OBJECTS[q.node]; return !o.once && (!ITEMS[id].wild || s.deeds["made:" + id]) && !o.tech || s.techs.has(o.tech); }).map(([id]) => set(`${icon(id)}${ITEMS[id].name}`, { item: id }, t?.kind === "gather" && t.item === id)).join(""),
    craft: () => RECIPES.filter((r) => s.knows(r) && Object.keys(r.in).length && r.at.some((x) => ["hand", "fire", "m"].includes(x))).map((r) => { const [id] = Object.keys(r.out); return set(`${icon(id)}${r.name}`, { r: r.id }, t?.kind === "craft" && t.r === r.id); }).join(""),
    farm: () => own.filter((b) => !b.lot && !BUILDINGS[b.type].public && fieldRecipes(s, b).length).map((b) => set(BUILDINGS[b.type].name, { b: b.id }, t?.kind === "farm" && t.b === b.id)).join("") || '<span class="hint">Construa uma roça, um curral ou uma mina.</span>',
    haul: () => { const list = own.filter((b) => holds(b) || !b.lot); const q = (ui.haul ||= {}); const row = (k, name) => `<div class="row"><span>${name}</span>${list.map((b) => btn(esc(s.nameOf(b)), "haul-set", { k, id: b.id }, { cls: q[k] === b.id ? "on" : "" })).join("")}</div>`; return list.length < 2 ? '<span class="hint">São precisos dois lugares seus.</span>' : `<div>${row("from", "De")}${row("to", "Para")}${q.from && q.to && q.from !== q.to ? set("Começar", { from: q.from, to: q.to }, t?.kind === "haul") : '<span class="hint">Escolha de onde e para onde.</span>'}</div>`; }
  };
  const kinds = Object.keys(TASKS).filter((k) => (k !== "fix" || own.some((b) => b.machines?.length)) && (k !== "manage" || act2(s)) && (k !== "haul" || own.length > 1));
  const max = t?.kind === "gather" || t?.kind === "craft" ? `<div class="row"><span>Parar quando o estoque tiver</span>${[20, 60, 150, 400].map((n) => btn(n, "task-max", { p: p.id, n }, { cls: (t.max || (t.kind === "craft" ? 60 : 0)) === n ? "on" : "" })).join("")}${t.kind === "gather" ? btn("sem limite", "task-max", { p: p.id, n: 0 }, { cls: t.max ? "" : "on" }) : ""}</div><p class="hint">Hoje há ${num(haveIn(bags, t.item || Object.keys(RECIPES.find((r) => r.id === t.r).out)[0]))} guardados.</p>` : "";
  return `<h4>Tarefa: ${taskText(s, p)}</h4>${p.why ? `<p class="warn">Parado: ${p.why}.</p>` : ""}${storesOf(s, you.id).length ? "" : '<p class="warn">Sem um abrigo, terreno ou depósito seu, não há onde guardar o que trouxer.</p>'}
    <div class="filters">${kinds.map((k) => btn(TASKS[k].name, "set", { k: "taskKind", v: k }, { cls: k === kind ? "on" : "" })).join("")}</div><p class="hint">${TASKS[kind].text[0].toUpperCase() + TASKS[kind].text.slice(1)}. Usa ${PROFESSIONS[TASKS[kind].prof].name.toLowerCase()}.</p>
    <div class="row task-list">${lists[kind] ? lists[kind]() : set(t?.kind === kind ? "Fazendo isto" : "Pôr nesta tarefa", {}, t?.kind === kind)}</div>${max}${t ? `<div class="row">${btn("Deixar livre", "task", { p: p.id, kind: "" })}</div>` : ""}`;
}
const act2 = (s) => s.people.filter((p) => p.boss === s.youId).length > 2;

export function personCard(g, p, ui = g.ui) {
  const { s, act } = g; if (!s.people.includes(p)) return null; const you = s.you; const near = Math.hypot(p.x - you.x, p.y - you.y) < 130; const mate = s.person(p.partner); const kids = s.people.filter((k) => k.parents.includes(p.id)); const b = s.building(p.job?.b); const home = s.building(p.home); const rel = p.rel[you.id] || 0; const mine = p.boss === you.id; const child = p.age < 14;
  const firms = s.buildings.filter((x) => (x.biz || (!x.lot && BUILDINGS[x.type].jobs)) && s.bossId(x) === p.id); const gifts = Object.keys(you.inv).filter((id) => you.inv[id] >= 0.98 && (ITEMS[id].food || ITEMS[id].cat === "good" || ITEMS[id].tool || ITEMS[id].cat === "equip")).slice(0, 8); const inv = Object.keys(p.inv).filter((id) => p.inv[id] >= 0.1).slice(0, 8); const no = !mine && !p.you && !child ? act.inviteBlock(p) : ""; const money = s.techs.has("currency");
  return { title: `${p.name} ${p.family}`, sub: `${Math.floor(p.age)} anos · ${p.you ? "outro jogador" : `${TRAITS[p.trait].name.toLowerCase()}: ${TRAITS[p.trait].desc}`}`, face: face(p, s.era), html: `${near ? (p.you ? "" : `<p class="speech">“${speech(g, p)}”</p>`) : '<p class="hint">Chegue perto para conversar.</p>'}
    ${p.guest ? `<p class="warn">Está de passagem. Segue viagem em ${num(Math.max(1, p.guest - s.t))} horas.</p>` : ""}
    <dl class="facts">${child ? "" : `<dt>Sabe</dt><dd>${skills(p)}</dd>`}${mine ? `<dt>Acordo</dt><dd>${deal(g, p)}</dd>` : b ? `<dt>Trabalho</dt><dd>${ROLES[p.job.role] || "Equipe"} em ${esc(s.nameOf(b))}</dd>` : ""}${firms.length ? `<dt>Dono de</dt><dd>${firms.map((x) => esc(s.nameOf(x))).join(", ")}</dd>` : ""}${money ? `<dt>Dinheiro</dt><dd>${g.coins(p.money)}${s.settled ? `, ${CLASSES[p.cls || 0].name.toLowerCase()}` : ""}</dd>` : ""}<dt>Dorme em</dt><dd>${home ? esc(s.nameOf(home)) : "lugar nenhum"}</dd>${mate || kids.length ? `<dt>Família</dt><dd>${mate ? esc(mate.name) : ""}${kids.length ? ` ${kids.length} ${kids.length > 1 ? "filhos" : "filho"}` : ""}</dd>` : ""}<dt>Carrega</dt><dd>${inv.length ? inv.map((id) => `<span class="chip" title="${ITEMS[id].name}">${icon(id)}${qty(p.inv[id])}</span>`).join("") : "nada"}</dd>${child || p.you || !s.settled ? "" : `<dt>Gosta de</dt><dd>${HOBBIES[hobbyOf(p)] || hobbyOf(p)} e casa em estilo ${STYLES[styleOf(p)].name}</dd>`}<dt>Fome</dt><dd>${meter(p.food / 100, "food")}</dd><dt>Alegria</dt><dd>${meter(p.joy / 100, "joy")}</dd><dt>Amizade</dt><dd>${meter(rel / 100, "love")} ${num(rel)}</dd></dl>
    ${mine ? tasks(g, ui, p) : ""}
    ${!mine && near && !p.you && !child ? `<h4>Convidar para trabalhar com você</h4><p class="hint">${money ? `Pede ${g.coins(Math.round(wageAsk(s, p) * 10) / 10)} por dia, comida e uma cama.` : "Quer comida todo dia e uma cama. Passando fome por dois dias, vai embora."}</p>${no ? `<p class="warn">${no}</p>` : ""}<div class="row">${btn("Fique e trabalhe comigo", "invite", { p: p.id }, { off: !!no, why: no || "", cls: no ? "" : "primary" })}${act.firms().some((x) => x.biz) && !p.guest ? btn("Contratar na empresa", "hire", { p: p.id }) : ""}</div>` : ""}
    ${near && gifts.length ? `<h4>Dar um item</h4><div class="row">${gifts.map((id) => `<button class="slot small" data-do="gift" data-id="${id}" data-p="${p.id}" title="${ITEMS[id].name}" aria-label="Dar ${ITEMS[id].name}">${icon(id)}</button>`).join("")}</div>` : ""}
    <div class="row">${near && money ? [5, 20].map((n) => cbtn(`Dar ${n}`, "giveMoney", { p: p.id, n }, { off: you.money < n })).join("") : ""}${near && !you.partner && !p.partner && p.age >= 18 && !p.you && !p.guest ? btn("Formar família", "propose", { p: p.id }, { off: rel < 65, why: "Precisa de 65 de amizade" }) : ""}</div>
    ${mine ? `<div class="row end">${p.deal === "wage" ? `${btn("Pagar 10% a mais", "raise", { p: p.id, k: 1.1 })}${btn("Pagar 10% a menos", "raise", { p: p.id, k: 0.9 })}` : ""}${btn("Dispensar", "let-go", { p: p.id, b: p.id }, { cls: "danger" })}</div>` : ""}` };
}
const HOBBIES = { tv: "televisão", leitura: "ler", jogos: "videogame", musica: "música", computador: "computador", arte: "arte" };
function speech(g, p) {
  const s = g.s; const money = s.techs.has("currency"); if (p.food < 25) return "Não como direito desde ontem. Você teria algo?"; if (p.sick) return "Estou doente. Dizem que ervas ajudam, quando alguém sabe prepará-las.";
  if (p.age < 14) return ["Quando eu crescer, vou consertar todas as máquinas!", "Você viu os peixes no rio?", "Aquela ruína tem fantasma, sabia?"][p.id % 3];
  if (p.guest) return ["Vi a sua fumaça lá do alto. Posso me aquecer um pouco?", "Caminho há dias sem ver ninguém. Você vive aqui sozinho?", "Meu povo se espalhou. Procuro um lugar que valha a pena."][p.id % 3];
  if (p.boss === s.youId) { const l = [p.unpaid && "Ontem não recebi. Isso não pode virar costume.", !p.task && "O que eu faço hoje?", p.why && `Não consigo trabalhar: ${p.why}.`, p.home == null && "Dormir ao relento está me acabando.", p.cold && "Este frio está de rachar.", p.joy < 35 && "Ando cansado desta vida.", p.joy > 70 && "É bom ver este lugar crescer.", "Vamos indo. Falta muito, mas vamos indo."].filter(Boolean); return l[0]; }
  if (p.home == null) return "Ainda durmo ao relento, mas aqui já é melhor que a estrada."; const miss = Object.entries(s.unmet).sort((x, y) => y[1] - x[1])[0]; const kind = s.demandByKind()[0]?.[0];
  const l = [money && miss && miss[1] > 0.4 && `Procurei ${ITEMS[miss[0]].name.toLowerCase()} por toda parte e não achei.`, money && kind && s.people.length > 12 && `Alguém devia abrir ${KIND(kind).name.toLowerCase()} por aqui.`, p.saving && `Estou juntando para ter ${FURNITURE[p.saving].name.toLowerCase()}.`, s.gov.tax > 0.12 && "Com esse imposto, trabalho metade do dia para o cofre.", p.joy > 60 ? "A vida anda boa. Lembro de quando aqui só havia mato." : "Trabalho muito e sobra pouco."].filter(Boolean); return l[(p.id + s.day) % l.length];
}
