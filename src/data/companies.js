/*
 * EMPRESAS — somente dados.
 * SHOPS: o que cada comércio vende, os móveis de exposição e a planta padrão. `serve`: vende direto da cozinha.
 * PLANTS: fábricas por conjunto de máquinas. Nada impede o jogador de misturar: o que vale são os móveis colocados.
 */
export const SHOPS = {
  grocery: { name: "Mercado", sign: "vegetable", items: ["bread", "vegetable", "egg", "milk", "meat", "canned", "berry", "fish", "soap"], list: [["counter", 1, "front"], ["shelf", 5, "aisle"], ["cooler", 3, "back"]], tier: 1, why: "comida do dia a dia" },
  bakery: { name: "Padaria", sign: "bread", items: ["bread"], list: [["oven", 1, "back"], ["counter", 1, "front"], ["shelf", 3, "back"]], tier: 1, why: "pão fresco, feito no próprio forno" },
  snackbar: { name: "Lanchonete", sign: "snack", items: ["snack"], serve: true, list: [["range", 1, "back"], ["counter", 1, "front"], ["table", 3, "mid"], ["chair", 3, "mid"]], tier: 1, why: "lanches rápidos para quem trabalha" },
  restaurant: { name: "Restaurante", sign: "dish", items: ["dish"], serve: true, list: [["range", 1, "back"], ["counter", 1, "front"], ["tableL", 2, "mid"], ["chair", 4, "mid"], ["plant", 2, "side"]], tier: 2, why: "alta cozinha para quem pode pagar" },
  clothing: { name: "Loja de roupas", sign: "garment", items: ["garment", "clothes", "suit"], list: [["counter", 1, "front"], ["rack", 5, "aisle"], ["showcase", 1, "back"]], tier: 2, why: "roupas para todos os bolsos" },
  furniture: { name: "Loja de móveis", sign: "furniture", items: ["furniture", "fineFurniture", "pottery", "plank"], list: [["counter", 1, "front"], ["shelf", 4, "aisle"], ["showcase", 2, "back"]], tier: 1, why: "tudo para montar a casa" },
  electronics: { name: "Loja de eletrônicos", sign: "electronics", items: ["electronics", "appliance"], list: [["counter", 1, "front"], ["shelf", 3, "aisle"], ["showcase", 2, "back"]], tier: 2, why: "televisões, computadores e eletrodomésticos" },
  pharmacy: { name: "Farmácia", sign: "medicine", items: ["medicine", "soap"], list: [["counter", 1, "front"], ["shelf", 4, "back"], ["cooler", 1, "back"]], tier: 2, why: "remédios e higiene" },
  gifts: { name: "Livraria e joalheria", sign: "book", items: ["book", "jewel", "pottery"], list: [["counter", 1, "front"], ["shelf", 3, "back"], ["showcase", 2, "aisle"]], tier: 2, why: "livros, joias e presentes" },
  mechanic: { name: "Loja mecânica", sign: "car", items: ["car", "toolPower", "toolSteel", "equip"], list: [["counter", 1, "front"], ["shelf", 3, "back"], ["showcase", 2, "aisle"]], tier: 2, why: "veículos, ferramentas e peças" },
  depot: { name: "Distribuidora", sign: "wood", items: [], list: [["counter", 1, "front"], ["pallet", 5, "aisle"], ["crate", 4, "back"]], tier: 1, ind: true, why: "compra na baixa, guarda e vende na alta" }
};
export const PLANTS = {
  wood: { name: "Marcenaria", sign: "plank", list: [["saw", 2, "back"], ["bench", 2, "aisle"]], tier: 1 },
  textile: { name: "Fábrica têxtil", sign: "cloth", list: [["loom", 1, "back"], ["sewing", 3, "aisle"]], tier: 1 },
  metal: { name: "Metalúrgica", sign: "steel", list: [["furnace", 1, "back"], ["forge", 1, "back"], ["press", 2, "aisle"]], tier: 1 },
  ceramic: { name: "Olaria e concreteira", sign: "brick", list: [["kiln", 3, "back"], ["mixer", 1, "aisle"]], tier: 1 },
  tech: { name: "Fábrica de eletrônicos", sign: "chip", list: [["electro", 2, "back"], ["assembly", 1, "aisle"]], tier: 2 },
  chem: { name: "Laboratório e gráfica", sign: "medicine", list: [["chem", 1, "back"], ["printer", 1, "back"], ["cannery", 1, "aisle"]], tier: 2 },
  auto: { name: "Montadora", sign: "car", list: [["press", 1, "back"], ["assembly", 1, "aisle"]], tier: 2 }
};
export const KIND = (id) => SHOPS[id] || PLANTS[id];
export const ROLES = { operario: "Operário", atendente: "Atendente", cozinheiro: "Cozinheiro", gerente: "Gerente", construtor: "Construtor", campo: "Trabalhador rural", mineiro: "Mineiro", professor: "Professor", saude: "Agente de saúde", servidor: "Servidor público" };
/** Classes sociais. `at`: patrimônio mínimo em dias de salário médio. */
export const CLASSES = [
  { id: "misery", name: "Miseráveis", at: 0, tier: 0, text: "Sem teto ou sem renda. Vive de bicos e da ajuda da cidade." },
  { id: "poor", name: "Pobres", at: 1, tier: 0, text: "Cama em pensão ou barraco. O dinheiro acaba antes do mês." },
  { id: "worker", name: "Classe trabalhadora", at: 12, tier: 1, text: "Salário fixo, casa simples e pouca folga." },
  { id: "middle", name: "Classe média", at: 45, tier: 2, text: "Casa mobiliada, eletrodomésticos e lazer." },
  { id: "upper", name: "Classe média alta", at: 130, tier: 3, text: "Casa ampla, restaurantes e investimentos." },
  { id: "rich", name: "Ricos", at: 280, tier: 4, text: "Mansão, carro, roupas de grife e empresas." },
  { id: "million", name: "Milionários", at: 600, tier: 4, text: "O dinheiro trabalha sozinho." },
  { id: "tycoon", name: "Grandes empresários", at: 900, tier: 4, text: "Dono de três ou mais empresas: dá emprego a meio mundo." }
];
