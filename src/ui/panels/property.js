import { BUILDINGS } from "../../data/buildings.js";
import { FURNITURE } from "../../data/furniture.js";
import { ITEMS } from "../../data/items.js";
import { valueOf } from "../../sim/Property.js";
import { sleepRate } from "../../sim/Needs.js";
import { have } from "../../sim/bag.js";
import { lives, larder } from "../../play/furnishing.js";
import { furnUrl } from "../../rendering/Furniture.js";
import { firmFurniture } from "./cityPlaces.js";
import { icon, btn, num, qty, esc, meter, needs } from "../html.js";

/* IMÓVEIS DE PEÇAS — a ficha do lugar, a janela de cada móvel e a barra do modo obra. */
const furnPic = (type) => `<img class="furn" src="${furnUrl(type)}" alt="" draggable="false">`;
export const quality = (q) => (q < 2 ? "precário" : q < 4 ? "simples" : q < 6.5 ? "confortável" : q < 9 ? "refinado" : "luxuoso");
export const roomsOf = (b) => (b.rooms?.length ? `<ul class="rooms">${b.rooms.map((m) => `<li><b>${m.kind}</b><span>${m.size} m²</span><span>${quality(m.quality)}</span></li>`).join("")}</ul>` : '<p class="hint">Nenhum cômodo fechado ainda. Cerque um espaço com paredes e uma porta: o telhado e o cômodo surgem sozinhos.</p>');

export function lotCard(g, b) {
  const s = g.s; const you = s.you; const owner = s.person(b.owner); const mine = b.owner === you.id; const folk = s.people.filter((p) => p.home === b.id);
  const wrong = b.rooms?.length ? s.world.st.check(b) : null;
  return { title: s.nameOf?.(b) || BUILDINGS[b.type].name, sub: mine ? "Sua propriedade" : owner ? `De ${esc(owner.name)}` : "Da comunidade", html: `
    ${roomsOf(b)}${wrong && mine ? `<p class="warn">${wrong}</p>` : ""}
    <dl class="facts"><dt>Conforto</dt><dd>${b.area ? `${quality(b.comfort)} (${num(b.comfort, 1)})` : "ao relento"}</dd><dt>Camas</dt><dd>${b.beds || 0}${folk.length ? `, moram: ${folk.map((p) => (p.you ? "você" : esc(p.name))).join(", ")}` : ""}</dd><dt>Valor</dt><dd>${g.coins(valueOf(s, b))}</dd></dl>
    ${mine ? `<div class="row">${btn("Construir e mobiliar", "design", { b: b.id }, { cls: "primary" })}${you.home === b.id ? "" : btn("Morar aqui", "movein", { b: b.id }, { off: s.vacancy(b) < 1, why: "Precisa de uma cama sob um telhado" })}${btn(b.rentOut ? "Aceita inquilinos" : "Só sua família", "rent", { b: b.id }, { cls: b.rentOut ? "on" : "" })}</div><div class="row end">${btn("Vender imóvel", "sellb", { b: b.id })}</div>` : ""}` };
}

