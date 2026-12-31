import type { ClassId } from './classes';
import type { GemId } from './gems';
import type { Rng } from './rules';

/** Gear: what exists, how it is rolled, and what it does. Plain data, ready to store in a database later. */
export const SLOTS = ['weapon', 'armor', 'ring', 'boots'] as const;
export type Slot = (typeof SLOTS)[number];
export interface Bonus { attack: number; defense: number; health: number; crit: number; move: number }

/** Item classes, lowest first. Saves store the position in this list, so adding one in the middle needs a new save version (see save.ts). */
export const QUALITY = [
  { name: 'Plain', color: '#cfc8bc', power: 1, weight: 58, socket: 0.05 },
  { name: 'Refined', color: '#62e04e', power: 1.25, weight: 24, socket: 0.2 },
  { name: 'Unique', color: '#5ab4ff', power: 1.42, weight: 9, socket: 0.35 },
  { name: 'Elite', color: '#c77dff', power: 1.6, weight: 7, socket: 0.5 },
  { name: 'Epic', color: '#ff9a2e', power: 2.1, weight: 2, socket: 1 },
];

/** `for` names the only character who can wear it. Without it, anyone can. */
export interface Base { name: string; slot: Slot; for?: ClassId; level: number; tier: number; bonus: Partial<Bonus> }
/** The keys on the left are stored in saves, so rename only the `name` of an item. */
export const BASES = {
  harvestBlade: { name: 'Squire Sword', slot: 'weapon', for: 'knight', level: 1, tier: 0, bonus: { attack: 2.5 } },
  terraceKampilan: { name: 'Knight Longsword', slot: 'weapon', for: 'knight', level: 3, tier: 1, bonus: { attack: 5 } },
  mistcutter: { name: 'Mistcutter', slot: 'weapon', for: 'knight', level: 5, tier: 2, bonus: { attack: 8.5 } },
  duskfang: { name: 'Duskfang', slot: 'weapon', for: 'knight', level: 7, tier: 3, bonus: { attack: 12 } },
  moonroot: { name: 'Moonroot Blade', slot: 'weapon', for: 'knight', level: 9, tier: 4, bonus: { attack: 16 } },
  emberbrand: { name: 'Emberbrand', slot: 'weapon', for: 'knight', level: 12, tier: 5, bonus: { attack: 21 } },
  shortBow: { name: 'Reed Shortbow', slot: 'weapon', for: 'archer', level: 1, tier: 0, bonus: { attack: 2.5 } },
  hunterBow: { name: 'Hunter Longbow', slot: 'weapon', for: 'archer', level: 3, tier: 1, bonus: { attack: 5 } },
  mistpiercer: { name: 'Mistpiercer', slot: 'weapon', for: 'archer', level: 5, tier: 2, bonus: { attack: 8.5 } },
  duskwing: { name: 'Duskwing', slot: 'weapon', for: 'archer', level: 7, tier: 3, bonus: { attack: 12 } },
  moonstring: { name: 'Moonstring', slot: 'weapon', for: 'archer', level: 9, tier: 4, bonus: { attack: 16 } },
  emberflight: { name: 'Emberflight', slot: 'weapon', for: 'archer', level: 12, tier: 5, bonus: { attack: 21 } },
  wovenVest: { name: 'Chain Hauberk', slot: 'armor', level: 1, tier: 0, bonus: { defense: 4, health: 8 } },
  bambooMail: { name: 'Steel Plate', slot: 'armor', level: 3, tier: 1, bonus: { defense: 8, health: 18 } },
  boarhideCoat: { name: 'Tuskguard Plate', slot: 'armor', level: 5, tier: 2, bonus: { defense: 13, health: 32 } },
  nightpinePlate: { name: 'Nightpine Plate', slot: 'armor', level: 7, tier: 3, bonus: { defense: 18, health: 48 } },
  spiritPlate: { name: 'Spirit Plate', slot: 'armor', level: 9, tier: 4, bonus: { defense: 23, health: 66 } },
  emberPlate: { name: 'Emberlord Plate', slot: 'armor', level: 12, tier: 5, bonus: { defense: 30, health: 90 } },
  copperBand: { name: 'Copper Band', slot: 'ring', level: 1, tier: 0, bonus: { crit: 0.02 } },
  shellRing: { name: 'Carved Shell Ring', slot: 'ring', level: 3, tier: 1, bonus: { crit: 0.035, attack: 1 } },
  lanternRing: { name: 'Lantern Ring', slot: 'ring', level: 5, tier: 2, bonus: { crit: 0.05, attack: 2 } },
  duskeyeRing: { name: 'Duskeye Ring', slot: 'ring', level: 7, tier: 3, bonus: { crit: 0.06, attack: 3 } },
  baleteRing: { name: 'Balete Ring', slot: 'ring', level: 9, tier: 4, bonus: { crit: 0.07, attack: 4.5 } },
  emberRing: { name: 'Great Ember Ring', slot: 'ring', level: 12, tier: 5, bonus: { crit: 0.085, attack: 6 } },
  strawSandals: { name: 'Straw Sandals', slot: 'boots', level: 1, tier: 0, bonus: { move: 0.03, defense: 1 } },
  hideBoots: { name: 'Hide Boots', slot: 'boots', level: 3, tier: 1, bonus: { move: 0.05, defense: 3 } },
  tuskBoots: { name: 'Tusk Boots', slot: 'boots', level: 5, tier: 2, bonus: { move: 0.07, defense: 5 } },
  nightpineBoots: { name: 'Nightpine Boots', slot: 'boots', level: 7, tier: 3, bonus: { move: 0.08, defense: 7 } },
  spiritBoots: { name: 'Spiritwalk Boots', slot: 'boots', level: 9, tier: 4, bonus: { move: 0.09, defense: 9 } },
  emberBoots: { name: 'Emberstride Boots', slot: 'boots', level: 12, tier: 5, bonus: { move: 0.1, defense: 12 } },
} satisfies Record<string, Base>;
export type BaseId = keyof typeof BASES;
/** How many levels of gear each slot has. */
export const TIERS = Math.max(...Object.values(BASES).map(b => b.tier)) + 1;

