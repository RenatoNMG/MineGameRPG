import { TILE, clamp } from "../core/util.js";
import { OBJECTS } from "../data/objects.js";
import { GATHER, RECIPES } from "../data/recipes.js";
import { ITEMS, FOODS, itemName } from "../data/items.js";
import { BUILDINGS, stationOf } from "../data/buildings.js";
import { levelOf, PROFESSIONS } from "../data/professions.js";
import { have, put, take, total } from "../sim/bag.js";
import { productivity, practice, bestTool, workAt, seasonMult, takeJob, leaveJob, skill, chooseJob } from "../sim/Labor.js";
import { eat, bond, marry, kin, ADULT } from "../sim/People.js";
import { FURNITURE } from "../data/furniture.js";
import { valueOf } from "../sim/Property.js";
import { MACHINES } from "../data/recipes.js";
import { sizeOf, housingOf } from "../data/buildings.js";
import { lotAt } from "./furnishing.js";
import { startSite, startUpgrade, deliver, checkDone, buildAt, pullFunds, finish, siteReady, unlocked, costOf } from "../sim/Growth.js";

/*
 * AÇÕES DO JOGADOR — usam as mesmas regras de produtividade, preço e obra dos NPCs.
 * Cada função devolve uma mensagem de erro (string) ou null quando deu certo.
 */
const SWING_HOURS = 0.5;
/** Energia gasta: por golpe e por hora de turno. */
const SWING_REST = 0.24;
const SHIFT_REST = 2.6;

export class Actions {
  constructor(game) { this.g = game; }
  get s() { return this.g.s; }
  get you() { return this.s.you; }

  carry() { const s = this.s; return 120 + s.buildings.filter((b) => b.done && b.type === "depot" && b.owner === this.you.id).length * 150; }
  load() { return total(this.you.inv); }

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
    for (const p of s.people) if (p !== you && !p.away && !(p.asleep && p.home != null) && p.age >= 5) offer(p.x, p.y, 40, () => ({ person: p, x: p.x, y: p.y - 56, label: `Falar com ${p.name}` }), 10);
    this.focusLot(offer);
    for (const b of s.buildings) {
      if (b.lot) continue;
      const d = BUILDINGS[b.type];
      const x0 = b.c * TILE; const x1 = (b.c + d.w) * TILE; const y0 = b.r * TILE; const y1 = (b.r + d.h) * TILE;
      const cx = clamp(you.x, x0, x1); const cy = clamp(you.y, d.flat || !b.done ? y0 : y1 - 24, y1);
      offer(cx, cy, d.flat || !b.done ? 26 : 44, () => ({ building: b, x: (x0 + x1) / 2, y: d.flat || !b.done ? y0 - 6 : y1 - 60, label: b.done ? d.name : `Obra: ${d.name}` }), 6);
    }
    for (const type of Object.keys(world.nodes)) for (const o of world.nodes[type]) {
      if (Math.abs(o.x - you.x) > 80 || Math.abs(o.y - you.y) > 80) continue;
      offer(o.x, o.y - 4, o.def.reach || 44, () => {
        const lock = o.def.tech && !s.techs.has(o.def.tech) ? "exige Metalurgia" : o.def.tool && !bestTool(you) ? "exige ferramenta" : null;
        return { node: o, x: o.x, y: o.y - (o.type === "tree" ? 70 : 34), label: lock ? `${o.def.verb}: ${lock}` : o.def.verb, locked: !!lock };
      });
    }
    const { center: c } = world;
    if (!s.city) offer((c.c + 0.5) * TILE, (c.r + 0.8) * TILE, 62, () => ({ fire: true, x: (c.c + 0.5) * TILE, y: c.r * TILE - 22, label: s.count("market") || s.count("hall") ? "Fogueira" : "Fogueira e mercado" }), 14);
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
  nearFire() { const { center: c } = this.s.world; return Math.hypot((c.c + 0.5) * TILE - this.you.x, (c.r + 0.8) * TILE - this.you.y) < 120; }
  nearMarket() {
    const { s, you } = this;
    if (s.techs.has("telecom")) return true;
    const m = s.buildings.find((b) => b.done && (b.type === "market" || b.type === "hall"));
    if (!m) return this.nearFire();
    return Math.hypot((m.c + 2) * TILE - you.x, (m.r + 3) * TILE - you.y) < 190;
  }

