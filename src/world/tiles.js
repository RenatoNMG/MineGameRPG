export const T = Object.freeze({ GRASS: 0, DARK: 1, FLOWER: 2, PATH: 3, WATER: 4, ROCK: 9, SAND: 10, ROAD: 12 });
export const isSolidTile = (t) => t === T.WATER || t === T.ROCK;
/** Quanto custa atravessar cada piso. Trilhas e estradas encurtam o dia de todo mundo. */
export const tileCost = (t) => (t === T.ROAD ? 0.55 : t === T.PATH ? 0.78 : 1);
