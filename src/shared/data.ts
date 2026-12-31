import type { ClassId } from './classes';
import type { ToolId } from './tools';
/** All the balance numbers. Change these to rebalance the game; no other file needs touching. */
export const LEVEL_CAP = 12;
/** XP needed to go from level n to n+1 (index 0 is unused). */
export const XP_TO_NEXT = [0, 420, 750, 1200, 1800, 2400, 3100, 3900, 4800, 5800, 7000, 8400];
export const POINTS_PER_LEVEL = 3;

export type Stat = 'strength' | 'agility' | 'vitality';
export const STAT_INFO: Record<Stat, string> = {
  strength: 'More damage',
  agility: 'Faster attacks, more critical hits',
  vitality: 'More health',
};

/** What sets the characters apart. Everything else about them is the same. */
export interface Fight {
  /** How far a normal attack reaches, in tiles. */
  range: number;
  /** Health and attack speed, compared with the numbers in HERO. */
  health: number; haste: number;
  /** What each stat point adds. */
  attackPerStrength: number; attackPerAgility: number; speedPerAgility: number;
  /** Seconds they must stand still before a normal attack. It runs while the last attack recovers, so only moving costs time. */
  draw: number;
  /** Shoots arrows at one target instead of swinging at everything beside it. */
  arrows: boolean;
  stats: Record<Stat, string>;
}
export const FIGHT: Record<ClassId, Fight> = {
  knight: { range: 1.4, health: 1, haste: 1, attackPerStrength: 1.25, attackPerAgility: 0, speedPerAgility: 0.02, draw: 0, arrows: false, stats: STAT_INFO },
  archer: {
    range: 5.6, health: 0.75, haste: 0.9, attackPerStrength: 0.5, attackPerAgility: 0.8, speedPerAgility: 0.01, draw: 0.42, arrows: true,
    stats: { strength: 'A little more damage', agility: 'More damage, faster attacks, more critical hits', vitality: 'More health' },
  },
};
/** Tiles an arrow flies in a second. */
export const ARROW_SPEED = 15;

export const HERO = {
  speed: 4.6, startStat: 5,
  attack: 8, attackPerLevel: 2,
  health: 100, healthPerLevel: 16, healthPerVitality: 9,
  attacksPerSecond: 1.7,
  crit: 0.05, critPerAgility: 0.006, critMultiplier: 1.8,
  /** Share of a hit that also lands on monsters right beside the target. */
  cleave: 0.45, cleaveRadius: 1.2,
  regen: 0.05, regenDelay: 4, regenCamp: 0.25, respawn: 3,
  /** Herb tonic: heals this share of your health. */
  tonic: { heal: 0.4, cooldown: 8, most: 10, start: 2 },
};

