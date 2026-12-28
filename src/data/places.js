/*
 * LUGARES A EXPLORAR — somente dados. Cada lugar tem camadas: só se chega à seguinte depois da anterior.
 * need: tool (força mínima da ferramenta), tech (conhecimento), items (materiais gastos), light (1: tocha ou lampião; 2: só lampião).
 * need.finds: achados que é preciso ter em mãos. far: fica nas terras novas (world/lands.js).
 * h: horas. risk: chance de se machucar. items: o que se leva. finds: achados (FINDS). clue: lugares que passam a constar no mapa.
 */
const p = (id, name, c, r, look, desc, stages) => ({ id, name, c, r, look, desc, stages });
const s = (name, h, lore, x = {}) => ({ name, h, lore, risk: 0, need: {}, items: {}, finds: [], clue: [], ...x });

export const PLACES = [
  p("camp", "Acampamento abandonado", 68, 90, "camp", "Cinzas frias, uma lona rasgada. Alguém passou por aqui há muitos invernos.", [
    s("Revirar as cinzas", 0.8, "Um caderno molhado. Só uma página se lê: “O rio move pedra maior que um boi. O velho moinho provava isso.”", { items: { fiber: 6, hide: 1, stone: 2 }, clue: ["mill", "hut"] })]),
  p("hollow", "Árvore oca", 44, 74, "hollow", "Um tronco enorme, vazio por dentro. Há marcas de faca na casca.", [
    s("Olhar dentro do tronco", 0.6, "Um cordão velho, com sete nós diferentes. Quem o fez sabia muito bem o que segurava cada um.", { items: { fiber: 8, berry: 6 }, finds: ["knots"] })]),
  p("hut", "Cabana do caçador", 37, 92, "hut", "O telhado cedeu, mas as paredes ainda seguram o vento.", [
    s("Entrar pela porta caída", 1, "Laços de corda pendem do teto. Pela posição dá para entender como a armadilha se fecha.", { risk: 0.08, items: { hide: 3, rope: 2 }, finds: ["trapnotes"] }),
    s("Descer ao porão", 1.5, "Ganchos, cinza de lenha verde e um cheiro que não saiu. Aqui se defumava carne para o inverno inteiro.", { need: { light: 1 }, risk: 0.12, items: { salt: 3, leather: 1 }, finds: ["smokenotes"], clue: ["saltworks"] })]),
  p("circle", "Círculo de pedras", 76, 69, "stones", "Doze pedras em pé. A sombra de uma delas aponta para a serra.", [
    s("Estudar as pedras", 1, "Há desenhos riscados: um forno, uma pedra verde dentro do fogo e, saindo dele, uma lâmina.", { items: { stone: 6 }, finds: ["smeltsign"], clue: ["cave", "mine"] })]),
  p("cave", "Gruta do pé da serra", 64, 24, "cave", "Um corredor escuro que respira ar frio.", [
    s("Entrar com luz", 1.5, "As paredes têm veios esverdeados. Onde a água escorre, a pedra mancha a mão de cobre.", { need: { light: 1 }, risk: 0.15, items: { copper: 5, coal: 3 }, finds: ["oresign"] }),
    s("Descer o poço com corda", 2.5, "No fundo, um salão. Alguém guardou aqui minério de duas cores, separado em montes iguais.", { need: { light: 1, items: { rope: 4 } }, risk: 0.25, items: { copper: 6, tin: 3, coal: 4 }, clue: ["village"] }),
    s("Seguir o rio subterrâneo", 3.5, "A água some numa fenda e a luz do lampião se parte em mil cores: a parede inteira é cristal.", { need: { light: 2, tool: 1.6, items: { rope: 6 } }, risk: 0.3, items: { crystal: 5 }, clue: ["altar"] })]),
  p("mine", "Mina abandonada", 43, 24, "mine", "Trilhos podres saem de uma boca de madeira. Uma tábua avisa: FECHADA.", [
    s("Arrancar as tábuas", 1.5, "Picaretas sem cabo, lanternas sem óleo. O último turno saiu daqui com pressa.", { need: { tool: 1.25 }, risk: 0.12, items: { coal: 6, iron: 3, plank: 4 } }),
    s("Escorar a galeria", 4, "Um guincho com manivela, roldanas e uma correia sem fim: a carga andava sozinha, sem ninguém nas costas.", { need: { light: 1, items: { plank: 10, rope: 4 } }, risk: 0.22, items: { iron: 8, ironBar: 2, rope: 3 }, finds: ["winchplan"] }),
    s("Abrir a sala do capataz", 4, "Um diário: “Se o sopro for mais forte e o carvão mais puro, o ferro sai outro. Não quebra. Não entorta.”", { need: { light: 2, tool: 1.8 }, risk: 0.25, items: { coal: 12, iron: 8 }, finds: ["steelnotes", "ledger"] })]),
  p("mill", "Moinho em ruínas", 103, 58, "mill", "A roda está quebrada, mas ainda se vê como o rio a empurrava.", [
    s("Examinar o que sobrou", 1.5, "Rodas com dentes de madeira. Uma gira deitada, a outra em pé: a força muda de direção sem se perder.", { items: { plank: 3, grain: 4 }, finds: ["gearsplan"] }),
    s("Desmontar o eixo", 3, "Medidas riscadas no próprio eixo: quantas pás, que ângulo, que altura de água. Dá para refazer.", { need: { tool: 1.6, items: { rope: 4 } }, risk: 0.18, items: { hardwood: 2 }, finds: ["wheelplan"] })]),
  p("bridge", "Ponte quebrada", 104, 78, "bridge", "Os pilares de pedra resistiram. Faltam o tabuleiro e coragem.", [
    s("Medir o vão", 1, "Quarenta passos de margem a margem. Com vigas, tábuas e muita corda, volta a dar passagem.", { clue: ["glassworks"] }),
    s("Refazer o tabuleiro", 9, "A última tábua entrou no lugar. Do outro lado, a mata fechada cobre o que um dia foi estrada.", { need: { tech: "bridges", items: { wood: 24, plank: 28, rope: 8 } }, risk: 0.1, opens: "bridge", clue: ["library"] })]),
  p("barn", "Celeiro tombado", 86, 100, "hut", "O vento derrubou o celeiro, mas o porão de pedra continua seco.", [
    s("Procurar no porão", 1.2, "Um pote lacrado com cera. Dentro, sementes pesadas e douradas, de uma planta que não nasce mais aqui.", { risk: 0.05, items: { fiber: 4 }, finds: ["grainseed"] }),
    s("Levantar as vigas", 3, "Debaixo de tudo, uma lâmina curva presa a uma vara. Puxada por um animal, ela abre a terra inteira.", { need: { tool: 1.6 }, risk: 0.18, items: { hardwood: 3, ironBar: 1 }, finds: ["ploughplan"] })]),
  p("boat", "Barco encalhado", 38, 106, "boat", "Metade na areia, metade no lodo. A rede apodreceu presa ao mastro.", [
    s("Soltar a rede", 0.8, "Malhas todas iguais, feitas com uma agulha de osso que ainda está aqui.", { items: { rope: 2, fish: 2 }, finds: ["netnotes"] }),
    s("Abrir o baú do porão", 2, "Garrafas de vidro grosso, areia branca num saco e algumas moedas de um lugar que não existe mais.", { need: { tool: 1.25, light: 1 }, risk: 0.1, items: { sand: 6, coal: 2 }, coins: 12, clue: ["glassworks"] })]),
  p("tower", "Torre de vigia", 88, 31, "tower", "A escada caiu. Lá em cima ainda há um telhado.", [
    s("Subir pela corda", 2, "Dali se vê o vale inteiro: a gruta, o brejo, o rio e, ao longe, muros quebrados no meio da mata.", { need: { items: { rope: 5 } }, risk: 0.2, items: { copperBar: 1 }, reveal: 34, clue: ["village", "hermit", "library", "barn", "boat"] })]),
  p("hermit", "Casa do eremita", 78, 114, "hut", "Uma casa sobre estacas, no meio do brejo. Potes por toda parte.", [
    s("Ler os potes", 1.5, "Cada pote tem um desenho de folha e um de gente: tosse, febre, ferida. É um livro de remédios sem letras.", { items: { herb: 8, pottery: 2 }, finds: ["herbal"] }),
    s("Seguir a trilha de talhos", 2, "Nas árvores do brejo, cortes em espiral pingam um leite branco. Seco no fogo, ele estica e não deixa passar água.", { need: { tool: 1.25 }, items: { latex: 5 }, finds: ["latexnotes"] })]),
  p("village", "Aldeia esquecida", 97, 8, "ruin", "Casas de pedra baixas, escondidas do mundo pela serra.", [
    s("Entrar na casa do ferreiro", 2, "Nove partes de cobre, uma de estanho. Está gravado na bigorna, para ninguém esquecer.", { items: { tin: 6, copperBar: 3 }, finds: ["bronzerecipe"] }),
    s("Abrir o salão", 3, "Uma lista de regras na parede: quem decide, quem guarda, como se divide. Era um povo pequeno e organizado.", { need: { light: 1, tool: 1.6 }, risk: 0.12, items: { bronzeBar: 2, pottery: 2 }, finds: ["lawcode"] })]),
  p("altar", "Altar de cristal", 27, 8, "stones", "Placas de cristal ligadas por fios de cobre verde. Não parece um altar.", [
    s("Copiar os desenhos", 4, "Os fios não são enfeite: levam alguma coisa de uma placa à outra, e o cristal decide por onde ela passa.", { need: { light: 2 }, items: { crystal: 4, wire: 3 }, finds: ["circuitplan"] })]),
  p("glassworks", "Vidraria arruinada", 121, 60, "ruin", "Um forno redondo e o chão coberto de gotas de vidro.", [
    s("Limpar o forno", 2, "Areia, cinza e calor sem descanso. As contas do mestre estão riscadas na parede.", { items: { glass: 4, sand: 6 }, finds: ["glassnotes"] }),
    s("Arrombar o depósito", 3, "Frascos com tampa, balança e um caderno de misturas. O cimento dos antigos era cinza de forno com cal.", { need: { tool: 1.8 }, risk: 0.15, items: { glass: 6 }, finds: ["cementnotes"] })]),
  p("library", "Biblioteca soterrada", 138, 36, "ruin", "Uma cúpula enterrada até a metade. Pela rachadura, estantes.", [
    s("Escorregar pela rachadura", 2.5, "Livros feitos de fibra batida. Quase tudo virou pó, mas o jeito de fazer a folha ficou claro.", { need: { light: 1, items: { rope: 4 } }, risk: 0.18, items: { paper: 4 }, finds: ["papernotes"], clue: ["factory", "powerhouse"] }),
    s("Escorar a sala dos mapas", 4, "Um mapa de Eldor inteira. Onde hoje há mata, havia fábricas, uma casa de máquinas e um observatório.", { need: { light: 1, items: { plank: 12, ironBar: 2 } }, risk: 0.2, items: { book: 2 }, reveal: 46, clue: ["observatory", "bunker", "saltworks"] }),
    s("Abrir a sala fechada", 5, "Letras de metal soltas, uma prensa pequena e uma folha impressa: mil cópias sem mil mãos.", { need: { light: 2, tool: 2 }, risk: 0.2, items: { book: 3, ironBar: 3 }, finds: ["printplan"] })]),
  p("factory", "Fábrica abandonada", 158, 44, "factory", "Chaminés tortas acima das árvores. Tudo parou no meio do turno.", [
    s("Atravessar o pátio", 2, "Um torno. Enferrujado, mas inteiro: a peça gira e a lâmina fica parada. É o contrário do que se faz à mão.", { need: { tool: 1.8 }, risk: 0.18, items: { ironBar: 5, gear: 3 }, finds: ["latheplan"] }),
    s("Descer à casa das caldeiras", 5, "Água fechada, fogo embaixo e um pistão. O vapor quer sair, e nisso empurra o que estiver na frente.", { need: { light: 2, tool: 2, items: { rope: 6 } }, risk: 0.3, items: { ironBar: 6, coal: 12, pipe: 3 }, finds: ["boilerplan"] }),
    s("Abrir o galpão de montagem", 6, "Uma fila de bancadas. Cada pessoa fazia um gesto só, e no fim da fila saía a máquina pronta.", { need: { light: 2, tool: 2, tech: "steam" }, risk: 0.25, items: { machine: 4, steel: 4 }, finds: ["lineplan"] })]),
  p("powerhouse", "Casa de máquinas", 150, 50, "factory", "Uma roda de cobre dentro de um anel de ferro. Há marcas de raio no teto.", [
    s("Desmontar a carcaça", 5, "Fio de cobre enrolado e um ímã que gira no meio. O movimento entra de um lado e sai outra coisa do outro.", { need: { tool: 2, light: 2 }, risk: 0.28, items: { wire: 6, copperBar: 4 }, finds: ["dynamoplan"] }),
    s("Ligar ao contrário", 6, "Dando à máquina o que ela dava, ela gira sozinha. É o mesmo aparelho, lido de trás para a frente.", { need: { tech: "electricity", items: { wire: 6, ironBar: 4 } }, risk: 0.25, items: { machine: 2 }, finds: ["motorplan"] })]),
  p("saltworks", "Salina velha", 166, 64, "hut", "Tanques rasos, brancos de sal até a borda.", [
    s("Raspar os tanques", 1.5, "Peixe e carne ainda inteiros dentro do sal, duros como madeira. Nada aqui apodrece.", { items: { salt: 12 }, finds: ["saltnotes"] })]),
  p("heart", "Coração do bosque", 150, 97, "hollow", "A árvore mais velha de todas. O chão em volta é macio como lã.", [
    s("Contar os anéis de um tronco caído", 2.5, "A madeira daqui cresce devagar e fecha a fibra. Um eixo feito dela duraria mais que o carpinteiro.", { items: { hardwood: 8, herb: 6 }, finds: ["woodnotes"] })]),
  p("observatory", "Observatório", 162, 27, "tower", "Uma cúpula de metal furada, apontada para o céu.", [
    s("Subir à cúpula", 4, "Antenas, bobinas e uma tabela de sinais: duas máquinas iguais, distantes, falando uma com a outra.", { need: { tool: 2, light: 2, items: { rope: 6 } }, risk: 0.25, items: { crystal: 4, glass: 4 }, finds: ["radioplan"] })]),
  p("bunker", "Depósito selado", 124, 108, "bunker", "Uma porta de aço no barranco. Não há fechadura, só dois contatos de metal.", [
    s("Cortar a porta", 8, "Um motor pequeno, leve, que queima combustível dentro de si mesmo.", { need: { tool: 2.5, light: 2 }, risk: 0.2, items: { steel: 8, machine: 4 }, finds: ["engineplan"] }),
    s("Dar energia ao painel", 8, "Um braço de metal levanta, para, e repete o mesmo gesto. Ninguém o comanda: há uma ordem gravada nele.", { need: { tech: "electronics", items: { electronics: 3, wire: 8 } }, risk: 0.15, items: { chip: 3 }, finds: ["roboplan"] })])
];
const far = (...q) => ({ ...p(...q), far: true });