  /* ---------- Coleta ---------- */
  swing(o) {
    const { s, you, g } = this;
    if (o.def.tool && !bestTool(you)) return "Você precisa de uma ferramenta.";
    if (you.rest < 2) return "Você está exausto. Durma um pouco.";
    if (this.load() >= this.carry()) return "Você não consegue carregar mais. Venda ou guarde algo.";
    const { item, prof } = o.def;
    const spec = GATHER[item] || { rate: { copper: 0.75, iron: 0.75, coal: 1.1, crystal: 0.2 }[item] };
    const power = productivity(s, you, prof) * SWING_HOURS;
    const want = Math.max(["branch", "pebble"].includes(o.type) ? 1 : 0, spec.rate * power * seasonMult(s, spec));
    const got = s.world.harvest(o, want, s.t);
    put(you.inv, item, got); s.made(item, got); g.count(item, got);
    if (o.def.extra) { const q = got * GATHER.meat.extra.hide; put(you.inv, o.def.extra, q); s.made(o.def.extra, q); }
    const tool = bestTool(you);
    practice(s, you, prof, SWING_HOURS * 1.5);
    if (tool && !have(you.inv, tool)) g.toast(`Quebrou: ${ITEMS[tool].name.toLowerCase()}.`);
    you.rest = Math.max(0, you.rest - SWING_REST);
    o.shake = 0.2;
    g.swingT = 0.34; g.swingIcon = bestTool(you) && o.def.tool ? bestTool(you) : item;
    g.sfx(o.def.tool ? (prof === "coletor" ? "chop" : "mine") : "pickup");
    g.floater(o.x, o.y - 30, `+${got < 1 ? got.toFixed(1) : Math.round(got * 10) / 10} ${ITEMS[item].name.toLowerCase()}`, "#ffe9a8");
    g.burst(o.x, o.y - 14, o.type === "tree" ? "#8fbf5c" : ITEMS[item].food ? "#e08ab4" : "#c9c4b4", 5);
    return null;
  }

  eat() {
    const { you, s } = this;
    if (you.food > 93) return "Você está satisfeito.";
    if (!eat(s, you)) return "Você não tem comida. Colha frutas ou compre no mercado.";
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
    if (!this.nearMarket()) return "Vá até o mercado para negociar.";
    const before = have(you.inv, id);
    const got = s.market.sell(you.inv, id, Math.min(n, before), 1 + this.deal());
    const sold = before - have(you.inv, id);
    if (sold < 0.01) return s.market.room(id) < 0.5 ? "O mercado está abarrotado disso." : "O mercado está sem caixa agora.";
    you.money += got; you.earned += got; s.finance("Vendas", got); g.count("sold", got);
    you.xp.comerciante = (you.xp.comerciante || 0) + got / s.market.level / 22;
    g.sfx("coin"); return null;
  }
  buy(id, n) {
    const { s, you, g } = this;
    if (!this.nearMarket()) return "Vá até o mercado para negociar.";
    if (this.load() + n > this.carry()) return "Você não consegue carregar tudo isso.";
    const r = s.market.buy(you.inv, id, n, you.money, 1 - this.deal());
    if (r.got < 0.01) return have(s.market.stock, id) < 0.05 ? "O mercado não tem isso agora." : "Dinheiro insuficiente.";
    you.money -= r.cost; s.finance("Compras", -r.cost);
    g.sfx("coin"); return null;
  }

