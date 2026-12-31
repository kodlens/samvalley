import type { ClassId } from './classes';
import type { MonsterKind, Pack } from './data';
import { SOUTH } from './map';
import { BASES, SLOTS, plusOf, type Base, type BaseId, type Gear, type Item, type Slot } from './items';
import { GEM_KINDS, addGems, countGems, type GemId, type Pouch } from './gems';
import type { ToolBox } from './tools';

/** What Lolo Andoy asks for. Kills count only after the quest is accepted. The others look at what the hero has right now. */
export type Goal =
  | { type: 'kill'; kind: MonsterKind; count: number; /** Only those in the southern lowlands. */ south?: boolean }
  | { type: 'wear' }                    // wear any gear
  | { type: 'gem' }                     // own gear with a gem inside
  | { type: 'plus'; plus: number }      // own gear with at least this +
  | { type: 'bring'; count: number };   // hand over this many Pure gems
export interface Reward {
  gold: number; xp?: number; tonics?: number; gems?: GemId[]; tools?: ToolBox;
  /** Gear made for the character who did the quest. `tier` is its level of gear, 0 to 5. */
  item?: { slot: Slot; tier: number; quality: number; sockets: number };
}
export interface Quest { id: string; level: number; title: string; ask: string; thanks: string; goal: Goal; reward: Reward }

/** The story, in order. The ids are stored in saves, so never change one. */
export const QUESTS: Quest[] = [
  { id: 'boars', level: 1, title: 'Trouble in the Fields', goal: { type: 'kill', kind: 'boar', count: 5 }, reward: { gold: 60, xp: 60, tonics: 3, item: { slot: 'boots', tier: 0, quality: 0, sockets: 0 } },
    ask: 'The mist has made the wild boars angry, and they trample our rice. Defeat 5 of these Baboy-ramo.', thanks: 'The fields are quieter already. Take these sandals, and some tonics for the road.' },
  { id: 'dress', level: 1, title: 'Dress for the Road', goal: { type: 'wear' }, reward: { gold: 80, xp: 60 },
    ask: 'A hero needs more than courage. Open your bag and put on a piece of gear.', thanks: 'Now you look ready for the valley.' },
  { id: 'herds', level: 2, title: 'The Southern Herds', goal: { type: 'kill', kind: 'boar', count: 10, south: true }, reward: { gold: 120, xp: 130, gems: ['earth0'], item: { slot: 'armor', tier: 1, quality: 1, sockets: 1 } },
    ask: 'Bigger herds gather in the lowlands, south of town. Defeat 10 Baboy-ramo there.', thanks: 'This armor was mine. It has a socket, and here is a gem that fits it.' },
  { id: 'socket', level: 3, title: 'A Stone That Shines', goal: { type: 'gem' }, reward: { gold: 120, xp: 190, gems: ['fire0', 'lightning0'] },
    ask: 'Gems hold a little of the light the valley lost. Put one in a socket of your gear.', thanks: 'Do you feel it? That warmth is older than this town.' },
  { id: 'alpha', level: 4, title: 'Leader of the Herd', goal: { type: 'kill', kind: 'alpha', count: 1 }, reward: { gold: 200, xp: 280, item: { slot: 'weapon', tier: 2, quality: 2, sockets: 1 } },
    ask: 'A scarred old boar leads the herds. Your map shows two such leaders, in the far north and the far southwest. Defeat one.', thanks: 'The herds have lost their leader. This weapon was made for hands like yours.' },
  { id: 'sigbin', level: 5, title: 'Eyes in the Pines', goal: { type: 'kill', kind: 'sigbin', count: 12 }, reward: { gold: 200, xp: 430, tools: { plus: 3 } },
    ask: 'Sigbin hunt in the pine forest, east of here. Defeat 12 of them.', thanks: 'You walked among them and came back. These stones make gear stronger. Put them all on one piece.' },
  { id: 'temper', level: 6, title: 'Stronger Steel', goal: { type: 'plus', plus: 2 }, reward: { gold: 250, xp: 380, gems: ['fire1', 'blood0'] },
    ask: 'What waits in the east will not fear plain gear. Use Plus Stones to raise one piece of your gear to +2. Aling Rosa sells more of them.', thanks: 'Good work. Better gear can carry better gems.' },
  { id: 'pack', level: 7, title: 'The Deep Forest', goal: { type: 'kill', kind: 'sigbin', count: 15, south: true }, reward: { gold: 300, xp: 650, tools: { rise: 1 } },
    ask: 'The largest packs live in the south of the forest. Defeat 15 sigbin there.', thanks: 'This stone raises gear to a better class. Choose well what you use it on.' },
  { id: 'cries', level: 9, title: 'Cries in the Grove', goal: { type: 'kill', kind: 'tiyanak', count: 12 }, reward: { gold: 400, xp: 1100, item: { slot: 'armor', tier: 4, quality: 2, sockets: 1 } },
    ask: 'If you hear a baby cry in the spirit grove, do not run to help. Defeat 12 tiyanak.', thanks: 'Now travelers can pass again. Wear this against what comes next.' },
  { id: 'tricksters', level: 10, title: 'The Tricksters', goal: { type: 'kill', kind: 'tikbalang', count: 8 }, reward: { gold: 500, xp: 1300, tools: { rise: 2 } },
    ask: 'The tikbalang turn every path into a circle. Defeat 8 of them, and step aside when they charge.', thanks: 'The paths are straight again. Only one great danger is left.' },
  { id: 'kapre', level: 12, title: 'The Giant of the Balete', goal: { type: 'kill', kind: 'kapre', count: 1 }, reward: { gold: 800, item: { slot: 'armor', tier: 5, quality: 3, sockets: 1 } },
    ask: 'The mist began under the old balete tree, where the Kapre sits. Defeat him.', thanks: 'This armor stood against him once before. But he was not the cause of the mist. He was guarding something.' },
  { id: 'light', level: 12, title: 'What the Kapre Guarded', goal: { type: 'bring', count: 3 }, reward: { gold: 1000, tools: { plus: 5 }, item: { slot: 'weapon', tier: 5, quality: 4, sockets: 2 } },
    ask: 'Bring me 3 Pure gems of any kind. Together, they may show us what he was guarding.', thanks: 'Look, they all point beyond the mountains. The Great Gem is real, and someone has carried it away.' },
];
/** What he asks for once the story is told, one after the other, again and again. */
export const HUNTS: Quest[] = [
  { id: 'hunt', level: 12, title: 'Hunt: Tiyanak', goal: { type: 'kill', kind: 'tiyanak', count: 15 }, reward: { gold: 300, tools: { plus: 1 } }, ask: 'The grove is noisy again. Defeat 15 tiyanak.', thanks: 'Peace, for a while.' },
  { id: 'hunt', level: 12, title: 'Hunt: Tikbalang', goal: { type: 'kill', kind: 'tikbalang', count: 10 }, reward: { gold: 300, tools: { plus: 1 } }, ask: 'Travelers are losing their way. Defeat 10 tikbalang.', thanks: 'They will find their way home tonight.' },
  { id: 'hunt', level: 12, title: 'Hunt: Kapre', goal: { type: 'kill', kind: 'kapre', count: 1 }, reward: { gold: 400, tools: { plus: 2, forge: 1 } }, ask: 'I smell his cigar in the wind again. Defeat the Kapre.', thanks: 'He always comes back. So do you.' },
];

