import { ITEMS } from "../data/items.js";
import { clanDef } from "../data/clans.js";
import { discoveryById } from "../data/discoveries.js";
import { TILE, clamp } from "../core/util.js";
import { have, put, take } from "../sim/bag.js";
import { learn } from "../frontier/discover.js";
import { bagsNear, haveIn, takeFrom } from "../frontier/stores.js";
import { joinTeam } from "../frontier/settle.js";
import { feedPet } from "../frontier/wonders.js";
import { talkTo, befriend, bondOf, adopt, learnAs, teachable, learnable, clanOf, membersOf } from "../frontier/clans.js";

/* CONVERSA COM OS OUTROS POVOS — presentes, trocas, pedidos, lições e convites. Texto de volta é recusa; null deu certo. */
const near = (g, p) => Math.hypot(p.x - g.s.you.x, p.y - g.s.you.y) < 140;
/** Há alguém deste povo ao alcance da voz (ou você está na aldeia)? */
export const atClan = (g, c) => Math.hypot((c.c + 0.5) * TILE - g.s.you.x, (c.r + 0.5) * TILE - g.s.you.y) < 460 || membersOf(g.s, c).some((p) => near(g, p));
export function greet(g, p) {
  const { s } = g; const first = !p.talkedAt && p.talkedAt !== 0; talkTo(s, p); if (first) g.count("folks", 1);
  if (p.guide && !p.gave) { p.gave = 1; s.deed("elder", 1); put(s.you.inv, "meal", 2); put(s.you.inv, "torch", 1); s.deed("made:meal", 2); g.sfx("quest"); g.floater(p.x, p.y - 60, "+2 refeições, +1 tocha", "#ffe9a8"); return "gift"; } return first ? "first" : null;
}
/** Dar comida ao cachorro ou fazer festa nele. */
export function pet(g) {
  const { s } = g; const q = s.pet; const e = feedPet(s, s.you); if (e.error) return e.error; if (e.pat) { g.floater(q.x, q.y - 26, "♥", "#ff9db0"); g.sfx("pickup"); return null; }
  g.floater(q.x, q.y - 26, e.tame ? "♥♥♥" : "♥", "#ff9db0", true); g.sfx(e.tame ? "level" : "eat"); if (e.tame) g.ui.message(`${q.name} agora é seu amigo`, "Ele vai seguir você por toda parte. Quando disparar para um lado e latir, vá atrás: farejou um baú, uma ruína ou uma pedra do céu. Com ele por perto, a caça também rende mais."); else g.toast("Ele comeu e ainda olha para você. Mais um pouco."); return null;
}
/** Por que esta pessoa não viria morar com você. */
export function adoptBlock(g, p) {
  const { s, act } = g; if (p.age < 14) return "Ainda é criança."; const c = clanOf(s, p); const need = c ? 50 : p.guide ? 45 : 18; const v = bondOf(s, p); if (v < need) return `Falta amizade: ${Math.floor(v)} de ${need}.`; if (c && membersOf(s, c).filter((q) => q.age >= 14).length < 4) return `Faria falta demais: são poucos em ${c.name}.`; return act.inviteBlock(p);
}
export const FOLK = {
  gift(g, d) {
    const { s } = g; const { you } = s; const p = s.person(+d.p); if (!p || !near(g, p)) return "Chegue mais perto."; if (have(you.inv, d.id) < 0.98) return "Você não tem uma unidade inteira disso."; take(you.inv, d.id, 1); const c = clanOf(s, p); put(c ? c.stock : p.inv, d.id, 1);
    const loved = c && clanDef[c.id].wants.includes(d.id); const v = d.id === "necklace" ? 12 : clamp(ITEMS[d.id].base * 0.35, 0.5, 6) * (loved ? 1.6 : 1); befriend(s, p, v); g.count("gifts", 1); g.sfx("quest"); g.floater(p.x, p.y - 60, loved ? "♥♥" : "♥", "#ff9db0", true); return null;
  },
  swap(g, d) {
    const { s } = g; const { you } = s; const c = s.clans.find((x) => x.id === d.c); const o = c?.offers[+d.i]; if (!o || o.done) return "Esta oferta já se foi."; if (!atClan(g, c)) return "Fale com alguém deste povo para trocar."; const bags = bagsNear(s, you); if (haveIn(bags, o.want) < o.m - 0.01) return `Faltam ${ITEMS[o.want].name.toLowerCase()}.`;
    if (g.act.load() + o.n - o.m > g.act.carry() && ITEMS[o.give].cat !== "equip") return "Você não consegue carregar tudo isso."; takeFrom(bags, o.want, o.m); put(c.stock, o.want, o.m); put(you.inv, o.give, o.n); s.deed("made:" + o.give, o.n); s.deed("swapped", 1); o.done = true; c.friend = clamp(c.friend + 2, 0, 100); you.xp.comerciante = (you.xp.comerciante || 0) + 3; g.count("swaps", 1); g.sfx("coin"); return null;
  },
  help(g, d) {
    const { s } = g; const { you } = s; const c = s.clans.find((x) => x.id === d.c); const q = c?.ask; if (!q || q.done) return "Eles não precisam disso agora."; if (!atClan(g, c)) return "Leve até alguém deste povo."; const bags = bagsNear(s, you); if (haveIn(bags, q.id) < q.n - 0.01) return `Faltam ${ITEMS[q.id].name.toLowerCase()}.`;
    takeFrom(bags, q.id, q.n); put(c.stock, q.id, q.n); put(you.inv, q.gift, q.q); s.deed("made:" + q.gift, q.q); q.done = true; c.friend = clamp(c.friend + 13, 0, 100); you.rep += 2; g.count("helped", 1); g.sfx("level"); g.toast(`${c.name} agradece: ${q.q} de ${ITEMS[q.gift].name.toLowerCase()}.`); return null;
  },
  teach(g, d) {
    const { s } = g; const c = s.clans.find((x) => x.id === d.c); const t = discoveryById[d.id]; if (!c || !teachable(s, c).includes(t)) return "Eles ainda não entenderiam isso."; if (!atClan(g, c)) return "Ensine de perto."; if (c.taughtAt === s.day) return "Uma lição por dia já é muito."; c.taughtAt = s.day; learnAs(s, c, t, null, "com você"); c.friend = clamp(c.friend + 9, 0, 100); s.deed("taught", 1); g.count("taught", 1); g.sfx("level"); return null;
  },
  learn(g, d) {
    const { s } = g; const c = s.clans.find((x) => x.id === d.c); const t = discoveryById[d.id]; if (!c || !learnable(s, c).includes(t)) return "Isto eles não têm como explicar agora."; if (!atClan(g, c)) return "Peça a alguém deste povo."; if (c.friend < 20) return `Ainda não confiam em você: amizade ${Math.floor(c.friend)} de 20.`; if (s.t < (c.lesson || 0)) return "Eles já ensinaram algo há pouco. Volte em dois dias.";
    c.lesson = s.t + 48; if (t.sure || c.friend >= 70) { learn(s, t, s.you); g.ui.closePanels(); g.ui.found(t); } else { s.taught[t.id] = 1; g.toast(`${c.name} mostrou como se faz: ${t.name}. Agora experimente.`); } g.sfx("quest"); return null;
  },
  join(g, d) { const { s } = g; const p = s.person(+d.p); if (!p || !near(g, p)) return "Chegue mais perto."; const e = adoptBlock(g, p); if (e) return e; adopt(s, p); joinTeam(s, p, s.you); p.rel[s.you.id] = 45; s.you.rel[p.id] = 45; s.log(`${p.name} veio viver e trabalhar com ${s.you.name}.`, "people"); g.count("hired", 1); g.sfx("level"); g.ui.closePanels(); g.ui.person(p); return null; }
};
