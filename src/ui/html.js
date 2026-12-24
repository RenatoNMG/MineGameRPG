import { ITEMS } from "../data/items.js";
import { itemUrl } from "../rendering/ItemIcons.js";
import { buildingSprite } from "../rendering/Buildings.js";
import { BUILDINGS } from "../data/buildings.js";
import { portrait } from "../rendering/Renderer.js";
import { cached } from "../rendering/paint.js";

/* PEÇAS DE HTML — pequenas funções puras usadas por todos os painéis. */
export const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const num = (v, d = 0) => (v || 0).toLocaleString("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: 0 });
export const qty = (v) => (v >= 10 ? num(Math.floor(v)) : num(Math.floor(v * 10) / 10, 1));
export const icon = (id, cls = "") => `<img class="${cls}" src="${itemUrl(id)}" alt="" draggable="false">`;
export const face = (p, era) => { const c = portrait(p, era); return `<img class="face" src="${cached("face:" + p.id + era + Math.floor(p.age / 14) + p.prof, () => c.toDataURL())}" alt="" draggable="false">`; };
const FLAT = { plotS: "wood", plotM: "plank", plotL: "brick", field: "grain", farm: "grain", pasture: "wool", plaza: "stone", campfire: "charcoal", hearth: "stone", forestry: "wood", pole: "wire", shaftpost: "shaft" };
export const pic = (type) => (BUILDINGS[type].flat ? icon(FLAT[type]) : `<img src="${cached("bu:" + type, () => buildingSprite(type).toDataURL())}" alt="" draggable="false">`);
/** Botão de comando: `cmd` é a chave em commands.js e `d` vira data-*. `why` explica por que está bloqueado. */
export const btn = (label, cmd, d = {}, { off = false, why = "", cls = "" } = {}) => `<button class="${cls}" data-do="${cmd}" ${Object.entries(d).map(([k, v]) => `data-${k}="${esc(v)}"`).join(" ")} ${off ? 'aria-disabled="true"' : ""} ${why ? `title="${esc(why)}"` : ""}>${label}</button>`;
export const meter = (k, cls = "") => `<span class="meter ${cls}"><i style="width:${Math.round(Math.max(0, Math.min(1, k)) * 100)}%"></i></span>`;
export const needs = (list, have) => `<ul class="needs-list">${Object.entries(list).map(([id, q]) => { const h = have ? have[id] || 0 : null; return `<li class="${h == null ? "" : h >= q - 0.01 ? "ok" : "miss"}" title="${ITEMS[id].name}">${icon(id)}${h == null ? qty(q) : `${qty(h)}/${qty(q)}`}<span> ${ITEMS[id].name.toLowerCase()}</span></li>`; }).join("")}</ul>`;
export const stat = (label, value, hint = "") => `<div class="stat"><span>${label}</span><b>${value}</b>${hint ? `<small>${hint}</small>` : ""}</div>`;
