import type { ClassId } from './classes';

export type SkillId = 'spin' | 'bash' | 'dash' | 'guard' | 'power' | 'roll' | 'triple' | 'rain';
export interface Skill { name: string; blurb: string; for: ClassId; /** The hero level that opens it. */ level: number; /** Seconds before it can be used again. */ cooldown: number }
/** Listed in the order of their buttons and keys. */
export const SKILLS: Record<SkillId, Skill> = {
  spin: { name: 'Spin', blurb: 'Hit everything around you', for: 'knight', level: 1, cooldown: 5 },
  bash: { name: 'Shield Bash', blurb: 'Hit one monster with your shield and stun it. It also stops what the monster was about to do', for: 'knight', level: 3, cooldown: 7 },
  dash: { name: 'Shield Rush', blurb: 'Run at a monster behind your shield, and hit everything on the way', for: 'knight', level: 5, cooldown: 8 },
  guard: { name: 'Iron Guard', blurb: 'For 5 seconds you take half the damage and hit harder', for: 'knight', level: 8, cooldown: 15 },
  power: { name: 'Power Shot', blurb: 'One strong arrow that flies through every monster in a line', for: 'archer', level: 1, cooldown: 5 },
  roll: { name: 'Roll Back', blurb: 'Roll away from danger. Nothing can hurt you while you roll', for: 'archer', level: 3, cooldown: 7 },
  triple: { name: 'Triple Shot', blurb: 'Three arrows at once, spread like a fan', for: 'archer', level: 5, cooldown: 8 },
  rain: { name: 'Arrow Rain', blurb: 'Arrows fall on one place for 3 seconds and slow the monsters there', for: 'archer', level: 8, cooldown: 15 },
};
export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];
export const skillsOf = (kind: ClassId) => SKILL_IDS.filter(k => SKILLS[k].for === kind);

/** Damage is compared with a normal attack. Distances are in tiles and times in seconds. `slow` is the share of their speed that monsters keep. */
export const SPIN = { radius: 2.1, damage: 1.5 };
/** `boss` is how long leaders and bosses are stunned. */
export const BASH = { damage: 1.1, reach: 1.7, stun: 1.6, boss: 0.7 };
export const DASH = { damage: 1, reach: 6, speed: 15, wide: 0.45 };
/** The share of damage that still gets through, and how much harder the knight hits. */
export const GUARD = { time: 5, taken: 0.5, attack: 1.15 };
/** The quick dash everyone has, on Space. Unlike Roll Back, it does not protect from hits. */
export const HOP = { reach: 2.6, speed: 17, cooldown: 3 };
export const POWER = { damage: 2.2, speed: 19, reach: 8, wide: 0.4 };
export const ROLL = { reach: 3.2, time: 0.3 };
export const TRIPLE = { damage: 0.9, speed: 16, reach: 6.5, wide: 0.2, spread: 0.28 };
export const RAIN = { damage: 0.55, reach: 7, radius: 1.9, time: 3, every: 0.5, slow: 0.45 };
