import { ITEMS } from "./items.js";

/*
 * PRODUÇÃO — somente dados. Pessoas e jogador usam a mesma tabela.
 * h: horas de trabalho por lote. at: "hand" (à mão), "fire" (junto ao fogo), "m" (só nas máquinas de MACHINES) ou o tipo de construção no campo.
 * season: multiplicador por estação [primavera, verão, outono, inverno].
 */
const r = (id, name, prof, at, h, input, out, extra = {}) => ({ id, name, prof, at: [].concat(at), h, in: input, out, ...extra });
const CROP = [0.9, 1.25, 1.5, 0.25];

export const RECIPES = [
  // De mãos nuas ou junto ao fogo.
  r("toolStone", "Ferramentas de pedra", "artesao", "hand", 1.4, { wood: 2, stone: 2, fiber: 1 }, { toolStone: 1 }),
  r("toolObsidian", "Ferramentas de obsidiana", "artesao", "hand", 1.6, { wood: 2, obsidian: 2, rope: 1 }, { toolObsidian: 1 }),
  r("necklace", "Colar de conchas", "artesao", "hand", 1.2, { shell: 3, fiber: 2 }, { necklace: 1 }),
  r("toolSky", "Ferramentas do céu", "ferreiro", "fire", 2.6, { skyiron: 3, wood: 3, fiber: 2 }, { toolSky: 1 }),
  r("rope", "Trançar corda", "artesao", "hand", 0.5, { fiber: 3 }, { rope: 1 }),
  r("bandage", "Curativos", "coletor", "hand", 0.5, { herb: 1, fiber: 1 }, { bandage: 2 }),
  r("basket", "Cesto", "artesao", "hand", 2, { fiber: 9, rope: 1 }, { basket: 1 }),
  r("net", "Rede de pesca", "pescador", "hand", 2.4, { rope: 5 }, { net: 1 }),
  r("trap", "Armadilha", "coletor", "hand", 1.6, { wood: 4, rope: 2 }, { trap: 1 }),
  r("clothes", "Roupas de couro", "artesao", "hand", 2.4, { hide: 2, fiber: 2 }, { clothes: 1 }),
  r("saltFish", "Salgar peixe", "pescador", "hand", 0.6, { fish: 2, salt: 0.5 }, { jerky: 1.4 }),
  r("cheese", "Queijo", "criador", "hand", 0.7, { milk: 3, salt: 0.2 }, { cheese: 1.4 }),
  r("roastMeat", "Assar carne", "coletor", "fire", 0.8, { meat: 2, wood: 0.5 }, { meal: 2 }),
  r("roastFish", "Assar peixe", "pescador", "fire", 0.8, { fish: 2, wood: 0.5 }, { meal: 1.5 }),
  r("jerky", "Defumar carne", "coletor", "fire", 1.2, { meat: 2, wood: 1 }, { jerky: 1.8 }),
  r("soup", "Sopa no pote", "coletor", "fire", 0.8, { vegetable: 2, meat: 0.4, wood: 0.4 }, { soup: 2 }),
  r("torch", "Tochas", "coletor", "fire", 0.5, { wood: 1, fiber: 2 }, { torch: 2 }),
  r("charcoal", "Queimar carvão", "coletor", "fire", 1, { wood: 5 }, { charcoal: 3 }),
  r("firedPot", "Queimar potes na fogueira", "artesao", "fire", 2, { clay: 3, wood: 2 }, { pottery: 1 }),

  // Campo, curral, mina e floresta: trabalho ao ar livre.
  r("growGrain", "Plantar grãos", "agricultor", "field", 1, {}, { grain: 2 }, { season: CROP }),
  r("growVegetable", "Plantar hortaliças", "agricultor", "field", 1, {}, { vegetable: 1.3 }, { season: CROP }),
  r("growFiber", "Plantar linho", "agricultor", "field", 1, {}, { fiber: 1.8 }, { season: CROP }),
  r("growHerb", "Plantar ervas", "agricultor", "field", 1, {}, { herb: 0.8 }, { season: CROP }),
  r("raiseHens", "Criar galinhas", "criador", "pasture", 1, { grain: 0.5 }, { egg: 0.8, meat: 0.1 }),
  r("raiseHerd", "Criar rebanho", "criador", "pasture", 1, { grain: 0.6 }, { milk: 0.55, wool: 0.15, meat: 0.12, hide: 0.08 }),
  r("fell", "Cortar madeira", "coletor", "forestry", 1, {}, { wood: 2.4 }),
  r("digStone", "Extrair pedra", "minerador", "mine", 1, {}, { stone: 1.5 }),
  r("digClay", "Tirar argila", "minerador", "mine", 1, {}, { clay: 2 }),
  r("digCopper", "Extrair cobre", "minerador", "mine", 1, {}, { copper: 0.65 }),
  r("digCoal", "Extrair carvão", "minerador", "mine", 1, {}, { coal: 0.95 }),
  r("digIron", "Extrair ferro", "minerador", "mine", 1, {}, { iron: 0.65 }),
  r("digCrystal", "Extrair cristal", "minerador", "mine", 1, {}, { crystal: 0.15 }),

  // Bancadas: madeira, couro, fibra e papel.
  r("plank", "Serrar tábuas", "artesao", "m", 0.8, { wood: 2 }, { plank: 2 }),
  r("leather", "Curtir couro", "artesao", "m", 1.6, { hide: 2, wood: 1 }, { leather: 1.5 }),
  r("backpack", "Mochila de couro", "artesao", "m", 4, { leather: 4, rope: 2 }, { backpack: 1 }),
  r("furniture", "Móveis", "artesao", "m", 2.8, { plank: 5, rope: 0.5 }, { furniture: 1 }),
  r("shaft", "Tornear eixos", "artesao", "m", 1.4, { plank: 3 }, { shaft: 1 }),
  r("shaftHard", "Eixos de madeira nobre", "artesao", "m", 1.2, { hardwood: 1 }, { shaft: 2 }),
  r("gear", "Entalhar engrenagens", "artesao", "m", 1.8, { plank: 3 }, { gear: 2 }),
  r("belt", "Correias de couro", "artesao", "m", 1.2, { leather: 1.5, rope: 0.5 }, { belt: 1 }),
  r("cart", "Carrinho de mão", "artesao", "m", 6, { plank: 10, shaft: 1, gear: 1, rope: 2 }, { cart: 1 }),
  r("paper", "Papel", "artesao", "m", 1.2, { fiber: 4, wood: 0.5 }, { paper: 3 }),
  r("handBook", "Escrever um livro", "administrador", "m", 5, { paper: 4, leather: 0.4 }, { book: 1 }),
  r("clothFiber", "Tecer fibra", "artesao", "m", 1.2, { fiber: 4 }, { cloth: 2 }),
  r("clothWool", "Tecer lã", "artesao", "m", 1, { wool: 1.4 }, { cloth: 2 }),
  r("garment", "Costurar roupas", "artesao", "m", 1.8, { cloth: 2.5 }, { garment: 1 }),
  r("fineFurniture", "Móveis finos", "artesao", "m", 4.5, { hardwood: 2, plank: 4, cloth: 2, nail: 4 }, { fineFurniture: 1 }, { level: 3 }),
  r("suit", "Roupas de grife", "artesao", "m", 4, { cloth: 4, wool: 1 }, { suit: 1 }, { level: 4 }),

  // Fornos e moinhos.
  r("pottery", "Cerâmica", "artesao", "m", 1.2, { clay: 3, wood: 0.8 }, { pottery: 2 }),
  r("brick", "Tijolos", "artesao", "m", 1, { clay: 3, wood: 1 }, { brick: 4 }),
  r("glass", "Fundir vidro", "artesao", "m", 1.2, { sand: 3, charcoal: 1 }, { glass: 2 }),
  r("flour", "Moer grãos", "artesao", "m", 0.8, { grain: 4 }, { flour: 3 }),
  r("bread", "Assar pão", "artesao", "m", 0.9, { flour: 3, wood: 0.4 }, { bread: 5 }),
  r("rubber", "Curar borracha", "artesao", "m", 1, { latex: 2, charcoal: 0.4 }, { rubber: 2 }),

  // Metal.
  r("copperBar", "Fundir cobre", "ferreiro", "m", 1.2, { copper: 3, charcoal: 1 }, { copperBar: 2 }),
  r("bronzeBar", "Ligar bronze", "ferreiro", "m", 1.4, { copper: 2.7, tin: 0.4, charcoal: 1 }, { bronzeBar: 2 }),
  r("ironBar", "Fundir ferro", "ferreiro", "m", 1.4, { iron: 3, charcoal: 1.6 }, { ironBar: 2 }),
  r("ironCoal", "Fundir ferro com carvão mineral", "ferreiro", "m", 1.2, { iron: 3, coal: 1.2 }, { ironBar: 2 }),
  r("toolCopper", "Ferramentas de cobre", "ferreiro", "m", 1.8, { copperBar: 2, plank: 1 }, { toolCopper: 1 }),
  r("toolBronze", "Ferramentas de bronze", "ferreiro", "m", 1.8, { bronzeBar: 2, plank: 1 }, { toolBronze: 1 }),
  r("toolIron", "Ferramentas de ferro", "ferreiro", "m", 2, { ironBar: 2.5, plank: 1 }, { toolIron: 1 }),
  r("sickle", "Foice", "ferreiro", "m", 1.6, { copperBar: 1, wood: 1 }, { sickle: 1 }),
  r("nail", "Pregos", "ferreiro", "m", 0.8, { ironBar: 0.5 }, { nail: 8 }),
  r("pipe", "Canos", "ferreiro", "m", 1, { copperBar: 1 }, { pipe: 2 }),
  r("wire", "Estirar fio", "ferreiro", "m", 1, { copperBar: 1 }, { wire: 4 }),
  r("bearing", "Rolamentos", "ferreiro", "m", 2, { ironBar: 1, copperBar: 0.5 }, { bearing: 2 }),
  r("bearingBronze", "Rolamentos de bronze", "ferreiro", "m", 1.6, { bronzeBar: 1 }, { bearing: 3 }),
  r("jewel", "Joias", "ferreiro", "m", 3, { crystal: 1, copperBar: 1 }, { jewel: 1 }, { level: 2 }),
  r("lantern", "Lampião", "ferreiro", "m", 2.4, { copperBar: 1, glass: 1, rope: 0.5 }, { lantern: 1 }),
  r("steel", "Aço", "ferreiro", "m", 1.4, { ironBar: 2, coal: 2 }, { steel: 1.6 }),

  // Máquinas: exigem força no eixo ou eletricidade.
  r("ironGear", "Engrenagens de ferro", "ferreiro", "m", 1.4, { ironBar: 1.5 }, { gear: 4 }),
  r("machine", "Peças de máquina", "ferreiro", "m", 1.8, { ironBar: 2, bearing: 0.5, nail: 2 }, { machine: 2 }),
  r("toolSteel", "Ferramentas de aço", "ferreiro", "m", 1.6, { steel: 2, plank: 1 }, { toolSteel: 1 }),
  r("massCloth", "Tecido industrial", "artesao", "m", 0.8, { fiber: 6 }, { cloth: 5 }),
  r("massGarment", "Confecção", "artesao", "m", 0.8, { cloth: 3 }, { garment: 2 }),
  r("beltRubber", "Correias de borracha", "artesao", "m", 1, { rubber: 1, cloth: 1 }, { belt: 3 }),
  r("canned", "Conservas", "artesao", "m", 0.8, { vegetable: 5, steel: 0.15, salt: 0.2 }, { canned: 5 }),
  r("concrete", "Concreto", "construtor", "m", 0.8, { stone: 3, sand: 1.5, charcoal: 0.6 }, { concrete: 4 }),
  r("book", "Imprimir livros", "administrador", "m", 1.6, { paper: 4, leather: 0.2 }, { book: 2 }),
  r("medicine", "Remédios", "artesao", "m", 1.2, { herb: 3, glass: 0.2 }, { medicine: 2 }),
  r("soap", "Sabão", "artesao", "m", 0.8, { herb: 0.6, charcoal: 0.6, clay: 0.3 }, { soap: 3 }),
  r("motor", "Motores elétricos", "ferreiro", "m", 3.6, { wire: 8, ironBar: 2, bearing: 2, rubber: 0.5 }, { motor: 1 }, { level: 3 }),
  r("electronics", "Eletrônicos", "artesao", "m", 2, { wire: 3, crystal: 0.5, glass: 1, rubber: 0.3 }, { electronics: 2 }, { level: 2 }),
  r("chip", "Microchips", "artesao", "m", 3.5, { crystal: 1, copperBar: 0.5, electronics: 0.5 }, { chip: 2 }, { level: 5 }),
  r("control", "Painéis de controle", "artesao", "m", 4, { electronics: 3, wire: 6, glass: 1, steel: 1 }, { control: 1 }, { level: 3 }),
  r("toolPower", "Ferramentas elétricas", "ferreiro", "m", 2.4, { steel: 1, motor: 0.5, rubber: 1 }, { toolPower: 1 }, { level: 3 }),
  r("appliance", "Eletrodomésticos", "artesao", "m", 2.4, { machine: 1, motor: 0.5, steel: 1, wire: 2 }, { appliance: 2 }, { level: 2 }),
  r("engine", "Motores a combustão", "ferreiro", "m", 4, { steel: 4, machine: 3, bearing: 2, pipe: 2 }, { engine: 1 }, { level: 4 }),
  r("equip", "Equipamentos industriais", "ferreiro", "m", 5, { machine: 4, steel: 3, belt: 1, bearing: 2 }, { equip: 1 }, { level: 3 }),
  r("car", "Montar veículo", "ferreiro", "m", 12, { engine: 1, steel: 6, electronics: 2, rubber: 4, glass: 2 }, { car: 1 }, { level: 4 }),
  r("snack", "Preparar lanches", "coletor", "m", 0.5, { bread: 1.5, meat: 0.6, vegetable: 1 }, { snack: 3 }),
  r("dish", "Cozinhar pratos", "coletor", "m", 0.9, { meat: 1, vegetable: 1.5, egg: 0.6, milk: 0.6 }, { dish: 2 }, { level: 2 })
];
const WOOD = ["bench0", "bench"];
/** Onde cada receita pode ser feita. Vale para quem joga e para os empregados. */
export const MACHINES = {
  toolStone: WOOD, rope: WOOD, basket: WOOD, clothes: WOOD, trap: WOOD, net: WOOD, plank: ["bench0", "bench", "saw"], leather: WOOD, backpack: ["bench", "sewing"], furniture: ["bench", "saw"], shaft: ["bench", "saw"], shaftHard: ["bench", "saw"], gear: ["bench"], belt: ["bench"], cart: ["bench"],
  paper: ["bench"], handBook: ["bench"], garment: ["bench", "sewing"], fineFurniture: ["saw", "bench"], suit: ["sewing"], clothFiber: ["loom0", "loom"], clothWool: ["loom0", "loom"], massCloth: ["loom"], massGarment: ["assembly", "robot"],
  jerky: ["rack0"], charcoal: ["kiln"], pottery: ["kiln"], brick: ["kiln"], glass: ["kiln", "furnace"], rubber: ["kiln", "chem"], flour: ["mill0", "millstone"], bread: ["oven"], roastMeat: ["oven"], roastFish: ["oven"], soup: ["oven"],
  copperBar: ["forge0", "forge", "furnace"], bronzeBar: ["forge0", "forge"], toolCopper: ["forge0", "forge"], toolBronze: ["forge0", "forge"], sickle: ["forge0", "forge"], ironBar: ["forge", "furnace"], ironCoal: ["furnace"], toolIron: ["forge"], nail: ["forge", "press"], pipe: ["forge0", "forge", "press"], wire: ["forge0", "forge", "press"], bearing: ["forge", "press"], bearingBronze: ["forge", "press"], jewel: ["forge0", "forge"], lantern: ["forge0", "forge"],
  steel: ["furnace"], ironGear: ["press"], machine: ["press"], toolSteel: ["press"], engine: ["press"], equip: ["press"], beltRubber: ["loom", "press"], canned: ["cannery"], concrete: ["mixer"], book: ["printer"], medicine: ["chem"], soap: ["bench", "chem"],
  motor: ["press", "electro"], electronics: ["electro"], chip: ["electro"], control: ["electro"], toolPower: ["press"], appliance: ["assembly", "robot"], car: ["assembly"], snack: ["range"], dish: ["range"]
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
  clay: { node: "claypit", prof: "minerador", rate: 1.05, label: "tirando argila" },
  sand: { node: "sandpit", prof: "minerador", rate: 1.4, label: "juntando areia" },
  salt: { node: "salt", prof: "minerador", rate: 0.8, label: "raspando sal" },
  latex: { node: "rubbertree", prof: "coletor", rate: 0.5, label: "sangrando seringueiras" },
  hardwood: { node: "oldtree", prof: "coletor", rate: 0.4, label: "derrubando madeira nobre" },
  copper: { node: "copper", prof: "minerador", rate: 0.55, label: "minerando cobre" },
  tin: { node: "tin", prof: "minerador", rate: 0.35, label: "minerando estanho" },
  iron: { node: "iron", prof: "minerador", rate: 0.5, label: "minerando ferro" },
  coal: { node: "coal", prof: "minerador", rate: 0.8, label: "minerando carvão" },
  crystal: { node: "crystal", prof: "minerador", rate: 0.12, label: "minerando cristal" },
  coconut: { node: "palm", prof: "coletor", rate: 1.3, label: "colhendo cocos" },
  cactusfruit: { node: "cactus", prof: "coletor", rate: 1.2, label: "colhendo figos-da-índia" },
  mushroom: { node: "mushroom", prof: "coletor", rate: 2, label: "colhendo cogumelos" },
  honey: { node: "hive", prof: "coletor", rate: 0.9, label: "tirando mel" },
  shell: { node: "shell", prof: "coletor", rate: 1.6, label: "catando conchas" },
  obsidian: { node: "obsidian", prof: "minerador", rate: 0.6, label: "lascando obsidiana" },
  skyiron: { node: "meteor", prof: "minerador", rate: 0.5, label: "quebrando a pedra do céu" }
};

// Preço de referência dos produtos = (insumos + trabalho) / quantidade, usando a receita mais barata.
for (let pass = 0; pass < 14; pass++) {
  const best = {};
  for (const x of RECIPES) {
    if (!Object.keys(x.in).length) continue;
    const outs = Object.entries(x.out);
    const cost = Object.entries(x.in).reduce((n, [id, q]) => n + ITEMS[id].base * q, 0) + x.h * 2.1;
    for (const [id, q] of outs) if (outs.length === 1 && !["raw"].includes(ITEMS[id].cat)) best[id] = Math.min(best[id] ?? Infinity, (cost / q) * 1.06);
  }
  for (const [id, v] of Object.entries(best)) ITEMS[id].base = Math.round(v * 100) / 100;
}