  /* ---------- Fabricação ---------- */
  stations() { const set = new Set(["hand"]); if (this.nearFire()) set.add("fire"); const { s, you } = this; const here = lotAt(s, you.x, you.y); if (here) for (const o of here.furn || []) if (Math.hypot((o.c + 0.5) * TILE - you.x, (o.r + 0.5) * TILE - you.y) < 90) { const f = FURNITURE[o.type]; set.add("m:" + o.type); if (f.cook) set.add("fire"); if (f.cook > 1) set.add("m:range"); } for (const b of s.buildings) { if (!b.done || b.lot) continue; const d = BUILDINGS[b.type]; if (Math.hypot((b.c + d.w / 2) * TILE - you.x, (b.r + d.h) * TILE - you.y) < 130) set.add(stationOf(b.type)); } return set; }
  craftBlock(r, n = 1) {
    const { s, you } = this;
    if (!s.knows(r)) return "Conhecimento ainda não descoberto.";
    if (r.level && levelOf(you.xp[r.prof]) < r.level) return `Exige ${PROFESSIONS[r.prof].name.toLowerCase()} nível ${r.level}.`;
    const at = this.stations(); const tools = MACHINES[r.id] || [];
    if (!tools.some((x) => at.has("m:" + x)) && (s.city || !r.at.some((x) => at.has(x))) && !(r.at.includes("fire") && at.has("fire")) && !r.at.includes("hand")) return s.city ? `Precisa de: ${tools.map((x) => FURNITURE[x].name.toLowerCase()).join(" ou ")}.` : `Faça isto em: ${r.at.map((x) => (x === "fire" ? "Fogueira" : BUILDINGS[x]?.name || x)).join(" ou ")}.`;
    for (const [id, q] of Object.entries(r.in)) if (have(you.inv, id) < q * n - 0.01) return `Falta ${itemName(id).toLowerCase()}.`;
    if (you.rest < 6) return "Você está cansado demais.";
    return null;
  }
  craft(r, n = 1) {
    const { s, you, g } = this;
    const no = this.craftBlock(r, n);
    if (no) return no;
    const hours = (r.h * n) / productivity(s, you, r.prof) / 1.6 * (r.at.includes("fire") && this.stations().has("m:micro") ? 0.5 : 1);
    if (hours > 10) return "Isso levaria o dia todo. Faça menos por vez.";
    for (const [id, q] of Object.entries(r.in)) take(you.inv, id, q * n);
    const k = seasonMult(s, r);
    g.pass(hours, () => {
      for (const [id, q] of Object.entries(r.out)) { put(you.inv, id, q * n * k); s.made(id, q * n * k); g.count("craft_" + id, n); }
      you.rest = Math.max(0, you.rest - SHIFT_REST * hours);
      practice(s, you, r.prof, r.h * n * 1.3);
      // Usar a oficina dos outros tem custo.
      const b = s.buildings.find((x) => x.done && !x.lot && r.at.includes(stationOf(x.type)) && x.owner !== you.id);
      if (!r.at.includes("hand") && !r.at.includes("fire") && b && !s.buildings.some((x) => x.done && x.owner === you.id && r.at.includes(stationOf(x.type)))) {
        const fee = Math.min(you.money, Object.entries(r.out).reduce((v, [id, q]) => v + q * n * s.market.price(id), 0) * 0.08);
        you.money -= fee; b.till += fee; s.finance("Uso de oficinas", -fee);
      }
      g.sfx("craft"); g.toast(`Pronto: ${Object.entries(r.out).map(([id, q]) => `${Math.round(q * n * k * 10) / 10} ${itemName(id).toLowerCase()}`).join(", ")}.`);
    });
    return null;
  }

