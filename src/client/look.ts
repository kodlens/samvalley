import { GEM_KINDS, gemGrade, gemKind, type GemId, type GemKind } from '../shared/gems';
import { baseOf, type Gear } from '../shared/items';
import type { ArmorLook, SwordLook } from './hero';

/** How the hero should look, worked out from what they wear. Looks only: nothing here changes the rules. */
export interface Look { armor: ArmorLook; sword: SwordLook; quality: number; gems: { kind: GemKind; grade: number }[]; trail: GemKind | null; aura: GemKind | null }
export function lookOf(gear: Gear): Look {
  const w = gear.weapon, gems: GemId[] = w?.gems ?? [];
  // Two gems of one kind show as a single effect, at the higher grade
  const shown = GEM_KINDS.flatMap(kind => { const g = gems.filter(v => gemKind(v) === kind).map(gemGrade); return g.length ? [{ kind, grade: Math.max(...g) }] : []; }).sort((a, b) => b.grade - a.grade);
  const pure = gems.filter(g => gemGrade(g) === 2);
  return {
    armor: (gear.armor ? baseOf(gear.armor).tier : -1) as ArmorLook, sword: (w ? baseOf(w).tier : -1) as SwordLook, quality: w?.quality ?? 0, gems: shown,
    trail: pure.length ? gemKind(pure[0]) : null, aura: pure.length === 2 && gemKind(pure[0]) === gemKind(pure[1]) ? gemKind(pure[0]) : null,
  };
}
