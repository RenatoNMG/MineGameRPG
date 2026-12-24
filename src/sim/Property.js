import { BUILDINGS } from "../data/buildings.js";
import { WALLS, FLOORS } from "../data/walls.js";
import { FURNITURE } from "../data/furniture.js";
import { ITEMS } from "../data/items.js";
import { wallCost } from "../world/Structure.js";
import { have, put, take } from "./bag.js";

/* IMÓVEIS DE PEÇAS — custo, compra, devolução e valor de paredes, pisos e móveis. Vale para o jogador e para os NPCs. */
export const pieceCost = (q) => (q.t === "wall" ? wallCost(q.mat, q.cut) : q.t === "floor" ? FLOORS[q.mat].cost : FURNITURE[q.type].goods);
export const pieceHours = (q) => (q.t === "wall" ? 0.55 : q.t === "floor" ? 0.12 : 0.4);

/** Quanto custa hoje juntar estes materiais, descontando o que já há na bolsa. */
export function goodsPrice(s, goods, bag = null) { let v = 0; for (const [id, q] of Object.entries(goods)) v += Math.max(0, q - (bag ? have(bag, id) : 0)) * s.market.ask(id); return v; }
/** Preço de vitrine de um móvel: materiais, montagem e margem da loja. */
export const furniturePrice = (s, type) => goodsPrice(s, FURNITURE[type].goods) * 1.2 + 0.5 * s.market.level;
/** Este móvel, parede ou piso já foi descoberto por alguém daqui? */
export const canGet = (s, goods) => Object.keys(goods).every((id) => s.canMake(id) || have(s.market.stock, id) > 1);

/**
 * Paga uma peça: usa primeiro a bolsa e compra o resto no atacado. `purse` tem `money`.
 * Devolve o motivo da recusa ou null.
 */
export function payGoods(s, goods, bag, purse, fee = 1.08) {
  const lack = {}; let est = 0;
  for (const [id, q] of Object.entries(goods)) { const n = q - have(bag, id); if (n > 0.001) { lack[id] = n; est += n * s.market.ask(id) * fee; if (have(s.market.stock, id) < n) { s.market.want(id, n); return `Falta ${ITEMS[id].name.toLowerCase()} no mercado.`; } } }
  if (est > purse.money + 0.001) return `Dinheiro insuficiente: precisa de ${Math.ceil(est * 10) / 10}.`;
  let cost = 0;
  for (const [id, n] of Object.entries(lack)) { const r = s.market.buy(bag, id, n, purse.money - cost, fee); cost += r.cost; }
  purse.money -= cost; purse.spent = cost;
  for (const [id, q] of Object.entries(goods)) take(bag, id, q);
  return null;
}
export function refund(goods, bag, k = 0.5) { for (const [id, q] of Object.entries(goods)) put(bag, id, q * k); }

/** Coloca uma peça já paga. */
export function lay(s, b, q) {
  const { st } = s.world; const k = st.key(q.c, q.r);
  if (q.t === "wall") { if (st.at.get(k)) return null; st.setWall(k, q.mat, q.cut || 0); if (!st.floor[k]) st.floor[k] = 0; return true; }
  if (q.t === "floor") { st.setFloor(k, q.mat); return true; }
  if (!st.fits(b, q.type, q.c, q.r)) return null;
  return st.put(b, q.type, q.c, q.r, q.x || {});
}
const seen = new WeakMap();
/** Avaliação do imóvel. Fica guardada até a planta mudar ou o dia virar. */
export function valueOf(s, b) {
  const key = `${b.ver}/${s.day}/${s.market.level}/${b.land}`; const hit = seen.get(b); if (hit?.key === key && !b.site) return hit.v;
  const v = appraise(s, b); seen.set(b, { key, v }); return v;
}
function appraise(s, b) {
  const { st } = s.world; let v = 0;
  const base = (g) => Object.entries(g).reduce((n, [id, q]) => n + ITEMS[id].base * q, 0);
  const w = b.w || BUILDINGS[b.type].w; const h = b.h || BUILDINGS[b.type].h;
  for (let r = b.r; r < b.r + h; r++) for (let c = b.c; c < b.c + w; c++) { const k = st.key(c, r); if (st.wall[k]) v += base(wallCost(st.wall[k], st.cut[k])); if (st.floor[k]) v += base(FLOORS[st.floor[k]].cost); }
  for (const o of b.furn || []) v += base(FURNITURE[o.type].goods) * (1 - (o.wear || 0) * 0.5);
  return (v + (b.land || 0)) * s.market.level;
}
export const matOk = (s, list, i) => canGet(s, list[i].cost);
export { WALLS };
