/*
 * ITENS — fonte única. Somente dados.
 * base: preço de referência das matérias-primas. O dos produtos é calculado em recipes.js
 *       a partir de insumos + trabalho, para nenhuma cadeia nascer sem sentido econômico.
 * food: rações por unidade (uma pessoa adulta come 1 por dia). spoil: fração perdida por dia.
 * want: bem que as pessoas compram para si; `days` é quanto dura e `joy` quanto alegra.
 */
const item = (id, name, cat, desc, extra = {}) => ({ id, name, cat, desc, base: 1, ...extra });

export const CATEGORIES = { raw: "Recursos naturais", food: "Alimentos", material: "Matérias-primas", tool: "Ferramentas", good: "Produtos" };

export const ITEMS = Object.fromEntries([
  item("wood", "Madeira", "raw", "Constrói, aquece no inverno e alimenta fornos.", { base: 2 }),
  item("stone", "Pedra", "raw", "Ferramentas, fundações e estradas.", { base: 2.2 }),
  item("fiber", "Fibra", "raw", "Amarra abrigos e vira tecido.", { base: 1.2 }),
  item("clay", "Argila", "raw", "Vira cerâmica e tijolo.", { base: 1.6 }),
  item("herb", "Ervas", "raw", "Base dos remédios.", { base: 3 }),
  item("hide", "Couro", "raw", "Primeira matéria das roupas.", { base: 5 }),
  item("wool", "Lã", "raw", "Tecido melhor que a fibra.", { base: 4.5 }),
  item("copper", "Minério de cobre", "raw", "O primeiro metal.", { base: 4 }),
  item("iron", "Minério de ferro", "raw", "Exige fornos quentes.", { base: 4.5 }),
  item("coal", "Carvão", "raw", "Move fornalhas, fábricas e usinas.", { base: 3 }),
  item("crystal", "Cristal de Eldor", "raw", "Raro. Joias hoje, eletrônica amanhã.", { base: 14 }),

  item("berry", "Frutas silvestres", "food", "Um quarto de ração.", { base: 1, food: 0.25, spoil: 0.14 }),
  item("fish", "Peixe", "food", "Meia ração. Melhor assado.", { base: 3, food: 0.55, spoil: 0.18 }),
  item("meat", "Carne de caça", "food", "Mais de meia ração. Melhor assada.", { base: 4.2, food: 0.7, spoil: 0.18 }),
  item("grain", "Grãos", "food", "Pouco nutritivos crus. Guardam bem e viram pão.", { base: 0.9, food: 0.15, spoil: 0.01 }),
  item("vegetable", "Hortaliças", "food", "Um terço de ração.", { base: 1.4, food: 0.35, spoil: 0.08 }),
  item("egg", "Ovos", "food", "Um terço de ração.", { base: 2, food: 0.35, spoil: 0.08 }),
  item("milk", "Leite", "food", "Quase um terço de ração.", { base: 1.8, food: 0.3, spoil: 0.2 }),
  item("meal", "Refeição assada", "food", "Uma ração completa.", { food: 1, spoil: 0.1 }),
  item("bread", "Pão", "food", "Meia ração, barata e confiável.", { food: 0.5, spoil: 0.05 }),
  item("snack", "Lanche", "food", "Rápido, barato e saboroso.", { food: 0.8, spoil: 0.25 }),
  item("dish", "Prato do chef", "food", "Alta cozinha.", { food: 1.2, spoil: 0.4 }),
  item("canned", "Conservas", "food", "Comida que quase não estraga.", { food: 0.65, spoil: 0 }),

  item("plank", "Tábuas", "material", "Construção e móveis."),
  item("brick", "Tijolos", "material", "Casas que duram gerações."),
  item("cloth", "Tecido", "material", "Vira roupa."),
  item("copperBar", "Cobre", "material", "Ferramentas, joias e fios."),
  item("ironBar", "Ferro", "material", "Ferramentas e aço."),
  item("steel", "Aço", "material", "O esqueleto da indústria."),
  item("concrete", "Concreto", "material", "Ergue prédios."),
  item("machine", "Peças de máquina", "material", "Fábricas, usinas e aparelhos."),
  item("chip", "Microchips", "material", "Cristal de Eldor em escala invisível."),
  item("engine", "Motores", "material", "O coração de todo veículo."),
  item("electronics", "Eletrônicos", "material", "Cristal, cobre e engenho."),

  item("toolStone", "Ferramentas de pedra", "tool", "Produz 25% mais que mãos nuas. Corta árvores e quebra pedra.", { tool: 1.25, uses: 90 }),
  item("toolCopper", "Ferramentas de cobre", "tool", "Produz 60% mais que mãos nuas.", { tool: 1.6, uses: 150 }),
  item("toolIron", "Ferramentas de ferro", "tool", "Dobra a produção.", { tool: 2, uses: 240 }),
  item("toolSteel", "Ferramentas de aço", "tool", "Produz duas vezes e meia.", { tool: 2.5, uses: 340 }),
  item("toolPower", "Ferramentas elétricas", "tool", "Triplica a produção.", { tool: 3.1, uses: 420 }),

  item("clothes", "Roupas de couro", "good", "Protegem do frio.", { want: { slot: "clothes", days: 22, joy: 9 } }),
  item("garment", "Roupas de tecido", "good", "Mais leves e bonitas.", { want: { slot: "clothes", days: 26, joy: 13 } }),
  item("pottery", "Cerâmica", "good", "Guarda água e comida em casa.", { want: { slot: "pottery", days: 28, joy: 6 } }),
  item("furniture", "Móveis", "good", "Conforto para a casa.", { want: { slot: "furniture", days: 60, joy: 9 } }),
  item("medicine", "Remédios", "good", "Curam doentes.", { heal: 40 }),
  item("book", "Livros", "good", "Quem lê aprende mais depressa.", { want: { slot: "book", days: 50, joy: 7 } }),
  item("jewel", "Joias", "good", "Luxo de quem prosperou.", { want: { slot: "jewel", days: 90, joy: 8, rich: true } }),
  item("soap", "Produtos de higiene", "good", "Sabão, pasta e perfume.", { want: { slot: "soap", days: 7, joy: 3 } }),
  item("fineFurniture", "Móveis finos", "good", "Madeira nobre, estofado e acabamento."),
  item("suit", "Roupas de grife", "good", "Alfaiataria para quem quer ser notado.", { want: { slot: "clothes", days: 34, joy: 20, rich: true } }),
  item("car", "Veículo", "good", "Dobra a velocidade nas ruas.", { want: { slot: "car", days: 160, joy: 16, rich: true } }),
  item("equip", "Equipamentos industriais", "good", "Mantêm as máquinas das fábricas de pé."),
  item("appliance", "Eletrodomésticos", "good", "O conforto moderno.", { want: { slot: "appliance", days: 80, joy: 12 } })
].map((i) => [i.id, i]));

export const ITEM_IDS = Object.keys(ITEMS);
export const FOODS = ITEM_IDS.filter((id) => ITEMS[id].food);
export const WANTS = ITEM_IDS.filter((id) => ITEMS[id].want);
export const TOOLS = ITEM_IDS.filter((id) => ITEMS[id].tool).sort((a, b) => ITEMS[b].tool - ITEMS[a].tool);
export const itemName = (id) => ITEMS[id]?.name || id;
