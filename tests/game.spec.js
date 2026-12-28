import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const shots = path.join("test-results", "screenshots");
const shot = (page, name) => page.screenshot({ path: path.join(shots, `${name}.png`) });
let errors;

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  fs.mkdirSync(shots, { recursive: true });
  await page.goto("/");
});
test.afterEach(() => { expect(errors, "O jogo não deve gerar erros no console").toEqual([]); });

async function begin(page) {
  await page.waitForFunction(() => window.minegame?.ui);
  await page.evaluate(() => { minegame.start(false, { name: "Ana", sex: "f" }); minegame.ui.resume(); });
}
const check = (page, fn) => page.evaluate(async (f) => (await import("/tests/checks.js"))[f](minegame), fn);

test("há um só começo, e nele não se tem nada", async ({ page }) => {
  await expect(page).toHaveTitle("As Minas de Eldor");
  await page.getByRole("button", { name: "Novo jogo" }).click();
  await page.getByRole("button", { name: "Acordar no mato" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  const s = await page.evaluate(() => ({ money: minegame.s.you.money, inv: Object.keys(minegame.s.you.inv).length, techs: minegame.s.techs.size, people: minegame.s.people.length, buildings: minegame.s.buildings.length, y: minegame.s.you.y }));
  expect({ ...s, y: 0 }).toEqual({ money: 0, inv: 0, techs: 0, people: 1, buildings: 0, y: 0 });
  await page.keyboard.down("s"); await page.waitForFunction((y) => minegame.s.you.y > y + 20, s.y); await page.keyboard.up("s");
  await shot(page, "inicio");
});

test("todas as telas abrem completas, também no celular", async ({ page }) => {
  test.setTimeout(90_000);
  await begin(page);
  for (const [width, height] of [[1366, 768], [375, 812]]) { await page.setViewportSize({ width, height }); expect(await check(page, "audit")).toEqual([]); }
});

test("o pioneiro vai da pedra lascada ao cobre sem trapaça", async ({ page }) => {
  test.setTimeout(240_000);
  await begin(page);
  const r = await page.evaluate(async () => { const { Pioneer } = await import("/tests/pioneer.js"); const bot = new Pioneer(minegame, { helpers: false }); bot.limit = 200; const stuck = await bot.run(["carpentry", "ceramics", "copperwork"]); return { stuck, health: minegame.s.you.health, day: minegame.s.day }; });
  expect(r.stuck).toEqual([]);
  expect(r.health).toBeGreaterThan(0);
  expect(r.day, "o cobre não pode vir cedo demais").toBeGreaterThan(6);
});

test("indústria: saber vem antes do dinheiro, e máquinas, esteiras e equipe trabalham", async ({ page }) => {
  test.setTimeout(90_000);
  await begin(page);
  expect(await check(page, "industry")).toEqual([]);
  expect(await check(page, "audit")).toEqual([]);
  await shot(page, "industria");
});

test("o mundo em 3D desenha tudo, em toda estação e hora, sem erro", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/?3d"); await begin(page);
  expect(await page.evaluate(async () => (await import("/tests/gallery.js")).scene(minegame))).toEqual([]);
  await shot(page, "mundo-3d");
});

test("a câmera fica atrás de quem joga e os comandos seguem o olhar", async ({ page }) => {
  await page.goto("/?3d"); await begin(page);
  const r = await page.evaluate(() => {
    const g = minegame; const { you } = g.s; const out = []; const walk = (yaw) => { Object.assign(you, g.s.world.freeSpot(65 * 32, 90 * 32)); g.camera.yaw = yaw; g.camera.still = 0; const a = [you.x, you.y]; g.one.input.stick.y = -1; for (let i = 0; i < 20; i++) g.frame(1 / 60); g.one.input.stick.y = 0; return [you.x - a[0], you.y - a[1]]; };
    for (const yaw of [Math.PI, 0, Math.PI / 2, -Math.PI / 2, 1]) { const [x, y] = walk(yaw); const { eye } = g.renderer; const back = (eye[0] - you.x) * x + (eye[2] - you.y) * y; const n = Math.hypot(x, y); out.push(n > 10 && back < 0 && Math.abs(x / n - Math.sin(yaw)) < 0.15 && Math.abs(y / n - Math.cos(yaw)) < 0.15); }
    return out;
  });
  expect(r).toEqual([true, true, true, true, true]);
});

test("no celular a tela tem controles próprios, em pé e deitado", async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } }); await page.goto("/"); await begin(page);
  for (const [width, height] of [[375, 812], [320, 568], [844, 390], [667, 375]]) { await page.setViewportSize({ width, height }); expect(await check(page, "phone"), `${width}×${height}`).toEqual([]); }
  await page.close();
});

test("com ?2d o jogo continua no desenho plano", async ({ page }) => {
  await page.goto("/?2d"); await begin(page);
  expect(await page.evaluate(() => { for (let i = 0; i < 5; i++) minegame.frame(1 / 60); return !!minegame.renderer.is3d; })).toBe(false);
});

test("empresa sem caixa vai à falência", async ({ page }) => { await begin(page); expect(await check(page, "broke")).toEqual([]); });

test("o povoado cresce e se alimenta sozinho", async ({ page }) => {
  test.setTimeout(360_000);
  await page.goto("/tests/sim.html");
  // O comércio depende da sorte: em cerca de um mundo a cada quatro, ninguém abre loja em 160 dias. Por isso são três mundos.
  const all = []; for (const seed of [7, 8, 9]) all.push(await page.evaluate(async (n) => (await import("/tests/checks.js")).village(160, n), seed));
  for (const s of all) { expect(s.pop).toBeGreaterThan(12); expect(s.homes).toBeGreaterThan(5); expect(s.hungry).toBeLessThan(0.15); expect(s.wage).toBeLessThan(4); }
  expect(all.filter((s) => s.trade > 5).length, "a maioria dos povoados tem comércio").toBeGreaterThanOrEqual(2);
});