export type MonsterKind = 'boar' | 'alpha' | 'sigbin' | 'tiyanak' | 'tikbalang' | 'kapre';
export interface MonsterInfo {
  name: string; blurb: string; health: number; healthPerLevel: number; damage: number; damagePerLevel: number; xp: number; xpPerLevel: number;
  speed: number; range: number; windup: number; cooldown: number; radius: number;
  /** How close you must come before it notices, if not the usual distance. */
  sight?: number;
  /** Lies hidden until you come close, then wakes its whole pack within `call` tiles. `still` ones never wander. */
  hides?: { call: number; still?: boolean };
  /** Once hurt below this share of its health, it vanishes for `time` seconds and comes back behind you. */
  slips?: { below: number; time: number };
  /** Share of its bite that heals it. */
  drain?: number;
  /** Within `to` tiles it stops, aims for `wait` seconds, then runs in a straight line. It does not turn, so step aside. */
  charge?: { to: number; wait: number; speed: number; reach: number; power: number; every: number };
  /** Throws `count` burning embers that land after `wait` seconds. Below `rage` of its health it throws more, and sooner. */
  embers?: { count: number; radius: number; wait: number; power: number; every: number; rage: number };
  /** Loses patience: if it cannot reach you for `after` seconds, it runs at you with this `speed`, then after `windup` seconds leaps `leap` tiles farther than it usually reaches. */
  hurry?: { after: number; speed: number; windup: number; leap: number };
  /** What leaders and bosses drop every time. */
  prize?: {
    /** One item for each number, which is the lowest class it can be (0 Plain, 1 Refined, 2 Unique, 3 Elite, 4 Epic). */
    items: number[];
    /** Chance that the first item is made Epic, on top of its usual luck. */
    epic: number;
    /** One gem for each number, which is its grade (0 Cracked, 1 Whole, 2 Pure), and the chance of a Pure one as well. */
    gems: (0 | 1 | 2)[]; pure: number;
    /** Plus Stones, and what it also drops half the time. */
    stones: number; tool: ToolId;
    /** Chance of a Quality Stone. */
    rise: number;
    gold: number; respawn: number;
  };
}
export const MONSTERS: Record<MonsterKind, MonsterInfo> = {
  boar: {
    name: 'Baboy-ramo', blurb: 'A wild boar corrupted by the mist',
    health: 22, healthPerLevel: 9, damage: 5, damagePerLevel: 2, xp: 10, xpPerLevel: 4,
    speed: 3.3, range: 1.15, windup: 0.4, cooldown: 1.5, radius: 0.36,
  },
  alpha: {
    name: 'Baboy-ramo Alpha', blurb: 'The scarred leader of the herd',
    health: 150, healthPerLevel: 28, damage: 9, damagePerLevel: 2.5, xp: 120, xpPerLevel: 20,
    speed: 3, range: 1.5, windup: 0.65, cooldown: 1.9, radius: 0.6, hurry: { after: 3, speed: 5.2, windup: 0.45, leap: 1.6 }, prize: { items: [2, 1], epic: 0.03, gems: [1, 0], pure: 0.03, stones: 1, tool: 'forge', rise: 0.25, gold: 80, respawn: 60 },
  },
  sigbin: {
    name: 'Sigbin', blurb: 'It walks backwards, and it hunts in packs',
    health: 8, healthPerLevel: 17, damage: 0, damagePerLevel: 4, xp: 14, xpPerLevel: 5,
    speed: 4.2, range: 1.35, windup: 0.45, cooldown: 1.6, radius: 0.36, hides: { call: 5 }, slips: { below: 0.5, time: 0.8 },
  },
  tiyanak: {
    name: 'Tiyanak', blurb: 'It cries like a lost baby to lure travelers',
    health: 47, healthPerLevel: 16, damage: 5, damagePerLevel: 4, xp: 16, xpPerLevel: 6,
    speed: 4.4, range: 1.15, windup: 0.32, cooldown: 1.2, radius: 0.3, sight: 2.6, hides: { call: 4, still: true }, drain: 0.6,
  },
  tikbalang: {
    name: 'Tikbalang', blurb: 'A horse-headed trickster. Step aside when it charges',
    health: 60, healthPerLevel: 29, damage: 6, damagePerLevel: 5.1, xp: 26, xpPerLevel: 8,
    speed: 3.7, range: 1.5, windup: 0.5, cooldown: 1.7, radius: 0.45, sight: 5.5,
    charge: { to: 7.5, wait: 0.85, speed: 13, reach: 7.5, power: 1.8, every: 5 },
  },
  kapre: {
    name: 'Kapre', blurb: 'The giant of the old balete tree',
    health: 1200, healthPerLevel: 590, damage: 12, damagePerLevel: 7.1, xp: 900, xpPerLevel: 100,
    speed: 2.7, range: 2, windup: 0.75, cooldown: 2.2, radius: 0.9, sight: 5.5,
    hurry: { after: 4, speed: 5.4, windup: 0.45, leap: 2 }, embers: { count: 3, radius: 1.35, wait: 1.25, power: 1.5, every: 5.5, rage: 0.5 },
    prize: { items: [3, 3, 3], epic: 0.4, gems: [1, 1, 1], pure: 0.25, stones: 3, tool: 'goldChisel', rise: 1, gold: 500, respawn: 120 },
  },
};
/** Monsters of the southern lowlands come in bigger groups, and give this many times the XP. */
export const LOWLAND_XP = 1.3;
export const MONSTER_AI = { sight: 4.5, leash: 11, callRadius: 3, respawn: 14 };

