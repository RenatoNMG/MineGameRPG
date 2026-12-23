/* PROFISSÕES — perks em [nível, texto]. Os efeitos: +8% de produção por nível, para todos. */
export const PROFESSIONS = {
  coletor: { name: "Coletor", desc: "Frutas, madeira, fibras, ervas e caça.", perk: "Derruba árvores e colhe com menos golpes." },
  agricultor: { name: "Agricultor", desc: "Trabalha roças e fazendas.", perk: "Suas roças rendem mais." },
  minerador: { name: "Minerador", desc: "Pedra, argila, metais e cristal.", perk: "Quebra rochas com menos golpes." },
  pescador: { name: "Pescador", desc: "Vive do rio e dos lagos.", perk: "Pesca mais rápido." },
  criador: { name: "Criador de animais", desc: "Ovos, leite, lã e couro.", perk: "Seus currais rendem mais." },
  artesao: { name: "Artesão", desc: "Cerâmica, tábuas, tecidos, pão e remédios.", perk: "Fabrica mais depressa." },
  ferreiro: { name: "Ferreiro", desc: "Metais, ferramentas e máquinas.", perk: "Fabrica metais mais depressa." },
  comerciante: { name: "Comerciante", desc: "Compra barato, vende caro, viaja longe.", perk: "Reduz a margem que o mercado cobra de você." },
  construtor: { name: "Construtor", desc: "Ergue e melhora construções.", perk: "Constrói mais depressa." },
  administrador: { name: "Administrador", desc: "Ensina, pesquisa e governa.", perk: "Estudar rende mais conhecimento." }
};
export const PROF_IDS = Object.keys(PROFESSIONS);
export const MAX_LEVEL = 12;
export const levelOf = (xp = 0) => Math.min(MAX_LEVEL, Math.floor(Math.sqrt(xp / 11)));
export const xpFor = (level) => 11 * level * level;
export const RANKS = ["Novato", "Aprendiz", "Praticante", "Oficial", "Especialista", "Mestre", "Grão-mestre"];
export const rankOf = (level) => RANKS[Math.min(RANKS.length - 1, Math.floor(level / 2))];
