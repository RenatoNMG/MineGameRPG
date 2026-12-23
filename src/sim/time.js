/* CALENDÁRIO — a unidade da simulação é a hora. Um ano tem 8 dias: gerações passam diante do jogador. */
export const DAY = 24;
export const YEAR_DAYS = 8;
export const SEASONS = ["Primavera", "Verão", "Outono", "Inverno"];
export const dayOf = (t) => Math.floor(t / DAY);
export const hourOf = (t) => t % DAY;
export const seasonOf = (t) => Math.floor((dayOf(t) % YEAR_DAYS) / 2);
export const yearOf = (t) => Math.floor(dayOf(t) / YEAR_DAYS) + 1;
