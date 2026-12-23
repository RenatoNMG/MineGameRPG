import { have } from "../sim/bag.js";
import { BUILDINGS } from "../data/buildings.js";

/* JORNADA — metas que ensinam sem prender. `n` devolve o progresso de 0 a 1; `rep` é o prestígio ganho. */
const mine = (s, f) => s.buildings.filter((b) => b.owner === s.youId && f(b));
export const GOALS = [
  { id: "wood", text: "Junte 4 madeiras: pegue galhos no chão", rep: 1, n: ({ s, tally }) => Math.max(have(s.you.inv, "wood"), tally.wood || 0) / 4 },
  { id: "stone", text: "Junte 3 pedras soltas", rep: 1, n: ({ s, tally }) => Math.max(have(s.you.inv, "stone"), tally.stone || 0) / 3 },
  { id: "tool", text: "Faça ferramentas de pedra em Fabricar", rep: 2, n: ({ tally }) => tally.craft_toolStone || 0 },
  { id: "food", text: "Colha 10 frutas nos arbustos", rep: 1, n: ({ tally }) => (tally.berry || 0) / 10 },
  { id: "sell", text: "Venda algo no mercado, junto à fogueira", rep: 2, n: ({ tally }) => (tally.sold || 0) / 5 },
  { id: "talk", text: "Converse com 3 moradores", rep: 2, n: ({ tally }) => (tally.talks || 0) / 3 },
  { id: "home", text: "Construa seu abrigo em Construir", rep: 4, n: ({ s }) => mine(s, (b) => b.done && BUILDINGS[b.type].housing).length },
  { id: "help", text: "Ajude uma obra ou trabalhe um turno para alguém", rep: 3, n: ({ tally }) => tally.shift || 0 },
  { id: "biz", text: "Seja dono de um negócio: roça, oficina, curral…", rep: 6, n: ({ s }) => mine(s, (b) => b.done && BUILDINGS[b.type].jobs).length },
  { id: "hire", text: "Tenha alguém trabalhando para você", rep: 5, n: ({ s }) => mine(s, (b) => b.workers.length).length },
  { id: "level", text: "Chegue ao nível 4 em uma profissão", rep: 5, n: ({ best }) => best / 4 },
  { id: "family", text: "Forme uma família", rep: 5, n: ({ s }) => (s.you.partner ? 1 : 0) },
  { id: "era3", text: "Leve o vale à Era Artesanal", rep: 8, n: ({ s }) => s.era / 3 },
  { id: "caravan", text: "Envie uma caravana a outra comunidade", rep: 6, n: ({ tally }) => tally.caravan || 0 },
  { id: "era4", text: "Leve o vale à Era Medieval", rep: 10, n: ({ s }) => s.era / 4 },
  { id: "rich", text: "Tenha um patrimônio de 1.000 moedas", rep: 10, n: ({ s }) => s.wealthOf(s.you) / 1000 },
  { id: "rule", text: "Seja eleito para governar", rep: 12, n: ({ s }) => (s.gov.youRule ? 1 : 0) },
  { id: "era5", text: "Leve o vale à Era Industrial", rep: 14, n: ({ s }) => s.era / 5 },
  { id: "factory", text: "Seja dono de uma fábrica", rep: 14, n: ({ s }) => mine(s, (b) => b.done && b.type === "factory").length },
  { id: "era6", text: "Leve o vale à Era Moderna", rep: 20, n: ({ s }) => s.era / 6 },
  { id: "all", text: "Complete todas as descobertas", rep: 20, n: ({ s }) => s.techs.size / 37 }
];
