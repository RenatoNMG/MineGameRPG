import { pet } from "./folkActions.js";
import { petHelps } from "../frontier/wonders.js";
import { TILE, clamp } from "../core/util.js";
import { GATHER } from "../data/recipes.js";
import { ITEMS } from "../data/items.js";
import { BUILDINGS } from "../data/buildings.js";
import { levelOf } from "../data/professions.js";
import { have, put, take, total } from "../sim/bag.js";
import { productivity, practice, bestTool, seasonMult } from "../sim/Labor.js";
import { eat, bond, marry, kin } from "../sim/People.js";
import { FURNITURE } from "../data/furniture.js";
import { valueOf } from "../sim/Property.js";
import { lotAt } from "./furnishing.js";
import { costOf } from "../sim/Growth.js";
import { openChest } from "../frontier/loot.js";

/*
 * AÇÕES DO JOGADOR — usam as mesmas regras de produtividade, preço e obra dos NPCs.
 * Cada função devolve uma mensagem de erro (string) ou null quando deu certo.
 */
const SWING_HOURS = 0.5;
/** Energia gasta: por golpe e por hora de esforço. */
const SWING_REST = 0.24;
export const SHIFT_REST = 2.6;

export class Actions {
  constructor(game) { this.g = game; }
  get s() { return this.g.s; }
  get you() { return this.s.you; }

  carry() { return 45; }
  /** Ferramentas e equipamentos vão no corpo: não ocupam a mochila. */
  load() { return total(this.you.inv) - Object.entries(this.you.inv).reduce((n, [id, q]) => n + (ITEMS[id].tool || ITEMS[id].cat === "equip" ? q : 0), 0); }

  /** Multiplicador de velocidade ao andar (veículos entram aqui). */
  pace() { return 1; }

  /* ---------- Foco: com o que dá para interagir agora ---------- */
  focus() {
    const { s, you } = this;
    const { world } = s;
    const f = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[you.dir];
    let best = null;
    let bd = Infinity;
    const offer = (x, y, reach, make, bias = 0) => {
      const dx = x - you.x; const dy = y - you.y;
      const d = Math.hypot(dx, dy);
      if (d > reach) return;
      const v = d + bias - (dx * f[0] + dy * f[1] > 0 ? 14 : 0);
      if (v < bd) { bd = v; best = make(); }
    };
    for (const p of s.everyone) if (p !== you && !p.away && !(p.asleep && p.home != null && !p.out) && p.age >= 5) offer(p.x, p.y, 40, () => ({ person: p, x: p.x, y: p.y - 56, label: `Falar com ${p.name}` }), 10);
    const dog = s.pet; if (dog) offer(dog.x, dog.y, dog.tame ? 34 : 80, () => ({ use: () => pet(this.g), pet: true, x: dog.x, y: dog.y - 34, label: dog.tame ? `Fazer festa em ${dog.name}` : "Dar comida ao cachorro" }), dog.tame ? 40 : 0);
    this.focusLot(offer);
    for (const b of s.buildings) {
      if (b.lot) continue;
      const d = BUILDINGS[b.type];
      const x0 = b.c * TILE; const x1 = (b.c + d.w) * TILE; const y0 = b.r * TILE; const y1 = (b.r + d.h) * TILE;
      const cx = clamp(you.x, x0, x1); const cy = clamp(you.y, d.flat || !b.done ? y0 : y1 - 24, y1);
      offer(cx, cy, d.flat || !b.done ? 26 : 44, () => ({ building: b, x: (x0 + x1) / 2, y: d.flat || !b.done ? y0 - 6 : y1 - 60, label: b.done ? d.name : `Obra: ${d.name}` }), 6);
    }
    for (const b of s.outposts) {
      if (Math.abs(b.c * TILE - you.x) > 260 || Math.abs(b.r * TILE - you.y) > 260) continue; const d = BUILDINGS[b.type]; if (d.pole) continue; const c = s.clans.find((q) => q.id === b.clan); const y1 = (b.r + d.h) * TILE; const x = (b.c + d.w / 2) * TILE;
      offer(clamp(you.x, b.c * TILE, (b.c + d.w) * TILE), clamp(you.y, d.flat || !b.done ? b.r * TILE : y1 - 24, y1), 40, () => ({ use: () => { this.g.ui.clan(c); return null; }, x, y: d.flat ? b.r * TILE - 6 : y1 - 60, label: `${b.done ? d.name : `Obra: ${d.name.toLowerCase()}`} (${c.name})` }), 9);
    }
    world.within(you.x - 80, you.y - 80, you.x + 80, you.y + 80, (o) => {
      if (!o.def.item && !o.def.loot) return;
      offer(o.x, o.y - 4, o.def.reach || 44, () => {
        const lock = this.lockOf(o.def);
        return { node: o, x: o.x, y: o.y - ({ tree: 70, acacia: 66, palm: 62, kapok: 80, baobab: 80, deadtree: 50, cactus: 44, hive: 60, meteor: 52 }[o.type] || 34), label: lock ? `${o.def.verb}: ${lock}` : o.def.verb, locked: !!lock };
      });
    });
    return best;
  }
  /** Dentro de um imóvel de peças: móveis ao alcance; na porta ou no terreno vazio, o próprio imóvel. */
  focusLot(offer) {
    const { s, you } = this; const { st } = s.world;
    const here = lotAt(s, you.x, you.y);
    if (here) for (const o of here.furn || []) {
      const d = FURNITURE[o.type]; if (d.cat === "decor") continue;
      const x = clamp(you.x, o.c * TILE, (o.c + d.w) * TILE); const y = clamp(you.y, o.r * TILE + 8, (o.r + d.h) * TILE);
      offer(x, y, 38, () => ({ use: () => { this.g.ui.furniture(o); return null; }, furn: o, x: (o.c + d.w / 2) * TILE, y: o.r * TILE - 26, label: s.labelOf?.(o, here) || d.name }), 4);
    }
    for (const b of s.buildings) {
      if (!b.lot || Math.abs(b.c * TILE - you.x) > 900 || Math.abs(b.r * TILE - you.y) > 900) continue;
      const q = b.doors?.[0]; const label = s.nameOf?.(b) || BUILDINGS[b.type].name;
      if (q) offer((q[0] + 0.5) * TILE, (q[1] + 1) * TILE - 4, 40, () => ({ building: b, x: (q[0] + 0.5) * TILE, y: q[1] * TILE - 26, label }), 8);
      else if (b === here || (!b.area && Math.abs(clamp(you.x, b.c * TILE, (b.c + b.w) * TILE) - you.x) < 30 && Math.abs(clamp(you.y, b.r * TILE, (b.r + b.h) * TILE) - you.y) < 30)) offer(you.x, you.y, 40, () => ({ building: b, x: you.x, y: you.y - 60, label }), 30);
    }
  }
  /** O que impede de colher isto agora; null quando dá. */
  lockOf(def) {
    if (def.tech && !this.s.techs.has(def.tech)) return "ainda não se sabe como"; const tool = ITEMS[bestTool(this.you)]?.tool || 0;
    return def.tool && !tool ? "exige ferramenta" : def.need > tool ? `exige ferramenta de ${def.need > 1.8 ? "ferro" : "cobre"}` : null;
  }

