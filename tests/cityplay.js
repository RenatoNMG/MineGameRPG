import { doorOf } from "../src/sim/Agents.js";
import { shut } from "../src/city/Books.js";
import { clerks } from "../src/city/Shops.js";
import { recipeById } from "../src/data/recipes.js";

/* ROTEIRO DA CIDADE — percorre o jogo como um jogador faria e devolve o que deu errado (lista vazia = tudo certo). */
export function audit(g) {
  const bad = []; const look = (html, name) => { const m = html.match(/.{0,50}(undefined|NaN|\[object).{0,30}/); if (m) bad.push(`${name}: ${m[0]}`); }; const run = (name, f) => { try { f(); } catch (e) { bad.push(`${name}: ${e.stack.slice(0, 260)}`); } };
  const { root } = g.ui; const page = root.querySelector("#page");
  for (const b of root.querySelectorAll("#toolbar button")) run(b.dataset.open, () => { g.ui.closePanels(); g.ui.open(b.dataset.open); if (page.innerText.length < 80) bad.push(`${b.dataset.open}: vazio`); look(page.innerHTML, b.dataset.open); if (page.scrollWidth > page.clientWidth + 1) bad.push(`${b.dataset.open}: transborda`); });
  g.ui.closePanels();
  for (const b of g.s.buildings) run(`lugar ${b.id}`, () => { g.ui.building(b); look(root.querySelector("#dialog").innerHTML, `lugar ${b.id}`); for (const o of (b.furn || []).slice(0, 12)) { g.ui.furniture(o); look(root.querySelector("#dialog").innerHTML, o.type); } });
  for (const p of g.s.people) run("pessoa", () => { g.ui.person(p, false); look(root.querySelector("#dialog").innerHTML, p.name); });
  g.ui.closePanels(); return [...new Set(bad)].slice(0, 15);
}
export function helper(g) {
  const { ui } = g; ui.fade = (work) => { work(); ui.render(); }; const s = () => g.s; const you = () => g.s.you;
  const at = (b) => { const [x, y] = doorOf(b); Object.assign(you(), g.s.world.freeSpot(x, y + 6)); };
  const wait = (hour) => { const h = (hour - s().hour + 24) % 24; for (let left = h; left > 0; left -= 1) { s().advance(Math.min(1, left)); you().food = Math.max(you().food, 60); you().rest = Math.max(you().rest, 60); you().hyg = Math.max(you().hyg, 60); } };
  const eq = (name, r) => (r == null ? null : `${name}: ${r}`);
  return { at, wait, eq, you, s, pub: (k) => s().buildings.find((b) => b.pub === k) };
}
/** Do banco da praça à fábrica. `money` encurta a poupança de meses. */
export function play(g) {
  const out = []; const h = helper(g); const { s, you, at, wait } = h; const act = () => g.act; const ok = (name, r, good = r == null) => { if (!good) out.push(`${name}: ${r}`); };
  ok("começa sem nada", you().money, you().money === 0 && you().home == null && !s().buildings.some((b) => b.owner === you().id));
  ok("bico longe da Prefeitura é recusado", act().gig(null, { id: "sweep" }), typeof act().gig(null, { id: "sweep" }) === "string");
  const hall = h.pub("hall"); at(hall); wait(8);
  ok("bico", act().gig(null, { id: "sweep" })); ok("bico pagou", you().money, you().money > 1);
  you().mark = null; you().food = 50; ok("comer sem comida aponta uma loja", act().askEat()); ok("seta na loja", you().mark, !!s().building(you().mark)?.biz);
  for (const p of s().trade.places) ok(`preço em ${p.id}`, s().trade.price(p, "fish"), s().trade.price(p, "fish") > 0.5);
  ok("pacote", act().parcel()); const to = s().building(you().parcel?.to); if (to) { at(to); const m = you().money; ok("entrega", act().deliver(to)); ok("entrega pagou", you().money, you().money > m); }
  wait(12); const shop = s().shops().filter((b) => b.biz.kind === "grocery").sort((a, b) => clerks(s(), b) - clerks(s(), a))[0]; at(shop); const food = shop.furn.find((o) => o.item && o.n > 1 && ["vegetable", "bread", "berry"].includes(o.item)); for (let i = 0; i < 4 && act().shopAt(shop, { id: food?.item, n: 0 })?.startsWith("Fechado"); i++) { s().advance(0.5); at(shop); } ok("compra na loja", food ? act().shopAt(shop, { id: food.item, n: 1 }) : "sem comida na prateleira");
  at(hall); const job = s().workplaces().filter((b) => !b.site && act().inTouch(b)).find((b) => act().apply(b) == null); ok("emprego", job ? null : "nenhuma vaga aceitou"); ok("tem cargo", you().job?.role, !!you().job?.role);
  const bed = s().buildings.find((b) => !b.use && !b.pub && b.lot && b.owner === "town" && s().vacancy(b) > 0); you().money += 5; ok("aluga cama", act().rentBed(bed)); ok("mora", you().home, you().home === bed.id);
  if (job) { for (let i = 0; i < 3 && you().job; i++) { wait(i || s().hour > 10 ? 12 : 12); if (!you().job) break; at(job); const m = you().money; const r = act().work(job, { h: 3 }); if (r === "Hoje é a sua folga.") continue; ok("turno", r); ok("acumula salário", you().owed, you().owed > 0); const owe = you().owed; wait(21); ok("recebe às 20h30", `${m} → ${you().money}, devia ${owe}`, you().money > m || owe === 0); break; } }
  // Terreno, casa feita à mão e obra contratada.
  you().money += 4000; at(hall); const land = s().buildings.find((b) => b.zone === "poor" && !b.area && b.owner === "town" && !b.site); ok("compra terreno", act().buyPlace(land)); at(land); ok("contrata casa", act().contract(land, { kind: "home", tier: 1, beds: 2, style: "classico" }));
  for (let d = 0; d < 14 && land.site; d++) { wait(9); at(land); act().help(land, { h: 6 }); wait(18); } ok("casa pronta", land.site ? `faltou ${land.site.list.length - land.site.i} peças, ${land.site.why}` : s().world.st.check(land), !land.site && land.beds > 0);
  // Loja em ponto alugado ou terreno comercial.
  const spot = s().buildings.find((b) => b.zone === "shop" && !b.biz && !b.site && b.tenant == null && (b.owner === "town" || b.area)); at(hall); let firm = null;
  if (spot) { if (spot.area) ok("aluga ponto", act().lease(spot)); else { ok("compra terreno comercial", act().buyPlace(spot)); ok("contrata loja", act().contract(spot, { kind: "grocery" })); for (let d = 0; d < 25 && spot.site; d++) { wait(9); at(spot); act().help(spot, { h: 8 }); wait(19); } } at(spot); const kind = spot.biz?.kind || ["grocery", "clothing", "snackbar", "bakery", "pharmacy"].find((k) => act().openFirm(spot, { kind: k }) == null); ok("abre empresa", spot.site ? `obra ${spot.site.i}/${spot.site.list.length}: ${spot.site.why}` : kind, !!spot.biz); firm = spot; } else out.push("nenhum ponto comercial livre");
  if (firm?.biz) { g.ui.firm = firm.id; at(firm); ok("capital", act().capital(firm, { n: 400 })); if (firm.biz.kind === "snackbar") ok("insumos", act().supply(firm, { n: 1 })); else ok("compra mercadoria", act().order(firm, { id: firm.biz.kind === "grocery" ? "vegetable" : { clothing: "clothes", pharmacy: "soap", bakery: "bread" }[firm.biz.kind], n: 20 })); act().wage(firm, { k: 1.3 }); const c = act().candidates(firm)[0]; ok("contrata", c ? act().take(firm, { p: c.id }) : "ninguém quis"); const t0 = Object.values(firm.biz.sold || {}).reduce((a, b) => a + b, 0); for (let d = 0; d < 4; d++) { wait(9); at(firm); act().supply(firm, { n: 1 }); if (firm.biz?.kind === "grocery") for (const id of ["vegetable", "bread", "meat"]) act().order(firm, { id, n: 15 }); wait(23); } const t = Object.values(firm.biz?.sold || {}).reduce((a, b) => a + b, 0); ok("loja vendeu", `${t0} → ${t}`, t > 0.5); }
  // Fábrica no distrito industrial.
  you().money += 4000; at(hall); const ind = s().buildings.find((b) => b.zone === "ind" && !b.biz && !b.site && b.tenant == null && (b.owner === "town" || b.area)); if (ind) { if (!ind.area) { ok("terreno industrial", act().buyPlace(ind)); ok("contrata fábrica", act().contract(ind, { kind: "ceramic" })); for (let d = 0; d < 30 && ind.site; d++) { wait(9); at(ind); act().help(ind, { h: 8 }); wait(19); } } else { ok("aluga galpão", act().lease(ind)); at(ind); const kind = [ind.last, "ceramic", "wood", "metal", "tech", "chem", "textile"].find((k) => k && act().openFirm(ind, { kind: k }) == null); ok("abre fábrica", kind, !!ind.biz); } ok("fábrica pronta", ind.site ? `obra ${ind.site.i}/${ind.site.list.length}: ${ind.site.why}` : "", !!ind.biz);
    if (ind.biz) { at(ind); act().capital(ind, { n: 900 }); act().wage(ind, { k: 1.4 }); wait(9); at(ind); let n = 0; for (let i = 0; i < 3; i++) { const c = act().candidates(ind)[0]; if (c && act().take(ind, { p: c.id }) == null) n++; } ok("operários", `${ind.workers.length} (${n} contratados)`, ind.workers.length > 0); const o = ind.machines.find((x) => !x.broken); if (o && !o.recipe) act().recipe(ind, { o: o.id, id: "pottery" }); act().supply(ind, { n: 3 }); ind.autosell = false; const id = Object.keys(recipeById[o?.recipe]?.out || {})[0]; const before = ind.stock[id] || 0; const make = s().output; wait(17); ok("produz sem o jogador", `${id}: ${before} → ${ind.stock[id] || 0} ${JSON.stringify(ind.stock)}`, (ind.stock[id] || 0) > before || Object.values(ind.stock).some((q) => q > 0) && !!make); ind.autosell = true; const cash = ind.till; ok("vende no atacado", act().sellNow(ind)); ok("caixa subiu", ind.till, ind.till > cash); } } else out.push("nenhum lote industrial livre");
  return out;
}
/** Dois jogadores: carteiras, painéis, sono e save separados no mesmo mundo. */
export function duo(g) {
  const out = []; const ok = (name, good, info = "") => { if (!good) out.push(`${name}: ${JSON.stringify(info)}`); };
  const q = g.seats[1] || g.join({ name: "Mira", sex: "f" }); const a = g.seats[0]; const p1 = a.you; const p2 = q.you; const run = (n) => { for (let i = 0; i < n; i++) g.frame(1 / 30); };
  const hall = g.s.buildings.find((b) => b.pub === "hall"); const [x, y] = doorOf(hall); for (const p of [p1, p2]) Object.assign(p, g.s.world.freeSpot(x, y + 6)); g.s.advance((9 - g.s.hour + 24) % 24);
  const m1 = p1.money; q.as(() => { q.ui.fade = (w) => { w(); }; const e = q.act.gig(null, { id: "sweep" }); ok("bico do jogador 2", e == null, e); }); run(1500); ok("só o jogador 2 recebeu", p2.money > 0 && p1.money === m1, [p1.money, p2.money]);
  const c2 = p2.money; q.as(() => { const e = q.act.giveMoney(null, { p: p1.id, n: 1 }); ok("dar dinheiro", e == null, e); }); ok("dinheiro mudou de mão", Math.abs(p1.money - m1 - 1) < 1e-6 && Math.abs(c2 - p2.money - 1) < 1e-6, [p1.money, p2.money]);
  q.as(() => q.ui.open("jobs")); ok("painel só do jogador 2", q.ui.tab && !a.ui.tab, [a.ui.tab, q.ui.tab]); q.as(() => q.ui.closePanels());
  const names = [p1.name, p2.name]; const day = g.s.day; g.save(); const kind = g.kind; g.start(true, {}, kind, true); ok("retoma em dois", g.seats.length === 2 && g.seats[1].you.name === names[1] && g.s.day === day && Math.abs(g.seats[1].you.money - p2.money) < 1e-6, g.seats.map((z) => [z.you.name, z.you.money]));
  const keep = g.seats[1].you.money; g.part(); ok("jogador 2 sai", g.seats.length === 1 && g.s.person(p2.id)?.away); g.s.advance(30); ok("ausente não perde nada", g.s.person(p2.id).money >= 0 && Math.abs(g.s.person(p2.id).money - keep) < 1e-6 && g.s.person(p2.id).health > 50, g.s.person(p2.id).money);
  g.join(true); ok("jogador 2 volta", g.seats[1]?.pid === p2.id); return out;
}
/** Sem caixa e com contas: a empresa fecha em dias, e o dono perde o ponto, não a vida. */
export function broke(g) {
  const h = helper(g); const s = g.s; const you = s.you; h.at(h.pub("hall")); you.money = 5000; const spot = s.buildings.find((b) => b.zone === "shop" && !b.biz && !b.site && b.tenant == null && b.area) || s.buildings.find((b) => b.zone === "shop" && b.biz && b.area && s.bossId(b) !== you.id); if (spot.biz) { shut(s, spot); spot.owner = "town"; }
  const out = []; const e = g.act.lease(spot); if (e) out.push(e); h.at(spot); const kind = ["grocery", "clothing", "snackbar", "bakery", "pharmacy", "gifts", "electronics", "furniture", "restaurant"].find((k) => g.act.openFirm(spot, { kind: k }) == null); if (!kind) return ["não abriu"]; you.money = 0; you.bank && (you.bank.deposit = 0); spot.till = 0; spot.stock = {};
  let d = 0; for (; d < 25 && spot.biz && s.bossId(spot) === you.id; d++) { s.advance(24); you.money = 0; } if (spot.biz && s.bossId(spot) === you.id) out.push(`não faliu em ${d} dias, caixa ${spot.till}`); return out.length ? out : [];
}
