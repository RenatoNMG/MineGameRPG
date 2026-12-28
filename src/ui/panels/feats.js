import { ITEMS } from "../../data/items.js";
import { GOALS } from "../../data/wonders.js";
import { goalNow, featState, eventText } from "../../frontier/wonders.js";
import { icon, meter, stat, num } from "../html.js";

/* FEITOS — a meta de agora, o que está acontecendo no mundo e as marcas de uma vida. */
export function feats(g) {
  const { s } = g; const q = goalNow(s); const list = featState(s); const done = list.filter((f) => f.at).length; const show = (f) => (f.of > 1 ? `${num(Math.floor(f.n))} de ${f.of}` : "");
  return `<div class="stats">${stat("Feitos", `${done} de ${list.length}`)}${stat("Metas do começo", `${Math.min(s.goal, GOALS.length)} de ${GOALS.length}`)}</div>${s.event ? `<p class="lead-line">${eventText(s)}</p>` : ""}
    ${q ? `<h3>Meta de agora</h3><p><b>${q.text}</b> ${show(q)}</p>${meter(q.n / q.of)}<p class="hint">Prêmio: ${Object.entries(q.prize).map(([id, n]) => `${icon(id)}${n} ${ITEMS[id].name.toLowerCase()}`).join(", ")}</p>` : ""}
    <h3>Feitos</h3><div class="cards feats">${[...list].sort((a, b) => !!b.at - !!a.at || b.n / b.of - a.n / a.of).map((f) => `<article class="job${f.at ? " won" : ""}"><header><h3>${f.name}</h3><span>${f.at ? `dia ${f.at}` : show(f)}</span></header>${f.at ? "" : meter(f.n / f.of)}<p>${f.desc}.</p></article>`).join("")}</div>`;
}
