/*
 * CONSTRUÇÕES — somente dados.
 * w,h: tiles. cost: materiais. coin: mão de obra paga a quem constrói (em preço de referência).
 * work: horas de obra. jobs: vagas. from: melhora de. near: precisa ficar junto à serra ou à água.
 * gen: fonte de força (kind "m" eixo, "e" eletricidade; burn: carvão por hora em plena carga).
 */
const b = (id, name, group, w, h, desc, extra) => ({ id, name, group, w, h, desc, jobs: 0, housing: 0, ...extra });

export const BUILDINGS = Object.fromEntries([
  b("shelter", "Abrigo", "Moradia", 3, 3, "Galhos e fibra trançada. Duas pessoas dormem fora do vento.", { cost: { wood: 12, fiber: 8 }, coin: 6, work: 5, housing: 2, comfort: 1, rent: 0.3 }),

  b("field", "Roça", "Campo", 4, 3, "Grãos, hortaliças e linho. Segue as estações.", { cost: { wood: 8, rope: 2 }, coin: 12, work: 9, jobs: 2, prof: "agricultor", flat: true }),
  b("farm", "Fazenda", "Campo", 4, 3, "Roça com arado e celeiro: 3 vagas e metade a mais de produção.", { cost: { plank: 16, ironBar: 5, rope: 4 }, coin: 60, work: 24, jobs: 3, prof: "agricultor", from: "field", at: "field", bonus: 1.5, flat: true }),
  b("pasture", "Curral", "Campo", 4, 3, "Galinhas e rebanho. Consome grãos.", { cost: { wood: 24, rope: 6 }, coin: 24, work: 16, jobs: 2, prof: "criador", flat: true }),

  b("mine", "Mina de Eldor", "Produção", 3, 3, "Pedra, cobre, ferro, carvão e cristal. Só junto à serra.", { cost: { plank: 24, stone: 20, rope: 8 }, coin: 60, work: 36, jobs: 3, prof: "minerador", near: "ridge" }),

  b("campfire", "Fogueira", "Moradia", 1, 1, "Calor, luz e comida assada. Precisa de lenha: sem ela, apaga.", { cost: { wood: 4, stone: 2 }, coin: 0, work: 0.6, flat: true, fire: 24 }),
  b("hearth", "Fogueira de pedras", "Moradia", 1, 1, "O anel de pedras guarda o calor: cabe mais lenha e ela dura o dobro.", { cost: { stone: 14, clay: 4 }, coin: 0, work: 3, flat: true, fire: 72, from: "campfire" }),

  b("depot", "Depósito", "Comunidade", 3, 3, "Guarda 400 unidades. Os ajudantes trazem tudo para cá, e aqui a comida estraga menos.", { cost: { plank: 20, stone: 14, rope: 4 }, coin: 20, work: 20, store: 400 }),
  b("market", "Posto de troca", "Comunidade", 4, 3, "Um lugar fixo de comércio: mascates passam todo dia, com preços menos cruéis.", { cost: { plank: 30, stone: 16, rope: 8 }, coin: 40, work: 34, jobs: 1, prof: "comerciante", max: 1, public: true }),
  b("hall", "Mercado coberto", "Comunidade", 4, 3, "Pedra e tijolo: margens menores e mais espaço para mercadoria.", { cost: { brick: 60, plank: 30, nail: 40 }, coin: 120, work: 60, jobs: 2, prof: "comerciante", from: "market", max: 1, public: true }),
  b("plaza", "Praça", "Comunidade", 3, 3, "Ponto de encontro: alegria e amizades.", { cost: { stone: 40, plank: 6 }, coin: 14, work: 16, flat: true, public: true }),
  b("school", "Escola", "Comunidade", 4, 3, "Quem estuda aprende o ofício mais depressa e acerta mais nas experiências.", { cost: { plank: 30, brick: 30, glass: 6, book: 2 }, coin: 90, work: 44, jobs: 2, prof: "administrador", max: 1, public: true }),
  b("clinic", "Casa de cura", "Comunidade", 3, 3, "Trata doentes e reduz mortes.", { cost: { plank: 20, brick: 30, glass: 4, medicine: 4 }, coin: 90, work: 40, jobs: 1, prof: "artesao", max: 1, public: true }),
  b("townhall", "Prefeitura", "Comunidade", 4, 3, "Impostos, cofre público e regras para todos.", { cost: { stone: 60, plank: 40, brick: 40, glass: 8 }, coin: 160, work: 60, jobs: 1, prof: "administrador", max: 1, public: true }),

  b("waterwheel", "Roda d’água", "Energia", 3, 3, "O rio gira o eixo de dia e de noite. No inverno, gira menos.", { cost: { plank: 40, shaft: 4, gear: 8, stone: 30, rope: 8 }, coin: 60, work: 40, near: "water", gen: { kind: "m", out: 3 } }),
  b("windmill", "Cata-vento", "Energia", 3, 3, "Força de graça, quando o vento quer.", { cost: { plank: 36, cloth: 12, shaft: 3, gear: 8, stone: 16 }, coin: 60, work: 40, gen: { kind: "m", out: 2.6, wind: true } }),
  b("steamhouse", "Casa da caldeira", "Energia", 3, 3, "Queima carvão e faz girar uma fábrica inteira.", { cost: { brick: 60, steel: 14, pipe: 12, machine: 6, bearing: 6 }, coin: 160, work: 70, gen: { kind: "m", out: 9, burn: 0.9 } }),
  b("dynamo", "Usina de vapor", "Energia", 4, 4, "Vapor que vira eletricidade. Bebe carvão sem parar.", { cost: { brick: 90, steel: 30, wire: 60, machine: 14, pipe: 16, bearing: 10 }, coin: 320, work: 110, gen: { kind: "e", out: 16, burn: 1.8 } }),
  b("turbine", "Turbina do rio", "Energia", 3, 3, "Eletricidade da correnteza, sem queimar nada.", { cost: { concrete: 30, steel: 20, wire: 50, machine: 10, bearing: 10 }, coin: 260, work: 90, near: "water", gen: { kind: "e", out: 8 } }),
  b("pole", "Poste", "Energia", 1, 1, "Leva a eletricidade mais longe.", { cost: { wood: 6, wire: 6 }, coin: 4, work: 1.5, flat: true, pole: true }),
  b("shaftpost", "Mancal", "Energia", 1, 1, "Apoio de eixo: leva a força da roda ou da caldeira mais longe.", { cost: { shaft: 2, plank: 3, gear: 1 }, coin: 4, work: 2, flat: true, post: true }),

  b("forestry", "Floresta de corte", "Campo", 4, 3, "Árvores plantadas para virar madeira.", { cost: { wood: 10, rope: 2 }, coin: 20, work: 12, jobs: 3, prof: "coletor", flat: true }),
  b("plotS", "Terreno pequeno", "Terreno", 9, 8, "Chão cercado para erguer parede por parede.", { cost: { wood: 6, rope: 1 }, coin: 4, work: 0, lot: true, flat: true }),
  b("plotM", "Terreno médio", "Terreno", 12, 10, "Espaço para uma oficina ou uma casa com vários cômodos.", { cost: { wood: 14, rope: 3 }, coin: 9, work: 0, lot: true, flat: true }),
  b("plotL", "Terreno grande", "Terreno", 16, 13, "Para uma fábrica de verdade.", { cost: { plank: 24, rope: 6 }, coin: 18, work: 0, lot: true, flat: true }),

  // Obras dos outros povos: Eldor ergue as suas peça por peça.
  b("house", "Casa de toras", "Moradia", 3, 3, "Quatro pessoas e um fogão de barro.", { cost: { wood: 22, stone: 6 }, coin: 0, work: 16, clan: true }),
  b("townhouse", "Sobrado", "Moradia", 3, 3, "Tijolo, dois andares e vidraças.", { cost: { brick: 28, plank: 16 }, coin: 0, work: 26, clan: true }),
  b("apartment", "Prédio", "Moradia", 4, 3, "Doze pessoas, água encanada e luz.", { cost: { concrete: 50, steel: 10 }, coin: 0, work: 44, clan: true }),
  b("workshop", "Oficina", "Produção", 3, 3, "Bancadas e ferramentas de todos.", { cost: { wood: 16, stone: 8 }, coin: 0, work: 16, clan: true }),
  b("weaver", "Tecelagem", "Produção", 3, 3, "Teares e novelos.", { cost: { wood: 18, stone: 8 }, coin: 0, work: 18, clan: true }),
  b("bakery", "Padaria", "Produção", 3, 3, "O pão sai de madrugada.", { cost: { stone: 20, wood: 12 }, coin: 0, work: 18, clan: true }),
  b("smithy", "Ferraria", "Produção", 3, 3, "Fole, bigorna e fumaça.", { cost: { stone: 24, wood: 14 }, coin: 0, work: 22, clan: true }),
  b("factory", "Fábrica", "Produção", 4, 3, "Vapor, correias e turnos.", { cost: { brick: 40, steel: 20 }, coin: 0, work: 40, clan: true }),
  b("lab", "Laboratório", "Comunidade", 4, 3, "Aqui se pergunta antes de fazer.", { cost: { concrete: 40, glass: 30 }, coin: 0, work: 44, clan: true })
].map((x) => [x.id, x]));
/** Imóveis de peças (b.lot) têm o tamanho do próprio terreno; os demais, o do tipo. */
export const sizeOf = (b) => ({ w: b.w || BUILDINGS[b.type].w, h: b.h || BUILDINGS[b.type].h });
/** Quantas pessoas moram ali: nos imóveis de peças, quantas camas há sob telhado. */
export const housingOf = (b) => (b.lot ? b.beds || 0 : BUILDINGS[b.type].housing);

export const BUILDING_IDS = Object.keys(BUILDINGS);
export const stationOf = (type) => BUILDINGS[type].at || type;
export const ROAD = { cost: { stone: 1 }, tech: "roads" };
