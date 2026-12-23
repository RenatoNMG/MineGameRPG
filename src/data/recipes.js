import { ITEMS } from "./items.js";

/*
 * PRODUÇÃO — somente dados. Pessoas e jogador usam a mesma tabela.
 * h: horas de trabalho por lote. at: onde se faz ("hand", "fire" ou tipo de construção).
 * season: multiplicador por estação [primavera, verão, outono, inverno].
 */
const r = (id, name, prof, at, h, input, out, extra = {}) => ({ id, name, prof, at: [].concat(at), h, in: input, out, ...extra });
const CROP = [0.9, 1.25, 1.5, 0.25];

export const RECIPES = [
  r("toolStone", "Ferramentas de pedra", "artesao", ["hand", "workshop"], 1.4, { wood: 2, stone: 2 }, { toolStone: 1 }),
  r("roastMeat", "Assar carne", "coletor", ["fire", "bakery"], 0.8, { meat: 2, wood: 0.5 }, { meal: 3 }),
  r("roastFish", "Assar peixe", "pescador", ["fire", "bakery"], 0.8, { fish: 2, wood: 0.5 }, { meal: 2 }),
  r("clothes", "Roupas de couro", "artesao", ["hand", "workshop"], 2.4, { hide: 2, fiber: 2 }, { clothes: 1 }),

  r("growGrain", "Plantar grãos", "agricultor", "field", 1, {}, { grain: 2.4 }, { tech: "seeds", season: CROP }),
  r("growVegetable", "Plantar hortaliças", "agricultor", "field", 1, {}, { vegetable: 1.6 }, { tech: "seeds", season: CROP }),
  r("growFiber", "Plantar linho", "agricultor", "field", 1, {}, { fiber: 1.8 }, { tech: "irrigation", season: CROP }),
  r("raiseHens", "Criar galinhas", "criador", "pasture", 1, { grain: 0.4 }, { egg: 0.9, meat: 0.12 }, { tech: "husbandry" }),
  r("raiseHerd", "Criar rebanho", "criador", "pasture", 1, { grain: 0.5 }, { milk: 0.6, wool: 0.16, meat: 0.14, hide: 0.08 }, { tech: "husbandry" }),

  r("pottery", "Cerâmica", "artesao", "workshop", 1.2, { clay: 3, wood: 0.6 }, { pottery: 2 }, { tech: "ceramics" }),
  r("brick", "Tijolos", "artesao", "workshop", 1, { clay: 3, wood: 0.8 }, { brick: 4 }, { tech: "masonry" }),
  r("plank", "Tábuas", "artesao", "workshop", 0.6, { wood: 2 }, { plank: 2 }, { tech: "carpentry" }),
  r("furniture", "Móveis", "artesao", "workshop", 2.6, { plank: 4 }, { furniture: 1 }, { tech: "carpentry" }),
  r("clothFiber", "Tecer fibra", "artesao", "weaver", 1, { fiber: 4 }, { cloth: 2 }, { tech: "weaving" }),
  r("clothWool", "Tecer lã", "artesao", "weaver", 0.8, { wool: 1.4 }, { cloth: 2 }, { tech: "weaving" }),
  r("garment", "Costurar roupas", "artesao", "weaver", 1.6, { cloth: 2 }, { garment: 1 }, { tech: "weaving" }),
  r("bread", "Assar pão", "artesao", "bakery", 0.9, { grain: 4, wood: 0.3 }, { bread: 5 }, { tech: "mill" }),

  r("digStone", "Extrair pedra", "minerador", "mine", 1, {}, { stone: 1.5 }, { tech: "mining" }),
  r("digCopper", "Extrair cobre", "minerador", "mine", 1, {}, { copper: 0.75 }, { tech: "mining" }),
  r("digIron", "Extrair ferro", "minerador", "mine", 1, {}, { iron: 0.75 }, { tech: "ironworks" }),
  r("digCoal", "Extrair carvão", "minerador", "mine", 1, {}, { coal: 1.1 }, { tech: "mining" }),
  r("digCrystal", "Extrair cristal", "minerador", "mine", 1, {}, { crystal: 0.2 }, { tech: "mining" }),
  r("copperBar", "Fundir cobre", "ferreiro", "smithy", 1, { copper: 3, coal: 0.6 }, { copperBar: 2 }, { tech: "mining" }),
  r("toolCopper", "Ferramentas de cobre", "ferreiro", "smithy", 1.6, { copperBar: 1.5, wood: 1 }, { toolCopper: 1 }, { tech: "mining" }),
  r("ironBar", "Fundir ferro", "ferreiro", "smithy", 1, { iron: 3, coal: 1 }, { ironBar: 2 }, { tech: "ironworks" }),
  r("toolIron", "Ferramentas de ferro", "ferreiro", "smithy", 1.8, { ironBar: 2, wood: 1 }, { toolIron: 1 }, { tech: "ironworks" }),
  r("jewel", "Joias", "ferreiro", "smithy", 3, { crystal: 1, copperBar: 1 }, { jewel: 1 }, { tech: "guilds" }),
  r("medicine", "Remédios", "artesao", "clinic", 1.2, { herb: 3 }, { medicine: 2 }, { tech: "medicine" }),
  r("book", "Livros", "administrador", ["school", "workshop"], 2.6, { fiber: 4, hide: 0.3 }, { book: 1 }, { tech: "writing" }),

  r("steel", "Aço", "ferreiro", ["smithy", "factory"], 1, { ironBar: 2, coal: 1.5 }, { steel: 2 }, { tech: "steel" }),
  r("toolSteel", "Ferramentas de aço", "ferreiro", "factory", 1.4, { steel: 2, plank: 1 }, { toolSteel: 1 }, { tech: "steel" }),
  r("machine", "Peças de máquina", "ferreiro", "factory", 1.4, { steel: 2 }, { machine: 2 }, { tech: "steam" }),
  r("massCloth", "Tecido industrial", "artesao", "factory", 0.8, { fiber: 6, coal: 0.3 }, { cloth: 6 }, { tech: "steam" }),
  r("massGarment", "Confecção", "artesao", "factory", 0.8, { cloth: 3 }, { garment: 2 }, { tech: "assembly" }),
  r("canned", "Conservas", "artesao", "factory", 0.8, { vegetable: 5, steel: 0.15 }, { canned: 5 }, { tech: "assembly" }),
  r("concrete", "Concreto", "construtor", "factory", 0.8, { stone: 3, clay: 1, coal: 0.5 }, { concrete: 4 }, { tech: "concrete" }),
  r("electronics", "Eletrônicos", "artesao", "lab", 1.5, { copperBar: 1, crystal: 0.5, machine: 0.5 }, { electronics: 2 }, { tech: "electronics" }),
  r("appliance", "Eletrodomésticos", "artesao", "factory", 1.8, { machine: 1, electronics: 1, steel: 1 }, { appliance: 2 }, { tech: "electronics" }),
  r("toolPower", "Ferramentas elétricas", "ferreiro", "factory", 1.6, { steel: 1, electronics: 1, machine: 0.5 }, { toolPower: 1 }, { tech: "electronics" }),

  r("fell", "Cortar madeira", "coletor", "forestry", 1, {}, { wood: 3 }, { city: true }),
  r("digClay", "Tirar argila", "minerador", "mine", 1, {}, { clay: 2.6 }, { city: true }),
  r("growHerb", "Plantar ervas", "agricultor", "field", 1, {}, { herb: 1 }, { city: true, season: CROP }),
  // Só na Cidade: produtos avançados e serviços. `level` é a experiência mínima no ofício.
  r("soap", "Produtos de higiene", "artesao", "chem", 0.8, { herb: 1, clay: 0.5 }, { soap: 4 }, { city: true }),
  r("fineFurniture", "Móveis finos", "artesao", "saw", 4.5, { plank: 6, cloth: 2, copperBar: 0.5 }, { fineFurniture: 1 }, { city: true, level: 3 }),
  r("suit", "Roupas de grife", "artesao", "sewing", 4, { cloth: 4, wool: 1 }, { suit: 1 }, { city: true, level: 4 }),
  r("engine", "Motores", "ferreiro", "press", 4, { steel: 4, machine: 3, copperBar: 1 }, { engine: 1 }, { city: true, level: 4 }),
  r("chip", "Microchips", "artesao", "electro", 3.5, { crystal: 1, copperBar: 0.5, electronics: 0.5 }, { chip: 2 }, { city: true, tech: "telecom", level: 5 }),
  r("equip", "Equipamentos industriais", "ferreiro", "press", 5, { machine: 4, steel: 3, electronics: 1 }, { equip: 1 }, { city: true, level: 3 }),
  r("car", "Montar veículo", "ferreiro", "assembly", 12, { engine: 1, steel: 6, electronics: 2, cloth: 2 }, { car: 1 }, { city: true, level: 4 }),
  r("snack", "Preparar lanches", "coletor", "range", 0.5, { bread: 1.5, meat: 0.6, vegetable: 1 }, { snack: 3 }, { city: true }),
  r("dish", "Cozinhar pratos", "coletor", "range", 0.9, { meat: 1, vegetable: 1.5, egg: 0.6, milk: 0.6 }, { dish: 2 }, { city: true, level: 2 })
];
/** Na Cidade, o que se produz depende da máquina, não do tipo do prédio. */
export const MACHINES = {
  toolStone: ["bench"], clothes: ["bench", "sewing"], pottery: ["kiln", "bench"], brick: ["kiln"], plank: ["bench", "saw"], furniture: ["bench", "saw"], fineFurniture: ["saw"],
  clothFiber: ["loom"], clothWool: ["loom"], massCloth: ["loom"], garment: ["sewing"], massGarment: ["robot"], suit: ["sewing"], bread: ["oven"], roastMeat: ["oven"], canned: ["cannery"],
  copperBar: ["forge", "furnace"], ironBar: ["forge", "furnace"], steel: ["furnace"], toolCopper: ["forge"], toolIron: ["forge"], jewel: ["forge"], toolSteel: ["press"], machine: ["press"], engine: ["press"], equip: ["press"], toolPower: ["press"],
  concrete: ["mixer"], book: ["printer"], medicine: ["chem"], soap: ["chem"], electronics: ["electro"], chip: ["electro"], appliance: ["assembly", "robot"], car: ["assembly"], snack: ["range"], dish: ["range"]
};
/** Três degraus de complexidade: quanto capital, insumo e conhecimento cada produto pede. */
export const TIER = { car: 3, engine: 3, chip: 3, equip: 3, electronics: 3, appliance: 2, fineFurniture: 2, suit: 2, garment: 2, steel: 2, machine: 2, toolPower: 3, toolSteel: 2, medicine: 2, jewel: 2, concrete: 2, massGarment: 2 };
export const recipeById = Object.fromEntries(RECIPES.map((x) => [x.id, x]));

