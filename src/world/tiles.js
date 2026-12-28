/** Os pisos de 13 em diante são os chãos naturais das terras novas: neve, savana, duna, selva, cinza e campo dourado. */
export const T = Object.freeze({ GRASS: 0, DARK: 1, FLOWER: 2, PATH: 3, WATER: 4, ROCK: 9, SAND: 10, ROAD: 12, SNOW: 13, DRY: 14, DUNE: 15, LUSH: 16, ASH: 17, GOLD: 18 });
export const isSolidTile = (t) => t === T.WATER || t === T.ROCK;
/** Chão vivo, que uma trilha pode gastar. */
export const isGround = (t) => t <= T.FLOWER || t >= T.SNOW;
/** Quanto custa atravessar cada piso. Trilhas e estradas encurtam o dia de todo mundo. */
export const tileCost = (t) => (t === T.ROAD ? 0.55 : t === T.PATH ? 0.78 : t === T.SNOW || t === T.DUNE ? 1.15 : 1);
