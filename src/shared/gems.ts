import type { Rng } from './rules';

/** Gems: small stackable stones that fit into the sockets of gear. */
export const GEMS = {
  fire: { name: 'Fire', color: '#ff7a45', label: 'attack', values: [0.04, 0.09, 0.2] },
  lightning: { name: 'Lightning', color: '#b79bff', label: 'critical chance', values: [0.02, 0.05, 0.11] },
  earth: { name: 'Earth', color: '#8fc46a', label: 'health', values: [0.05, 0.11, 0.24] },
  blood: { name: 'Blood', color: '#f0526b', label: 'life steal', values: [0.01, 0.02, 0.045] },
  star: { name: 'Star', color: '#ffd84f', label: 'bonus XP', values: [0.03, 0.07, 0.15] },
} as const;
export type GemKind = keyof typeof GEMS;
export const GEM_KINDS = Object.keys(GEMS) as GemKind[];
export const GRADES = ['Cracked', 'Whole', 'Pure'];
/** A kind and a grade in one word, such as "fire0" for a Cracked Fire Gem. */
export type GemId = `${GemKind}${0 | 1 | 2}`;
export type Pouch = Partial<Record<GemId, number>>;

export const GEM_RULES = {
  dropChance: 0.04,
  /** After this many kills in a row with no gem, the next kill always drops one. */
  luckyAfter: 40,
  combine: 3,
  /** Gold to take a gem back out, by grade. The gem is never lost. */
  removeCost: [20, 60, 180],
};

export const GEM_IDS = GEM_KINDS.flatMap(k => [0, 1, 2].map(g => `${k}${g}` as GemId));
export const isGemId = (v: unknown): v is GemId => typeof v === 'string' && (GEM_IDS as string[]).includes(v);
export const gemKind = (id: GemId) => id.slice(0, -1) as GemKind;
export const gemGrade = (id: GemId) => Number(id.slice(-1));
export const gemName = (id: GemId) => `${GRADES[gemGrade(id)]} ${GEMS[gemKind(id)].name} Gem`;
export const gemValue = (id: GemId) => GEMS[gemKind(id)].values[gemGrade(id)];
export const gemEffect = (id: GemId) => `+${+(gemValue(id) * 100).toFixed(1)}% ${GEMS[gemKind(id)].label}`;
/** What three of this gem turn into, or null for the highest grade. */
export const nextGem = (id: GemId): GemId | null => gemGrade(id) < 2 ? `${gemKind(id)}${gemGrade(id) + 1}` as GemId : null;
export const rollGem = (rng: Rng): GemId => `${GEM_KINDS[Math.floor(rng() * GEM_KINDS.length)]}0`;

export type GemBonus = Record<GemKind, number>;
export function gemBonus(gems: GemId[]): GemBonus {
  const out: GemBonus = { fire: 0, lightning: 0, earth: 0, blood: 0, star: 0 };
  for (const g of gems) out[gemKind(g)] += gemValue(g);
  return out;
}
export const countGems = (p: Pouch, id: GemId) => p[id] ?? 0;
export function addGems(p: Pouch, id: GemId, n: number) { const v = countGems(p, id) + n; if (v > 0) p[id] = v; else delete p[id]; }
