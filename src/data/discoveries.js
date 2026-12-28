import { ITEMS } from "./items.js";
import { FURNITURE } from "./furniture.js";
import { BUILDINGS } from "./buildings.js";
import { PROFESSIONS } from "./professions.js";
import { FINDS } from "./places.js";

/*
 * DESCOBERTAS — somente dados. Ninguém desbloqueia nada por nível, tempo ou dinheiro.
 * req: o que é preciso já saber. how: o que é preciso ter vivido (só então nasce a IDEIA).
 * A ideia vira conhecimento com um EXPERIMENTO: cost (materiais) + h (horas) em at (lugar ou máquina), que pode falhar.
 * prof: ofício que ajuda. tip: achado que garante o acerto. gives: r receitas, f móveis e máquinas, b construções, w paredes, p pisos, x texto.
 */
export const BRANCHES = {
  survive: ["Sobrevivência", "#d98a4a"], craft: ["Ofícios", "#c9a35c"], build: ["Construção", "#b5785a"], grow: ["Cultivo e criação", "#8fb35c"], metal: ["Metais", "#9fb0bd"],
  mech: ["Mecânica", "#c7b27a"], power: ["Energia", "#e6c84f"], industry: ["Indústria", "#a68fd0"], people: ["Comunidade", "#6fb5b0"], future: ["Eletrônica", "#6cc3e0"]
};
const d = (id, branch, name, desc, req, how, cost, h, at, gives = {}, x = {}) => ({ id, branch, name, desc, req, how, cost, h, at, gives, prof: "artesao", ...x });

