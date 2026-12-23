/* BOLSA — quantidades fracionárias por item. Pessoas, construções e obras usam o mesmo formato. */
export const have = (bag, id) => bag[id] || 0;
export function put(bag, id, n) { const v = (bag[id] || 0) + n; if (v > 1e-3) bag[id] = v; else delete bag[id]; }
export function take(bag, id, n) { const q = Math.min(n, bag[id] || 0); put(bag, id, -q); return q; }
export const total = (bag) => Object.values(bag).reduce((a, b) => a + b, 0);
