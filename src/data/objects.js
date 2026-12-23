/*
 * OBJETOS DO MUNDO — somente dados.
 * box: colisor [deslocX, deslocY, largura, altura] a partir da base (x, y).
 * item/amount: o que o nó rende até esgotar. regrow: dias até voltar. hits: golpes do jogador.
 */
export const OBJECTS = {
  tree: { box: [-9, -12, 18, 14], item: "wood", amount: 6, regrow: 8, hits: 4, tool: true, prof: "coletor", name: "árvore", verb: "Cortar árvore" },
  rock: { box: [-13, -14, 26, 16], item: "stone", amount: 8, regrow: 10, hits: 4, tool: true, prof: "minerador", name: "rocha", verb: "Quebrar rocha" },
  copper: { box: [-13, -14, 26, 16], item: "copper", amount: 5, regrow: 8, hits: 5, tool: true, tech: "mining", prof: "minerador", name: "veio de cobre", verb: "Minerar cobre" },
  iron: { box: [-13, -14, 26, 16], item: "iron", amount: 5, regrow: 8, hits: 6, tool: true, tech: "ironworks", prof: "minerador", name: "veio de ferro", verb: "Minerar ferro" },
  coal: { box: [-13, -14, 26, 16], item: "coal", amount: 6, regrow: 8, hits: 5, tool: true, tech: "mining", prof: "minerador", name: "carvão", verb: "Minerar carvão" },
  crystal: { box: [-12, -13, 24, 15], item: "crystal", amount: 2, regrow: 16, hits: 7, tool: true, tech: "mining", prof: "minerador", name: "cristal", verb: "Minerar cristal", light: 62, glow: "#8ee6ff" },
  claypit: { box: null, item: "clay", amount: 10, regrow: 3, hits: 3, prof: "minerador", name: "barreiro", verb: "Tirar argila" },
  bush: { box: null, item: "berry", amount: 6, regrow: 2, hits: 2, prof: "coletor", name: "frutas", verb: "Colher frutas" },
  reed: { box: null, item: "fiber", amount: 5, regrow: 2, hits: 2, prof: "coletor", name: "fibras", verb: "Colher fibra" },
  herb: { box: null, item: "herb", amount: 2, regrow: 3, hits: 1, prof: "coletor", name: "ervas", verb: "Colher ervas" },
  burrow: { box: null, item: "meat", amount: 4, regrow: 3, hits: 4, prof: "coletor", extra: "hide", name: "toca", verb: "Armar armadilha" },
  shoal: { box: null, item: "fish", amount: 9, regrow: 1, hits: 5, prof: "pescador", name: "cardume", verb: "Pescar", reach: 78 },
  branch: { box: null, item: "wood", amount: 1, regrow: 4, hits: 1, prof: "coletor", name: "galho", verb: "Pegar galho" },
  pebble: { box: null, item: "stone", amount: 1, regrow: 4, hits: 1, prof: "minerador", name: "pedra solta", verb: "Pegar pedra" },
  campfire: { box: [-15, -12, 30, 14], light: 230, glow: "#ff9d4a" },
  building: { box: null }
};