/** One actual item. `roll` is its luck (0.9 to 1.1); `sockets` is how many gems fit, `gems` the ones inside. `plus` is its + level, and missing means none. */
export interface Item { id: string; base: BaseId; quality: number; roll: number; sockets: number; gems: GemId[]; plus?: number }
export type Gear = Partial<Record<Slot, Item>>;

export const LOOT = {
  gearChance: 0.08,
  /** After this many kills in a row with no gear, the next kill always drops some. */
  luckyAfter: 20,
  goldChance: 0.4, gold: 3, goldPerLevel: 2,
  bagSize: 24,
  /** Seconds before anything left on the ground disappears. */
  lifetime: 90,
  reach: 0.8, goldReach: 1.3,
};

/** Gear can be raised to +`most`. Each + makes everything the item gives this much stronger. */
export const PLUS = { most: 9, each: 0.08 };
export const plusOf = (i: Item) => i.plus ?? 0;

export const baseOf = (i: Item): Base => BASES[i.base];
/** Can this character wear it, whatever their level? */
export const fits = (i: Item, kind: ClassId) => (baseOf(i).for ?? kind) === kind;
export const itemName = (i: Item) => `${QUALITY[i.quality].name} ${baseOf(i).name}${plusOf(i) ? ` +${plusOf(i)}` : ''}`;
export const noBonus = (): Bonus => ({ attack: 0, defense: 0, health: 0, crit: 0, move: 0 });
export function itemBonus(i: Item): Bonus {
  const out = noBonus(), power = QUALITY[i.quality].power * i.roll * (1 + PLUS.each * plusOf(i)), from = baseOf(i).bonus;
  for (const k of Object.keys(from) as (keyof Bonus)[]) out[k] = (from[k] ?? 0) * power;
  out.health = Math.round(out.health);
  return out;
}
export function gearBonus(gear: Gear): Bonus {
  const out = noBonus();
  for (const s of SLOTS) { const i = gear[s]; if (i) { const b = itemBonus(i); for (const k of Object.keys(out) as (keyof Bonus)[]) out[k] += b[k]; } }
  return out;
}

export const wornGems = (gear: Gear): GemId[] => SLOTS.flatMap(s => gear[s]?.gems ?? []);

/** Rolls a new item for a monster of this level, with a weapon this character can use. `atLeast` sets the lowest quality it can have. */
export function rollItem(id: string, monsterLevel: number, rng: Rng, atLeast = 0, kind: ClassId = 'knight'): Item {
  const best = Math.max(...Object.values(BASES).map(b => b.level)), least = Math.min(monsterLevel - 2, best);   // strong monsters keep dropping the best gear there is
  const pool = (Object.keys(BASES) as BaseId[]).filter(k => ((BASES[k] as Base).for ?? kind) === kind && BASES[k].level <= monsterLevel + 1 && BASES[k].level >= least);
  const base = pool[Math.floor(rng() * pool.length)];
  let r = rng() * QUALITY.reduce((n, q, i) => n + (i >= atLeast ? q.weight : 0), 0), quality = atLeast;
  while (quality < QUALITY.length - 1 && r >= QUALITY[quality].weight) r -= QUALITY[quality++].weight;
  const chance = QUALITY[quality].socket, sockets = rng() < chance ? (rng() < chance / 2 ? 2 : 1) : 0;
  return { id, base, quality, roll: Math.round((0.9 + rng() * 0.2) * 100) / 100, sockets, gems: [] };
}