/* Terras além do vale. As cinco relíquias abrem o santuário dos Campos Dourados. */
PLACES.push(
  far("frozencamp", "Expedição congelada", 194, 41, "camp", "Barracas duras de gelo. Quem dormiu aqui não levou nada consigo.", [
    s("Quebrar o gelo das barracas", 1.2, "O diário para no meio de uma frase: “O templo está ao norte, e dentro dele o frio”.", { need: { tool: 1.25 }, risk: 0.08, items: { clothes: 1, jerky: 4, torch: 2 }, clue: ["icetemple"] })]),
  far("icetemple", "Templo de Gelo", 219, 14, "ice", "Colunas de gelo azul. O ar lá dentro não se mexe.", [
    s("Atravessar o salão azul", 2.5, "No centro, presa no gelo, uma estrela de cristal que não derrete na mão.", { need: { light: 1, tool: 1.6 }, risk: 0.2, items: { crystal: 3 }, finds: ["relicIce"], clue: ["shrine"] })]),
  far("baobab", "Avó Baobá", 214, 76, "hollow", "Cem pessoas de mãos dadas não a abraçam. Há uma porta entre as raízes.", [
    s("Entrar pelas raízes", 1.2, "Potes de sementes, um banco gasto e o desenho de um sol sobre uma pirâmide.", { items: { fiber: 8, honey: 3, grain: 6 }, clue: ["pyramid", "oasis"] })]),
  far("oasis", "Oásis das Vozes", 206, 121, "stones", "Água limpa no meio da areia. À noite, o vento nas pedras parece conversa.", [
    s("Ler as pedras da margem", 1, "Cada caravana deixou um risco. O último aponta para leste, onde as pedras viram degraus.", { items: { salt: 4, coconut: 4 }, clue: ["pyramid", "volcano"] })]),
  far("pyramid", "Pirâmide do Sol", 233, 130, "pyramid", "Degraus que só fazem sombra ao meio-dia.", [
    s("Achar a entrada", 2, "Um corredor inclinado, pintado de ocre. As figuras carregam alguma coisa redonda.", { need: { light: 1, items: { rope: 3 } }, risk: 0.16, items: { copperBar: 3, pottery: 2 } }),
    s("Abrir a câmara do sol", 3, "O disco está onde o primeiro raio da manhã o toca. É mais leve do que deveria.", { need: { light: 1, tool: 1.6 }, risk: 0.24, items: { jewel: 2 }, coins: 30, finds: ["relicSun"], clue: ["shrine"] })]),
  far("jungletemple", "Templo da Selva", 40, 156, "jungle", "As raízes seguram as pedras, ou as pedras seguram as raízes.", [
    s("Abrir caminho nas raízes", 2, "Um rosto de pedra com a boca aberta. Lá dentro, a escada desce.", { need: { tool: 1.25 }, risk: 0.14, items: { hardwood: 3, herb: 6 } }),
    s("Descer pela boca de pedra", 2.5, "Uma máscara verde, polida por mil mãos. Os olhos acompanham a tocha.", { need: { light: 1, items: { rope: 4 } }, risk: 0.22, items: { crystal: 2, latex: 4 }, finds: ["relicJungle"], clue: ["shrine", "wreck"] })]),
  far("wreck", "Naufrágio", 112, 175, "boat", "Um navio grande demais para este rio. Veio do mar.", [
    s("Vasculhar o convés", 1.2, "Cordas, vela e um mapa manchado: há uma luz numa ilha, a oeste.", { items: { rope: 5, cloth: 3, shell: 4 }, clue: ["lighthouse"] }),
    s("Mergulhar no porão", 2.5, "Barris fechados e um cofre que já não fecha.", { need: { items: { rope: 5 }, tool: 1.25 }, risk: 0.2, items: { ironBar: 3, glass: 3 }, coins: 24 })]),
  far("lighthouse", "Farol apagado", 64, 187, "tower", "Uma ilha, uma torre e nenhuma luz.", [
    s("Subir até a lâmpada", 2, "No lugar da chama há uma pérola do tamanho de um punho. Ela ainda guarda um pouco de claridade.", { need: { items: { rope: 3 } }, risk: 0.12, items: { glass: 4 }, finds: ["relicSea"], reveal: 40, clue: ["shrine", "jungletemple"] })]),
  far("volcano", "Altar de Fogo", 231, 169, "stones", "O chão é morno. As pedras em círculo estão pretas de fuligem.", [
    s("Mexer nas cinzas", 1.5, "Lascas pretas, finas como folha. Alguém fazia facas aqui.", { risk: 0.15, items: { obsidian: 6 } }),
    s("Tirar a brasa do altar", 3, "Uma brasa que não queima e não apaga. Pulsa devagar, como quem dorme.", { need: { tool: 1.6, items: { hide: 3 } }, risk: 0.28, items: { obsidian: 4, crystal: 2 }, finds: ["relicFire"], clue: ["shrine"] })]),
  far("shrine", "Santuário das Cinco Luzes", 138, 152, "shrine", "Cinco nichos vazios em volta de uma porta sem fechadura.", [
    s("Estudar os nichos", 1, "Gelo, sol, selva, mar e fogo. Cada nicho espera uma coisa que está longe daqui.", { items: { crystal: 1 }, clue: ["icetemple", "pyramid", "jungletemple", "lighthouse", "volcano"] }),
    s("Devolver as cinco luzes", 4, "A porta se abre sem barulho. Lá dentro, tudo o que um povo inteiro quis deixar para quem viesse depois.", { need: { finds: ["relicIce", "relicSun", "relicJungle", "relicSea", "relicFire"] }, items: { crystal: 14, steel: 10, jewel: 4, chip: 2, book: 3 }, coins: 400, finds: ["fivelights"], reveal: 400 })])
);
export const placeById = Object.fromEntries(PLACES.map((x) => [x.id, x]));

