/* COMUNIDADES VIZINHAS — cheap: o que têm de sobra; dear: o que lhes falta (fator sobre o preço de referência). x,y no mapa do mundo (0 a 1). */
export const HOME_XY = { x: 0.47, y: 0.55 };
export const COMMUNITIES = [
  { id: "rioclaro", name: "Rio Claro", desc: "Pescadores e agricultores do delta.", x: 0.8, y: 0.74, days: 1.5, pop: 14, cheap: { fish: 0.5, grain: 0.55, vegetable: 0.6, clay: 0.55, fiber: 0.6 }, dear: { wood: 1.7, toolStone: 1.6, toolCopper: 1.6, toolIron: 1.5, stone: 1.6, iron: 1.5, furniture: 1.5 } },
  { id: "serracinza", name: "Serra Cinzenta", desc: "Mineradores das montanhas.", x: 0.26, y: 0.2, days: 2, pop: 11, cheap: { stone: 0.5, copper: 0.5, iron: 0.55, coal: 0.5, crystal: 0.6 }, dear: { grain: 1.8, bread: 1.7, fish: 1.7, meal: 1.6, vegetable: 1.7, clothes: 1.6, garment: 1.6, pottery: 1.5 } },
  { id: "matalta", name: "Mata Alta", desc: "Caçadores e lenhadores da floresta velha.", x: 0.16, y: 0.76, days: 2, pop: 9, cheap: { wood: 0.5, hide: 0.55, herb: 0.5, meat: 0.6, berry: 0.6, plank: 0.7 }, dear: { pottery: 1.6, toolCopper: 1.7, toolIron: 1.7, cloth: 1.6, garment: 1.7, bread: 1.5, medicine: 1.5, jewel: 1.4 } }
];
