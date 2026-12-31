import { describe, expect, it } from 'vitest';
import type { ClassId } from '../src/shared/classes';
import { HERO, LEVEL_CAP, PACKS, XP_TO_NEXT, type MonsterKind } from '../src/shared/data';
import { LOOT, baseOf, fits, type Item } from '../src/shared/items';
import { ELDER, SOUTH, START, buildMap, findPath } from '../src/shared/map';
import { HUNTS, QUESTS, handOver, pureGems, readLog, rewardItem } from '../src/shared/quests';
import { heroIn, readSave, type Save } from '../src/shared/save';
import { World } from '../src/shared/world';
import { seeded } from './play';

const toElder = (w: World) => Object.assign(w.hero, { x: ELDER.x + 1.2, y: ELDER.y + 0.4, path: [], target: null });
/** Start on a given quest, standing beside Lolo Andoy. */
const on = (id: string, level = LEVEL_CAP, kind: ClassId = 'knight') => { const w = new World(seeded(5)); if (kind !== 'knight') w.switchTo(kind); w.hero.level = level; w.hero.points = (level - 1) * 3; w.hero.quest = { id, taken: false, count: 0, hunts: 0 }; toElder(w); return w; };
/** Really defeat one monster, with a skill. */
const kill = (w: World, kind: MonsterKind, south = false) => {
  const m = w.monsters.find(v => v.kind === kind && v.pack.y > SOUTH === south && v.mode !== 'dead')!, h = w.hero;
  Object.assign(h, { x: m.x, y: m.y, hp: w.maxHp, cool: {}, path: [], target: null }); Object.assign(m, { hp: 0.5, hidden: false, slip: 0, slipped: true });
  if (h.kind === 'knight') expect(w.use('spin')).toBe(true); else { w.attack(m.id); for (let i = 0; i < 300 && m.mode !== 'dead'; i++) { h.hp = w.maxHp; w.step(1 / 60); } }
  expect(m.mode).toBe('dead');
};
const sword: Item = { id: 'x1', base: 'harvestBlade', quality: 0, roll: 1, sockets: 1, gems: [] };

