import type { GemId } from './gems';
import type { Rng } from './rules';

/** Gear: what exists, how it is rolled, and what it does. Plain data, ready to store in a database later. */
export const SLOTS = ['weapon', 'armor', 'ring', 'boots'] as const;
export type Slot = (typeof SLOTS)[number];
export interface Bonus { attack: number; defense: number; health: number; crit: number; move: number }

/** The four item classes, lowest to highest. Saves store the position in this list, so names can change freely. */
export const QUALITY = [
  { name: 'Plain', color: '#e9dcc0', power: 1, weight: 62, socket: 0.05 },
  { name: 'Refined', color: '#86d17a', power: 1.25, weight: 27, socket: 0.2 },
  { name: 'Elite', color: '#6cc3ee', power: 1.6, weight: 9, socket: 0.5 },
  { name: 'Epic', color: '#ffc04a', power: 2.1, weight: 2, socket: 1 },
];

export interface Base { name: string; slot: Slot; level: number; tier: number; bonus: Partial<Bonus> }
/** The keys on the left are stored in saves, so rename only the `name` of an item. */
export const BASES = {
  harvestBlade: { name: 'Squire Sword', slot: 'weapon', level: 1, tier: 0, bonus: { attack: 2.5 } },
  terraceKampilan: { name: 'Knight Longsword', slot: 'weapon', level: 3, tier: 1, bonus: { attack: 5 } },
  mistcutter: { name: 'Mistcutter', slot: 'weapon', level: 5, tier: 2, bonus: { attack: 8.5 } },
  wovenVest: { name: 'Chain Hauberk', slot: 'armor', level: 1, tier: 0, bonus: { defense: 4, health: 8 } },
  bambooMail: { name: 'Steel Plate', slot: 'armor', level: 3, tier: 1, bonus: { defense: 8, health: 18 } },
  boarhideCoat: { name: 'Tuskguard Plate', slot: 'armor', level: 5, tier: 2, bonus: { defense: 13, health: 32 } },
  copperBand: { name: 'Copper Band', slot: 'ring', level: 1, tier: 0, bonus: { crit: 0.02 } },
  shellRing: { name: 'Carved Shell Ring', slot: 'ring', level: 3, tier: 1, bonus: { crit: 0.035, attack: 1 } },
  lanternRing: { name: 'Lantern Ring', slot: 'ring', level: 5, tier: 2, bonus: { crit: 0.05, attack: 2 } },
  strawSandals: { name: 'Straw Sandals', slot: 'boots', level: 1, tier: 0, bonus: { move: 0.03, defense: 1 } },
  hideBoots: { name: 'Hide Boots', slot: 'boots', level: 3, tier: 1, bonus: { move: 0.05, defense: 3 } },
  tuskBoots: { name: 'Tusk Boots', slot: 'boots', level: 5, tier: 2, bonus: { move: 0.07, defense: 5 } },
} satisfies Record<string, Base>;
export type BaseId = keyof typeof BASES;

/** One actual item. `roll` is its luck (0.9 to 1.1); `sockets` is how many gems fit, `gems` the ones inside. */
export interface Item { id: string; base: BaseId; quality: number; roll: number; sockets: number; gems: GemId[] }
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

export const baseOf = (i: Item): Base => BASES[i.base];
export const itemName = (i: Item) => `${QUALITY[i.quality].name} ${baseOf(i).name}`;
export const noBonus = (): Bonus => ({ attack: 0, defense: 0, health: 0, crit: 0, move: 0 });
export function itemBonus(i: Item): Bonus {
  const out = noBonus(), power = QUALITY[i.quality].power * i.roll, from = baseOf(i).bonus;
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

/** Rolls a new item for a monster of this level. `atLeast` sets the lowest quality it can have. */
export function rollItem(id: string, monsterLevel: number, rng: Rng, atLeast = 0): Item {
  const best = Math.max(...Object.values(BASES).map(b => b.level)), least = Math.min(monsterLevel - 2, best);   // strong monsters keep dropping the best gear there is
  const pool = (Object.keys(BASES) as BaseId[]).filter(k => BASES[k].level <= monsterLevel + 1 && BASES[k].level >= least);
  const base = pool[Math.floor(rng() * pool.length)];
  let r = rng() * QUALITY.reduce((n, q, i) => n + (i >= atLeast ? q.weight : 0), 0), quality = atLeast;
  while (quality < QUALITY.length - 1 && r >= QUALITY[quality].weight) r -= QUALITY[quality++].weight;
  const chance = QUALITY[quality].socket, sockets = rng() < chance ? (rng() < chance / 2 ? 2 : 1) : 0;
  return { id, base, quality, roll: Math.round((0.9 + rng() * 0.2) * 100) / 100, sockets, gems: [] };
}
