import { ITEMS } from "../../data/items.js";
import { BUILDINGS } from "../../data/buildings.js";
import { discoveryById } from "../../data/discoveries.js";
import { TRAITS } from "../../data/people.js";
import { clanDef, STAGES } from "../../data/clans.js";
import { stageOf, membersOf, worksOf, foodOf, clanOf, bondOf, teachable, learnable, homeName } from "../../frontier/clans.js";
import { bagsNear, haveIn } from "../../frontier/stores.js";
import { near as nearIdeas } from "../../frontier/discover.js";
import { burning } from "../../frontier/fire.js";
import { atClan, adoptBlock } from "../../play/folkActions.js";
import { icon, face, btn, meter, stat, num, qty, esc } from "../html.js";
import { where } from "./work.js";

/* POVOS — quem mais vive neste mundo, em que tempo estão, o que oferecem e do que precisam. */
const fbtn = (label, f, d, o) => btn(label, "folk", { f, ...d }, o);
const mood = (v) => (v >= 80 ? "irmãos" : v >= 50 ? "aliados" : v >= 20 ? "amigos" : v >= 5 ? "conhecidos" : "desconfiados");
const dot = (c) => `<i class="clan-dot" style="background:${clanDef[c.id].color}"></i>`;
const lower = (id) => ITEMS[id].name.toLowerCase();

