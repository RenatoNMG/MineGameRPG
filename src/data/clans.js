/*
 * POVOS — somente dados. Outras gentes do mesmo mundo: começam com um fogo, como você, e seguem a mesma árvore de descobertas.
 * at: onde acampam. likes: ramos do saber que atraem este povo. has / wants: o que costumam ter de sobra e o que lhes falta.
 */
export const CLANS = [
  { id: "vale", name: "Família do Salgueiro", of: "do Salgueiro", at: [34, 66], n: 3, color: "#7fae5a", sash: "#6f9a42", feather: "#d8e6c0", hair: 0, likes: ["survive", "build"], has: ["berry", "hide", "meal", "mushroom", "rope"], wants: ["stone", "fiber", "clay", "herb"], word: "Aqui se come junto. Sente." },
  { id: "rio", name: "Povo do Rio", of: "do Rio", at: [93, 146], n: 4, color: "#5fa8d3", sash: "#4b86b0", feather: "#bfe0f0", hair: 1, likes: ["grow", "craft"], has: ["fish", "honey", "clay", "vegetable", "pottery"], wants: ["wood", "fiber", "herb", "salt"], word: "O rio traz e o rio leva. Hoje trouxe você." },
  { id: "selva", name: "Povo da Folha", of: "da Folha", at: [54, 150], n: 4, color: "#4fae78", sash: "#2f8a55", feather: "#e06a8a", hair: 2, likes: ["survive", "people"], has: ["herb", "mushroom", "coconut", "latex", "hardwood"], wants: ["stone", "salt", "shell", "hide"], word: "A mata viu você chegar antes de nós." },
  { id: "sol", name: "Povo do Sol", of: "do Sol", at: [206, 78], n: 4, color: "#e0a83c", sash: "#c8653a", feather: "#f0c04a", hair: 3, likes: ["metal", "mech"], has: ["meat", "hide", "obsidian", "stone", "jerky"], wants: ["wood", "berry", "herb", "rope"], word: "Quem atravessa a savana a pé merece água." }
];
/** Lugares onde um povo que cresceu demais funda outra aldeia. */
export const COLONIES = [
  { id: "neve", name: "Aldeia da Neve", of: "da Neve", at: [204, 30], color: "#a9dcf2", sash: "#6f9fc0", feather: "#ffffff", hair: 1, likes: ["metal", "power"], has: ["coal", "iron", "hide", "crystal"], wants: ["wood", "clothes", "grain", "berry"], word: "O frio guarda tudo, até a palavra dada." },
  { id: "mar", name: "Porto da Areia", of: "da Areia", at: [96, 172], color: "#e6cf9a", sash: "#3f8fa8", feather: "#ffe8dc", hair: 0, likes: ["craft", "mech"], has: ["shell", "coconut", "fish", "salt"], wants: ["wood", "rope", "plank", "stone"], word: "Depois do mar, só mais mar. Por isso paramos aqui." }
];
export const clanDef = Object.fromEntries([...CLANS, ...COLONIES].map((c) => [c.id, c]));
/** Tempos de um povo: nome, saber que inaugura cada um e a roupa que se vê nas ruas. */
export const STAGES = [
  ["Primeiros fogos", null], ["Aldeia", "loghouse"], ["Tempo dos metais", "copperwork"], ["Tempo das máquinas", "lathe"], ["Tempo da luz", "electricity"], ["Sociedade moderna", "electronics"]
];
/** Obras de um povo: [saber exigido, gente mínima, quantas, custo em madeira, pedra e manufaturas, vagas]. */
export const WORKS = {
  field: ["seeds", 3, 1, 8, 0, 0, 2], workshop: ["crafts", 4, 1, 16, 8, 0, 2], depot: ["storage", 5, 1, 20, 12, 2, 0], weaver: ["weaving", 5, 1, 18, 8, 6, 1], bakery: ["baking", 5, 1, 12, 20, 6, 1], pasture: ["husbandry", 6, 1, 20, 0, 4, 1],
  smithy: ["copperwork", 6, 1, 14, 24, 8, 2], plaza: ["village", 7, 1, 6, 30, 4, 0], windmill: ["windpower", 7, 1, 26, 16, 14, 0], school: ["writing", 7, 1, 24, 20, 14, 1], clinic: ["medicine", 8, 1, 18, 24, 18, 1],
  factory: ["lathe", 8, 1, 20, 40, 34, 4], townhall: ["law", 8, 1, 24, 44, 24, 1], dynamo: ["electricity", 9, 1, 10, 50, 50, 1], lab: ["electronics", 10, 1, 10, 40, 60, 2]
};
/** Casas, da mais simples à maior: [saber, quantos dormem, madeira, pedra, manufaturas]. */
export const HOMES = [["shelter", "shelter", 2, 10, 0, 0], ["house", "loghouse", 4, 22, 6, 0], ["townhouse", "masonry", 6, 16, 28, 8], ["apartment", "concrete", 12, 10, 50, 36]];
export const LONERS = [
  { name: "Iberê", sex: "m", at: [66, 79], guide: 1, trait: "sociavel", look: { hair: "#c9c6be", skin: "#a06c48", cloth: 2, long: true }, age: 57 },
  { name: "Maré", sex: "f", at: [82, 104], trait: "curioso", look: { hair: "#2d2522", skin: "#7a4e35", cloth: 1, long: true }, age: 26 },
  { name: "Tomás", sex: "m", at: [46, 100], trait: "trabalhador", look: { hair: "#a5692f", skin: "#e0b184", cloth: 3, long: false }, age: 31 },
  { name: "Brisa", sex: "f", at: [150, 90], trait: "engenhoso", look: { hair: "#b5533c", skin: "#f0c9a0", cloth: 0, long: false }, age: 22 }
];