  /* ---------- Coleta ---------- */
  open(o) {
    const { s, you, g } = this; const got = openChest(s, you, o); const list = Object.entries(got.items); list.forEach(([id, q], i) => g.floater(o.x, o.y - 30 - i * 16, `+${q} ${ITEMS[id].name.toLowerCase()}`, "#ffe9a8")); if (got.coins) g.floater(o.x, o.y - 30 - list.length * 16, `+${got.coins} moedas`, "#ffd23f");
    g.burst(o.x, o.y - 12, "#ffd23f", 16); g.sfx("quest"); g.swingT = 0.34; g.swingIcon = list[0][0]; g.toast(`Baú: ${list.map(([id, q]) => `${q} ${ITEMS[id].name.toLowerCase()}`).join(", ")}${got.coins ? ` e ${got.coins} moedas` : ""}.`); return null;
  }
  swing(o) {
    if (o.def.loot) return this.open(o);
    const { s, you, g } = this; const lock = this.lockOf(o.def);
    if (lock) return `${o.def.verb}: ${lock}.`;
    if (you.rest < 2) return "Você está exausto. Durma um pouco.";
    if (this.load() >= this.carry()) return "Você não consegue carregar mais. Guarde ou use algo.";
    const { item, prof } = o.def; const spec = GATHER[item];
    const gear = ["net", "trap", "sickle"].reduce((k, id) => (have(you.inv, id) > 0.05 && ITEMS[id].k[item]) || k, 1);
    const want = Math.max(["branch", "pebble", "mushroom", "shell"].includes(o.type) ? 1 : 0, spec.rate * productivity(s, you, prof) * SWING_HOURS * gear * seasonMult(s, spec) * petHelps(s, item));
    const got = s.world.harvest(o, want, s.t);
    put(you.inv, item, got); s.made(item, got); g.count(item, got);
    // Couro vem junto com a caça: quase um por carne.
    for (const [id, k] of Object.entries(spec.extra || {})) { const q = got * k; put(you.inv, id, q); s.made(id, q); }
    const tool = bestTool(you);
    practice(s, you, prof, SWING_HOURS * 1.5);
    if (tool && !have(you.inv, tool)) g.toast(`Quebrou: ${ITEMS[tool].name.toLowerCase()}.`);
    you.rest = Math.max(0, you.rest - SWING_REST);
    o.shake = 0.2;
    g.swingT = 0.34; g.swingIcon = bestTool(you) && o.def.tool ? bestTool(you) : item;
    g.sfx(o.def.tool ? (prof === "coletor" ? "chop" : "mine") : "pickup");
    g.floater(o.x, o.y - 30, `+${got < 1 ? got.toFixed(1) : Math.round(got * 10) / 10} ${ITEMS[item].name.toLowerCase()}`, "#ffe9a8");
    g.burst(o.x, o.y - 14, o.def.tool && prof === "coletor" ? "#8fbf5c" : ITEMS[item].food ? "#e08ab4" : "#c9c4b4", 5);
    if (o.def.once && o.amount <= 0.01) g.mapOld = true;
    return null;
  }