  /* ---------- Turnos de trabalho, estudo e sono ---------- */
  shift(b, hours) {
    const { s, you, g } = this;
    if (you.rest < 15) return "Descanse antes de trabalhar.";
    if (you.food < 12) return "Coma algo antes de trabalhar.";
    const d = BUILDINGS[b.type];
    if (b.need && !siteReady(b)) return "Faltam materiais nesta obra.";
    if (!b.need && !d.public && !b.recipe) return "Este lugar está parado: nada aqui dá lucro hoje.";
    const money = you.money;
    const before = { ...you.xp };
    you.owed = 0;
    g.pass(hours, () => {
      if (!b.need || b.done) this.payShift(b);
      g.count("shift", 1); you.rep += 0.4;
      const p = Object.keys(you.xp).find((k) => (you.xp[k] || 0) > (before[k] || 0) + 0.2);
      const gain = you.money - money;
      g.toast(you.idle ? "Faltou material para trabalhar o turno todo." : `Turno concluído${gain > 0.5 ? `: ${g.coins(gain)}` : ""}${p ? `, experiência em ${PROFESSIONS[p].name.toLowerCase()}` : ""}.`);
    }, (h) => { you.rest = Math.max(0, you.rest - SHIFT_REST * h); if (you.rest < 6 || you.food < 5) return false; if (b.need) buildAt(s, you, b, h); else if (b.done) workAt(s, you, b, h); return true; });
    return null;
  }
  payShift(b) {
    const { s, you } = this;
    if (you.owed <= 0) return;
    let q;
    if (BUILDINGS[b.type].public) q = s.gov.pay(you.owed);
    else { const o = s.person(b.owner); if (b.till < you.owed) { if (o) { const x = Math.min(you.owed - b.till, o.money * 0.5); o.money -= x; b.till += x; } else pullFunds(s, b, you.owed - b.till); } q = Math.min(b.till, you.owed); b.till -= q; }
    you.money += q; you.earned += q; s.finance("Salário", q); you.owed = 0;
  }
  study(hours = 2) {
    const { s, you, g } = this;
    if (you.rest < 12) return "Cansado demais para estudar.";
    g.pass(hours, () => { const q = hours * 1.6 * skill(you, "administrador") * (s.count("school") ? 1.6 : 1); s.study(q, you); practice(s, you, "administrador", hours * 1.4); g.toast(`Você partilhou descobertas: +${q.toFixed(1)} de conhecimento para todos.`); });
    return null;
  }
  sleep() {
    const { s, g, you } = this;
    if (!you.restRate) { const b = s.building(you.home); you.restRate = s.city ? 6 : b && !b.lot ? 14 : 10; }
    const h = s.hour;
    if (h > 7 && h < 18 && you.rest > 55) return "Ainda é dia e você está disposto.";
    const until = h < 6 ? 6.2 - h : h > 18 ? 30.2 - h : Math.min(8, (100 - you.rest) / 10);
    g.pass(until, () => { g.save(); g.toast(`Dia ${s.day + 1}. ${you.rest > 85 ? "Você acordou descansado." : you.rest > 55 ? "Você dormiu mais ou menos." : "Você acordou moído: faltou cama ou faltaram horas."}`); you.restRate = 0; }, null, true);
    return null;
  }

