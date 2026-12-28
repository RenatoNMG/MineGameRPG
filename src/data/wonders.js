import { burning } from "../frontier/fire.js";
import { stageOf } from "../frontier/clans.js";

/* MOTIVOS PARA CONTINUAR — metas do começo, acontecimentos do mundo e feitos de uma vida inteira. */
const made = (id) => (s) => s.deeds["made:" + id] || 0; const deed = (k) => (s) => s.deeds[k] || 0; const knows = (id) => (s) => (s.techs.has(id) ? 1 : 0);
/** Metas em sequência: [texto, quanto já foi feito, quanto falta, prêmio, dia em que deixa de fazer sentido]. Cada uma puxa a próxima. */
export const GOALS = [
  ["Pegue 3 galhos do chão", made("wood"), 3, { fiber: 3 }], ["Junte 3 pedras soltas", made("stone"), 3, { fiber: 2 }], ["Fale com o velho que espera por você", deed("elder"), 1, { berry: 4 }, 6], ["Colha fibra dos juncos", made("fiber"), 4, { berry: 3 }],
  ["Abra Descobertas e experimente Fazer fogo", knows("fire"), 1, { wood: 6 }], ["Acenda uma fogueira", (s) => (s.fires.some(burning) ? 1 : 0), 1, { meal: 2 }], ["Dê comida ao cachorro que ronda por perto", (s) => (s.pet?.tame ? 1 : 0), 1, { rope: 1 }, 8],
  ["Ache um baú velho no mato", deed("chests"), 1, { torch: 1 }], ["Erga um abrigo para dormir", (s) => s.doneLine("shelter"), 1, { hide: 2 }], ["Fabrique uma ferramenta de pedra", made("toolStone"), 1, { jerky: 2 }], ["Encontre a pedra que caiu do céu", made("skyiron"), 1, { honey: 2 }],
  ["Conheça outro povo", deed("clans"), 1, { necklace: 1 }], ["Explore um lugar antigo", deed("explored"), 1, { bandage: 2 }], ["Troque algo com outro povo", deed("swapped"), 1, { rope: 3 }], ["Tenha alguém trabalhando com você", (s) => s.people.filter((p) => p.boss != null).length, 1, { meal: 4 }],
  ["Conheça quatro povos", deed("clans"), 4, { lantern: 1 }], ["Derreta cobre", knows("copperwork"), 1, { copperBar: 4 }], ["Funde uma aldeia", knows("village"), 1, { plank: 20 }]
];
/** Feitos: [id, nome, o que é, quanto já foi, alvo]. */
export const FEATS = [
  ["spark", "Primeira faísca", "Fazer fogo", knows("fire"), 1], ["friend", "Melhor amigo", "Ganhar a confiança do cachorro", (s) => (s.pet?.tame ? 1 : 0), 1], ["star", "Caçador de estrelas", "Achar 3 pedras do céu", deed("stars"), 3], ["chests", "O que ficou para trás", "Abrir 25 baús", deed("chests"), 25],
  ["walk", "Pés de poeira", "Pisar em 8 terras diferentes", (s) => Object.keys(s.regions).filter((n) => /Tundra|Savana|Ossos|Selva|Dourados|Praia|Cinza|Mar do Sul|Fronteira/.test(n)).length, 8], ["map", "Cartógrafo", "Ver três quartos do mundo", (s) => { let n = 0; for (const v of s.seen) n += v; return Math.round((n / s.seen.length) * 100); }, 75],
  ["ruins", "Memória antiga", "Explorar 20 camadas de ruínas", deed("explored"), 20], ["lights", "As cinco luzes", "Reunir as luzes no santuário", (s) => (s.finds.fivelights ? 1 : 0), 1], ["peoples", "Embaixador", "Conhecer todos os povos do começo", deed("clans"), 4], ["ally", "Aliança", "Ter 80 de amizade com um povo", (s) => Math.max(0, ...s.clans.map((c) => Math.floor(c.friend))), 80],
  ["teacher", "Quem ensina", "Ensinar 10 saberes a outros povos", deed("taught"), 10], ["trade", "Mão estendida", "Fechar 30 trocas com outros povos", deed("swapped"), 30], ["sage", "Cabeça cheia", "Saber 40 coisas", (s) => s.techs.size, 40], ["town", "Isto é um povoado", "Reunir 20 pessoas em Eldor", (s) => s.people.length, 20], ["city", "Isto é uma cidade", "Reunir 60 pessoas em Eldor", (s) => s.people.length, 60],
  ["light", "Que se faça a luz", "Descobrir a eletricidade", knows("electricity"), 1], ["future", "Do graveto ao chip", "Descobrir a eletrônica", knows("electronics"), 1], ["years", "Cinco anos", "Viver 40 dias em Eldor", (s) => s.day, 40], ["world", "O mundo acordou", "Ver um povo chegar à sociedade moderna", (s) => Math.max(0, ...s.clans.filter((c) => c.met).map(stageOf)), 5]
];
/** O que pode acontecer no mundo de tempos em tempos. */
export const EVENTS = {
  bounty: ["Fartura", "Choveu manso a noite toda: arbustos e cogumelos carregaram de novo."], herd: ["Manada", "Rastros por toda parte: a caça voltou às tocas."], feast: ["Festa", "Hoje há festa em $. Vá até lá e será bem recebido."], aurora: ["Aurora", "O céu acendeu em verde. Dorme-se bem numa noite assim."]
};
