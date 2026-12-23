/*
 * CONSTRUÇÕES — somente dados.
 * w,h: tiles. cost: materiais. coin: mão de obra paga a quem constrói (em preço de referência).
 * work: horas de obra. jobs: vagas. from: melhora de. per: uma para cada N habitantes (plano do conselho).
 */
const b = (id, name, group, w, h, desc, extra) => ({ id, name, group, w, h, desc, jobs: 0, housing: 0, ...extra });

export const BUILDINGS = Object.fromEntries([
  b("shelter", "Abrigo", "Moradia", 3, 3, "Peles e galhos. Abriga 4 pessoas.", { cost: { wood: 10, fiber: 6 }, coin: 6, work: 9, housing: 4, rent: 0.5 }),
  b("house", "Casa", "Moradia", 3, 3, "Paredes de barro e madeira. Abriga 6.", { cost: { wood: 18, stone: 8, clay: 8 }, coin: 24, work: 20, housing: 6, rent: 0.9, tech: "housing", from: "shelter", comfort: 5 }),
  b("townhouse", "Sobrado", "Moradia", 3, 3, "Tijolo e tábua. Abriga 10.", { cost: { brick: 18, plank: 14 }, coin: 60, work: 34, housing: 10, rent: 1.4, tech: "masonry", from: "house", comfort: 10 }),
  b("apartment", "Prédio", "Moradia", 3, 3, "Concreto e aço. Abriga 24.", { cost: { concrete: 28, steel: 8, plank: 8 }, coin: 220, work: 70, housing: 24, rent: 2, tech: "concrete", from: "townhouse", comfort: 15 }),

  b("field", "Roça", "Campo", 4, 3, "Grãos, hortaliças e linho. Segue as estações.", { cost: { wood: 6 }, coin: 6, work: 7, jobs: 2, prof: "agricultor", tech: "seeds", per: 9, flat: true }),
  b("farm", "Fazenda", "Campo", 4, 3, "Roça com arado e celeiro: 3 vagas e 35% mais produção.", { cost: { plank: 12, ironBar: 3 }, coin: 50, work: 24, jobs: 3, prof: "agricultor", tech: "rotation", from: "field", at: "field", bonus: 1.35, per: 9, flat: true }),
  b("pasture", "Curral", "Campo", 4, 3, "Galinhas e rebanho. Consome grãos.", { cost: { wood: 18, fiber: 4 }, coin: 14, work: 14, jobs: 2, prof: "criador", tech: "husbandry", per: 17, flat: true }),

  b("workshop", "Oficina", "Produção", 3, 3, "Ferramentas, cerâmica, tijolos, tábuas e móveis.", { cost: { wood: 18, stone: 10 }, coin: 20, work: 20, jobs: 2, prof: "artesao", tech: "crafts", per: 14 }),
  b("weaver", "Tecelagem", "Produção", 3, 3, "Fibra e lã viram tecido e roupa.", { cost: { wood: 18, stone: 8 }, coin: 24, work: 20, jobs: 2, prof: "artesao", tech: "weaving", per: 24 }),
  b("bakery", "Padaria", "Produção", 3, 3, "Moinho e forno: grãos viram pão, e a caça vira refeição.", { cost: { stone: 18, wood: 14, clay: 6 }, coin: 32, work: 24, jobs: 2, prof: "artesao", tech: "mill", per: 24 }),
  b("mine", "Mina de Eldor", "Produção", 3, 3, "Pedra, cobre, ferro, carvão e cristal. Só junto à serra.", { cost: { wood: 24, stone: 8 }, coin: 36, work: 28, jobs: 3, prof: "minerador", tech: "mining", per: 20, near: "ridge" }),
  b("smithy", "Ferraria", "Produção", 3, 3, "Funde metal e forja ferramentas.", { cost: { stone: 22, wood: 12, clay: 8 }, coin: 40, work: 28, jobs: 2, prof: "ferreiro", tech: "mining", per: 26 }),
  b("factory", "Fábrica", "Produção", 5, 4, "Aço, máquinas e produção em escala. 5 vagas.", { cost: { brick: 40, steel: 8, plank: 16 }, coin: 180, work: 70, jobs: 5, prof: "ferreiro", tech: "steam", bonus: 1.7, per: 28 }),
  b("lab", "Centro de tecnologia", "Produção", 4, 3, "Eletrônicos e pesquisa.", { cost: { concrete: 20, steel: 8, machine: 6 }, coin: 260, work: 70, jobs: 2, prof: "artesao", tech: "electronics", study: 14, bonus: 1.5, per: 55 }),

  b("market", "Feira", "Comércio", 4, 3, "Barracas fixas: margens menores e mais espaço.", { cost: { wood: 22, fiber: 10 }, coin: 20, work: 20, jobs: 1, prof: "comerciante", tech: "currency", max: 1, spread: -0.05, storage: 200, public: true }),
  b("hall", "Mercado coberto", "Comércio", 4, 3, "Pedra e tábua: margens ainda menores.", { cost: { brick: 26, plank: 18 }, coin: 90, work: 44, jobs: 2, prof: "comerciante", tech: "guilds", from: "market", max: 1, spread: -0.09, storage: 600, public: true }),
  b("depot", "Depósito", "Comércio", 3, 3, "Comida estraga menos. Se for seu, você carrega mais 150.", { cost: { wood: 22, stone: 10 }, coin: 18, work: 18, tech: "storage", per: 40, storage: 300 }),

  b("plaza", "Praça", "Público", 3, 3, "Ponto de encontro: alegria e amizades.", { cost: { stone: 20, wood: 6 }, coin: 14, work: 14, tech: "housing", per: 45, flat: true, joy: 6, public: true }),
  b("school", "Escola", "Público", 4, 3, "Professores geram conhecimento e jovens aprendem ofícios.", { cost: { plank: 16, brick: 14 }, coin: 60, work: 36, jobs: 2, prof: "administrador", tech: "writing", per: 45, study: 9, public: true }),
  b("townhall", "Prefeitura", "Público", 4, 3, "Impostos bem cobrados e governo. Libera o painel de administração.", { cost: { stone: 28, plank: 16, brick: 12 }, coin: 90, work: 44, jobs: 1, prof: "administrador", tech: "law", max: 1, per: 25, study: 4, public: true }),
  b("clinic", "Casa de cura", "Público", 3, 3, "Produz remédios e reduz mortes.", { cost: { brick: 14, plank: 10 }, coin: 50, work: 30, jobs: 1, prof: "artesao", tech: "medicine", per: 50, health: 0.35 }),
  b("power", "Usina", "Público", 4, 4, "Queima carvão e dá 30% mais produção a toda a cidade.", { cost: { brick: 30, steel: 14, machine: 8 }, coin: 300, work: 80, jobs: 2, prof: "ferreiro", tech: "electricity", max: 1, per: 60, public: true }),
  b("forestry", "Floresta de corte", "Campo", 4, 3, "Árvores plantadas para virar madeira.", { cost: { wood: 6 }, coin: 20, work: 10, jobs: 3, prof: "coletor", flat: true, city: true }),
  b("plotS", "Terreno pequeno", "Terreno", 9, 8, "Chão livre para erguer parede por parede.", { cost: {}, coin: 4, work: 0, lot: true, flat: true }),
  b("plotM", "Terreno médio", "Terreno", 12, 10, "Espaço para uma casa com vários cômodos.", { cost: {}, coin: 9, work: 0, lot: true, flat: true }),
  b("plotL", "Terreno grande", "Terreno", 16, 13, "Para uma mansão, uma loja ou uma fábrica.", { cost: {}, coin: 18, work: 0, lot: true, flat: true })
].map((x) => [x.id, x]));
/** Imóveis de peças (b.lot) têm o tamanho do próprio terreno; os demais, o do tipo. */
export const sizeOf = (b) => ({ w: b.w || BUILDINGS[b.type].w, h: b.h || BUILDINGS[b.type].h });
/** Quantas pessoas moram ali: nos imóveis de peças, quantas camas há sob telhado. */
export const housingOf = (b) => (b.lot ? b.beds || 0 : BUILDINGS[b.type].housing);

export const BUILDING_IDS = Object.keys(BUILDINGS);
export const stationOf = (type) => BUILDINGS[type].at || type;
export const ROAD = { cost: { stone: 1 }, tech: "roads" };
