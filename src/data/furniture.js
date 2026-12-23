/*
 * MÓVEIS E MÁQUINAS — somente dados.
 * goods: mercadorias que compõem a peça (é delas que sai o preço, e elas saem do estoque da loja de móveis).
 * w,h em tiles. walk: dá para passar por cima. on: quem usa fica sobre a peça (cama, sofá, cadeira).
 * Efeitos por hora de uso: sleep (energia), hyg (higiene), fun (diversão), sit (energia sentado).
 * cook: nível da cozinha. food: rações guardadas sem estragar. beauty: decoração. light: luz à noite.
 * cap: unidades expostas em loja. store: unidades de depósito. machine: velocidade de produção, vagas em jobs, consumo em power.
 */
const f = (id, name, cat, goods, x = {}) => ({ id, name, cat, goods, w: 1, h: 1, tier: 1, ...x });
export const FURN_CATS = { quarto: "Quarto", sala: "Sala", cozinha: "Cozinha", banheiro: "Banheiro", decor: "Decoração", loja: "Comércio", maquina: "Máquinas", estoque: "Estoque" };

export const FURNITURE = Object.fromEntries([
  f("mat", "Esteira", "quarto", { fiber: 4 }, { tier: 0, sleep: 8.5, beds: 1, on: 1, walk: 1 }),
  f("bed1", "Cama simples", "quarto", { furniture: 1 }, { sleep: 11, beds: 1, on: 1 }),
  f("bed2", "Cama macia", "quarto", { furniture: 1, cloth: 3 }, { tier: 2, sleep: 13, beds: 1, on: 1, beauty: 1 }),
  f("bedD", "Cama de casal", "quarto", { furniture: 2, cloth: 4 }, { w: 2, tier: 3, sleep: 14, beds: 2, on: 1, beauty: 2 }),
  f("bedL", "Cama de luxo", "quarto", { fineFurniture: 2, cloth: 5 }, { w: 2, tier: 5, sleep: 17, beds: 2, on: 1, beauty: 6 }),
  f("wardrobe1", "Guarda-roupa", "quarto", { furniture: 1 }, { tier: 1, dress: 1 }),
  f("wardrobe2", "Closet de madeira nobre", "quarto", { fineFurniture: 1 }, { tier: 4, dress: 2, beauty: 3 }),

  f("chair", "Cadeira", "sala", { furniture: 0.3 }, { sit: 1.5, on: 1, walk: 1 }),
  f("armchair", "Poltrona", "sala", { furniture: 0.6, cloth: 2 }, { tier: 2, sit: 2.5, on: 1, beauty: 1 }),
  f("sofa1", "Sofá", "sala", { furniture: 1, cloth: 3 }, { w: 2, tier: 2, sit: 3, on: 1, beauty: 1 }),
  f("sofa2", "Sofá de couro", "sala", { fineFurniture: 1, hide: 4 }, { w: 2, tier: 4, sit: 4, on: 1, beauty: 4 }),
  f("table", "Mesa", "sala", { furniture: 0.6 }, { dine: 1 }),
  f("tableL", "Mesa de jantar", "sala", { fineFurniture: 0.8 }, { w: 2, tier: 4, dine: 2, beauty: 3 }),
  f("radio", "Rádio", "sala", { electronics: 0.5 }, { tier: 1, fun: 9, watts: 1 }),
  f("tv1", "Televisão", "sala", { electronics: 1.5 }, { tier: 2, fun: 16, watts: 1 }),
  f("tv2", "Televisão grande", "sala", { electronics: 4 }, { w: 2, tier: 4, fun: 24, watts: 2, beauty: 1 }),
  f("console", "Videogame", "sala", { electronics: 2.5 }, { tier: 3, fun: 26, watts: 1 }),
  f("piano", "Piano", "sala", { fineFurniture: 3 }, { w: 2, tier: 5, fun: 22, beauty: 6 }),
  f("books", "Estante de livros", "sala", { furniture: 0.7, book: 2 }, { tier: 2, fun: 10, learn: 1, beauty: 2 }),
  f("computer", "Computador", "sala", { furniture: 0.5, electronics: 3 }, { tier: 3, fun: 14, pc: 1, watts: 1 }),

  f("box", "Caixa de mantimentos", "cozinha", { wood: 4 }, { tier: 0, food: 6 }),
  f("fridge1", "Geladeira", "cozinha", { appliance: 1 }, { tier: 2, food: 24, watts: 2 }),
  f("fridge2", "Geladeira duplex", "cozinha", { appliance: 2, steel: 1 }, { tier: 4, food: 60, watts: 2, beauty: 1 }),
  f("stove0", "Fogão a lenha", "cozinha", { stone: 8 }, { tier: 0, cook: 1 }),
  f("stove1", "Fogão a gás", "cozinha", { appliance: 1 }, { tier: 2, cook: 2 }),
  f("stove2", "Cozinha completa", "cozinha", { appliance: 2, fineFurniture: 0.5 }, { w: 2, tier: 4, cook: 3, beauty: 2 }),
  f("micro", "Micro-ondas", "cozinha", { appliance: 0.6 }, { tier: 2, cook: 1, quick: 1, watts: 1 }),
  f("sink", "Pia", "cozinha", { pottery: 2, copperBar: 0.5 }, { tier: 1, hyg: 14, wash: 1 }),

  f("basin", "Bacia e jarro", "banheiro", { pottery: 1 }, { tier: 0, hyg: 26 }),
  f("shower", "Chuveiro", "banheiro", { pottery: 3, copperBar: 1.5 }, { tier: 2, hyg: 80 }),
  f("bath", "Banheira", "banheiro", { pottery: 6, copperBar: 2 }, { w: 2, tier: 4, hyg: 90, fun: 8, on: 1, beauty: 3 }),
  f("toilet", "Vaso sanitário", "banheiro", { pottery: 2 }, { tier: 1, wc: 1, hyg: 22 }),
  f("washer", "Máquina de lavar", "banheiro", { appliance: 1 }, { tier: 3, dress: 1, watts: 1 }),

  f("lamp", "Luminária", "decor", { copperBar: 0.5, cloth: 0.5 }, { tier: 1, light: 120, beauty: 1, watts: 0.3 }),
  f("plant", "Planta", "decor", { pottery: 1, herb: 1 }, { tier: 1, beauty: 2 }),
  f("rug", "Tapete", "decor", { cloth: 3 }, { w: 2, tier: 2, beauty: 2, walk: 1, flat: 1 }),
  f("painting", "Cavalete com quadro", "decor", { cloth: 1, herb: 2, plank: 1 }, { tier: 3, beauty: 5 }),
  f("aquarium", "Aquário", "decor", { pottery: 3, electronics: 0.5, fish: 1 }, { tier: 4, beauty: 6, light: 60 }),
  f("statue", "Escultura de cristal", "decor", { stone: 4, crystal: 1 }, { tier: 5, beauty: 10, light: 50 }),

  f("counter", "Balcão de caixa", "loja", { furniture: 0.8 }, { counter: 1 }),
  f("shelf", "Prateleira", "loja", { furniture: 0.8 }, { cap: 30 }),
  f("cooler", "Expositor refrigerado", "loja", { appliance: 1 }, { tier: 2, cap: 40, cold: 1, watts: 2 }),
  f("rack", "Arara de roupas", "loja", { furniture: 0.6 }, { cap: 16 }),
  f("showcase", "Vitrine", "loja", { fineFurniture: 0.6 }, { tier: 3, cap: 14, beauty: 2, light: 60 }),
  f("range", "Fogão industrial", "loja", { appliance: 2, steel: 2 }, { w: 2, tier: 3, kitchen: 1 }),

  f("bench", "Bancada de trabalho", "maquina", { plank: 5 }, { tier: 0, machine: 0.8, jobs: 1, power: 0 }),
  f("kiln", "Forno de cerâmica", "maquina", { stone: 12, clay: 6 }, { tier: 1, machine: 1.4, jobs: 1, power: 0 }),
  f("oven", "Forno de padaria", "maquina", { brick: 10, ironBar: 2 }, { tier: 1, machine: 1.5, jobs: 1, power: 0.5 }),
  f("sewing", "Máquina de costura", "maquina", { machine: 1, plank: 2 }, { tier: 1, machine: 1.4, jobs: 1, power: 0.3 }),
  f("loom", "Tear mecânico", "maquina", { machine: 2, plank: 4 }, { w: 2, tier: 2, machine: 2, jobs: 1, power: 1 }),
  f("saw", "Serra industrial", "maquina", { machine: 2, steel: 2 }, { w: 2, tier: 2, machine: 2.2, jobs: 1, power: 1.2 }),
  f("forge", "Forja", "maquina", { brick: 8, ironBar: 3 }, { tier: 1, machine: 1.3, jobs: 1, power: 0.3 }),
  f("furnace", "Alto-forno", "maquina", { brick: 18, steel: 5 }, { w: 2, h: 2, tier: 3, machine: 2.4, jobs: 2, power: 1.5 }),
  f("press", "Prensa e torno", "maquina", { machine: 4, steel: 4 }, { w: 2, tier: 3, machine: 2, jobs: 1, power: 1.8 }),
  f("mixer", "Central de concreto", "maquina", { machine: 2, steel: 3 }, { w: 2, tier: 2, machine: 2, jobs: 1, power: 1 }),
  f("cannery", "Enlatadora", "maquina", { machine: 3, steel: 2 }, { w: 2, tier: 2, machine: 2, jobs: 1, power: 1 }),
  f("printer", "Gráfica", "maquina", { machine: 2, steel: 1 }, { w: 2, tier: 2, machine: 1.8, jobs: 1, power: 0.8 }),
  f("chem", "Laboratório químico", "maquina", { machine: 1, pottery: 4, electronics: 1 }, { w: 2, tier: 3, machine: 1.6, jobs: 1, power: 0.8 }),
  f("electro", "Bancada eletrônica", "maquina", { machine: 2, electronics: 2 }, { w: 2, tier: 3, machine: 1.6, jobs: 1, power: 1 }),
  f("assembly", "Linha de montagem", "maquina", { machine: 8, steel: 8, electronics: 4 }, { w: 3, tier: 4, machine: 2.2, jobs: 2, power: 3 }),
  f("robot", "Célula robotizada", "maquina", { machine: 8, steel: 6, chip: 5 }, { w: 2, tier: 5, machine: 4, jobs: 1, power: 4 }),

  f("crate", "Caixotes", "estoque", { wood: 6 }, { tier: 0, store: 80 }),
  f("pallet", "Porta-paletes", "estoque", { steel: 3 }, { w: 2, tier: 2, store: 260 }),
  f("deskM", "Mesa de escritório", "estoque", { furniture: 1 }, { tier: 1, office: 1 })
].map((x) => [x.id, x]));
export const FURN_IDS = Object.keys(FURNITURE);
