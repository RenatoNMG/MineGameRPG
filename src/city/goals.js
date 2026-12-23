import { valueOf } from "../sim/Property.js";
import { profitAvg } from "./Books.js";
/* METAS DA CIDADE — do banco da praça à primeira fábrica. `n` devolve o progresso de 0 a 1. */
const firms = (s) => s.buildings.filter((b) => (b.biz || !b.lot) && s.bossId(b) === s.youId);
export const CITY_GOALS = [
  { id: "c-odd", text: "Faça um bico na Prefeitura", rep: 1, n: ({ tally }) => tally.odd || 0 },
  { id: "c-eat", text: "Compre algo para comer", rep: 1, n: ({ tally }) => tally.bought || 0 },
  { id: "c-job", text: "Consiga um emprego fixo (Empregos)", rep: 2, n: ({ you }) => (you.job?.role ? 1 : 0) },
  { id: "c-bed", text: "Alugue uma cama em uma pensão", rep: 2, n: ({ you }) => (you.home != null ? 1 : 0) },
  { id: "c-talk", text: "Converse com 5 moradores", rep: 2, n: ({ tally }) => (tally.talks || 0) / 5 },
  { id: "c-shift", text: "Complete 5 turnos de trabalho", rep: 3, n: ({ tally }) => (tally.shift || 0) / 5 },
  { id: "c-save", text: "Junte 200 de patrimônio", rep: 3, n: ({ s, you }) => s.wealthOf(you) / 200 },
  { id: "c-lot", text: "Compre um terreno ou uma casa", rep: 5, n: ({ s, you }) => (s.buildings.some((b) => b.owner === you.id) ? 1 : 0) },
  { id: "c-room", text: "Feche seu primeiro cômodo", rep: 4, n: ({ s, you }) => (s.buildings.some((b) => b.owner === you.id && b.rooms?.length) ? 1 : 0) },
  { id: "c-home", text: "Durma na própria casa", rep: 6, n: ({ s, you }) => (s.building(you.home)?.owner === you.id ? 1 : 0) },
  { id: "c-worker", text: "Chegue à classe trabalhadora", rep: 5, n: ({ you }) => (you.cls || 0) / 2 },
  { id: "c-biz", text: "Abra a sua primeira empresa", rep: 8, n: ({ s }) => firms(s).length },
  { id: "c-hire", text: "Contrate alguém", rep: 5, n: ({ s, you }) => firms(s).reduce((n, b) => n + b.workers.filter((id) => id !== you.id).length, 0) },
  { id: "c-profit", text: "Tenha uma empresa com lucro médio positivo", rep: 8, n: ({ s }) => (firms(s).some((b) => (b.books?.hist.length || 0) > 2 && profitAvg(b) > 0) ? 1 : 0) },
  { id: "c-middle", text: "Chegue à classe média", rep: 8, n: ({ you }) => (you.cls || 0) / 3 },
  { id: "c-nice", text: "Tenha um imóvel que valha 2.500", rep: 8, n: ({ s, you }) => Math.max(0, ...s.buildings.filter((b) => b.owner === you.id && b.lot).map((b) => valueOf(s, b))) / 2500 },
  { id: "c-plant", text: "Tenha uma fábrica produzindo", rep: 12, n: ({ s }) => (firms(s).some((b) => b.machines?.length && b.workers.length) ? 1 : 0) },
  { id: "c-car", text: "Compre um veículo", rep: 8, n: ({ s, you }) => (you.wants.car > s.t ? 1 : 0) },
  { id: "c-three", text: "Seja dono de três empresas", rep: 15, n: ({ s }) => firms(s).length / 3 },
  { id: "c-mayor", text: "Seja eleito para governar", rep: 12, n: ({ s }) => (s.gov.youRule ? 1 : 0) },
  { id: "c-rich", text: "Fique entre os ricos", rep: 20, n: ({ you }) => (you.cls || 0) / 5 },
  { id: "c-tycoon", text: "Torne-se um grande empresário", rep: 40, n: ({ you }) => (you.cls || 0) / 7 }
];
