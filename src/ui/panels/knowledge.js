import { DISCOVERIES, BRANCHES, NEED, discoveryById } from "../../data/discoveries.js";
import { FINDS, PLACES, whereFound, placeById } from "../../data/places.js";
import { recipeById } from "../../data/recipes.js";
import { BUILDINGS } from "../../data/buildings.js";
import { FURNITURE } from "../../data/furniture.js";
import { WALLS, FLOORS } from "../../data/walls.js";
import { ITEMS } from "../../data/items.js";
import { stateOf, steps, hint, chanceOf, placeText } from "../../frontier/discover.js";
import { seasonOf, SEASONS, yearOf } from "../../sim/time.js";
import { icon, btn, meter, needs, num, esc } from "../html.js";
import { bagOf } from "./self.js";

/*
 * DIÁRIO — ideias para experimentar, pistas do que falta viver, a árvore do que já se sabe e os achados das ruínas.
 * O que ninguém ainda imaginou aparece só como um espaço em branco: a árvore não é uma lista de compras.
 */
const VIEWS = [["now", "Ideias e pistas"], ["tree", "Árvore do saber"], ["finds", "Achados"], ["diary", "Diário"]];
export const unlocks = (id) => {
  const of = (kind) => Object.keys(NEED[kind]).filter((k) => NEED[kind][k] === id);
  return [...of("r").filter((r) => recipeById[r]).map((r) => recipeById[r].name), ...of("f").map((f) => FURNITURE[f].name), ...of("b").map((b) => BUILDINGS[b]?.name || "Caminho calçado"), ...of("w").map((i) => `Parede: ${WALLS[i].name.toLowerCase()}`), ...of("p").map((i) => `Piso: ${FLOORS[i].name.toLowerCase()}`)];
};
const tag = (d) => `<em class="branch" style="--c:${BRANCHES[d.branch][1]}">${BRANCHES[d.branch][0]}</em>`;

