/*
 * PAREDES E PISOS — somente dados. O índice na lista é o que vai para o mapa e para o save: só acrescente no fim.
 * cost: materiais por peça. look: [topo, face, sombra]. tier: 0 (precário) a 5 (luxo).
 */
export const WALLS = [null,
  { name: "Madeira bruta", cost: { wood: 1.5 }, look: ["#6f4e35", "#8a6644", "#5f422c"], tier: 0, art: "log" },
  { name: "Barro", cost: { clay: 1.5, wood: 0.5 }, look: ["#8f7852", "#b9a07a", "#8a7353"], tier: 0, art: "plain" },
  { name: "Tábua pintada", cost: { plank: 1.5 }, look: ["#8d9a94", "#c3cdc4", "#93a097"], tier: 1, art: "board" },
  { name: "Tijolo", cost: { brick: 3 }, look: ["#6f3a2e", "#9c5140", "#743628"], tier: 2, art: "brick" },
  { name: "Reboco branco", cost: { brick: 2, clay: 1 }, look: ["#a59c88", "#ddd5c2", "#b5ab94"], tier: 3, art: "plain" },
  { name: "Concreto", cost: { concrete: 2 }, look: ["#7d817d", "#a9aca8", "#80847f"], tier: 3, art: "panel" },
  { name: "Pedra lavrada", cost: { stone: 4 }, look: ["#5d625b", "#8d918a", "#666b63"], tier: 4, art: "brick" },
  { name: "Vidro e aço", cost: { steel: 0.8, concrete: 0.8 }, look: ["#4f6470", "#8fb6c4", "#5d7d8b"], tier: 5, art: "glass" }
];
export const OPENINGS = { 1: { name: "Porta", cost: { plank: 1 } }, 2: { name: "Janela", cost: { plank: 0.5, pottery: 0.3 } } };
export const FLOORS = [null,
  { name: "Terra batida", cost: {}, look: ["#75633f", "#665636"], tier: 0, art: "spots" },
  { name: "Tábuas", cost: { plank: 0.5 }, look: ["#a87a4a", "#8c623a"], tier: 1, art: "board" },
  { name: "Ladrilho", cost: { clay: 1 }, look: ["#c9c2b2", "#aaa391"], tier: 2, art: "tile" },
  { name: "Cimento", cost: { concrete: 0.4 }, look: ["#8b8e8a", "#7c7f7b"], tier: 1, art: "spots" },
  { name: "Carpete", cost: { cloth: 0.6 }, look: ["#7a4a52", "#6a3e46"], tier: 3, art: "weave" },
  { name: "Tacos de madeira nobre", cost: { plank: 1.2 }, look: ["#8a5230", "#6f3f24"], tier: 4, art: "parquet" },
  { name: "Mármore", cost: { stone: 3 }, look: ["#e2e0da", "#c6c6c4"], tier: 5, art: "tile" },
  { name: "Azulejo", cost: { clay: 1.2 }, look: ["#b9d4d8", "#93b4bb"], tier: 2, art: "tile" }
];
export const ROOFS = [["Palha", "#b08a45"], ["Telha vermelha", "#9a4a36"], ["Telha escura", "#4f5663"], ["Verde", "#4d6e55"], ["Azul", "#3f5f86"], ["Zinco", "#7c878c"], ["Vinho", "#7a3f4a"], ["Laje", "#8e918c"]];
