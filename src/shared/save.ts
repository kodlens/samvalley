import { LEVEL_CAP, POINTS_PER_LEVEL, HERO, XP_TO_NEXT } from './data';
import { isGemId, type Pouch } from './gems';
import { BASES, LOOT, QUALITY, SLOTS, baseOf, type Gear, type Item } from './items';
import type { Stats } from './rules';

/** Everything worth keeping about a hero. Later this becomes rows in the database. */
export interface Save { version: 1; level: number; xp: number; points: number; stats: Stats; gold: number; bag: Item[]; gear: Gear; made: number; dry: number; pouch: Pouch; gemDry: number; tonics: number }

const whole = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
function readItem(v: unknown): Item | null {
  const i = v as Item;
  if (!i || typeof i !== 'object' || typeof i.id !== 'string' || typeof i.base !== 'string' || !Object.hasOwn(BASES, i.base)) return null;
  if (!whole(i.quality, 0, QUALITY.length - 1) || typeof i.roll !== 'number' || !(i.roll >= 0.9 && i.roll <= 1.1) || !whole(i.sockets, 0, 2)) return null;
  const gems = i.gems ?? [];                              // saves from before gems existed have none
  if (!Array.isArray(gems) || gems.length > i.sockets || !gems.every(isGemId)) return null;
  return { id: i.id, base: i.base, quality: i.quality, roll: i.roll, sockets: i.sockets, gems: [...gems] };
}

/** Reads a stored save. Anything broken or impossible gives null instead of a damaged hero. */
export function readSave(text: string | null): Save | null {
  try {
    const s = JSON.parse(text ?? 'null') as Save;
    if (!s || s.version !== 1 || !whole(s.level, 1, LEVEL_CAP) || !whole(s.xp, 0, XP_TO_NEXT[s.level] ?? 0)) return null;
    const st = s.stats, all = [st.strength, st.agility, st.vitality];
    if (!all.every(v => whole(v, HERO.startStat, 999)) || !whole(s.points, 0, 999)) return null;
    if (all.reduce((a, b) => a + b, 0) + s.points !== HERO.startStat * 3 + (s.level - 1) * POINTS_PER_LEVEL) return null;
    if (!whole(s.gold, 0, 1e9) || !whole(s.made, 0, 1e9) || !whole(s.dry, 0, 1e6) || !Array.isArray(s.bag) || s.bag.length > LOOT.bagSize) return null;
    const pouch: Pouch = {}, gemDry = s.gemDry ?? 0, tonics = s.tonics ?? HERO.tonic.start; if (!whole(gemDry, 0, 1e6) || !whole(tonics, 0, HERO.tonic.most)) return null;
    for (const [k, n] of Object.entries(s.pouch ?? {})) { if (!isGemId(k) || !whole(n, 1, 1e6)) return null; pouch[k] = n; }
    const bag = s.bag.map(readItem), gear: Gear = {}; if (bag.includes(null)) return null;
    for (const slot of SLOTS) { if (!s.gear[slot]) continue; const i = readItem(s.gear[slot]); if (!i || baseOf(i).slot !== slot) return null; gear[slot] = i; }
    const ids = [...bag, ...Object.values(gear)].map(i => i!.id); if (new Set(ids).size !== ids.length) return null;
    return { version: 1, level: s.level, xp: s.xp, points: s.points, stats: { strength: st.strength, agility: st.agility, vitality: st.vitality }, gold: s.gold, bag: bag as Item[], gear, made: s.made, dry: s.dry, pouch, gemDry, tonics };
  } catch { return null; }
}
