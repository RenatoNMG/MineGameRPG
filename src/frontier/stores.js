import { BUILDINGS } from "../data/buildings.js";
import { ITEMS, FOODS } from "../data/items.js";
import { have, put, take, total } from "../sim/bag.js";
import { roomOf } from "../city/Industry.js";
import { gapTo } from "./fire.js";

/* ESTOQUES — tudo que é seu e guarda coisas: depósitos primeiro, depois terrenos com caixotes e, por fim, o canto do abrigo. */
const RANK = (b) => (b.type === "depot" ? 0 : b.lot ? 1 : 2);
export const capacity = (b) => (b.lot ? roomOf(b) : BUILDINGS[b.type].store || 30);
export const spare = (b) => Math.max(0, capacity(b) - total(b.stock));
export const holds = (b) => b.done && !b.biz && (b.type === "depot" || b.lot || BUILDINGS[b.type].housing > 0);
export const storesOf = (s, owner) => s.buildings.filter((b) => b.owner === owner && holds(b)).sort((x, y) => RANK(x) - RANK(y) || capacity(y) - capacity(x));
export const mainStore = (s, owner) => storesOf(s, owner)[0] || null;

/** Bolsas ao alcance: a mochila e os estoques próprios a poucos passos. */
export const REACH = 520;
export const bagsNear = (s, p) => [p.inv, ...storesOf(s, p.id).filter((b) => gapTo(b, p.x, p.y) < REACH).map((b) => b.stock)];
export const allBags = (s, owner) => storesOf(s, owner).map((b) => b.stock);
export const haveIn = (bags, id) => bags.reduce((n, b) => n + have(b, id), 0);
export function takeFrom(bags, id, n) { let left = n; for (const b of bags) { if (left < 1e-6) break; left -= take(b, id, left); } return n - left; }
/** Guarda no primeiro estoque com espaço. Devolve o que não coube. */
export function stow(s, owner, id, n) { let left = n; for (const b of storesOf(s, owner)) { const q = Math.min(left, spare(b)); if (q > 0) { put(b.stock, id, q); left -= q; } if (left < 1e-6) break; } return Math.max(0, left); }
/** O que falta para uma lista de materiais, em texto; null quando está tudo à mão. */
export function lacking(bags, goods, n = 1) { const out = []; for (const [id, q] of Object.entries(goods)) { const x = q * n - haveIn(bags, id); if (x > 0.01) out.push(`${Math.ceil(x * 10) / 10} ${ITEMS[id].name.toLowerCase()}`); } return out.length ? `Falta: ${out.join(", ")}.` : null; }
export function spend(bags, goods, n = 1) { for (const [id, q] of Object.entries(goods)) takeFrom(bags, id, q * n); }

/** Uma ração tirada da despensa comum: primeiro o que estraga antes. */
export function ration(bags) { const id = FOODS.filter((x) => haveIn(bags, x) > 0.2).sort((a, b) => ITEMS[b].spoil - ITEMS[a].spoil || ITEMS[a].food - ITEMS[b].food)[0]; if (!id) return null; const n = takeFrom(bags, id, 0.8 / ITEMS[id].food); return [id, n]; }
export const foodStock = (s, owner) => FOODS.reduce((n, id) => n + haveIn(allBags(s, owner), id) * ITEMS[id].food, 0);
export function spoilStores(s) { const k = s.spoilage(); for (const b of s.buildings) if (b.done && !b.biz && b.stock) for (const id of Object.keys(b.stock)) if (ITEMS[id].spoil) put(b.stock, id, -b.stock[id] * ITEMS[id].spoil * k * (b.type === "depot" ? 0.45 : 0.8)); }