  eat() {
    const { you, s } = this;
    if (you.food > 93) return "Você está satisfeito.";
    if (!eat(s, you)) return "Você não tem comida. Colha frutas, pesque ou cace.";
    this.g.sfx("eat"); return null;
  }
  askEat() { return this.eat(); }
  useItem(id) {
    const { you, s } = this;
    const it = ITEMS[id];
    if (it.food) { if (you.food > 97) return "Você está satisfeito."; const q = take(you.inv, id, 1); you.food = Math.min(100, you.food + q * it.food * 53); this.g.sfx("eat"); return null; }
    if (have(you.inv, id) < 0.98) return `Falta ${it.name.toLowerCase()}.`;
    if (it.heal) { take(you.inv, id, 1); you.health = Math.min(100, you.health + it.heal); you.sick = 0; this.g.sfx("drink"); return null; }
    if (it.want) { take(you.inv, id, 1); you.wants[it.want.slot] = Math.max(s.t, you.wants[it.want.slot] || 0) + it.want.days * 24; you.joys = { ...you.joys, [it.want.slot]: it.want.joy }; this.g.sfx("craft"); return null; }
    return "Isto serve para produzir, construir ou vender.";
  }

  /* ---------- Mercado ---------- */
  deal() { return 0.012 * levelOf(this.you.xp.comerciante); }
  sell(id, n) {
    const { s, you, g } = this;
    if (!this.nearMarket()) return "Não há ninguém aqui para negociar.";
    const before = have(you.inv, id);
    const got = s.market.sell(you.inv, id, Math.min(n, before), 1 + this.deal());
    const sold = before - have(you.inv, id);
    if (sold < 0.01) return s.market.room(id) < 0.5 ? "Ninguém quer mais disso por enquanto." : "Acabou o dinheiro de quem compra.";
    you.money += got; you.earned += got; s.finance("Vendas", got); g.count("sold", got); s.deed("sold", got);
    you.xp.comerciante = (you.xp.comerciante || 0) + got / s.market.level / 22;
    g.sfx("coin"); return null;
  }
  buy(id, n) {
    const { s, you, g } = this;
    if (!this.nearMarket()) return "Não há ninguém aqui para negociar.";
    if (this.load() + n > this.carry()) return "Você não consegue carregar tudo isso.";
    const r = s.market.buy(you.inv, id, n, you.money, 1 - this.deal());
    if (r.got < 0.01) return have(s.market.stock, id) < 0.05 ? "Não há isso à venda agora." : "Dinheiro insuficiente.";
    you.money -= r.cost; s.finance("Compras", -r.cost);
    g.sfx("coin"); return null;
  }

  /* ---------- Sono ---------- */
  sleep() {
    const { s, g, you } = this;
    const h = s.hour;
    if (h > 7 && h < 18 && you.rest > 55) return "Ainda é dia e você está disposto.";
    const until = h < 6 ? 6.2 - h : h > 18 ? 30.2 - h : Math.min(8, (100 - you.rest) / 10);
    g.pass(until, () => { g.save(); g.toast(`Dia ${s.day + 1}. ${you.rest > 85 ? "Você acordou descansado." : you.rest > 55 ? "Você dormiu mais ou menos." : "Você acordou moído: faltou cama ou faltaram horas."}`); you.restRate = 0; }, null, true);
    return null;
  }