/** Achados: o que fica anotado no diário. Alguns são o único caminho para uma descoberta. */
export const FINDS = {
  knots: "Cordão dos sete nós", trapnotes: "Laços do caçador", smokenotes: "Defumador do porão", smeltsign: "Pedra do forno", oresign: "Veios verdes", winchplan: "Guincho da mina", steelnotes: "Diário do capataz", ledger: "Livro de contas da mina",
  gearsplan: "Rodas dentadas do moinho", wheelplan: "Medidas da roda d’água", grainseed: "Sementes douradas", ploughplan: "Lâmina de arar", netnotes: "Agulha de rede", herbal: "Potes do eremita", latexnotes: "Leite das árvores", bronzerecipe: "Bigorna gravada",
  lawcode: "Regras da aldeia", circuitplan: "Placas de cristal", glassnotes: "Contas do vidreiro", cementnotes: "Caderno de misturas", papernotes: "Folhas de fibra", printplan: "Letras de metal", latheplan: "Torno enferrujado", boilerplan: "Caldeira e pistão", lineplan: "Fila de montagem",
  relicIce: "Estrela de Gelo", relicSun: "Disco do Sol", relicJungle: "Máscara da Selva", relicSea: "Pérola do Farol", relicFire: "Brasa Eterna", fivelights: "Legado das Cinco Luzes",
  dynamoplan: "Anel de fios", motorplan: "Máquina ao contrário", saltnotes: "Carne no sal", woodnotes: "Anéis do bosque", radioplan: "Tabela de sinais", engineplan: "Motor do depósito", roboplan: "Braço de metal"
};
export const whereFound = Object.fromEntries(PLACES.flatMap((x) => x.stages.flatMap((q, i) => q.finds.map((f) => [f, [x.id, i]]))));
