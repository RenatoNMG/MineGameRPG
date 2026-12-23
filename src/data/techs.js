/* TECNOLOGIAS — mult: produtividade por profissão ("all" = todas). Demais efeitos são lidos pelos sistemas. */
const t = (id, era, name, cost, desc, req = [], extra = {}) => ({ id, era, name, cost, desc, req, ...extra });

export const TECHS = [
  t("nets", 1, "Redes e anzóis", 30, "Pesca rende 40% mais.", [], { mult: { pescador: 1.4 } }),
  t("knapping", 1, "Pedra lascada", 34, "Coleta e extração rendem 20% mais.", [], { mult: { coletor: 1.2, minerador: 1.2 } }),
  t("seeds", 1, "Sementes", 48, "Permite construir roças.", ["knapping"]),
  t("oral", 1, "Tradição oral", 44, "O saber passa adiante: 30% mais conhecimento.", [], { study: 0.3 }),
  t("drying", 1, "Secagem ao sol", 40, "A comida estraga 35% menos.", ["nets"], { spoil: 0.65 }),

  t("crafts", 2, "Ofícios", 80, "Permite oficinas.", ["knapping"]),
  t("housing", 2, "Moradia fixa", 90, "Permite casas e praças.", ["seeds"]),
  t("husbandry", 2, "Domesticação", 100, "Permite currais.", ["seeds"]),
  t("currency", 2, "Moeda", 95, "Permite a feira. As conchas passam a ser aceitas por todos.", ["oral"]),
  t("storage", 2, "Armazenagem", 85, "Permite depósitos.", ["drying"]),
  t("ceramics", 2, "Cerâmica", 90, "Permite produzir cerâmica.", ["crafts"]),
  t("irrigation", 2, "Irrigação", 120, "Roças rendem 35% mais e aceitam linho.", ["seeds"], { mult: { agricultor: 1.35 } }),

  t("mining", 3, "Metalurgia", 210, "Permite minas, ferrarias e ferramentas de cobre.", ["crafts"]),
  t("weaving", 3, "Tecelagem", 180, "Permite tecido e roupas leves.", ["husbandry"]),
  t("mill", 3, "Moinho", 190, "Permite padarias.", ["irrigation"]),
  t("carpentry", 3, "Carpintaria", 180, "Permite tábuas e móveis.", ["crafts"]),
  t("masonry", 3, "Alvenaria", 220, "Permite tijolos e sobrados.", ["ceramics"]),
  t("roads", 3, "Estradas", 170, "Permite calçar estradas, onde todos andam mais rápido.", ["storage"]),
  t("commerce", 3, "Caravanas", 230, "Permite comércio com outras comunidades.", ["currency"]),

  t("ironworks", 4, "Siderurgia", 480, "Permite ferro e suas ferramentas.", ["mining"]),
  t("writing", 4, "Escrita", 440, "Permite escolas e livros.", ["carpentry"]),
  t("law", 4, "Leis", 460, "Permite a prefeitura e a administração.", ["commerce"]),
  t("medicine", 4, "Medicina", 500, "Permite casas de cura.", ["ceramics"], { health: 0.15 }),
  t("guilds", 4, "Guildas", 540, "Artesãos e ferreiros rendem 25% mais. Permite joias e mercado coberto.", ["masonry", "commerce"], { mult: { artesao: 1.25, ferreiro: 1.25 } }),
  t("rotation", 4, "Rotação de culturas", 470, "Permite transformar roças em fazendas.", ["mill"], { mult: { agricultor: 1.2 } }),

  t("steam", 5, "Máquina a vapor", 1100, "Permite fábricas e peças de máquina.", ["ironworks"]),
  t("steel", 5, "Aço", 1000, "Permite aço e suas ferramentas.", ["ironworks"]),
  t("rail", 5, "Ferrovia", 1150, "Caravanas levam o triplo e chegam em um dia.", ["steel", "roads"]),
  t("banking", 5, "Bancos", 950, "Permite depósitos com juros e empréstimos.", ["law"]),
  t("sanitation", 5, "Saneamento", 1000, "Reduz muito a mortalidade.", ["medicine"], { health: 0.3 }),
  t("assembly", 5, "Linha de montagem", 1300, "Permite conservas e confecção. Fábricas rendem mais.", ["steam"], { mult: { artesao: 1.3, ferreiro: 1.3 } }),

  t("electricity", 6, "Eletricidade", 2200, "Permite a usina, que acelera toda a cidade.", ["steam"]),
  t("concrete", 6, "Concreto armado", 2000, "Permite prédios.", ["steel"]),
  t("electronics", 6, "Eletrônica", 2500, "Permite o centro de tecnologia e eletrodomésticos.", ["electricity"]),
  t("mechanized", 6, "Agricultura mecanizada", 2200, "O campo rende 60% mais.", ["steam", "rotation"], { mult: { agricultor: 1.6, criador: 1.6 } }),
  t("telecom", 6, "Telecomunicações", 2600, "Você negocia no mercado de qualquer lugar.", ["electronics"]),
  t("automation", 6, "Automação", 3200, "Toda produção rende 30% mais.", ["electronics"], { mult: { all: 1.3 } })
];
export const techById = Object.fromEntries(TECHS.map((x) => [x.id, x]));