  /* ---------- Imóveis ---------- */
  sellBuilding(b) {
    const { s, you, g } = this;
    const v = b.lot ? valueOf(s, b) * 0.7 : costOf(s, b.type) * 0.6;
    const rich = s.people.filter((p) => !p.you && p.age >= 18 && p.money > v).sort((x, y) => y.money - x.money)[0];
    const pay = rich ? v : Math.min(v, s.gov.cash * 0.5);
    if (pay < v * 0.3) return "Ninguém tem dinheiro para comprar.";
    if (rich) { rich.money -= pay; b.owner = rich.id; } else { s.gov.pay(pay); b.owner = "town"; }
    if (you.home === b.id) you.home = null;
    you.money += pay + b.till; b.till = 0; s.finance("Venda de imóveis", pay);
    g.toast(`${rich ? rich.name : "A comunidade"} comprou por ${g.coins(pay)}.`); return null;
  }
  moveIn(b) { const { s, you } = this; if (you.home === b.id) return "Você já mora aqui."; if (s.vacancy(b) < 1) return b.lot ? "Não há cama livre sob um telhado." : "A casa está cheia."; you.home = b.id; const q = s.person(you.partner); if (q && s.vacancy(b) > 0) q.home = b.id; return null; }

  /* ---------- Pessoas ---------- */
  talk(p) {
    const { s, you, g } = this;
    if (p.talkedAt === s.day) return null;
    p.talkedAt = s.day; bond(s, p, you, 4 + (p.trait === "sociavel" ? 3 : 0) + levelOf(you.xp.comerciante) * 0.4); you.rep += 0.3; g.count("talks", 1);
    return null;
  }
  gift(p, id) {
    const { s, you, g } = this;
    if (have(you.inv, id) < 0.98) return "Você não tem uma unidade inteira disso.";
    take(you.inv, id, 1); put(p.inv, id, 1);
    const v = clamp(ITEMS[id].base * 0.9, 1.5, 22) * (p.food < 30 && ITEMS[id].food ? 2 : 1);
    bond(s, p, you, v); you.rep += v * 0.05; g.sfx("quest"); g.floater(p.x, p.y - 60, "♥", "#ff9db0", true); return null;
  }
  propose(p) {
    const { s, you, g } = this;
    if (you.partner || p.partner) return "Um dos dois já tem família.";
    if (p.age < 18 || you.age < 18) return "Ainda não é a hora.";
    if (kin(p, you)) return "Vocês são parentes.";
    if ((p.rel[you.id] || 0) < 65) return `${p.name} ainda não te conhece o bastante.`;
    marry(s, you, p); if (you.home != null && s.vacancy(s.building(you.home)) > 0) p.home = you.home; g.sfx("level"); return null;
  }
  /* ---------- Comunidade ---------- */
  donate(n) { const { s, you, g } = this; const q = Math.min(n, you.money); if (q < 1) return "Sem dinheiro para doar."; you.money -= q; s.gov.collect(q); you.rep += (q / s.market.level) * 0.09; s.finance("Doações", -q); g.sfx("quest"); return null; }
  bank(kind, n) {
    const { s, you } = this;
    if (!s.techs.has("banking")) return "Os bancos ainda não existem.";
    const v = s.gov; const a = you.bank;
    if (kind === "deposit") { const q = Math.min(n, you.money); you.money -= q; a.deposit += q; v.cash += q; return q ? null : "Sem dinheiro."; }
    if (kind === "withdraw") { const q = Math.min(n, a.deposit, Math.max(0, v.cash)); you.money += q; a.deposit -= q; v.cash -= q; return q ? null : "O banco não tem esse valor em caixa."; }
    if (kind === "loan") { const q = Math.min(n, v.loanLimit() - a.loan, v.cash * 0.6); if (q < 1) return "Crédito negado agora."; you.money += q; a.loan += q; v.cash -= q; return null; }
    const q = Math.min(n, you.money, a.loan); you.money -= q; a.loan -= q; v.cash += q; return q ? null : "Nada a pagar.";
  }
  caravan(place, cargo, order, purse) {
    const { s, you, g } = this;
    if (!s.trade.open) return "Descubra Caravanas primeiro.";
    if (!this.nearMarket()) return "As caravanas partem do mercado.";
    if (s.trade.caravans.filter((c) => c.owner === you.id).length >= 1 + Math.floor(levelOf(you.xp.comerciante) / 4)) return "Sua caravana ainda está na estrada.";
    const load = {};
    for (const [id, q] of Object.entries(cargo)) { const x = take(you.inv, id, q); if (x > 0) load[id] = x; }
    const money = Math.min(purse, you.money);
    if (!total(load) && money < 1) return "Leve mercadorias ou dinheiro.";
    you.money -= money;
    s.trade.send(you.id, place, load, order, money);
    g.count("caravan", 1); g.sfx("build"); return null;
  }
}
