import { FURNITURE } from "../data/furniture.js";
import { ITEMS } from "../data/items.js";
import { TILE, clamp } from "../core/util.js";
import { sizeOf } from "../data/buildings.js";
import { have, put, take } from "../sim/bag.js";
import { sleepRate, spoilHome } from "../sim/Needs.js";
import { FASHION } from "../data/people.js";

/* USO DOS MÓVEIS PELO JOGADOR — cada função devolve null quando deu certo ou o motivo da recusa. */
export const lotAt = (s, x, y) => { const c = Math.floor(x / TILE); const r = Math.floor((y - 2) / TILE); return s.buildings.find((b) => { if (!b.lot) return false; const z = sizeOf(b); return c >= b.c && r >= b.r && c < b.c + z.w && r < b.r + z.h; }) || null; };
export const lives = (you, b) => b.owner === you.id || you.home === b.id;

const add = (p, k, n) => { p[k] = clamp((p[k] ?? 60) + n, 0, 100); };
const steps = (p, d, o) => (h) => { for (const [f, k] of [["hyg", "hyg"], ["fun", "fun"], ["sit", "rest"]]) if (d[f]) add(p, k, d[f] * h); o.wear = Math.min(1, (o.wear || 0) + h * 0.002); return true; };

export const HOME_USES = {
  /** Tempo de relaxar: uma hora por vez. */
  relax(g, o, hours = 1) { const d = FURNITURE[o.type]; if (d.watts && !g.s.powered(g.s.building(o.b))) return "Falta eletricidade: traga um poste até aqui."; g.pass(hours, () => { if (d.learn) { g.you.wants.book = Math.max(g.s.t, g.you.wants.book || 0) + 6; g.you.xp.administrador = (g.you.xp.administrador || 0) + hours * 0.5; } }, steps(g.you, d, o), false, d.name); return null; },
  wash(g, o) { const d = FURNITURE[o.type]; const t = clamp((100 - (g.you.hyg ?? 60)) / d.hyg, 0.2, 1); g.pass(t, () => { g.sfx("drink"); g.you.hyg = Math.min(100, g.you.hyg + 1); }, steps(g.you, { ...d, fun: d.fun || 0 }, o), false, d.name); return null; },
  sleep(g, o) { g.you.restRate = sleepRate(g.s, g.you, o); const b = g.s.building(o.b); if (g.you.home == null && b.owner === g.you.id) g.you.home = b.id; const e = g.act.sleep(); if (e) g.you.restRate = 0; return e; },
  dress(g) { const { you } = g; const set = FASHION[g.s.era - 1]; you.look.outfit = ((you.look.outfit ?? -1) + 1) % (set.length + 1); g.sfx("pickup"); return null; },
  laundry(g, o) { const { you } = g; if (!(you.wants.clothes > g.s.t)) return "Você não tem roupa boa para lavar."; g.pass(1, () => { you.wants.clothes += 48; add(you, "hyg", 8); g.toast("Roupa limpa: vai durar mais dois dias."); }, steps(you, {}, o), false, "Lavando roupa"); return null; },
  freelance(g, o, hours = 2) {
    const { you, s } = g; if (you.rest < 15) return "Você está cansado demais para trabalhar.";
    if (!s.powered(s.building(o.b))) return "Falta eletricidade: traga um poste até aqui.";
    if (you.freeDay === s.day && (you.freeHours || 0) >= 6) return "Acabaram as encomendas de hoje.";
    g.pass(hours, () => { const k = 1 + 0.08 * Math.floor(Math.sqrt((you.xp.administrador || 0) / 11)); const pay = Math.min(s.market.cash * 0.2, hours * s.wageAvg * 0.75 * k); s.market.cash -= pay; you.money += pay; you.earned += pay; s.finance("Trabalho no computador", pay); you.xp.administrador = (you.xp.administrador || 0) + hours * 1.4; if (you.freeDay !== s.day) { you.freeDay = s.day; you.freeHours = 0; } you.freeHours += hours; g.toast(`Encomendas entregues: ${g.coins(pay)}.`); }, (h) => { you.rest = Math.max(0, you.rest - 1.6 * h); add(you, "fun", -3 * h); return you.rest > 5; }, false, "Trabalhando no computador");
    return null;
  },
  /** Despensa da casa: a geladeira quase para o tempo, a caixa só ajuda. */
  store(g, b, id, n) {
    const { you } = g; b.pantry ||= {};
    if (n > 0) { const used = Object.entries(b.pantry).reduce((v, [k, q]) => v + q * ITEMS[k].food, 0); const room = larder(b) - used; if (room < 0.05) return "A despensa está cheia."; put(b.pantry, id, take(you.inv, id, Math.min(n, room / ITEMS[id].food))); } else put(you.inv, id, take(b.pantry, id, -n));
    return null;
  },
  dine(g, o) { const { you } = g; const b = g.s.building(o.b); let e = g.act.eat(); if (e && b.pantry) e = HOME_USES.snack(g, b); if (e) return e; add(you, "fun", 5); you.meals = Math.min(5, (you.meals || 0) + 0.8); g.toast("Refeição à mesa: mais prazer e mais alegria."); return null; },
  snack(g, b) { const { you } = g; const id = Object.keys(b.pantry || {}).sort((x, y) => ITEMS[y].food - ITEMS[x].food)[0]; if (!id) return "A despensa está vazia."; if (you.food > 93) return "Você está satisfeito."; while (you.food < 94 && have(b.pantry, id) > 0.01) { const q = take(b.pantry, id, 1); you.food = Math.min(100, you.food + q * ITEMS[id].food * 53); } g.sfx("eat"); return null; }
};
export const larder = (b) => (b.furn || []).reduce((n, o) => n + (o.indoor ? FURNITURE[o.type].food || 0 : 0), 0);
export { spoilHome };