function deals(g, c) {
  const { s } = g; const here = atClan(g, c); const bags = bagsNear(s, s.you); const q = c.ask; const has = (id) => qty(haveIn(bags, id)); const teach = teachable(s, c); const learn = learnable(s, c); const why = here ? "" : "Vá até eles ou fale com alguém deste povo.";
  return `${q && !q.done ? `<h4>Pedem ajuda</h4><div class="deal ask"><span>${icon(q.id)}<b>${q.n}</b> ${lower(q.id)}<small>você tem ${has(q.id)}</small></span><i>→</i><span>${icon(q.gift)}<b>${q.q}</b> ${lower(q.gift)}<small>e muita amizade</small></span>${fbtn("Entregar", "help", { c: c.id }, { off: !here || haveIn(bags, q.id) < q.n - 0.01, why: why || `Faltam ${lower(q.id)}.`, cls: "primary" })}</div>` : ""}
    <h4>Trocas de hoje</h4>${c.offers.map((o, i) => `<div class="deal${o.done ? " done" : ""}"><span>${icon(o.want)}<b>${o.m}</b> ${lower(o.want)}<small>você tem ${has(o.want)}</small></span><i>→</i><span>${icon(o.give)}<b>${o.n}</b> ${lower(o.give)}</span>${o.done ? "<em>feito</em>" : fbtn("Trocar", "swap", { c: c.id, i }, { off: !here || haveIn(bags, o.want) < o.m - 0.01, why: why || `Faltam ${lower(o.want)}.` })}</div>`).join("")}
    ${learn.length ? `<h4>Podem ensinar a você</h4><p class="hint">${c.friend < 20 ? `Só ensinam a amigos: falta amizade (${Math.floor(c.friend)} de 20).` : "Uma lição a cada dois dias. Com amizade 70, você já sai sabendo."}</p><div class="row">${learn.map((d) => fbtn(d.name, "learn", { c: c.id, id: d.id }, { off: !here || c.friend < 20 || s.t < (c.lesson || 0), why: why || (c.friend < 20 ? "Falta amizade." : "Volte em dois dias.") })).join("")}</div>` : ""}
    ${teach.length ? `<h4>Você pode ensinar</h4><div class="row">${teach.map((d) => fbtn(d.name, "teach", { c: c.id, id: d.id }, { off: !here || c.taughtAt === s.day, why: why || "Uma lição por dia." })).join("")}</div>` : ""}`;
}
export function clanCard(g, c) {
  const { s } = g; const list = membersOf(s, c); const st = stageOf(c); const works = {}; for (const b of worksOf(s, c)) if (b.done && !["campfire", "pole"].includes(b.type)) works[b.type] = (works[b.type] || 0) + 1; const site = worksOf(s, c).find((b) => !b.done);
  return { title: c.name, sub: `${STAGES[st][0]} · ${list.length} pessoas · ${mood(c.friend)}`, face: "", html: `<p class="speech">“${esc(clanDef[c.id].word)}”</p><dl class="facts"><dt>Amizade</dt><dd>${meter(c.friend / 100, "love")} ${Math.floor(c.friend)}</dd><dt>Sabem</dt><dd>${c.techs.length} coisas${c.techs.length ? `; por último, ${discoveryById[c.techs[c.techs.length - 1]].name.toLowerCase()}` : ""}</dd><dt>Comida</dt><dd>${num(foodOf(c) / Math.max(1, list.length * 0.85), 1)} dias guardados</dd><dt>Aldeia</dt><dd>${Object.entries(works).map(([t, n]) => `${n > 1 ? `${n}× ` : ""}${BUILDINGS[t].name.toLowerCase()}`).join(", ") || "só o fogo e o céu"}${site ? `. Erguendo: ${BUILDINGS[site.type].name.toLowerCase()}` : ""}</dd></dl>${deals(g, c)}
    ${c.log.length ? `<h4>O que se conta</h4><ol class="log">${c.log.slice(-8).reverse().map(([d, t]) => `<li><time>Dia ${d + 1}</time>${esc(t)}</li>`).join("")}</ol>` : ""}` };
}
const TIPS = [
  [(s) => !s.deeds["made:wood"], "Pegue os galhos e as pedras soltas do chão. É só chegar perto e estender a mão. Quase tudo começa com isso."],
  [(s) => !s.techs.has("knapping") || !s.techs.has("fire"), "Quando uma ideia aparecer, abra as Descobertas e experimente. Pedra lascada e fogo: nessa ordem eu sobrevivi quarenta invernos."],
  [(s) => !s.fires.some(burning), "Acenda uma fogueira antes de escurecer. Fique perto dela. O frio da noite não perdoa ninguém."],
  [(s) => !s.techs.has("shelter"), "Galho, fibra e paciência: um abrigo. Quem tem uma cama sobrando nunca fica só por muito tempo."],
  [(s) => (s.deeds.chests || 0) < 2, "Há baús velhos escondidos no mato, do povo que viveu aqui antes. Se você fizer amizade com um cachorro, ele fareja."],
  [(s) => (s.deeds.clans || 0) < 2, "Há outros povos: um no bosque a oeste, um rio abaixo, um na selva do sul, um na savana a leste. Leve presentes. Colar de conchas abre qualquer porta."],
  [() => true, "O mundo está crescendo, com você ou sem você. Prefiro com você."]
];
function speech(g, p, c) {
  const { s } = g; if (p.guide) return TIPS.find(([f]) => f(s))[1]; if (p.age < 14) return ["Você é de Eldor? É verdade que lá tem um fogo que nunca apaga?", "Aposto corrida até o rio!", "Minha avó diz que caiu uma estrela perto daqui."][p.id % 3];
  if (!c) { const idea = nearIdeas(s, 1)[0]?.d; return [idea && `Já vi gente fazendo ${idea.name.toLowerCase()}. ${idea.desc}`, "Durmo onde a noite me encontra. Mas às vezes penso em parar.", "Atravessei a savana. Lá as árvores guardam água na barriga.", "Ao sul há uma selva com um templo. Eu não entrei."].filter(Boolean)[(p.id + s.day) % 4] || "Durmo onde a noite me encontra."; }
  if (p.food < 25) return "A caça sumiu. Estamos comendo pouco."; if (p.todo?.k === "build") return "Mais uma parede e acabo. Quer ver por dentro depois?"; if (p.todo?.k === "visit") return "Estou na estrada, levando mercadoria. Quem anda aprende."; if (c.trying) return `Estamos tentando algo novo: ${discoveryById[c.trying].name.toLowerCase()}. Já erramos duas vezes.`;
  if (c.ask && !c.ask.done && s.day % 2) return `Precisamos de ${ITEMS[c.ask.id].name.toLowerCase()}. Se conseguir ${c.ask.n}, não vamos esquecer.`; return [clanDef[c.id].word, stageOf(c) > 2 ? "Meu avô acendia fogo com dois gravetos. Eu aperto um botão." : "Todo dia aprendemos uma coisa. Ontem foi a não comer aquele cogumelo.", c.friend > 50 ? "Você já é de casa. Coma alguma coisa." : "Você vem de longe? Tem cara de quem vem."][(p.id + s.day) % 3];
}
export function folkCard(g, p) {
  const { s } = g; if (!s.folk.includes(p)) return null; const { you } = s; const c = clanOf(s, p); const near = Math.hypot(p.x - you.x, p.y - you.y) < 140; const v = bondOf(s, p); const mate = s.person(p.partner); const kids = s.folk.filter((k) => k.parents.includes(p.id)); const no = adoptBlock(g, p); const gifts = Object.keys(you.inv).filter((id) => you.inv[id] >= 0.98 && !ITEMS[id].tool).sort((a, b) => ITEMS[b].base - ITEMS[a].base).slice(0, 8);
  const doing = { gather: "colhendo", carry: "voltando com a carga", build: "erguendo uma obra", work: "no trabalho", try: "experimentando", visit: "em viagem", rest: "descansando", stroll: "andando", play: "brincando" }[p.todo?.k] || "parado";
  return { title: `${p.name} ${p.family}`, sub: `${Math.floor(p.age)} anos · ${p.guide ? "conhece o vale como ninguém" : TRAITS[p.trait].name.toLowerCase()}`, face: face(p, c ? stageOf(c) + 1 : 1), html: `${near ? `<p class="speech">“${esc(speech(g, p, c))}”</p>` : '<p class="hint">Chegue perto para conversar.</p>'}
    <dl class="facts"><dt>${c ? "Povo" : "Vive"}</dt><dd>${c ? `${dot(c)}${esc(c.name)}, ${STAGES[stageOf(c)][0].toLowerCase()}` : "sem pouso, pelo mundo"}</dd><dt>Agora</dt><dd>${doing}</dd>${c ? `<dt>Dorme</dt><dd>${homeName(s, p)}</dd>` : ""}${mate || kids.length ? `<dt>Família</dt><dd>${mate ? esc(mate.name) : ""}${kids.length ? ` ${kids.length} ${kids.length > 1 ? "filhos" : "filho"}` : ""}</dd>` : ""}<dt>Amizade</dt><dd>${meter(v / 100, "love")} ${Math.floor(v)}</dd></dl>
    ${near && gifts.length ? `<h4>Dar um presente</h4><div class="row">${gifts.map((id) => `<button class="slot small" data-do="folk" data-f="gift" data-id="${id}" data-p="${p.id}" title="${ITEMS[id].name}" aria-label="Dar ${ITEMS[id].name}">${icon(id)}</button>`).join("")}</div>` : ""}
    ${near && p.age >= 14 ? `<div class="row">${fbtn("Venha viver comigo", "join", { p: p.id }, { off: !!no, why: no || "", cls: no ? "" : "primary" })}${no ? `<span class="hint">${no}</span>` : ""}</div>` : ""}${c && near ? deals(g, c) : ""}` };
}
export function clans(g) {
  const { s } = g; const met = s.clans.filter((c) => c.met); const rest = s.clans.length - met.length; const spot = (c) => ({ type: "campfire", c: c.c, r: c.r, w: 1, h: 1 });
  return `<div class="stats">${stat("Povos conhecidos", `${met.length} de ${s.clans.length}`)}${stat("Gente fora de Eldor", s.folk.length)}${stat("Mais adiantados", met.length ? STAGES[Math.max(...met.map(stageOf))][0] : "–")}</div>${met.map((c) => { const n = membersOf(s, c).length; const st = stageOf(c); return `<article class="line clan"><div><b>${dot(c)}${esc(c.name)}</b> <small>${mood(c.friend)}</small><p>${STAGES[st][0]}, ${n} pessoas, ${c.techs.length} ${c.techs.length === 1 ? "saber" : "saberes"}. <span class="hint">${where(g, spot(c))}</span></p><small>Amizade ${meter(c.friend / 100, "love")} Rumo a ${st < 5 ? STAGES[st + 1][0].toLowerCase() : "além"} ${meter(c.techs.length / 88)}</small>${c.ask && !c.ask.done ? `<p class="hint">Pedem ${c.ask.n} de ${lower(c.ask.id)}.</p>` : ""}</div>${btn("Ver", "clan", { id: c.id })}</article>`; }).join("")}${rest ? `<p class="hint">Há fumaça no horizonte: ${rest} ${rest > 1 ? "povos ainda não conhecem" : "povo ainda não conhece"} você.</p>` : ""}`;
}