describe('quests', () => {
  it('have their own ids, and rise with the hero', () => { expect(new Set(QUESTS.map(q => q.id)).size).toBe(12); QUESTS.forEach((q, k) => { if (k) expect(q.level).toBeGreaterThanOrEqual(QUESTS[k - 1].level); expect(q.level).toBeLessThanOrEqual(LEVEL_CAP); }); expect(QUESTS.some(q => q.id === 'hunt')).toBe(false); });
  it('ask only for monsters that live in the valley, in places you can walk to', () => {
    const m = buildMap(); for (const q of [...QUESTS, ...HUNTS]) { const g = q.goal; if (g.type !== 'kill') continue; const p = PACKS.filter(v => v.kind === g.kind && (!g.south || v.y > SOUTH)); expect(p.length, q.id).toBeGreaterThan(0); expect(Math.min(...p.map(v => v.level)), q.id).toBeLessThanOrEqual(q.level + 1); }
    const end = findPath(m, START, { x: ELDER.x + 1.2, y: ELDER.y + 0.4 }).at(-1)!, w = new World(seeded(1)); Object.assign(w.hero, end); expect(w.atElder).toBe(true);
  });
  it('are accepted and rewarded only beside Lolo Andoy', () => {
    const w = new World(seeded(2)); Object.assign(w.hero, { x: 30.5, y: 44 }); expect(w.quest.state).toBe('new'); expect(w.acceptQuest()).toBe(false);
    toElder(w); expect(w.acceptQuest()).toBe(true); expect(w.acceptQuest()).toBe(false); w.hero.quest.count = 5; expect(w.quest.state).toBe('ready');
    Object.assign(w.hero, { x: 30.5, y: 44 }); expect(w.claimQuest()).toBe('not ready'); toElder(w); expect(w.claimQuest()).toBe('done'); expect(w.claimQuest()).toBe('not ready');
  });
  it('wait until the hero has the level', () => { const w = on('kapre', 11); expect(w.quest.state).toBe('later'); expect(w.acceptQuest()).toBe(false); w.hero.level = 12; expect(w.quest.state).toBe('new'); });
  it('count only the right monsters, and only after you accept', () => {
    const w = on('herds', 6); kill(w, 'boar', true); expect(w.hero.quest.count).toBe(0);
    toElder(w); w.acceptQuest(); kill(w, 'boar'); kill(w, 'sigbin', true); expect(w.hero.quest.count).toBe(0);
    w.events = []; kill(w, 'boar', true); expect(w.hero.quest.count).toBe(1); expect(w.events.find(e => e.type === 'quest')).toEqual({ type: 'quest', have: 1, need: 10 });
    for (let k = 0; k < 11; k++) kill(w, 'boar', true); expect(w.quest).toMatchObject({ have: 10, need: 10, state: 'ready' }); expect(w.hero.quest.count).toBe(10);
  });
  it('see gear that is worn, has a gem, or has a +', () => {
    const wear = on('dress'); wear.acceptQuest(); wear.hero.bag = [{ ...sword }]; expect(wear.quest.state).toBe('active'); wear.equip('x1'); expect(wear.quest.state).toBe('ready');
    const gem = on('socket'); gem.acceptQuest(); gem.hero.bag = [{ ...sword }]; gem.hero.pouch = { fire0: 1 }; expect(gem.quest.state).toBe('active'); gem.socket('x1', 'fire0'); expect(gem.quest.state).toBe('ready');
    const plus = on('temper'); plus.acceptQuest(); plus.hero.bag = [{ ...sword }]; plus.hero.tools = { plus: 3 }; plus.strengthen('x1'); expect(plus.quest.state).toBe('active'); plus.strengthen('x1'); expect(plus.quest.state).toBe('ready');
  });
  it('give exactly the reward they promise, and gear that fits the character', () => {
    for (const kind of ['knight', 'archer'] as const) for (const q of [...QUESTS, ...HUNTS]) if (q.reward.item) { const i = rewardItem('r', q.reward.item, kind); expect(fits(i, kind)).toBe(true); expect(baseOf(i).level).toBeLessThanOrEqual(q.level + 1); }
    const w = on('alpha', 4, 'archer'); expect(w.hero.kind).toBe('archer'); w.acceptQuest(); w.hero.quest.count = 1; const gold = w.hero.gold; expect(w.claimQuest()).toBe('done');
    expect(w.hero.gold).toBe(gold + 200); expect(w.hero.xp).toBe(280); expect(w.hero.bag).toHaveLength(1); expect(w.hero.bag[0]).toMatchObject({ base: 'mistpiercer', quality: 2, sockets: 1 }); expect(w.hero.quest).toEqual({ id: 'sigbin', taken: false, count: 0, hunts: 0 });
  });
  it('can level the hero up, and never give more tonics than fit', () => { const w = on('boars', 1); w.acceptQuest(); w.hero.quest.count = 5; w.hero.xp = XP_TO_NEXT[1] - 1; w.hero.tonics = HERO.tonic.most - 1; w.claimQuest(); expect(w.hero).toMatchObject({ level: 2, xp: 59, points: 3, tonics: HERO.tonic.most }); expect(w.events.some(e => e.type === 'level')).toBe(true); });
  it('keep the reward waiting while the bag is full', () => {
    const w = on('boars'); w.acceptQuest(); w.hero.quest.count = 5; w.hero.bag = Array.from({ length: LOOT.bagSize }, (_, k) => ({ ...sword, id: `x${k}` })); const before = JSON.stringify(w.toSave());
    expect(w.claimQuest()).toBe('bag full'); expect(JSON.stringify(w.toSave())).toBe(before); w.hero.bag.pop(); expect(w.claimQuest()).toBe('done'); expect(w.hero.bag).toHaveLength(LOOT.bagSize);
  });
  it('take 3 Pure gems, from the kind you have most of', () => {
    expect(handOver({ fire2: 1, blood2: 4 }, 3)).toEqual(['blood2', 'blood2', 'blood2']); expect(handOver({ fire2: 2, fire0: 9 }, 3)).toEqual([]); expect(pureGems({ fire2: 2, star2: 1, earth1: 5 })).toBe(3);
    const w = on('light'); w.hero.pouch = { fire2: 1, earth2: 1, fire0: 2 }; w.acceptQuest(); expect(w.quest).toMatchObject({ have: 2, state: 'active' }); expect(w.claimQuest()).toBe('not ready');
    w.hero.pouch.star2 = 1; expect(w.claimQuest()).toBe('done'); expect(w.hero.pouch).toEqual({ fire0: 2 }); expect(w.hero.bag[0]).toMatchObject({ base: 'emberbrand', quality: 4 });
  });
  it('turn into hunts that go on without end', () => { const w = on('hunt'), seen: string[] = []; for (let k = 0; k < 7; k++) { expect(w.acceptQuest()).toBe(true); w.hero.quest.count = w.quest.need; seen.push(w.quest.quest.title); expect(w.claimQuest()).toBe('done'); } expect(new Set(seen).size).toBe(3); expect(seen[3]).toBe(seen[0]); expect(w.hero.quest.hunts).toBe(7); });
  for (const kind of ['knight', 'archer'] as const) it(`can be done from the first to the last by the ${kind}`, () => {
    const w = on('boars', LEVEL_CAP, kind);
    for (const q of QUESTS) {
      toElder(w); expect(w.quest.quest.id).toBe(q.id); expect(w.acceptQuest()).toBe(true); const g = q.goal, h = w.hero;
      if (g.type === 'kill') for (let k = 0; k < 60 && w.quest.state !== 'ready'; k++) { for (const m of w.monsters) if (m.mode === 'dead') m.mode = 'idle'; kill(w, g.kind, !!g.south); }
      if (g.type === 'wear') w.equip(h.bag[0].id);
      if (g.type === 'gem') { const i = [...h.bag].find(i => i.sockets > 0)!; expect(w.socket(i.id, 'earth0')).toBe(true); }   // both come from the quest before
      if (g.type === 'plus') { w.strengthen(h.bag[0].id); w.strengthen(h.bag[0].id); }
      if (g.type === 'bring') h.pouch.fire2 = 3;
      toElder(w); expect(w.quest.state, q.id).toBe('ready'); expect(w.claimQuest()).toBe('done'); expect(readSave(JSON.stringify(w.toSave())), q.id).toEqual(w.toSave());
    }
    expect(w.quest.quest.title).toContain('Hunt');
  }, 30000);
});