/** Coleta na natureza: rendimento por hora, sem ferramenta. `tool` = impossível de mãos nuas. */
export const GATHER = {
  berry: { node: "bush", prof: "coletor", rate: 1.7, season: [1, 1.2, 1.1, 0.45], label: "colhendo frutas" },
  wood: { node: "tree", prof: "coletor", rate: 0.85, label: "cortando lenha" },
  fiber: { node: "reed", prof: "coletor", rate: 1.4, label: "colhendo fibra" },
  herb: { node: "herb", prof: "coletor", rate: 0.6, season: [1.2, 1.2, 1, 0.4], label: "colhendo ervas" },
  meat: { node: "burrow", prof: "coletor", rate: 0.42, extra: { hide: 0.35 }, label: "caçando" },
  fish: { node: "shoal", prof: "pescador", rate: 0.62, season: [1, 1.1, 1, 0.75], label: "pescando" },
  stone: { node: "rock", prof: "minerador", rate: 0.75, label: "quebrando pedra" },
  clay: { node: "claypit", prof: "minerador", rate: 1.05, label: "tirando argila" }
};

// Preço de referência dos produtos = (insumos + trabalho) / quantidade, usando a receita mais barata.
for (let pass = 0; pass < 9; pass++) {
  const best = {};
  for (const x of RECIPES) {
    if (!Object.keys(x.in).length) continue;
    const outs = Object.entries(x.out);
    const cost = Object.entries(x.in).reduce((n, [id, q]) => n + ITEMS[id].base * q, 0) + x.h * 2.1;
    for (const [id, q] of outs) if (outs.length === 1 && !["raw"].includes(ITEMS[id].cat)) best[id] = Math.min(best[id] ?? Infinity, (cost / q) * 1.06);
  }
  for (const [id, v] of Object.entries(best)) ITEMS[id].base = Math.round(v * 100) / 100;
}
