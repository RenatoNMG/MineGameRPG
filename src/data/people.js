/* NOMES, TRAÇOS E APARÊNCIA */
export const NAMES = {
  f: ["Mira", "Lia", "Ana", "Iara", "Tainá", "Rosa", "Clara", "Noemi", "Dora", "Inês", "Jaci", "Luma", "Olga", "Sara", "Vera", "Zuri", "Alba", "Cora", "Elis", "Gaia", "Helena", "Irene", "Joana", "Leda", "Marta", "Nina", "Petra", "Raquel", "Selma", "Yara"],
  m: ["Alden", "Bram", "Ravi", "Tomé", "Caio", "Davi", "Enzo", "Gael", "Hugo", "Igor", "Joel", "Kauê", "Leon", "Mauro", "Nuno", "Otto", "Pedro", "Raoni", "Saulo", "Tiago", "Ubirajara", "Vito", "Abel", "Bento", "Ciro", "Dante", "Elias", "Félix", "Jonas", "Rui"]
};
export const FAMILIES = ["Pedra", "do Rio", "Carvalho", "Lobo", "Prado", "Serra", "Bruma", "Falcão", "Vale", "Rocha", "Ribeiro", "Matos", "Fogo", "Campos", "Oliveira", "Nascente"];
export const TRAITS = {
  trabalhador: { name: "Trabalhador", desc: "produz 15% mais", work: 1.15 },
  curioso: { name: "Curioso", desc: "gera mais conhecimento", study: 2 },
  sociavel: { name: "Sociável", desc: "faz amigos depressa", social: 2 },
  economico: { name: "Econômico", desc: "gasta pouco", thrift: 1.8 },
  ambicioso: { name: "Ambicioso", desc: "sonha com o próprio negócio", ambition: 3 },
  engenhoso: { name: "Engenhoso", desc: "aprende ofícios depressa", learn: 1.6 },
  resistente: { name: "Resistente", desc: "adoece pouco", tough: 0.6 },
  sonhador: { name: "Sonhador", desc: "trabalha menos, mas alegra os outros", work: 0.92, social: 1.5 }
};
export const HAIR = ["#2d2522", "#59402f", "#8a5a34", "#a5692f", "#b5533c", "#3c2c3a", "#c79a55"];
export const SKIN = ["#f0c9a0", "#e0b184", "#c68f63", "#a06c48", "#7a4e35"];
/** Paleta de roupas por era: a mudança dos tempos aparece nas ruas. */
export const FASHION = [
  ["#8a6446", "#75543a", "#9a7550", "#6b4c36"],
  ["#9a7a45", "#7d6a3a", "#a5633f", "#6f7a45"],
  ["#5f7a3a", "#7a4a35", "#4b6e6c", "#8a6a3c", "#6d4a78"],
  ["#4b6e9c", "#8c3f45", "#4f7a53", "#6d4a78", "#b08a3e"],
  ["#3f4756", "#5a4a42", "#4a5a50", "#6b5a68", "#7a3f3a"],
  ["#3d8fa8", "#d8734f", "#5fa06a", "#e0c25a", "#8a6ac0", "#d86a86"]
];