describe('saved quests', () => {
  const text = (w: World) => JSON.stringify(w.toSave());
  it('come back exactly as they were', () => { const w = on('pack', 8); w.acceptQuest(); w.hero.quest.count = 7; const s = readSave(text(w))!; expect(s).toEqual(w.toSave()); const again = new World(seeded(1), s); expect(again.hero.quest).toEqual({ id: 'pack', taken: true, count: 7, hunts: 0 }); expect(text(again)).toBe(text(w)); });
  it('are kept apart for each character', () => {
    const w = on('sigbin', 5); w.acceptQuest(); w.hero.quest.count = 4; expect(w.switchTo('archer')).toBe(true); expect(w.hero.quest).toEqual({ id: 'boars', taken: false, count: 0, hunts: 0 }); w.acceptQuest(); w.hero.quest.count = 2;
    const b = new World(seeded(1), readSave(text(w))); expect(b.hero.quest).toMatchObject({ id: 'boars', count: 2 }); expect(b.switchTo('knight')).toBe(true); expect(b.hero.quest).toMatchObject({ id: 'sigbin', taken: true, count: 4 });
  });
  it('start at the first quest for heroes from before quests, and lose nothing', () => {
    const w = new World(seeded(1)); Object.assign(w.hero, { level: 9, points: 24, gold: 777, name: 'Maria', bag: [{ ...sword }] }); const now = w.toSave(), old = { ...now, version: 4 }, s = readSave(JSON.stringify(old))!;
    expect(s).toEqual(now); expect(heroIn(s)).not.toHaveProperty('quest'); expect(s.version).toBe(5); const b = new World(seeded(1), s); expect(b.quest).toMatchObject({ state: 'new' }); expect(b.hero).toMatchObject({ level: 9, gold: 777, name: 'Maria' });
  });
  it('never cost you the hero when they are damaged', () => {
    const w = on('pack', 8); w.acceptQuest(); const s = w.toSave() as Save, bad = [null, 5, 'x', {}, { id: 'nope', taken: true, count: 1, hunts: 0 }, { id: 'pack', taken: 1, count: 1, hunts: 0 }, { id: 'pack', taken: true, count: -1, hunts: 0 }, { id: 'hunt', taken: true, count: 1, hunts: 1.5 }];
    for (const quest of bad) { const r = readSave(JSON.stringify({ ...s, heroes: { knight: { ...heroIn(s), quest } } })); expect(r, JSON.stringify(quest)).not.toBeNull(); expect(heroIn(r!).level).toBe(8); expect(heroIn(r!)).not.toHaveProperty('quest'); }
    expect(readLog({ id: 'pack', taken: true, count: 999, hunts: 4 })).toEqual({ id: 'pack', taken: true, count: 15, hunts: 0 }); expect(readLog({ id: 'pack', taken: false, count: 9, hunts: 0 }).count).toBe(0);
  });
});