export function furnitureCard(g, o) {
  const s = g.s; const you = s.you; const d = FURNITURE[o.type]; const b = s.building(o.b); if (!b || !s.world.st.furn.has(o.id)) return null;
  const home = lives(you, b); const key = { o: o.id }; const act = (label, use, x = {}, opt = {}) => btn(label, "furn", { ...key, use, ...x }, opt);
  const rows = []; const notes = [];
  if (!o.indoor) notes.push("Ao ar livre: feche o cômodo para aproveitar tudo.");
  if (home) {
    if (d.sleep) { rows.push(act("Dormir", "sleep", {}, { cls: "primary" })); notes.push(`Recupera ${num(sleepRate(s, you, o), 1)} de energia por hora.`); }
    if (d.pc) { rows.push(act("Trabalhar 2 horas", "freelance", {}, { cls: "primary" }), act("Jogar 1 hora", "relax")); if (s.city) rows.push(btn("Administrar empresas", "open", { id: "company" })); notes.push("Encomendas pela rede pagam pouco no começo e melhoram com a experiência de administrador."); }
    else if (d.fun && !d.hyg) rows.push(act(d.learn ? "Ler 1 hora" : "Usar 1 hora", "relax", {}, { cls: "primary" }));
    else if (d.sit) rows.push(act("Descansar 1 hora", "relax", {}, { cls: "primary" }));
    if (d.hyg) rows.push(act(o.type === "sink" || o.type === "basin" ? "Lavar-se" : o.type === "toilet" ? "Usar" : "Tomar banho", "wash", {}, { cls: "primary" }));
    if (d.cook) rows.push(btn("Cozinhar", "open", { id: "craft" }, { cls: "primary" }));
    if (d.dine) rows.push(act("Comer à mesa", "dine", {}, { cls: "primary" }));
    if (d.dress) rows.push(o.type === "washer" ? act("Lavar roupa", "laundry", {}, { cls: "primary" }) : act("Trocar de roupa", "dress", {}, { cls: "primary" }));
    if (d.food) {
      const p = b.pantry || {}; const max = larder(b);
      notes.push(`Despensa da casa: ${meter(Object.entries(p).reduce((n, [id, q]) => n + q * ITEMS[id].food, 0) / Math.max(1, max))} cabem ${num(max)} refeições. ${d.watts ? "Ligada, quase nada estraga." : "Sem geladeira, a comida ainda estraga."}`);
      rows.push(act("Comer daqui", "snack", {}, { cls: "primary" }));
      rows.push(...Object.keys(p).map((id) => `<button class="chip" data-do="furn" data-o="${o.id}" data-use="take" data-id="${id}" title="Pegar ${ITEMS[id].name}">${icon(id)}${qty(p[id])}</button>`));
      rows.push(...Object.keys(you.inv).filter((id) => ITEMS[id].food && have(you.inv, id) >= 0.1).map((id) => act(`${icon(id)}Guardar ${qty(you.inv[id])}`, "keep", { id })));
    }
  }
  if (d.machine && (!b.biz || s.bossId(b) === you.id)) rows.push(btn("Fabricar para mim", "open", { id: "craft" }, { cls: "primary" }));
  if (!home && !d.machine && !b.biz && !b.pub) notes.push("Isto é de outra pessoa.");
  const more = s.city ? firmFurniture(g, o, b) : "";
  const wear = o.wear > 0.05 ? `<p class="hint">Conservação: ${num((1 - o.wear) * 100)}%</p>` : "";
  return { title: d.name, sub: s.nameOf?.(b) || BUILDINGS[b.type].name, face: furnPic(o.type), html: `${notes.map((t) => `<p class="hint">${t}</p>`).join("")}${wear}<div class="row">${rows.join("")}</div>${more}` };
}

/** Barra do modo obra: abas, peças disponíveis, preço e atalhos do aparelho em uso. */
export function toolsBar(g, q) {
  const s = g.s; const t = q.tool(); const pad = g.input.device === "pad"; const list = q.options();
  const kb = pad ? [["LT RT", "abas"], ["LB RB", "peça"], ["A", "colocar"], ["X", "remover"], ["Y", "virar"], ["B", "sair"]] : [["clique ou E", "colocar"], ["botão direito ou X", "remover"], ["Q", "virar"], ["Tab", "peça"], [", .", "abas"], ["Esc", "sair"]];
  return `<div class="tool-tabs">${q.tabs().map(([id, n]) => btn(n, "tool-tab", { id }, { cls: id === q.tab ? "on" : "" })).join("")}${btn("Concluir", "tool-close", {}, { cls: "primary" })}</div>
    <div class="tool-list">${list.length ? list.map((o) => `<button data-do="tool-pick" data-id="${o.id}" class="${o.id === t?.id ? "on" : ""}" title="${o.name}">${o.type ? furnPic(o.type) : o.color ? `<i style="background:${o.color}"></i>` : o.t === "wall" || o.t === "floor" ? `<i style="background:${q.colorOf(o)}"></i>` : ""}<span>${o.name}</span></button>`).join("") : '<span class="hint">A sociedade ainda não produz nada desta categoria.</span>'}</div>
    <div class="tool-info">${t && Object.keys(t.goods).length ? `<b>${t.name}</b>${needs(t.goods, s.you.inv)}<span>Comprando o que falta: ${g.coins(q.price(t))}</span>` : `<b>${t?.name || ""}</b>`}<span>Você tem ${g.coins(s.you.money)}</span><span class="keys">${kb.map(([k, n]) => `<kbd>${k}</kbd>${n}`).join(" ")}</span></div>`;
}