function ideaCard(g, d) {
  const { s, act } = g; const why = act.whyNot(d); const k = chanceOf(s, s.you, d); const tries = s.ideas[d.id]?.tries || 0;
  return `<article class="idea">${tag(d)}<h3>${d.name}</h3><p>${d.desc}</p>${needs(d.cost, bagOf(g))}<p class="hint">Leva ${num(d.h, 1)} h, ${placeText(d.at)}. ${k >= 1 ? "Não tem como errar." : `Chance de dar certo: ${num(k * 100)}%.`}${tries ? ` ${tries} ${tries > 1 ? "tentativas falharam" : "tentativa falhou"}, e você aprendeu com ${tries > 1 ? "elas" : "ela"}.` : ""}</p>${why ? `<p class="warn">${why}</p>` : ""}${btn("Experimentar", "experiment", { id: d.id }, { off: !!why, why: why || "", cls: why ? "" : "primary" })}</article>`;
}
function clueCard(g, d) {
  const { s } = g; return `<article class="idea clue">${tag(d)}<h3>${d.name}</h3><p>${d.desc}</p><ul class="checks slim">${steps(s, d).map((q) => `<li class="${q.ok ? "ok" : ""}"><span>${hint(s, q)}</span>${q.of > 1 ? `${meter(q.n / q.of)}<b>${num(q.n, q.of < 5 ? 1 : 0)} de ${num(q.of)}</b>` : `<i></i><b>${q.ok ? "✓" : ""}</b>`}</li>`).join("")}</ul></article>`;
}
const now = (g) => {
  const { s } = g; const list = DISCOVERIES.map((d) => [d, stateOf(s, d)]); const ideas = list.filter((x) => x[1] === "idea").map((x) => x[0]); const share = (d) => { const q = steps(s, d); return q.reduce((n, x) => n + Math.min(1, x.n / x.of), 0) / Math.max(1, q.length); };
  const clues = list.filter((x) => x[1] === "clue").map((x) => x[0]).sort((a, b) => share(b) - share(a));
  return `<h3>Ideias para experimentar</h3>${ideas.length ? `<div class="ideas">${ideas.map((d) => ideaCard(g, d)).join("")}</div>` : '<p class="none">Nenhuma ideia madura. Viva, colha, fabrique, explore: elas aparecem sozinhas.</p>'}
    ${clues.length ? `<h3>Pistas</h3><p class="hint">Falta viver isto para a ideia tomar forma.</p><div class="ideas">${clues.map((d) => clueCard(g, d)).join("")}</div>` : ""}`;
};
const tree = (g, ui) => {
  const { s } = g; const sel = discoveryById[ui.known]; const got = sel && s.techs.has(sel.id) ? sel : null;
  return `<p class="lead-line">${s.techs.size} coisas sabidas. O que ainda ninguém imaginou fica em branco.</p>${got ? `<div class="known-card">${tag(got)}<h3>${got.name}</h3><p>${got.desc}</p><p class="hint">${unlocks(got.id).length ? `Abriu: ${unlocks(got.id).join(", ")}.` : "Mudou o modo de fazer, não a lista de coisas a fazer."}</p></div>` : ""}
    ${Object.entries(BRANCHES).map(([id, [name, color]]) => { const list = DISCOVERIES.filter((d) => d.branch === id); const known = list.filter((d) => s.techs.has(d.id)); if (!known.length && !list.some((d) => stateOf(s, d) !== "hidden")) return ""; return `<section class="branch-row" style="--c:${color}"><h3>${name}</h3><div>${list.map((d) => { const q = stateOf(s, d); return q === "known" ? btn(d.name, "set", { k: "known", v: d.id }, { cls: `node known${d.id === ui.known ? " on" : ""}` }) : q === "idea" ? btn(d.name, "set", { k: "diary", v: "now" }, { cls: "node idea-now" }) : q === "clue" ? `<span class="node">${d.name}</span>` : '<span class="node blank" aria-label="Ainda desconhecido"></span>'; }).join("")}</div></section>`; }).join("")}`;
};
const finds = (g) => {
  const { s } = g; const list = Object.keys(FINDS).filter((f) => s.finds[f]); const seen = PLACES.filter((p) => s.known[p.id]);
  return `<h3>Achados</h3>${list.length ? `<ul class="plain wide">${list.map((f) => `<li><span>${FINDS[f]}</span><small>${placeById[whereFound[f][0]].name}, dia ${s.finds[f] - 1}</small></li>`).join("")}</ul>` : '<p class="none">Nada ainda. Ruínas, grutas e acampamentos velhos guardam projetos, livros e ferramentas.</p>'}
    <h3>Lugares</h3>${seen.length ? `<ul class="plain wide">${seen.map((p) => { const n = s.sites[p.id] || 0; return `<li><span>${s.known[p.id] === 2 ? p.name : `${p.name} (só de ouvir falar)`}</span><small>${n >= p.stages.length ? "já explorado" : n ? "ainda há algo lá" : "não explorado"}</small></li>`; }).join("")}</ul>` : '<p class="none">Você ainda não encontrou nenhum lugar antigo.</p>'}`;
};
const diary = (g) => { const { s } = g; const list = [...s.diary].reverse(); return list.length ? `<ol class="log">${list.map((q) => { const d = discoveryById[q.id]; return d ? `<li><time>Dia ${q.d}</time><b>${d.name}</b>, por ${esc(q.by) || "alguém"}. <span class="hint">${SEASONS[seasonOf(q.d * 24)]}, ano ${yearOf(q.d * 24)}</span></li>` : ""; }).join("")}</ol>` : '<p class="none">O diário está em branco.</p>'; };

export function tech(g, ui) {
  const v = ui.diary || "now"; return `<div class="filters">${VIEWS.map(([k, n]) => btn(n, "set", { k: "diary", v: k }, { cls: k === v ? "on" : "" })).join("")}</div>${{ now, tree, finds, diary }[v](g, ui)}`;
}
/** Janela que comemora um saber novo e diz o que ele permite fazer. */
export const foundText = (d) => { const list = unlocks(d.id); const goods = [...new Set(Object.keys(NEED.r).filter((k) => NEED.r[k] === d.id).flatMap((k) => (recipeById[k] ? Object.keys(recipeById[k].out) : [])))].filter((id) => ITEMS[id]); return `<p class="kicker">${BRANCHES[d.branch][0]}</p><h2>${d.name}</h2><p class="lead">${d.desc}</p>${list.length ? `<p>Agora vocês sabem fazer: ${goods.map((id) => icon(id)).join("")} ${list.join(", ").toLowerCase()}.</p>` : ""}`; };
