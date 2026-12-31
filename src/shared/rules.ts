import type { ClassId } from './classes';
import { FIGHT, HERO, LEVEL_CAP, MONSTERS, POINTS_PER_LEVEL, XP_TO_NEXT, type MonsterKind, type Stat } from './data';
import { gemBonus } from './gems';
import { gearBonus, wornGems, type Gear } from './items';

export type Stats = Record<Stat, number>;
export type Rng = () => number;

export const heroAttack = (level: number, s: Stats, kind: ClassId = 'knight') => HERO.attack + HERO.attackPerLevel * level + FIGHT[kind].attackPerStrength * (s.strength - HERO.startStat) + FIGHT[kind].attackPerAgility * (s.agility - HERO.startStat);
export const heroMaxHealth = (level: number, s: Stats, kind: ClassId = 'knight') => Math.round((HERO.health + HERO.healthPerLevel * (level - 1) + HERO.healthPerVitality * (s.vitality - HERO.startStat)) * FIGHT[kind].health);
export const heroAttackSpeed = (s: Stats, kind: ClassId = 'knight') => HERO.attacksPerSecond * FIGHT[kind].haste * (1 + FIGHT[kind].speedPerAgility * (s.agility - HERO.startStat));
export const heroCrit = (s: Stats) => HERO.crit + HERO.critPerAgility * (s.agility - HERO.startStat);

export const monsterStats = (kind: MonsterKind, level: number) => {
  const m = MONSTERS[kind], n = level - 1;
  return { health: m.health + m.healthPerLevel * n, damage: m.damage + m.damagePerLevel * n, xp: m.xp + m.xpPerLevel * n };
};

/** Damage varies by 15% either way and is never below 1. */
export function rollDamage(base: number, crit: number, rng: Rng) {
  const isCrit = rng() < crit;
  return { amount: Math.max(1, Math.round(base * (0.85 + rng() * 0.3) * (isCrit ? HERO.critMultiplier : 1))), crit: isCrit };
}

/** Monsters more than one level below you give 25% less XP per extra level. */
export const xpFor = (kind: MonsterKind, monsterLevel: number, heroLevel: number) =>
  Math.max(1, Math.round(monsterStats(kind, monsterLevel).xp * Math.max(0.1, 1 - 0.25 * Math.max(0, heroLevel - monsterLevel - 1))));

/** Adds XP and works out any levels gained. XP stops at the level cap. */
export function gainXp(level: number, xp: number, amount: number) {
  let points = 0;
  xp += amount;
  while (level < LEVEL_CAP && xp >= XP_TO_NEXT[level]) { xp -= XP_TO_NEXT[level]; level++; points += POINTS_PER_LEVEL; }
  if (level >= LEVEL_CAP) xp = 0;
  return { level, xp, points };
}

/** The hero's real numbers: level, stat points, everything worn and the gems inside it. */
export function heroTotals(level: number, s: Stats, gear: Gear, kind: ClassId = 'knight') {
  const b = gearBonus(gear), g = gemBonus(wornGems(gear));
  return {
    attack: (heroAttack(level, s, kind) + b.attack) * (1 + g.fire), maxHp: Math.round((heroMaxHealth(level, s, kind) + b.health) * (1 + g.earth)), attackSpeed: heroAttackSpeed(s, kind),
    crit: heroCrit(s) + b.crit + g.lightning, lifeSteal: g.blood, xpBonus: g.star, defense: b.defense, blocked: b.defense / (b.defense + 45), move: HERO.speed * (1 + b.move),
  };
}
