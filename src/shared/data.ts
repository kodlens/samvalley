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

export const HERO = {
  speed: 4.6, range: 1.4, startStat: 5,
  attack: 8, attackPerLevel: 2, attackPerStrength: 1.25,
  health: 100, healthPerLevel: 16, healthPerVitality: 9,
  attacksPerSecond: 1.7, speedPerAgility: 0.02,
  crit: 0.05, critPerAgility: 0.006, critMultiplier: 1.8,
  /** Share of a hit that also lands on monsters right beside the target. */
  cleave: 0.45, cleaveRadius: 1.2,
  spin: { cooldown: 5, radius: 2.1, multiplier: 1.5 },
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
  /** Leaders and bosses always drop this. */
  prize?: { items: number; atLeast: number; gemGrade: 0 | 1; gold: number; respawn: number; /** What it drops half the time. */ tool: ToolId };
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
    speed: 3, range: 1.5, windup: 0.65, cooldown: 1.9, radius: 0.6, prize: { items: 1, atLeast: 1, gemGrade: 0, gold: 60, respawn: 60, tool: 'forge' },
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
    embers: { count: 3, radius: 1.35, wait: 1.25, power: 1.5, every: 5.5, rage: 0.5 },
    prize: { items: 2, atLeast: 3, gemGrade: 1, gold: 300, respawn: 120, tool: 'goldChisel' },
  },
};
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
];