  /* ---------- Construção ---------- */
  place(type, c, r) {
    const { s, you, g } = this;
    if (!unlocked(s, type)) return "Conhecimento ainda não descoberto.";
    const d = BUILDINGS[type];
    if (d.public && !s.gov.youRule) return "Obras públicas são decisão de quem governa.";
    if (!s.world.canPlace(type, c, r)) return d.near ? "A mina precisa ficar junto à serra, ao norte." : "Não cabe aqui.";
    if (d.lot) {
      const fee = d.coin * s.market.level; if (you.money < fee) return `Cercar o terreno custa ${g.coins(fee)}.`;
      you.money -= fee; s.gov.collect(fee); s.finance("Terrenos", -fee); const b = startSite(s, type, c, r, you.id); b.land = d.coin; s.world.st.rebuild(b); finish(s, b); g.sfx("build"); g.ui.building(b); return null;
    }
    const b = startSite(s, type, c, r, d.public ? "town" : you.id);
    g.renderer.refreshMinimap(s); g.sfx("build");
    if (d.public) s.log(`Por sua ordem, começou a obra: ${d.name}.`, "gov");
    this.give(b);
    return null;
  }
  /** Entrega o que tiver na mochila. Em obra alheia, recebe o preço de mercado. */
  give(b) {
    const { s, you, g } = this;
    let n = 0; let paid = 0;
    for (const [id, q] of Object.entries(b.need || {})) {
      const x = take(you.inv, id, q);
      if (x <= 0) continue;
      n += x; deliver(b, id, x);
      if (b.owner !== you.id) { const v = x * s.market.price(id); if (b.till < v) pullFunds(s, b, v); const pay = Math.min(v, b.till); b.till -= pay; you.money += pay; paid += pay; you.rep += x * 0.05; }
    }
    if (paid) s.finance("Vendas", paid);
    checkDone(s, b);
    if (n) g.sfx("build");
    return n ? null : "Você não tem os materiais que faltam.";
  }
  upgrade(b) { const next = Object.keys(BUILDINGS).find((t) => BUILDINGS[t].from === b.type); if (!next || !unlocked(this.s, next)) return "Ainda não há como melhorar."; startUpgrade(this.s, b, next); this.give(b); return null; }
  nextOf(b) { return Object.keys(BUILDINGS).find((t) => BUILDINGS[t].from === b.type); }
  invest(b, n) {
    const { s, you } = this;
    const q = n > 0 ? Math.min(n, you.money) : -Math.min(-n, Math.max(0, b.till));
    you.money -= q; b.till += q;
    b.capital = Math.max(0, Math.min(b.till, (b.capital || 0) + q)); b.base = (b.base || 0) + q;
    s.finance("Capital nas empresas", -q);
    return q ? null : "Sem dinheiro para isso.";
  }
  store(b, id, n) { if (n > 0) put(b.stock, id, take(this.you.inv, id, n)); else put(this.you.inv, id, take(b.stock, id, Math.min(-n, this.carry() - this.load()))); }
  stockUp(b) {
    const { s, you } = this;
    const r = RECIPES.find((x) => x.id === b.recipe);
    if (!r) return "Escolha o que produzir.";
    let spent = 0;
    for (const [id, q] of Object.entries(r.in)) { const need = (q * 10) / r.h - have(b.stock, id); if (need > 0) { const x = s.market.buy(b.stock, id, need, you.money); you.money -= x.cost; spent += x.cost; } }
    if (!spent) return Object.keys(r.in).length ? "Já há insumos, ou o mercado não os tem." : "Esta produção não precisa de insumos.";
    s.finance("Compras", -spent); return null;
  }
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
  demolish(b) { const { s } = this; for (const p of s.people) { if (p.home === b.id) p.home = null; if (p.job?.b === b.id) { p.job = null; p.decideAt = 0; } } this.you.money += b.till; s.world.unplace(b); s.buildings.splice(s.buildings.indexOf(b), 1); s.countCache = null; s.paths.clear(); this.g.renderer.refreshMinimap(s); return null; }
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
  hire(p) {
    const { s, you } = this;
    const b = s.buildings.find((x) => x.done && x.owner === you.id && BUILDINGS[x.type].jobs > x.workers.length && x.recipe);
    if (!b) return "Você não tem vaga aberta.";
    if (p.age < ADULT) return "É jovem demais.";
    const now = p.income / 9; const offer = b.wage * productivity(s, p, BUILDINGS[b.type].prof) * (1 + (p.rel[you.id] || 0) / 160);
    if (p.job?.b === b.id) return "Já trabalha para você.";
    if (offer < now * 0.9) return `${p.name} ganha mais onde está. Aumente o salário ou a amizade.`;
    takeJob(s, p, { b: b.id, prof: RECIPES.find((r) => r.id === b.recipe)?.prof || BUILDINGS[b.type].prof }); p.decideAt = s.t + 72; p.node = null;
    this.g.toast(`${p.name} vai trabalhar em: ${BUILDINGS[b.type].name}.`); return null;
  }
  dismiss(b, p) { leaveJob(this.s, p); p.decideAt = 0; p.unhappy = 1; bond(this.s, p, this.you, -6); chooseJob(this.s, p); return null; }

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
  setGoal(id) { const { s } = this; if (!s.gov.youRule && this.you.rep < 20) return "O conselho ainda não te ouve. Alcance 20 de prestígio."; s.goal = id; return null; }
}
export { OBJECTS, FOODS };