test("os outros povos sobrevivem, descobrem e chegam à sociedade moderna", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/tests/sim.html");
  const r = await page.evaluate(async () => { const { peoples } = await import("/tests/folk.js"); const { out } = await peoples(160, 80); return out; });
  const [[, , half], [, total, last]] = r;
  expect(Object.keys(last).length).toBeGreaterThanOrEqual(4);
  expect(total).toBeGreaterThan(60);
  for (const c of Object.values(last)) { expect(c.pop).toBeGreaterThan(3); expect(c.hp).toBeGreaterThan(30); expect(c.stage).toBeGreaterThanOrEqual(3); }
  expect(Math.max(...Object.values(last).map((c) => c.stage))).toBe(5);
  expect(Math.max(...Object.values(half).map((c) => c.stage)), "não pode ser rápido demais").toBeLessThan(5);
});

test("o mundo tem biomas, e um jogo antigo continua valendo", async ({ page }) => {
  await begin(page);
  const r = await page.evaluate(async () => {
    const { biomeOf } = await import("/src/world/lands.js"); const { World } = await import("/src/world/World.js"); const { generateWilds } = await import("/src/world/wilds.js"); const { Frontier } = await import("/src/frontier/Frontier.js");
    const { s } = minegame; const w = s.world; const lands = new Set(); for (let r = 0; r < w.rows; r += 4) for (let c = 0; c < w.cols; c += 4) lands.add(biomeOf(c, r));
    const d = JSON.parse(JSON.stringify(s.serialize())); for (const k of ["clans", "outposts", "folk", "pet", "falls", "taught", "goal", "feats", "nextFall", "nextEvent", "event"]) delete d[k]; delete d.world.cols; d.world.changed = { [80 * 176 + 60]: 3 }; d.seen = "1" + "0".repeat(Math.ceil(176 / 6) * 22 - 1);
    const old = Frontier.restore(new World(generateWilds()), d, () => {}); for (let i = 0; i < 48; i++) old.advance(0.5);
    return { lands: lands.size, tile: old.world.tile(60, 80), clans: old.clans.length, folk: old.folk.length > 10, pet: !!old.pet };
  });
  expect(r.lands).toBeGreaterThanOrEqual(8); expect({ ...r, lands: 0 }).toEqual({ lands: 0, tile: 3, clans: 4, folk: true, pet: true });
});

test("salva e retoma exatamente de onde parou", async ({ page }) => {
  await begin(page);
  const read = () => page.evaluate(() => { const { s } = minegame; return { pop: s.people.length, inv: s.you.inv, techs: [...s.techs], buildings: s.buildings.length, furn: s.world.st.furn.size, links: s.links.length, team: s.people.filter((p) => p.boss != null).map((p) => p.task?.kind), day: s.day }; });
  await check(page, "industry"); await page.evaluate(() => minegame.setSpeed(0));
  const before = await read();
  expect(await page.evaluate(() => minegame.save())).toBe(true);
  await page.reload(); await page.waitForFunction(() => window.minegame?.ui);
  await page.evaluate(() => { minegame.start(true); minegame.setSpeed(0); });
  expect(await read()).toEqual(before);
});

test("um jogador entra pelo código e os dois vivem no mesmo mundo", async ({ page, context }) => {
  test.setTimeout(120_000);
  const run = (p, fn) => p.evaluate(async (f) => (await import("/tests/online.js"))[f](minegame), fn);
  await page.goto("/?net=local"); await begin(page); const code = await page.evaluate(() => minegame.open().code);
  const other = await context.newPage(); other.on("pageerror", (e) => errors.push(e.message));
  await other.goto("/?net=local&me=B"); await other.waitForFunction(() => window.minegame?.ui);
  await other.locator('[data-menu="enter"]').click(); await other.locator('[name="code"]').fill(code); await other.locator('[name="name"]').fill("Bia"); await other.locator('[data-menu="knock"]').click();
  await other.waitForFunction(() => minegame.link && minegame.s.you?.name === "Bia");
  await run(page, "prepare"); expect(await run(other, "guest")).toEqual([]); await shot(other, "convidado"); await shot(page, "anfitriao");
  await page.evaluate(() => minegame.setSpeed(0)); await page.waitForTimeout(2500);
  expect(await run(other, "print")).toEqual(await run(page, "print"));
  await page.evaluate(() => minegame.unplug()); await other.waitForFunction(() => !minegame.link && minegame.mode === "title");
});

test("a porta da sessão: lotação, versão, volta e herança", async ({ page }) => {
  await page.goto("/?net=local"); await begin(page); await page.evaluate(() => { minegame.open(); });
  expect(await page.evaluate(async () => (await import("/tests/online.js")).door(minegame))).toEqual([]);
});

test("o mapa termina em montanhas e mar", async ({ page }) => {
  await begin(page);
  expect(await page.evaluate(() => { const { world: w } = minegame.s; let open = 0; for (let r = 0; r < w.rows; r++) for (const c of [0, w.cols - 1]) if (!w.solid[r * w.cols + c]) open++; for (let c = 0; c < w.cols; c++) for (const r of [0, w.rows - 1]) if (!w.solid[r * w.cols + c]) open++; return open; })).toBe(0);
});
