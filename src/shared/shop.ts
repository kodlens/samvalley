import type { ClassId } from './classes';
import { BASES, SLOTS, baseOf, type Base, type BaseId, type Item } from './items';
import { plusSpent } from './tools';

/** Everything the town shop buys and sells. Change the prices here. */
export const SHOP = {
  tonic: 20, gem: 150,
  /** Paid back for each Plus Stone used on gear you sell. */
  plusBack: 50,
  /** Buying gear costs this many times what the shop pays for it. */
  markup: 5,
  /** How much each class (Plain to Epic) multiplies the price. */
  quality: [1, 2.5, 4, 7, 25],
};
/** What the shop pays you for an item. */
export const sellPrice = (i: Item) => Math.round((4 + baseOf(i).level * 4) * SHOP.quality[i.quality]) + plusSpent(i) * SHOP.plusBack;
export const buyPrice = (i: Item) => sellPrice(i) * SHOP.markup;
/** For each slot, the best gear a hero of this level can wear: a Plain one, and a Refined one with a socket. */
export function stock(level: number, kind: ClassId = 'knight'): Item[] {
  return SLOTS.flatMap(slot => {
    const base = (Object.keys(BASES) as BaseId[]).filter(k => BASES[k].slot === slot && ((BASES[k] as Base).for ?? kind) === kind && BASES[k].level <= level).sort((a, b) => BASES[b].level - BASES[a].level)[0];
    return [0, 1].map(q => ({ id: `shop-${base}-${q}`, base, quality: q, roll: 1, sockets: q, gems: [] }));
  });
}