export const DISCOVERIES = [
  /* Sobrevivência */
  d("knapping", "survive", "Pedra lascada", "Bater uma pedra na outra até sobrar um gume.", [], { "made:stone": 3, "made:wood": 2 }, { stone: 2 }, 0.5, "hand", { r: ["toolStone"] }, { sure: 1 }),
  d("volcanic", "survive", "Lâmina de vulcão", "Um vidro preto que lasca mais fino que qualquer pedra.", ["knapping", "cordage"], { "made:obsidian": 3 }, { obsidian: 1, wood: 1 }, 0.8, "hand", { r: ["toolObsidian"] }),
  d("fire", "survive", "Fazer fogo", "Girar um galho seco sobre fibra até a fumaça virar brasa.", [], { "made:wood": 4, "made:fiber": 2 }, { wood: 2, fiber: 1 }, 1, "hand", { b: ["campfire"], r: ["roastMeat", "roastFish"] }, { sure: 1 }),
  d("shelter", "survive", "Abrigo de galhos", "Galhos inclinados e fibra por cima seguram o vento.", [], { "made:wood": 8, "made:fiber": 6 }, { wood: 2, fiber: 2 }, 0.6, "hand", { b: ["shelter"] }, { sure: 1, prof: "construtor" }),
  d("cordage", "survive", "Trançar corda", "Três fibras torcidas valem mais que trinta soltas.", [], { "made:fiber": 12 }, { fiber: 4 }, 0.8, "hand", { r: ["rope"], f: ["mat"] }, { tip: "knots" }),
  d("hides", "survive", "Vestir a caça", "Raspar, secar e costurar o couro com fibra.", ["knapping"], { "made:hide": 2 }, { hide: 1, fiber: 2 }, 1.2, "hand", { r: ["clothes"] }),
  d("basketry", "survive", "Cestaria", "Corda e fibra dura, trançadas em roda, viram um cesto.", ["cordage"], { "made:rope": 3 }, { fiber: 6, rope: 1 }, 1.2, "hand", { r: ["basket"] }),
  d("nets", "survive", "Rede de pesca", "Muitos nós iguais prendem mais peixe que duas mãos.", ["cordage"], { "made:fish": 4, "made:rope": 3 }, { rope: 3 }, 1.4, "hand", { r: ["net"] }, { prof: "pescador", tip: "netnotes" }),
  d("traps", "survive", "Armadilhas", "O laço espera a noite inteira sem dormir.", ["cordage"], { "made:meat": 2, "made:rope": 3 }, { rope: 2, wood: 2 }, 1.2, "hand", { r: ["trap"] }, { prof: "coletor", tip: "trapnotes" }),
  d("torch", "survive", "Tochas", "Fogo que anda junto. Sem ele, ninguém entra numa gruta.", ["fire"], { "burn": 5 }, { wood: 1, fiber: 2 }, 0.6, "fire", { r: ["torch"] }, { prof: "coletor" }),
  d("embers", "survive", "Guardar brasas", "Um anel de pedras e barro segura o calor até de manhã.", ["fire"], { "burn": 20, "made:clay": 4 }, { stone: 6, clay: 2 }, 1.2, "fire", { b: ["hearth"], f: ["stove0"] }, { prof: "construtor" }),
  d("drying", "survive", "Defumar e secar", "Fumaça lenta tira a água da carne, e o tempo não a alcança.", ["fire"], { "made:meal": 4, "made:meat": 5 }, { meat: 2, wood: 3 }, 2, "fire", { r: ["jerky"], f: ["rack0"] }, { prof: "coletor", tip: "smokenotes", spoil: 0.8 }),
  d("herbs", "survive", "Ervas que curam", "Algumas folhas fecham a ferida. Outras a abrem.", [], { "made:herb": 4 }, { herb: 2 }, 0.8, "hand", { r: ["bandage"] }, { prof: "coletor", tip: "herbal", health: 0.05 }),
  d("charcoal", "survive", "Carvão vegetal", "Lenha abafada queima por dentro e guarda um calor muito maior.", ["embers"], { "burn": 40, "made:wood": 60 }, { wood: 12 }, 2.5, "fire", { r: ["charcoal"] }, { prof: "coletor" }),

  /* Ofícios */
  d("crafts", "craft", "Tronco de trabalho", "Um lugar firme para apoiar, cortar e prender muda tudo o que as mãos fazem.", ["knapping", "cordage", "loghouse"], { "made:toolStone": 1, "made:wood": 30 }, { wood: 6, stone: 3 }, 1.6, "hand", { f: ["bench0", "crate", "box"] }),
  d("carpentry", "craft", "Tábuas", "Cunhas abrem o tronco no sentido da fibra.", ["crafts"], { "furn:bench0": 1, "made:wood": 60 }, { wood: 10 }, 2, "m:bench0", { r: ["plank"], w: [3], p: [2] }),
  d("joinery", "craft", "Marcenaria", "Encaixes que se seguram sozinhos: mesas, camas e uma bancada de verdade.", ["carpentry"], { "made:plank": 24 }, { plank: 8, rope: 1 }, 2.5, "m:bench0", { r: ["furniture"], f: ["bench", "bed1", "chair", "table", "wardrobe1"] }),
  d("ceramics", "craft", "Cerâmica", "A argila que caiu na brasa não amolece mais na chuva.", ["embers"], { "made:clay": 12, "burn": 24 }, { clay: 6, wood: 4 }, 2, "fire", { r: ["firedPot", "pottery", "soup"], f: ["kiln", "basin", "plant"] }),
  d("tanning", "craft", "Curtume", "Casca de árvore na água e o couro para de apodrecer.", ["hides", "crafts"], { "made:hide": 7, "made:clothes": 1 }, { hide: 2, wood: 2 }, 2.4, "m:bench0", { r: ["leather", "backpack"] }),
  d("weaving", "craft", "Tecelagem", "Fios cruzados, um por cima e outro por baixo.", ["cordage", "joinery"], { "made:fiber": 60 }, { fiber: 12, plank: 2 }, 3, "m:bench", { r: ["clothFiber", "clothWool"], f: ["loom0", "bed2", "rug"], p: [5] }),
  d("sewing", "craft", "Costura", "Cortar o pano para que ele siga o corpo.", ["weaving"], { "made:cloth": 8 }, { cloth: 3 }, 2, "m:bench", { r: ["garment"], f: ["armchair", "sofa1", "painting"] }),
  d("glass", "craft", "Vidro", "Areia, carvão puro e um forno sem descanso.", ["masonry", "charcoal"], { "made:sand": 10, "made:charcoal": 20 }, { sand: 8, charcoal: 5 }, 3, "m:kiln", { r: ["glass"] }, { tip: "glassnotes" }),
  d("lamps", "craft", "Lampião", "Uma chama atrás do vidro não tem medo de vento.", ["glass", "copperwork"], { "made:glass": 4, "made:torch": 4 }, { glass: 1, copperBar: 1 }, 1.6, "m:forge0|forge", { r: ["lantern"] }, { prof: "ferreiro" }),
  d("paper", "craft", "Papel", "Fibra batida, água e uma peneira.", ["joinery"], { "made:fiber": 120, "made:cloth": 2 }, { fiber: 12, wood: 2 }, 2.6, "m:bench", { r: ["paper"] }, { tip: "papernotes" }),
  d("writing", "craft", "Escrita", "O que se aprende uma vez não precisa ser aprendido de novo.", ["paper", "tanning"], { "made:paper": 8, "level:administrador": 1 }, { paper: 6 }, 3, "m:bench", { r: ["handBook"], b: ["school"], f: ["books"], x: "Livros aumentam a chance de acertar experimentos." }, { prof: "administrador" }),
  d("finewood", "craft", "Madeira nobre", "Cada madeira tem um jeito. A mais lenta de crescer é a melhor de trabalhar.", ["joinery", "ironworks"], { "made:hardwood": 6, "level:artesao": 3 }, { hardwood: 2, nail: 2 }, 3, "m:bench", { r: ["fineFurniture", "shaftHard"], f: ["bedD", "bedL", "wardrobe2", "tableL", "sofa2", "showcase", "piano"], p: [6] }, { tip: "woodnotes" }),
  d("tailoring", "craft", "Alfaiataria", "Roupa que as pessoas olham duas vezes.", ["sewing", "mechsewing"], { "made:garment": 20, "level:artesao": 4 }, { cloth: 6, wool: 1 }, 3, "m:sewing", { r: ["suit"] }),
  d("rubber", "craft", "Borracha", "O leite das seringueiras, defumado, estica e não deixa passar água.", ["charcoal"], { "find:latexnotes": 1, "made:latex": 4 }, { latex: 3, charcoal: 1 }, 2, "m:kiln", { r: ["rubber"] }),
  d("latex", "craft", "Sangrar a seringueira", "Um corte em espiral, raso, e um pote embaixo.", ["ceramics"], { "find:latexnotes": 1 }, { pottery: 1 }, 1, "hand", { x: "Permite colher látex no brejo." }, { sure: 1, prof: "coletor" }),
  d("chemistry", "craft", "Química", "Medir, misturar, anotar. Repetir só o que deu certo.", ["glass", "writing", "plumbing"], { "made:glass": 16, "made:herb": 30 }, { glass: 4, herb: 6 }, 4, "m:bench", { f: ["chem"], r: ["soap"] }, { tip: "cementnotes" }),

  /* Construção */
  d("loghouse", "build", "Casa de toras", "Estacas em volta, toras deitadas e uma porta: um chão só seu.", ["shelter", "knapping"], { "built:shelter": 1, "made:wood": 25 }, { wood: 6 }, 1.2, "hand", { b: ["plotS"], w: [1], p: [1] }, { prof: "construtor" }),
  d("wattle", "build", "Pau a pique", "Uma trama de varas coberta de barro fecha as frestas.", ["loghouse"], { "made:clay": 10, "wall": 12 }, { clay: 5, wood: 2 }, 1.4, "hand", { w: [2] }, { prof: "construtor" }),
  d("storage", "build", "Depósito", "Chão alto, tábua firme e tudo à vista: a aldeia começa por guardar.", ["carpentry"], { "furn:crate": 2, "made:plank": 30 }, { plank: 6, stone: 4 }, 2, "hand", { b: ["depot", "plotM"] }, { prof: "construtor" }),
  d("masonry", "build", "Alvenaria", "Barro queimado em forma igual: parede que o fogo não come.", ["ceramics", "carpentry"], { "furn:kiln": 1, "made:clay": 40 }, { clay: 9, wood: 4 }, 2.6, "m:kiln", { r: ["brick"], w: [4, 5], p: [3, 8], f: ["oven"] }, { prof: "construtor" }),
  d("bridges", "build", "Pontes", "Viga, tábua e corda esticada, um passo de cada vez.", ["storage", "cordage"], { "site:bridge": 1, "made:rope": 12, "level:construtor": 1 }, { plank: 6, rope: 3 }, 2.4, "hand", { x: "Permite refazer a ponte sobre o rio." }, { prof: "construtor" }),
  d("roads", "build", "Caminhos calçados", "Pedra assentada no trilho: ninguém mais afunda na lama.", ["storage", "masonry"], { "made:stone": 150 }, { stone: 12 }, 2, "hand", { b: ["road"] }, { prof: "construtor" }),
  d("bighall", "build", "Galpões", "Vão largo precisa de viga funda e muita gente.", ["masonry", "storage"], { "wall": 90, "level:construtor": 3 }, { plank: 12, brick: 12 }, 4, "hand", { b: ["plotL"] }, { prof: "construtor" }),
  d("plumbing", "build", "Encanamento", "Cobre enrolado leva a água aonde ela não iria sozinha.", ["copperwork", "ceramics"], { "made:copperBar": 16, "made:pottery": 8 }, { copperBar: 3, pottery: 1 }, 2.4, "m:forge0|forge", { r: ["pipe"], f: ["sink", "shower", "toilet", "bath"] }, { prof: "ferreiro" }),
  d("concrete", "build", "Concreto", "Pedra que se derrama e endurece do jeito da forma.", ["masonry", "lathe"], { "find:cementnotes": 1, "made:sand": 40 }, { stone: 8, sand: 6, charcoal: 4 }, 4, "m:kiln", { r: ["concrete"], f: ["mixer"], w: [6], p: [4] }, { prof: "construtor" }),
  d("stonecut", "build", "Cantaria", "Pedra cortada tão justa que nem a faca entra.", ["masonry", "ironworks"], { "made:stone": 300, "made:toolIron": 1 }, { stone: 12 }, 4, "hand", { w: [7], p: [7], f: ["statue"] }, { prof: "construtor" }),
  d("steelframe", "build", "Vidro e aço", "Prédios que deixam a luz atravessar.", ["concrete", "steel", "glass"], { "made:steel": 40, "made:glass": 40 }, { steel: 4, glass: 6 }, 5, "m:furnace", { w: [8] }, { prof: "construtor" }),

  /* Cultivo */
  d("seeds", "grow", "Plantar", "Onde as frutas caíram no outono, nasceram mudas na primavera.", [], { "made:berry": 30, "day": 3 }, { berry: 8 }, 2, "hand", { b: ["field"], r: ["growVegetable"] }, { prof: "agricultor" }),
  d("grains", "grow", "Grãos dourados", "Sementes antigas que voltam a brotar.", ["seeds"], { "find:grainseed": 1, "made:vegetable": 15 }, { vegetable: 4 }, 2, "hand", { r: ["growGrain"], f: ["mill0"], x: "Os grãos encontrados no celeiro voltam a crescer." }, { prof: "agricultor" }),
  d("milling", "grow", "Moagem", "Grão esmagado entre duas pedras solta o que tem de bom.", ["grains"], { "made:grain": 20, "furn:mill0": 1 }, { grain: 8 }, 1.6, "m:mill0", { r: ["flour"] }),
  d("baking", "grow", "Pão", "Farinha, água e paciência perto do calor.", ["milling", "masonry"], { "made:flour": 10 }, { flour: 6, wood: 2 }, 2, "fire", { r: ["bread"] }),
  d("cookery", "grow", "Cozinha", "Fogo por baixo, chapa por cima e tempero na hora certa: comer vira gosto.", ["baking", "ironworks"], { "made:bread": 30, "level:coletor": 3 }, { bread: 4, meat: 2, herb: 1 }, 2.4, "fire", { r: ["snack", "dish"], f: ["range"] }, { prof: "coletor" }),
  d("herbgarden", "grow", "Horta de ervas", "As plantas do mato também aceitam cerca.", ["seeds", "herbs"], { "made:herb": 25 }, { herb: 5 }, 2, "hand", { r: ["growHerb"] }, { prof: "agricultor" }),
  d("irrigation", "grow", "Irrigação", "Um rego raso leva o rio até a raiz.", ["seeds", "ceramics"], { "made:vegetable": 50, "level:agricultor": 2 }, { clay: 8, plank: 4 }, 3, "hand", { r: ["growFiber"], x: "Roças rendem 25% mais." }, { prof: "agricultor", field: 1.25 }),
  d("husbandry", "grow", "Domesticação", "Um bicho alimentado todo dia no mesmo lugar para de fugir.", ["traps", "grains"], { "made:meat": 20, "made:grain": 15 }, { grain: 8, rope: 3 }, 3, "hand", { b: ["pasture"], r: ["raiseHens", "raiseHerd"] }, { prof: "criador" }),
  d("salting", "grow", "Salga", "O sal bebe a água antes da podridão.", ["drying"], { "made:salt": 3, "made:fish": 10 }, { fish: 2, salt: 1 }, 1.2, "hand", { r: ["saltFish", "cheese"] }, { prof: "coletor", tip: "saltnotes", spoil: 0.85 }),
  d("forestry", "grow", "Floresta de corte", "Para cada árvore derrubada, três mudas.", ["seeds", "storage"], { "made:wood": 400 }, { wood: 10 }, 2.4, "hand", { b: ["forestry"], r: ["fell"] }, { prof: "coletor" }),
  d("rotation", "grow", "Arado e rodízio", "Terra que descansa e terra que se abre dão o dobro.", ["irrigation", "ironworks", "husbandry"], { "find:ploughplan": 1, "made:grain": 120 }, { ironBar: 3, plank: 4 }, 4, "m:forge", { b: ["farm"], x: "Roças viram fazendas e rendem 20% mais." }, { prof: "agricultor", field: 1.2 }),
  d("mechanized", "grow", "Campo mecanizado", "Uma máquina puxa o arado que dez bois não puxam.", ["rotation", "combustion"], { "made:engine": 1, "level:agricultor": 4 }, { engine: 1, steel: 4 }, 6, "m:press", { x: "Roças e fazendas rendem 70% mais." }, { prof: "agricultor", field: 1.7 }),

  /* Metais */
  d("skymetal", "metal", "Ferro do céu", "Este metal não precisa de forno: já caiu pronto. Basta calor e paciência.", ["knapping", "fire"], { "made:skyiron": 3 }, { wood: 4 }, 1.4, "fire", { r: ["toolSky"] }, { prof: "ferreiro", sure: 1 }),
  d("mining", "metal", "Prospecção", "Pedra que mancha a mão de verde pesa diferente.", ["knapping", "torch"], { "made:stone": 50, "find:oresign": 1 }, { stone: 6 }, 1.6, "hand", { x: "Permite tirar cobre, estanho, carvão e cristal da serra. O ferro pede ferramenta de cobre." }, { prof: "minerador", sure: 1 }),
  d("copperwork", "metal", "Fundir cobre", "Pedra verde, carvão e um sopro forte: o metal escorre.", ["mining", "charcoal", "ceramics", "tanning"], { "made:copper": 8, "made:charcoal": 6 }, { copper: 4, charcoal: 4 }, 3, "m:kiln", { f: ["forge0"], r: ["copperBar", "toolCopper", "sickle"] }, { prof: "ferreiro", tip: "smeltsign" }),
  d("galleries", "metal", "Galerias", "Escorar o teto para seguir o veio serra adentro.", ["mining", "storage"], { "made:copper": 25, "level:minerador": 2 }, { plank: 10, rope: 3 }, 3, "hand", { b: ["mine"], r: ["digStone", "digClay", "digCopper", "digCoal"] }, { prof: "minerador" }),
  d("bronze", "metal", "Bronze", "Dois metais moles que juntos ficam duros.", ["copperwork"], { "find:bronzerecipe": 1, "made:tin": 2 }, { copper: 3, tin: 1, charcoal: 2 }, 2.6, "m:forge0|forge", { r: ["bronzeBar", "toolBronze"] }, { prof: "ferreiro" }),
  d("ironworks", "metal", "Ferro", "Só cede num calor que o fogo sozinho não dá. O fole resolve.", ["copperwork", "masonry"], { "made:iron": 8, "made:copperBar": 14, "level:ferreiro": 2 }, { iron: 5, charcoal: 6, leather: 1 }, 4, "m:forge0", { f: ["forge"], r: ["ironBar", "toolIron", "nail", "digIron"] }, { prof: "ferreiro" }),
  d("jewelry", "metal", "Joalheria", "Beleza também tem comprador.", ["copperwork"], { "made:crystal": 2, "level:ferreiro": 2 }, { crystal: 1, copperBar: 1 }, 3, "m:forge0|forge", { r: ["jewel", "digCrystal"] }, { prof: "ferreiro" }),
  d("steel", "metal", "Aço", "Mais sopro, carvão mais puro, e o ferro deixa de quebrar.", ["ironworks", "plumbing", "waterpower|windpower"], { "find:steelnotes": 1, "made:ironBar": 50, "level:ferreiro": 3 }, { ironBar: 6, coal: 8 }, 6, "m:forge", { f: ["furnace", "pallet"], r: ["steel", "ironCoal"] }, { prof: "ferreiro" }),

  /* Mecânica */
  d("wheel", "mech", "Roda e eixo", "Um tronco rola. Dois discos presos a um eixo levam qualquer coisa.", ["joinery"], { "made:plank": 60 }, { plank: 8 }, 2.4, "m:bench", { r: ["shaft"] }),
  d("gears", "mech", "Engrenagens", "Dente que empurra dente: o giro muda de lugar, de lado e de pressa.", ["wheel"], { "find:gearsplan": 1, "made:shaft": 2 }, { plank: 6, shaft: 1 }, 3, "m:bench", { r: ["gear", "cart"] }),
  d("belts", "mech", "Correias", "Uma tira de couro sem fim leva o giro do eixo até a máquina.", ["gears", "tanning"], { "made:leather": 6, "made:gear": 6 }, { leather: 3, gear: 1 }, 2.6, "m:bench", { r: ["belt"], b: ["shaftpost"] }),
  d("mechmill", "mech", "Moinho de mó", "O rio mói sozinho o que dois braços moíam num dia.", ["belts", "milling", "waterpower|windpower"], { "made:flour": 40 }, { gear: 3, stone: 8 }, 3, "m:bench", { f: ["millstone"] }),
  d("mechloom", "mech", "Tear mecânico", "Uma alavanca levanta metade dos fios de uma vez.", ["belts", "weaving", "ironworks", "waterpower|windpower"], { "made:cloth": 40 }, { gear: 3, belt: 1, nail: 6 }, 4, "m:bench", { f: ["loom"], r: ["massCloth"] }),
  d("bearings", "mech", "Rolamentos", "Esferas entre dois anéis: o eixo gira e quase não se gasta.", ["gears", "ironworks"], { "made:shaft": 8, "made:ironBar": 14 }, { ironBar: 3 }, 3.4, "m:forge", { r: ["bearing", "bearingBronze"] }, { prof: "ferreiro" }),
  d("mechsaw", "mech", "Serra mecânica", "Uma lâmina com dentes que nunca cansa.", ["belts", "bearings", "waterpower|windpower"], { "made:plank": 250 }, { ironBar: 4, gear: 2, belt: 1 }, 4, "m:forge", { f: ["saw"] }, { prof: "ferreiro" }),
  d("lathe", "mech", "Torno", "A peça gira, a lâmina fica parada: tudo sai igual.", ["mechsaw", "bearings"], { "find:latheplan": 1, "level:ferreiro": 3 }, { ironBar: 8, bearing: 2 }, 6, "m:forge", { f: ["press"], r: ["machine", "ironGear"] }, { prof: "ferreiro" }),
  d("mechsewing", "mech", "Máquina de costura", "A agulha desce, prende e sobe, cem vezes por minuto.", ["lathe", "sewing"], { "made:garment": 10, "made:machine": 4 }, { machine: 2, cloth: 2 }, 4, "m:press", { f: ["sewing"] }),
  d("printing", "mech", "Imprensa", "Mil cópias sem mil mãos.", ["lathe", "writing"], { "find:printplan": 1, "made:book": 3 }, { machine: 2, paper: 6 }, 4, "m:press", { f: ["printer"], r: ["book"] }, { prof: "administrador" }),
  d("conveyors", "mech", "Esteiras", "A carga anda sozinha, de um galpão ao outro.", ["lathe", "belts"], { "find:winchplan": 1, "made:belt": 12 }, { belt: 3, machine: 2 }, 5, "m:press", { x: "Permite ligar dois terrenos com uma esteira que move materiais sem carregadores." }, { prof: "ferreiro" }),

  /* Energia */
  d("waterpower", "power", "Roda d’água", "O rio empurra uma pá, depois outra, e nunca para para comer.", ["gears", "storage"], { "find:wheelplan": 1, "made:gear": 6 }, { plank: 12, gear: 2, shaft: 1 }, 4, "m:bench", { b: ["waterwheel"] }, { prof: "construtor" }),
  d("windpower", "power", "Cata-vento", "Pano esticado em quatro braços pega o que ninguém segura.", ["gears", "weaving", "storage"], { "made:cloth": 16, "made:gear": 6 }, { cloth: 4, plank: 8, shaft: 1 }, 4, "m:bench", { b: ["windmill"] }, { prof: "construtor" }),
  d("steam", "power", "Máquina a vapor", "Água fechada, fogo embaixo e um pistão que não aceita ficar parado.", ["steel", "lathe", "plumbing"], { "find:boilerplan": 1, "made:pipe": 20, "made:machine": 8 }, { steel: 6, pipe: 6, coal: 6 }, 8, "m:press", { b: ["steamhouse"] }, { prof: "ferreiro" }),
  d("wiring", "power", "Fio e isolamento", "Cobre fino por dentro, borracha por fora.", ["copperwork", "rubber"], { "made:copperBar": 30, "made:rubber": 4 }, { copperBar: 2, rubber: 1 }, 2.6, "m:forge0|forge", { r: ["wire"] }, { prof: "ferreiro" }),
  d("electricity", "power", "Eletricidade", "Um ímã que gira dentro de um anel de fios acende o que está longe.", ["steam", "wiring"], { "find:dynamoplan": 1, "made:wire": 24 }, { wire: 16, ironBar: 6, machine: 2 }, 8, "m:press", { b: ["dynamo", "pole"], f: ["lamp"] }, { prof: "ferreiro" }),
  d("motors", "power", "Motor elétrico", "A mesma máquina, lida de trás para a frente.", ["electricity"], { "find:motorplan": 1, "made:wire": 60 }, { wire: 10, ironBar: 4, bearing: 2 }, 6, "m:press", { r: ["motor", "toolPower"] }, { prof: "ferreiro" }),
  d("hydro", "power", "Turbina", "O rio ainda corre, e agora acende.", ["motors", "concrete"], { "built:waterwheel": 1, "made:concrete": 20 }, { steel: 6, wire: 12, bearing: 4 }, 7, "m:press", { b: ["turbine"] }, { prof: "ferreiro" }),

  /* Indústria */
  d("equipment", "industry", "Manutenção industrial", "Peças de reposição antes de a máquina quebrar.", ["steam"], { "made:machine": 30, "fixed": 4 }, { machine: 3, steel: 2 }, 5, "m:press", { r: ["equip"] }, { prof: "ferreiro" }),
  d("steeltools", "industry", "Ferramentas de aço", "O fio dura uma estação inteira.", ["steel", "lathe"], { "made:steel": 6 }, { steel: 3 }, 3, "m:press", { r: ["toolSteel"] }, { prof: "ferreiro" }),
  d("canning", "industry", "Conservas", "Comida fechada sem ar espera anos.", ["steam", "salting"], { "made:steel": 20, "made:vegetable": 200 }, { steel: 2, vegetable: 10 }, 4, "m:press", { f: ["cannery"], r: ["canned"] }),
  d("assembly", "industry", "Linha de montagem", "Um gesto para cada pessoa, e a peça anda.", ["motors", "conveyors"], { "find:lineplan": 1, "made:machine": 60, "pop": 12 }, { machine: 6, steel: 6, belt: 4 }, 10, "m:press", { f: ["assembly"], r: ["massGarment", "beltRubber"] }, { prof: "ferreiro" }),
  d("appliances", "industry", "Eletrodomésticos", "O motor entra em casa.", ["assembly"], { "made:motor": 6 }, { motor: 2, steel: 2 }, 6, "m:press", { r: ["appliance"], f: ["fridge1", "fridge2", "stove1", "stove2", "micro", "washer", "cooler"] }, { prof: "ferreiro" }),
  d("combustion", "industry", "Motor a combustão", "Fogo em pequenas doses, muitas vezes por segundo.", ["motors", "steeltools"], { "find:engineplan": 1, "level:ferreiro": 5 }, { steel: 8, machine: 4, pipe: 4 }, 10, "m:press", { r: ["engine"] }, { prof: "ferreiro" }),
  d("autos", "industry", "Automóvel", "Quatro rodas, um motor e uma estrada à espera.", ["combustion", "assembly", "electronics", "roads"], { "made:engine": 2, "made:rubber": 40 }, { engine: 1, steel: 10, rubber: 6 }, 14, "m:press", { r: ["car"] }, { prof: "ferreiro" }),

  /* Comunidade */
  d("ornaments", "people", "Enfeites", "Uma concha furada num fio diz a um estranho que você veio em paz.", ["cordage"], { "made:shell": 5 }, { shell: 2, fiber: 2 }, 0.8, "hand", { r: ["necklace"] }),
  d("barter", "people", "Posto de troca", "Quem sabe onde achar você volta com mais mercadoria.", ["storage"], { "sold": 40, "met:trader": 2 }, { plank: 6, rope: 2 }, 2, "hand", { b: ["market"] }, { prof: "comerciante" }),
  d("currency", "people", "Salários", "Moeda contada no fim do dia vale mais que promessa.", ["barter"], { "sold": 150, "pop": 3 }, { clay: 6, wood: 2 }, 2, "hand", { f: ["counter", "shelf", "rack"], x: "Permite pagar diárias, abrir empresas e contratar quem não trabalha só por comida." }, { prof: "comerciante" }),
  d("village", "people", "Vida em aldeia", "Gente que chega quer chão, vizinho e fogo aceso.", ["currency", "joinery"], { "pop": 6, "built:depot": 1 }, { stone: 10, plank: 6 }, 3, "hand", { b: ["plaza"], x: "Moradores com economias passam a comprar lotes, erguer casas e abrir negócios em volta." }, { prof: "administrador" }),
  d("accounting", "people", "Contabilidade", "Duas colunas: o que entrou e o que saiu.", ["currency", "writing"], { "sold": 500, "level:administrador": 2 }, { paper: 6 }, 3, "m:bench", { f: ["deskM"], b: ["hall"], x: "Gerentes e administradores cuidam das empresas e da equipe por você." }, { prof: "administrador", tip: "ledger" }),
  d("commerce", "people", "Caravanas", "Do outro lado da serra pagam melhor.", ["currency", "gears"], { "sold": 400, "made:cart": 1 }, { rope: 6, plank: 8 }, 3, "hand", { x: "Permite mandar caravanas a outras comunidades." }, { prof: "comerciante" }),
  d("medicine", "people", "Medicina", "Separar a folha que cura da que só acalma.", ["herbs", "chemistry"], { "find:herbal": 1, "made:bandage": 10 }, { herb: 8, glass: 2 }, 4, "m:chem", { r: ["medicine"], b: ["clinic"] }, { health: 0.15 }),
  d("law", "people", "Leis", "Regra escrita vale para quem manda também.", ["village", "writing"], { "find:lawcode": 1, "pop": 14 }, { paper: 8 }, 4, "m:bench", { b: ["townhall"] }, { prof: "administrador" }),
  d("banking", "people", "Banco", "Dinheiro parado de um é a obra do outro.", ["law", "accounting"], { "sold": 3000 }, { paper: 12 }, 4, "m:bench", { x: "Permite guardar dinheiro a juros e pedir empréstimos." }, { prof: "administrador" }),
  d("sanitation", "people", "Saneamento", "Água limpa entra por um lado, suja sai pelo outro.", ["medicine", "concrete"], { "made:pipe": 60, "pop": 20 }, { pipe: 12, concrete: 10 }, 6, "hand", { x: "Doenças matam muito menos." }, { prof: "construtor", health: 0.3 }),

  /* Eletrônica */
  d("electronics", "future", "Eletrônica", "O cristal decide por onde a corrente passa.", ["electricity", "chemistry"], { "find:circuitplan": 1, "made:crystal": 12 }, { crystal: 3, wire: 10, glass: 3 }, 9, "m:bench", { f: ["electro", "radio", "tv1", "aquarium"], r: ["electronics"] }),
  d("telecom", "future", "Rádio e telégrafo", "Duas máquinas iguais, distantes, falando uma com a outra.", ["electronics"], { "find:radioplan": 1, "made:electronics": 20 }, { electronics: 6, wire: 12 }, 8, "m:electro", { f: ["computer", "tv2", "console"], x: "Você negocia no mercado e administra suas empresas de qualquer lugar." }),
  d("microchip", "future", "Microchip", "Uma biblioteca de decisões numa lasca de cristal.", ["telecom"], { "made:electronics": 60, "level:artesao": 5 }, { electronics: 6, crystal: 4 }, 10, "m:electro", { r: ["chip"] }),
  d("automation", "future", "Automação", "A máquina recebe a ordem uma vez e a repete para sempre.", ["electronics", "assembly", "conveyors"], { "made:electronics": 30, "ran": 200 }, { electronics: 8, motor: 2, wire: 16 }, 12, "m:electro", { r: ["control"], f: ["controller"], x: "Uma central de comando faz até três máquinas elétricas trabalharem sem operador, dia e noite." }),
  d("robotics", "future", "Robótica", "Um braço que levanta, para e repete.", ["automation", "microchip"], { "find:roboplan": 1, "made:control": 2 }, { control: 1, motor: 4, chip: 4 }, 14, "m:electro", { f: ["robot"] })
];
export const discoveryById = Object.fromEntries(DISCOVERIES.map((x) => [x.id, x]));

