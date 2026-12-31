import { LEVEL_CAP, POINTS_PER_LEVEL, HERO, XP_TO_NEXT } from './data';
import { CLASS_IDS, isClassId, type ClassId } from './classes';
import { isGemId, type Pouch } from './gems';
import { BASES, LOOT, PLUS, QUALITY, SLOTS, baseOf, fits, type Gear, type Item } from './items';
import { isToolId, type ToolBox } from './tools';
import { cleanName } from './names';
import { isNewLog, readLog, type QuestLog } from './quests';
import type { Stats } from './rules';

/** What belongs to one character alone. */
export interface HeroSave { /** Missing until the player chooses one. */ name?: string; level: number; xp: number; points: number; stats: Stats; bag: Item[]; gear: Gear; /** Missing until the first quest is accepted. */ quest?: QuestLog }
/**
 * Everything worth keeping about a player. Gold, gems, tools and tonics are shared by their characters.
 * Version 2 added the Unique class, 3 added + to gear, 4 made room for more than one character, and 5 added quests.
 * The number goes up so that an older copy of the game refuses a save it would damage.
 */
export interface Save { version: 5; playing: ClassId; heroes: Partial<Record<ClassId, HeroSave>>; gold: number; made: number; dry: number; pouch: Pouch; gemDry: number; tonics: number; tools: ToolBox }
export const heroIn = (s: Save): HeroSave => s.heroes[s.playing]!;

const whole = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
/** `old` is true for version 1 saves, from before Unique came between Refined (1) and Elite (then 2, now 3). */
function readItem(v: unknown, old: boolean): Item | null {
  const i = v as Item;
  if (!i || typeof i !== 'object' || typeof i.id !== 'string' || typeof i.base !== 'string' || !Object.hasOwn(BASES, i.base)) return null;
  if (!whole(i.quality, 0, QUALITY.length - (old ? 2 : 1)) || typeof i.roll !== 'number' || !(i.roll >= 0.9 && i.roll <= 1.1) || !whole(i.sockets, 0, 2) || !whole(i.plus ?? 0, 0, PLUS.most)) return null;
  const gems = i.gems ?? [];                              // saves from before gems existed have none
  if (!Array.isArray(gems) || gems.length > i.sockets || !gems.every(isGemId)) return null;
  return { id: i.id, base: i.base, quality: old && i.quality > 1 ? i.quality + 1 : i.quality, roll: i.roll, sockets: i.sockets, gems: [...gems], ...(i.plus ? { plus: i.plus } : {}) };
}

function readHero(s: HeroSave, old: boolean, kind: ClassId): HeroSave | null {
  if (!s || typeof s !== 'object' || !whole(s.level, 1, LEVEL_CAP) || !whole(s.xp, 0, XP_TO_NEXT[s.level] ?? 0)) return null;
  const st = s.stats, all = [st.strength, st.agility, st.vitality];
  if (!all.every(v => whole(v, HERO.startStat, 999)) || !whole(s.points, 0, 999)) return null;
  if (all.reduce((a, b) => a + b, 0) + s.points !== HERO.startStat * 3 + (s.level - 1) * POINTS_PER_LEVEL) return null;
  if (!Array.isArray(s.bag) || s.bag.length > LOOT.bagSize) return null;
  const bag = s.bag.map(i => readItem(i, old)), gear: Gear = {}; if (bag.includes(null)) return null;
  for (const slot of SLOTS) { if (!s.gear[slot]) continue; const i = readItem(s.gear[slot], old); if (!i || baseOf(i).slot !== slot || !fits(i, kind)) return null; gear[slot] = i; }
  const quest = readLog(s.quest), name = cleanName(s.name);                         // a bad name is only left out, never a reason to lose the hero
  return { ...(name ? { name } : {}), level: s.level, xp: s.xp, points: s.points, stats: { strength: st.strength, agility: st.agility, vitality: st.vitality }, bag: bag as Item[], gear, ...(isNewLog(quest) ? {} : { quest }) };
}

/** Reads a stored save. Anything broken or impossible gives null instead of a damaged hero. */
export function readSave(text: string | null): Save | null {
  try {
    const s = JSON.parse(text ?? 'null') as Save, version = s?.version as number; if (!s || !whole(version, 1, 5)) return null;
    // Before version 4 there was one hero, always a knight, stored at the top level
    const from: Save['heroes'] = version < 4 ? { knight: s as unknown as HeroSave } : s.heroes, playing = version < 4 ? 'knight' : s.playing, heroes: Save['heroes'] = {};
    if (!from || !isClassId(playing) || !from[playing] || !Object.keys(from).every(isClassId)) return null;
    for (const k of CLASS_IDS) { if (!from[k]) continue; const h = readHero(from[k], version === 1, k); if (!h) return null; heroes[k] = h; }
    const ids = Object.values(heroes).flatMap(h => [...h.bag, ...Object.values(h.gear)]).map(i => i.id); if (new Set(ids).size !== ids.length) return null;
    if (!whole(s.gold, 0, 1e9) || !whole(s.made, 0, 1e9) || !whole(s.dry, 0, 1e6)) return null;
    const pouch: Pouch = {}, gemDry = s.gemDry ?? 0, tonics = s.tonics ?? HERO.tonic.start; if (!whole(gemDry, 0, 1e6) || !whole(tonics, 0, HERO.tonic.most)) return null;
    for (const [k, n] of Object.entries(s.pouch ?? {})) { if (!isGemId(k) || !whole(n, 1, 1e6)) return null; pouch[k] = n; }
    const tools: ToolBox = {};                            // saves from before tools existed have none
    for (const [k, n] of Object.entries(s.tools ?? {})) { if (!isToolId(k) || !whole(n, 1, 1e6)) return null; tools[k] = n; }
    return { version: 5, playing, heroes, gold: s.gold, made: s.made, dry: s.dry, pouch, gemDry, tonics, tools };
  } catch { return null; }
}
