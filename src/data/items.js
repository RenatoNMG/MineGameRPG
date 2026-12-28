/*
 * ITENS — fonte única. Somente dados.
 * base: preço de referência das matérias-primas. O dos produtos é calculado em recipes.js
 *       a partir de insumos + trabalho, para nenhuma cadeia nascer sem sentido econômico.
 * food: rações por unidade (uma pessoa adulta come 1 por dia). spoil: fração perdida por dia.
 * wild: só existe no mato ou nas terras distantes; o mercado não o fabrica nem encomenda.
 * want: bem que as pessoas compram para si; `days` é quanto dura e `joy` quanto alegra.
 */
// use: equipamento carregado que ajuda quem o leva. carry: carga extra. k: multiplicador da atividade.
const item = (id, name, cat, desc, extra = {}) => ({ id, name, cat, desc, base: 1, ...extra });

export const CATEGORIES = { raw: "Recursos naturais", food: "Alimentos", material: "Matérias-primas", tool: "Ferramentas", equip: "Equipamentos", good: "Produtos" };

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

  item("sand", "Areia", "raw", "Com calor bastante, vira vidro.", { base: 1.4 }),
  item("tin", "Minério de estanho", "raw", "Mole e claro. Só existe longe do vale.", { base: 7 }),
  item("hardwood", "Madeira nobre", "raw", "Fibra fechada. Eixos e móveis que duram.", { base: 9 }),
  item("latex", "Látex", "raw", "Leite de seringueira. Vira borracha no fogo.", { base: 5 }),
  item("salt", "Sal", "raw", "Guarda a comida por muito tempo.", { base: 4 }),

  item("berry", "Frutas silvestres", "food", "Um quarto de ração.", { base: 1, food: 0.25, spoil: 0.14 }),
  item("fish", "Peixe", "food", "Meia ração. Melhor assado.", { base: 3, food: 0.55, spoil: 0.18 }),
  item("meat", "Carne de caça", "food", "Mais de meia ração. Melhor assada.", { base: 4.2, food: 0.7, spoil: 0.18 }),
  item("grain", "Grãos", "food", "Pouco nutritivos crus. Guardam bem e viram pão.", { base: 0.9, food: 0.15, spoil: 0.01 }),
  item("vegetable", "Hortaliças", "food", "Um terço de ração.", { base: 1.4, food: 0.35, spoil: 0.08 }),
  item("egg", "Ovos", "food", "Um terço de ração.", { base: 2, food: 0.35, spoil: 0.08 }),
  item("milk", "Leite", "food", "Quase um terço de ração.", { base: 1.8, food: 0.3, spoil: 0.2 }),
  item("meal", "Refeição assada", "food", "Uma ração completa.", { food: 1, spoil: 0.1 }),
  item("jerky", "Carne seca", "food", "Leve, dura e guarda bem.", { food: 0.8, spoil: 0.01 }),
  item("soup", "Sopa", "food", "Rende muito com pouco.", { food: 1.1, spoil: 0.3 }),
  item("cheese", "Queijo", "food", "Leite que aprendeu a durar.", { food: 0.7, spoil: 0.02 }),
  item("bread", "Pão", "food", "Meia ração, barata e confiável.", { food: 0.5, spoil: 0.05 }),
  item("snack", "Lanche", "food", "Rápido, barato e saboroso.", { food: 0.8, spoil: 0.25 }),
  item("dish", "Prato do chef", "food", "Alta cozinha.", { food: 1.2, spoil: 0.4 }),
  item("canned", "Conservas", "food", "Comida que quase não estraga.", { food: 0.65, spoil: 0 }),

  item("coconut", "Coco", "food", "Água e polpa. Quase meia ração.", { base: 2.4, food: 0.45, spoil: 0.03, wild: 1 }),
  item("cactusfruit", "Figo-da-índia", "food", "Doce, depois de tirar os espinhos.", { base: 2.2, food: 0.4, spoil: 0.08, wild: 1 }),
  item("mushroom", "Cogumelos", "food", "Um quinto de ração. Nascem na sombra.", { base: 1.2, food: 0.22, spoil: 0.12, wild: 1 }),
  item("honey", "Mel", "food", "Não estraga nunca. Vale o ferrão.", { base: 6, food: 0.6, spoil: 0, wild: 1 }),
  item("shell", "Conchas", "raw", "Só a praia dá. Enfeitam e viram troca.", { base: 3.4, wild: 1 }),
  item("obsidian", "Obsidiana", "raw", "Vidro que o vulcão cuspiu. Corta mais que pedra.", { base: 7, wild: 1 }),
  item("skyiron", "Ferro do céu", "raw", "Caiu numa noite de fogo. Já veio puro.", { base: 26, wild: 1 }),

  item("rope", "Corda", "material", "Amarra, iça e segura."),
  item("leather", "Couro curtido", "material", "Não apodrece. Correias, foles e mochilas."),
  item("charcoal", "Carvão vegetal", "material", "Queima mais quente que a lenha."),
  item("flour", "Farinha", "material", "Grão moído."),
  item("glass", "Vidro", "material", "Janelas, frascos e lampiões."),
  item("paper", "Papel", "material", "Guarda o que a memória perde."),
  item("nail", "Pregos", "material", "Prendem melhor que corda."),
  item("shaft", "Eixo", "material", "Leva o giro de um ponto a outro."),
  item("gear", "Engrenagens", "material", "Trocam força por velocidade."),
  item("belt", "Correia", "material", "Liga o eixo à máquina."),
  item("bearing", "Rolamentos", "material", "Fazem o eixo girar sem se gastar."),
  item("pipe", "Canos", "material", "Levam água e vapor."),
  item("wire", "Fio de cobre", "material", "Leva a eletricidade."),
  item("rubber", "Borracha", "material", "Veda, isola e amortece."),
  item("motor", "Motor elétrico", "material", "Eletricidade que vira giro."),
  item("bronzeBar", "Bronze", "material", "Mais duro que o cobre."),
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
  item("toolObsidian", "Ferramentas de obsidiana", "tool", "Produz 45% mais que mãos nuas. Afiadas e quebradiças.", { tool: 1.45, uses: 110, wild: 1 }),
  item("toolSky", "Ferramentas do céu", "tool", "Produz 70% mais que mãos nuas e abre o que a pedra não abre.", { tool: 1.7, uses: 420, wild: 1 }),
  item("toolCopper", "Ferramentas de cobre", "tool", "Produz 60% mais que mãos nuas.", { tool: 1.6, uses: 150 }),
  item("toolBronze", "Ferramentas de bronze", "tool", "Produz 80% mais que mãos nuas. Quebra o que o cobre não quebra.", { tool: 1.8, uses: 260 }),
  item("toolIron", "Ferramentas de ferro", "tool", "Dobra a produção.", { tool: 2, uses: 240 }),
  item("toolSteel", "Ferramentas de aço", "tool", "Produz duas vezes e meia.", { tool: 2.5, uses: 340 }),
  item("toolPower", "Ferramentas elétricas", "tool", "Triplica a produção.", { tool: 3.1, uses: 420 }),

  item("torch", "Tocha", "equip", "Luz para entrar no escuro. Gasta-se em uma exploração."),
  item("lantern", "Lampião", "equip", "Luz firme, que o vento não apaga. Dura muitas explorações."),
  item("basket", "Cesto", "equip", "Leva 30 unidades a mais.", { carry: 30 }),
  item("backpack", "Mochila de couro", "equip", "Leva 70 unidades a mais.", { carry: 70 }),
  item("cart", "Carrinho de mão", "equip", "Leva 160 unidades a mais.", { carry: 160 }),
  item("net", "Rede de pesca", "equip", "Dobra a pesca.", { k: { fish: 2 } }),
  item("trap", "Armadilha", "equip", "Dobra a caça.", { k: { meat: 2 } }),
  item("sickle", "Foice", "equip", "Colhe fibra, fruta e erva 60% mais depressa.", { k: { fiber: 1.6, berry: 1.6, herb: 1.6 } }),
  item("bandage", "Curativo", "good", "Fecha feridas.", { heal: 18 }),
  item("clothes", "Roupas de couro", "good", "Protegem do frio.", { want: { slot: "clothes", days: 22, joy: 9 } }),
  item("garment", "Roupas de tecido", "good", "Mais leves e bonitas.", { want: { slot: "clothes", days: 26, joy: 13 } }),
  item("pottery", "Cerâmica", "good", "Guarda água e comida em casa.", { want: { slot: "pottery", days: 28, joy: 6 } }),
  item("furniture", "Móveis", "good", "Conforto para a casa.", { want: { slot: "furniture", days: 60, joy: 9 } }),
  item("necklace", "Colar de conchas", "good", "O melhor presente que a praia dá. Outros povos trocam muito por ele.", { wild: 1 }),
  item("medicine", "Remédios", "good", "Curam doentes.", { heal: 40 }),
  item("book", "Livros", "good", "Quem lê aprende mais depressa.", { want: { slot: "book", days: 50, joy: 7 } }),
  item("jewel", "Joias", "good", "Luxo de quem prosperou.", { want: { slot: "jewel", days: 90, joy: 8, rich: true } }),
  item("soap", "Produtos de higiene", "good", "Sabão, pasta e perfume.", { want: { slot: "soap", days: 7, joy: 3 } }),
  item("fineFurniture", "Móveis finos", "good", "Madeira nobre, estofado e acabamento."),
  item("suit", "Roupas de grife", "good", "Alfaiataria para quem quer ser notado.", { want: { slot: "clothes", days: 34, joy: 20, rich: true } }),
  item("car", "Veículo", "good", "Dobra a velocidade nas ruas.", { want: { slot: "car", days: 160, joy: 16, rich: true } }),
  item("equip", "Equipamentos industriais", "good", "Mantêm as máquinas das fábricas de pé."),
  item("control", "Painel de controle", "good", "O cérebro de uma linha automática."),
  item("appliance", "Eletrodomésticos", "good", "O conforto moderno.", { want: { slot: "appliance", days: 80, joy: 12 } })
].map((i) => [i.id, i]));

export const ITEM_IDS = Object.keys(ITEMS);
export const FOODS = ITEM_IDS.filter((id) => ITEMS[id].food);
export const WANTS = ITEM_IDS.filter((id) => ITEMS[id].want);
export const TOOLS = ITEM_IDS.filter((id) => ITEMS[id].tool).sort((a, b) => ITEMS[b].tool - ITEMS[a].tool);
export const itemName = (id) => ITEMS[id]?.name || id;