/** Quem destrava o quê: um só lugar decide se uma receita, peça ou construção já é conhecida. */
export const NEED = { r: {}, f: {}, b: {}, w: {}, p: {} };
for (const x of DISCOVERIES) for (const k of Object.keys(NEED)) for (const id of x.gives[k] || []) NEED[k][id] = x.id;
export const knowsKey = (s, kind, id) => { const n = NEED[kind][id]; return !n || s.techs.has(n); };

/** Frase para uma condição de `how`. */
export function howText(key, n) {
  const [k, id] = key.split(":"); const q = n > 1 ? ` ${n}` : "";
  if (k === "made") return `${ITEMS[id].cat === "raw" || ITEMS[id].food ? "Conseguir" : "Produzir"} ${n} de ${ITEMS[id].name.toLowerCase()}`;
  if (k === "built") return `Construir: ${BUILDINGS[id].name.toLowerCase()}`; if (k === "furn") return `Ter${q || " um"} ${FURNITURE[id].name.toLowerCase()}`;
  if (k === "find") return `Encontrar: ${FINDS[id].toLowerCase()}`; if (k === "site") return "Examinar a ponte quebrada"; if (k === "level") return `${PROFESSIONS[id].name} nível ${n}`;
  return { burn: `Manter uma fogueira acesa por ${n} horas`, wall: `Erguer ${n} paredes`, day: `Viver ${n} dias aqui`, sold: `Vender ${n} em mercadorias`, met: `Negociar com o mascate ${n} vezes`, pop: `Reunir ${n} pessoas`, fixed: `Consertar ${n} máquinas`, ran: `Somar ${n} horas de máquina` }[k];
}