/** How far a character is with Lolo Andoy: the quest it is on, whether it was accepted, what was counted, and how many hunts are done. */
export interface QuestLog { id: string; taken: boolean; count: number; hunts: number }
export const newLog = (): QuestLog => ({ id: QUESTS[0].id, taken: false, count: 0, hunts: 0 });
export const isNewLog = (l: QuestLog) => l.id === QUESTS[0].id && !l.taken;
export const questOf = (l: QuestLog): Quest => QUESTS.find(q => q.id === l.id) ?? HUNTS[l.hunts % HUNTS.length];
export const isHunt = (l: QuestLog) => l.id === 'hunt';
/** Where the log stands after this quest is done. */
export function afterQuest(l: QuestLog): QuestLog {
  const next = QUESTS[QUESTS.findIndex(q => q.id === l.id) + 1];
  return isHunt(l) || !next ? { id: 'hunt', taken: false, count: 0, hunts: l.hunts + (isHunt(l) ? 1 : 0) } : { id: next.id, taken: false, count: 0, hunts: 0 };
}
/** Reads a stored log. A broken one starts the story again, and is never a reason to lose the hero. */
export function readLog(v: unknown): QuestLog {
  const l = v as QuestLog, whole = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 1e6;
  if (!l || typeof l !== 'object' || typeof l.taken !== 'boolean' || !whole(l.count) || !whole(l.hunts) || !(l.id === 'hunt' || QUESTS.some(q => q.id === l.id))) return newLog();
  const goal = questOf(l).goal, most = goal.type === 'kill' ? goal.count : 0;
  return { id: l.id, taken: l.taken, count: l.taken ? Math.min(l.count, most) : 0, hunts: isHunt(l) ? l.hunts : 0 };
}

/** Does defeating a monster of this group count? */
export const counts = (g: Goal, p: Pack) => g.type === 'kill' && g.kind === p.kind && (!g.south || p.y > SOUTH);
export const needed = (g: Goal) => g.type === 'kill' || g.type === 'bring' ? g.count : 1;
const pure = (k: string) => `${k}2` as GemId;
export const pureGems = (p: Pouch) => GEM_KINDS.reduce((n, k) => n + countGems(p, pure(k)), 0);
/** How much of the goal is done, never more than needed. */
export function progress(g: Goal, count: number, bag: Item[], gear: Gear, pouch: Pouch): number {
  const worn = SLOTS.flatMap(s => gear[s] ?? []), all = [...worn, ...bag];
  const have = g.type === 'kill' ? count : g.type === 'bring' ? pureGems(pouch) : g.type === 'wear' ? worn.length : g.type === 'gem' ? all.filter(i => i.gems.length).length : all.filter(i => plusOf(i) >= g.plus).length;
  return Math.min(needed(g), have);
}
/** Which Pure gems he takes: always from the kind there is most of, so single ones are kept as long as possible. */
export function handOver(p: Pouch, count: number): GemId[] {
  const left = { ...p }, out: GemId[] = [];
  while (out.length < count) { const k = GEM_KINDS.map(pure).sort((a, b) => countGems(left, b) - countGems(left, a))[0]; if (!countGems(left, k)) return []; addGems(left, k, -1); out.push(k); }
  return out;
}
/** The gear a reward gives this character. */
export function rewardItem(id: string, r: NonNullable<Reward['item']>, kind: ClassId): Item {
  const base = (Object.keys(BASES) as BaseId[]).find(k => { const b: Base = BASES[k]; return b.slot === r.slot && b.tier === r.tier && (b.for ?? kind) === kind; })!;
  return { id, base, quality: r.quality, roll: 1, sockets: r.sockets, gems: [] };
}