export interface Pack { x: number; y: number; level: number; count: number; kind: MonsterKind }
export const PACKS: Pack[] = [
  { x: 20, y: 34, level: 1, count: 5, kind: 'boar' }, { x: 12, y: 37, level: 1, count: 5, kind: 'boar' },
  { x: 24, y: 25, level: 2, count: 5, kind: 'boar' }, { x: 35, y: 21, level: 2, count: 4, kind: 'boar' }, { x: 9, y: 28, level: 2, count: 5, kind: 'boar' },
  { x: 24, y: 13, level: 3, count: 5, kind: 'boar' }, { x: 10, y: 17, level: 3, count: 5, kind: 'boar' }, { x: 35, y: 9, level: 3, count: 4, kind: 'boar' },
  { x: 13, y: 6, level: 4, count: 5, kind: 'boar' }, { x: 24, y: 3, level: 4, count: 5, kind: 'boar' },
  { x: 5, y: 5, level: 5, count: 1, kind: 'alpha' },
  // The pine forest
  { x: 45, y: 13, level: 5, count: 3, kind: 'sigbin' }, { x: 45, y: 25, level: 5, count: 3, kind: 'sigbin' },
  { x: 56, y: 23, level: 6, count: 4, kind: 'sigbin' }, { x: 56, y: 14, level: 6, count: 3, kind: 'sigbin' },
  { x: 45, y: 6, level: 7, count: 4, kind: 'sigbin' }, { x: 56, y: 5, level: 7, count: 4, kind: 'sigbin' },
  { x: 45, y: 34, level: 8, count: 4, kind: 'sigbin' }, { x: 57, y: 34, level: 8, count: 4, kind: 'sigbin' },
  // The spirit tree grove
  { x: 67, y: 14, level: 9, count: 3, kind: 'tiyanak' }, { x: 67, y: 25, level: 9, count: 3, kind: 'tiyanak' },
  { x: 67, y: 6, level: 10, count: 4, kind: 'tiyanak' }, { x: 67, y: 35, level: 10, count: 3, kind: 'tikbalang' },
  { x: 78, y: 5, level: 11, count: 3, kind: 'tikbalang' }, { x: 78, y: 35, level: 11, count: 4, kind: 'tiyanak' },
  { x: 84, y: 6, level: 12, count: 2, kind: 'tikbalang' }, { x: 84, y: 28, level: 12, count: 3, kind: 'tikbalang' },
  { x: 79, y: 19, level: 13, count: 1, kind: 'kapre' },
  // The lowlands in the south: the same creatures in bigger groups
  { x: 34, y: 45, level: 1, count: 6, kind: 'boar' }, { x: 23, y: 44, level: 1, count: 6, kind: 'boar' }, { x: 13, y: 44, level: 2, count: 7, kind: 'boar' }, { x: 24, y: 53, level: 2, count: 7, kind: 'boar' },
  { x: 35, y: 54, level: 3, count: 7, kind: 'boar' }, { x: 14, y: 54, level: 3, count: 7, kind: 'boar' }, { x: 5, y: 50, level: 4, count: 7, kind: 'boar' }, { x: 24, y: 60, level: 4, count: 7, kind: 'boar' },
  { x: 6, y: 60, level: 5, count: 1, kind: 'alpha' },
  { x: 45, y: 43, level: 5, count: 4, kind: 'sigbin' }, { x: 57, y: 43, level: 6, count: 4, kind: 'sigbin' }, { x: 45, y: 53, level: 6, count: 4, kind: 'sigbin' }, { x: 57, y: 53, level: 7, count: 5, kind: 'sigbin' },
  { x: 45, y: 60, level: 7, count: 5, kind: 'sigbin' }, { x: 57, y: 60, level: 8, count: 5, kind: 'sigbin' },
  { x: 68, y: 43, level: 9, count: 4, kind: 'tiyanak' }, { x: 79, y: 43, level: 10, count: 4, kind: 'tiyanak' }, { x: 68, y: 54, level: 9, count: 4, kind: 'tiyanak' }, { x: 80, y: 53, level: 10, count: 3, kind: 'tikbalang' },
  { x: 68, y: 60, level: 11, count: 4, kind: 'tiyanak' }, { x: 80, y: 60, level: 11, count: 3, kind: 'tikbalang' }, { x: 84, y: 48, level: 12, count: 3, kind: 'tikbalang' },
];
