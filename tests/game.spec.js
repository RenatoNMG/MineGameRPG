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
  await page.locator(".modes section", { hasText: "A Fogueira" }).getByRole("button", { name: "Começar" }).click();
  await page.getByRole("button", { name: "Acender a fogueira" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator("#era-name")).toHaveText("Era Primitiva");
}

async function beginCity(page) {
  await page.locator(".modes section", { hasText: "A Cidade" }).getByRole("button", { name: "Começar" }).click();
  await page.getByRole("button", { name: "Descer do ônibus" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator("#era-name")).toHaveText("Miseráveis");
}
const cityplay = (page, fn) => page.evaluate(async (f) => (await import("/tests/cityplay.js"))[f](minegame), fn);

test("Cidade: do primeiro bico à fábrica própria", async ({ page }) => {
  test.setTimeout(120_000);
  await beginCity(page);
  expect(await cityplay(page, "audit")).toEqual([]);
  expect(await cityplay(page, "play")).toEqual([]);
  expect(await cityplay(page, "audit")).toEqual([]);
  await shot(page, "cidade");
});

test("Cidade: dois jogadores na mesma tela", async ({ page }) => {
  test.setTimeout(90_000);
  await beginCity(page);
  expect(await cityplay(page, "duo")).toEqual([]);
  await shot(page, "dois-jogadores");
});

test("Cidade: empresa sem caixa vai à falência", async ({ page }) => {
  await beginCity(page);
  expect(await cityplay(page, "broke")).toEqual([]);
});

test("Cidade: a economia se sustenta sem o jogador", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/tests/sim.html");
  const s = await page.evaluate(async () => {
    const { createCity } = await import("/tests/city.js");
    const c = createCity(1);
    for (let d = 0; d < 80; d++) { c.advance(24); if (d % 10 === 0) await new Promise((r) => setTimeout(r)); }
    return { pop: c.people.length, shops: c.shops().length, hungry: c.people.filter((p) => p.food < 15).length / c.people.length };
  });
  expect(s.pop).toBeGreaterThan(55);
  expect(s.shops).toBeGreaterThanOrEqual(5);
  expect(s.hungry).toBeLessThan(0.1);
});

test("começa um jogo novo e anda pelo teclado", async ({ page }) => {
  await expect(page).toHaveTitle("As Minas de Eldor");
  await begin(page);
  const before = await page.evaluate(() => ({ x: minegame.s.you.x, y: minegame.s.you.y }));
  await page.keyboard.down("s");
  await page.waitForTimeout(600);
  await page.keyboard.up("s");
  expect(await page.evaluate(() => minegame.s.you.y)).toBeGreaterThan(before.y + 20);
  await shot(page, "inicio");
});

test("todos os painéis abrem completos, também em tela de celular", async ({ page }) => {
  await begin(page);
  for (const [width, height] of [[1366, 768], [375, 812]]) {
    await page.setViewportSize({ width, height });
    const bad = await page.evaluate(() => {
      const out = [];
      for (const b of document.querySelectorAll("#toolbar button")) {
        minegame.ui.closePanels(); minegame.ui.open(b.dataset.open);
        const p = document.getElementById("page");
        if (p.innerText.length < 80) out.push(`${b.dataset.open}: vazio`);
        if (/undefined|NaN|\[object/.test(p.innerHTML)) out.push(`${b.dataset.open}: valor quebrado`);
        if (p.scrollWidth > p.clientWidth + 1) out.push(`${b.dataset.open}: transborda`);
      }
      minegame.ui.closePanels();
      return out;
    });
    expect(bad).toEqual([]);
  }
});

test("o robô colhe, fabrica, vende e constrói a própria casa", async ({ page }) => {
  test.setTimeout(90_000);
  await begin(page);
  const r = JSON.parse(await page.evaluate(async () => {
    const { createBot } = await import("/tests/bot.js");
    const bot = createBot(minegame); bot.fast(true);
    const out = bot.opening(); bot.fast(false); return out;
  }));
  expect(r.problems).toEqual([]);
  expect(r.metas).toBeGreaterThanOrEqual(6);
  expect(r.negocios).toContain("shelter:0:0");
  await shot(page, "primeira-casa");
});

test("salva e retoma exatamente de onde parou", async ({ page }) => {
  await begin(page);
  const read = () => page.evaluate(() => { const s = minegame.s; return { pop: s.people.length, money: s.you.money, inv: s.you.inv, tech: [...s.techs], buildings: s.buildings.length, day: s.day, cash: s.market.cash }; });
  await page.evaluate(() => { minegame.act.sell("berry", 2); minegame.pass(30, () => {}); minegame.action("speed", 0); });
  const before = await read();
  expect(await page.evaluate(() => minegame.save())).toBe(true);
  await page.reload();
  await page.getByRole("button", { name: /Continuar com/ }).click();
  await page.evaluate(() => minegame.action("speed", 0));
  const after = await read();
  expect({ ...after, money: 0, inv: 0, cash: 0 }).toEqual({ ...before, money: 0, inv: 0, cash: 0 });
  expect(after.money).toBeCloseTo(before.money, 0);
});

test("capital investido fica na empresa e não volta como lucro", async ({ page }) => {
  await begin(page);
  const r = await page.evaluate(async () => {
    const { settle } = await import("/src/sim/Labor.js");
    const s = minegame.s; const you = s.you; you.money = 300;
    const b = { id: 9999, type: "field", owner: you.id, done: true, workers: [], stock: {}, till: 0, recipe: null };
    minegame.act.invest(b, 100); settle(s, b); settle(s, b);
    const idle = { money: you.money, till: b.till, profit: b.profit };
    b.till += 40; settle(s, b);
    return { idle, money: you.money, till: b.till };
  });
  expect(r.idle).toEqual({ money: 200, till: 100, profit: 0 });
  expect(r.money).toBe(240);
  expect(r.till).toBe(100);
});

test("a sociedade evolui sozinha sem colapso econômico", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/tests/sim.html");
  const s = await page.evaluate(async () => {
    const { createSim } = await import("/tests/sim.js");
    const sim = createSim(2);
    for (let d = 0; d < 130; d++) { sim.advance(24); if (d % 10 === 0) await new Promise((r) => setTimeout(r)); }
    return { era: sim.era, pop: sim.people.length, level: sim.market.level, hungry: sim.hungry, techs: sim.techs.size };
  });
  expect(s.era).toBeGreaterThanOrEqual(3);
  expect(s.pop).toBeGreaterThan(30);
  expect(s.level).toBeGreaterThan(0.3);
  expect(s.level).toBeLessThan(3);
  expect(s.hungry).toBeLessThan(0.15);
});
