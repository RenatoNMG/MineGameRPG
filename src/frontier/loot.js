import { put } from "../sim/bag.js";
import { hash2 } from "../core/util.js";

/* BAÚS — o que outros deixaram para trás. O conteúdo depende só do baú: recarregar o jogo não muda a sorte. */
const TIERS = [
  [{ berry: 6, fiber: 6 }, { wood: 6, stone: 4, fiber: 4 }, { meal: 2, fiber: 5 }],
  [{ rope: 3, hide: 2 }, { torch: 3, jerky: 3 }, { toolStone: 1, meal: 2 }, { bandage: 3, herb: 4 }, { pottery: 1, honey: 2 }, { basket: 1, mushroom: 5 }],
  [{ copper: 6, coal: 5 }, { copperBar: 3, rope: 4 }, { leather: 3, clothes: 1 }, { plank: 10, nail: 6 }, { tin: 4, jerky: 4 }, { cloth: 4, honey: 3 }, { glass: 4, torch: 3 }],
  [{ ironBar: 4, gear: 2 }, { crystal: 4 }, { bronzeBar: 3, lantern: 1 }, { obsidian: 6, jewel: 1 }, { steel: 2, wire: 6 }, { book: 2, crystal: 2 }, { medicine: 2, ironBar: 3 }]
];
const COINS = [0, 6, 16, 40];
export function lootOf(o) {
  const tier = o.tier || 0; const list = TIERS[tier]; const n = Math.floor(hash2(o.x, o.y, 17) * list.length); const coins = tier && hash2(o.x, o.y, 18) < 0.55 ? Math.round(COINS[tier] * (0.7 + hash2(o.x, o.y, 19) * 0.6)) : 0;
  return { items: list[n], coins };
}
/** Esvazia o baú na bolsa de quem abriu. Devolve o que havia. */
export function openChest(s, p, o) {
  const got = lootOf(o); s.world.remove(o); s.world.gone.push({ o, at: -2 }); for (const [id, q] of Object.entries(got.items)) { put(p.inv, id, q); s.deed("made:" + id, q); }
  if (got.coins) { p.money += got.coins; if (p.you) s.finance("Achados", got.coins, p); } s.deed("chests", 1); return got;
}
