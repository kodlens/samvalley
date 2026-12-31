import { describe, expect, it } from 'vitest';
import { FIGHT, HERO, LEVEL_CAP, LOWLAND_XP, MONSTERS, PACKS, XP_TO_NEXT } from '../src/shared/data';
import { COUNTER, ELDER, FOREST, GROVE, SOUTH, START, buildMap, findPath, lineClear, zoneOf, canStep, WIDE, DEEP } from '../src/shared/map';
import { GEM_RULES, addGems, countGems, gemEffect, gemName, nextGem, type GemId } from '../src/shared/gems';
import { BASES, LOOT, PLUS, QUALITY, SLOTS, TIERS, baseOf, itemBonus, itemName, rollItem, type Base, type BaseId, type Item } from '../src/shared/items';
import { lookOf } from '../src/client/look';
import { fromSheet, onSheet, threat } from '../src/client/map';
import { BOWS } from '../src/client/archer';
import { SWORDS, grip, swingAt } from '../src/client/hero';
import { SHOP, buyPrice, sellPrice, stock } from '../src/shared/shop';
import { heroIn, readSave, type Save } from '../src/shared/save';
import { CLASSES, CLASS_IDS } from '../src/shared/classes';
import { gainXp, heroMaxHealth, heroTotals, rollDamage, xpFor } from '../src/shared/rules';
import { BASH, DASH, GUARD, HOP, RAIN, SKILLS, TRIPLE, skillsOf } from '../src/shared/skills';
import { cleanName } from '../src/shared/names';
import { seeded } from './play';
import { ROUND, TUNES, barOf, barTime, type Mood } from '../src/client/music';
import { TOOLS, TOOL_IDS, TOOL_RULES, nextClass, nextLevel, nextPlus, plusSpent, rollTool } from '../src/shared/tools';
import { World, inCamp } from '../src/shared/world';


describe('rules', () => {
  it('levels up, carries XP over and gives points', () => expect(gainXp(1, XP_TO_NEXT[1] - 5, 12)).toEqual({ level: 2, xp: 7, points: 3 }));
  it('can gain several levels at once', () => expect(gainXp(1, 0, XP_TO_NEXT[1] + XP_TO_NEXT[2])).toEqual({ level: 3, xp: 0, points: 6 }));
  it('stops at the level cap', () => expect(gainXp(1, 0, 1e6)).toEqual({ level: LEVEL_CAP, xp: 0, points: (LEVEL_CAP - 1) * 3 }));
  it('gives less XP for much weaker monsters', () => { expect(xpFor('boar', 1, 2)).toBe(10); expect(xpFor('boar', 1, 4)).toBe(5); });
  it('always deals at least 1 damage', () => expect(rollDamage(0, 0, () => 0).amount).toBe(1));
  it('gives more health for vitality', () => expect(heroMaxHealth(1, { strength: 5, agility: 5, vitality: 6 })).toBeGreaterThan(heroMaxHealth(1, { strength: 5, agility: 5, vitality: 5 })));
});

/** A save the way versions 1 to 3 stored it: one hero, all at the top level. */
const flat = (s: Save, version = 3) => { const { heroes, playing, ...rest } = s; return { ...rest, ...heroes[playing]!, version }; };

describe('the map screen', () => {
  it('finds the same place again from a click', () => { const rng = seeded(4); for (let k = 0; k < 200; k++) { const p = { x: rng() * WIDE, y: rng() * DEEP }, q = fromSheet(onSheet(p))!; expect(q.x).toBeCloseTo(p.x); expect(q.y).toBeCloseTo(p.y); } });
  it('ignores clicks beside the valley', () => { expect(fromSheet({ x: 2, y: 2 })).toBeNull(); expect(fromSheet({ x: 1200, y: 600 })).toBeNull(); });
  it('warns about groups that are too strong', () => { const p = (level: number, kind: 'boar' | 'kapre' = 'boar') => ({ x: 0, y: 0, count: 1, level, kind }); expect([threat(p(1), 1), threat(p(2), 1), threat(p(3), 1), threat(p(1), 9), threat(p(13, 'kapre'), 11), threat(p(13, 'kapre'), 12)]).toEqual(['fair', 'careful', 'strong', 'weak', 'strong', 'careful']); });
});

describe('map', () => {
  const m = buildMap();
  it('has no closed pockets where something could get stuck', () => { let open = 0; for (let y = 0; y < DEEP; y++) for (let x = 0; x < WIDE; x++) { if (m.blocked[y * WIDE + x]) continue; open++; const to = { x: x + 0.5, y: y + 0.5 }; expect(findPath(m, START, to).at(-1), `${x},${y}`).toEqual(to); } expect(open).toBeGreaterThan(3500); });
  it('gives more XP in the lowlands', () => { const xp = (south: boolean) => { const w = new World(seeded(3)), m = w.monsters.find(v => v.kind === 'boar' && v.level === 1 && v.pack.y > SOUTH === south)!; Object.assign(w.hero, { x: m.x, y: m.y }); m.hp = 0.5; w.use('spin'); const k = w.events.find(e => e.type === 'kill' && e.id === m.id); return k?.type === 'kill' ? k.xp : 0; }; expect(xp(false)).toBeGreaterThan(0); expect(xp(true)).toBe(Math.round(xp(false) * LOWLAND_XP)); });
  it('never puts a monster inside a tree or a wall', () => { for (let s = 1; s <= 60; s++) for (const v of new World(seeded(s)).monsters) expect(m.blocked[Math.floor(v.y) * WIDE + Math.floor(v.x)], `${v.kind} at ${v.x},${v.y}, seed ${s}`).toBe(false); });
  it('has bigger groups in the lowlands of every area', () => { for (const zone of ['terraces', 'forest', 'grove']) { const size = (south: boolean) => { const l = PACKS.filter(p => zoneOf(p) === zone && p.y > SOUTH === south && !MONSTERS[p.kind].prize); return l.reduce((n, p) => n + p.count, 0) / l.length; }; expect(size(true)).toBeGreaterThan(size(false)); } });
  it('lets you walk from camp to every herd', () => { for (const p of PACKS) { const to = { x: p.x + 0.5, y: p.y + 0.5 }; expect(findPath(m, START, to).at(-1), `pack at ${p.x},${p.y}`).toEqual(to); } });
});

describe('world', () => {
  it('keeps monsters out of the camp', () => {
    const w = new World(seeded(3)); w.hero.hp = 1e9; w.attack(0);
    for (let i = 0; i < 600; i++) w.step(1 / 60);
    w.moveTo(START); for (let i = 0; i < 1500; i++) w.step(1 / 60);
    expect(inCamp(w.hero)).toBe(true); expect(w.monsters.some(x => x.mode !== 'dead' && inCamp(x))).toBe(false);
  });
  it('sends a fallen hero back to camp with full health', () => {
    const w = new World(seeded(4)); w.hero.x = 13.5; w.hero.y = 6.5; w.hero.hp = 1;
    for (let i = 0; i < 1200 && !w.events.some(e => e.type === 'respawn'); i++) w.step(1 / 60);
    expect(w.hero.hp).toBe(w.maxHp); expect(inCamp(w.hero)).toBe(true);
  });
  it('respawns monsters even if the hero waits beside them', () => {
    const w = new World(seeded(5)), m = w.monsters[0]; w.hero.hp = 1e9; w.attack(0);
    for (let i = 0; i < 1800 && m.mode !== 'dead'; i++) w.step(1 / 60);
    expect(m.mode).toBe('dead');
    for (let i = 0; i < 60 * 15; i++) w.step(1 / 60);
    expect(w.events.filter(e => e.type === 'kill' && e.id === 0).length + (m.mode === 'dead' ? 0 : 1)).toBeGreaterThan(1);
  });
});

describe('loot', () => {
  const near = (w: World) => { w.hero.hp = 1e9; w.attack(0); for (let i = 0; i < 1800 && !w.events.some(e => e.type === 'kill'); i++) w.step(1 / 60); };
  const sword: Item = { id: 'a', base: 'harvestBlade', quality: 0, roll: 1, sockets: 0, gems: [] }, late: Item = { ...sword, id: 'b', base: 'mistcutter' };
  it('rolls qualities at the planned rates', () => {
    const rng = seeded(9), n = QUALITY.map(() => 0); for (let i = 0; i < 40000; i++) n[rollItem('x', 3, rng).quality]++;
    n.forEach((v, q) => expect(v / 400).toBeCloseTo(QUALITY[q].weight, -0.5));
  });
  it('has five classes, from Plain up to Epic', () => expect(QUALITY.map(q => q.name)).toEqual(['Plain', 'Refined', 'Unique', 'Elite', 'Epic']));
  it('drops gear suited to the monster, and the alpha never drops Plain gear', () => {
    const rng = seeded(2);
    for (let i = 0; i < 3000; i++) { expect(BASES[rollItem('x', 1, rng).base].level).toBe(1); expect(rollItem('x', 5, rng, 1).quality).toBeGreaterThan(0); }
  });
  it('always drops gear after a long dry spell', () => {
    const w = new World(() => 0.5, null); (w as unknown as { dry: number }).dry = LOOT.luckyAfter; near(w);
    expect(w.drops.some(d => d.item)).toBe(true);
  });
  it('picks an item up once', () => {
    const w = new World(seeded(1)); w.hero.bag.push(sword); w.discard('a'); expect(w.hero.bag).toHaveLength(0);
    w.pickUp(w.drops[0].id); for (let i = 0; i < 120; i++) w.step(1 / 60);
    expect(w.hero.bag).toEqual([sword]); expect(w.drops).toHaveLength(0);
  });
  it('clears loot left on the ground after 90 seconds', () => {
    const w = new World(seeded(1)); w.hero.bag.push(sword); w.discard('a');
    for (let i = 0; i < 60 * 89; i++) w.step(1 / 60); expect(w.drops).toHaveLength(1);
    for (let i = 0; i < 60 * 2; i++) w.step(1 / 60); expect(w.drops).toHaveLength(0);
  });
  it('leaves items on the ground when the bag is full', () => {
    const w = new World(seeded(1)); w.hero.bag.push(sword); w.discard('a');
    w.hero.bag = Array.from({ length: LOOT.bagSize }, (_, i) => ({ ...sword, id: 'n' + i }));
    w.pickUp(w.drops[0].id); for (let i = 0; i < 120; i++) w.step(1 / 60);
    expect(w.hero.bag).toHaveLength(LOOT.bagSize); expect(w.drops).toHaveLength(1); expect(w.events.some(e => e.type === 'full')).toBe(true);
  });
  it('wearing gear changes your numbers and swaps the old piece into the bag', () => {
    const w = new World(seeded(1)), before = w.totals.attack, better = { ...sword, id: 'c', quality: 4 }; w.hero.bag.push(sword, better);
    expect(w.equip('a')).toBe(true); expect(w.totals.attack).toBeCloseTo(before + itemBonus(sword).attack);
    expect(w.equip('c')).toBe(true); expect(w.hero.bag).toEqual([sword]); expect(w.hero.gear.weapon).toEqual(better);
    expect(w.unequip('weapon')).toBe(true); expect(w.totals.attack).toBe(before);
  });
  it('refuses gear above your level', () => { const w = new World(seeded(1)); w.hero.bag.push(late); expect(w.equip('b')).toBe(false); expect(w.hero.bag).toHaveLength(1); });
});

describe('saving', () => {
  const played = () => { const w = new World(seeded(1)); w.hero.level = 3; w.hero.points = 6; w.hero.gold = 44; w.hero.bag.push({ id: 'i1', base: 'wovenVest', quality: 2, roll: 1.05, sockets: 1, gems: [] }, { id: 'i2', base: 'copperBand', quality: 0, roll: 0.9, sockets: 0, gems: [] }); w.equip('i1'); return w; };
  it('brings back the same hero', () => { const s = played().toSave(); expect(new World(seeded(2), readSave(JSON.stringify(s))).toSave()).toEqual(s); });
  it('rejects broken or impossible saves', () => {
    const s = flat(played().toSave()), bad = (c: object) => readSave(JSON.stringify({ ...s, ...c }));
    for (const t of [null, '', '{', '[]', '{"version":1}']) expect(readSave(t)).toBeNull();
    expect(bad({ level: 99 })).toBeNull(); expect(bad({ points: 50 })).toBeNull(); expect(bad({ bag: [{ id: 'x', base: 'toString', quality: 0, roll: 1, sockets: 0 }] })).toBeNull();
    expect(bad({ bag: [s.bag[0], s.bag[0]] })).toBeNull(); expect(bad({ gear: { ring: s.gear.armor } })).toBeNull();
  });
});

describe('gems', () => {
  const ready = () => { const w = new World(seeded(1)); w.hero.bag.push({ id: 'v', base: 'wovenVest', quality: 1, roll: 1, sockets: 2, gems: [] }, { id: 's', base: 'harvestBlade', quality: 1, roll: 1, sockets: 1, gems: [] }); w.equip('v'); w.equip('s'); return w; };
  it('names and describes gems', () => { expect(gemName('fire0')).toBe('Cracked Fire Gem'); expect(gemEffect('blood2')).toBe('+4.5% life steal'); expect(nextGem('star2')).toBeNull(); });
  it('combines three into exactly one of the next grade', () => {
    const w = ready(); addGems(w.hero.pouch, 'fire0', 4);
    expect(w.combine('fire0')).toBe(true); expect(w.hero.pouch).toEqual({ fire0: 1, fire1: 1 });
    expect(w.combine('fire0')).toBe(false); expect(w.hero.pouch).toEqual({ fire0: 1, fire1: 1 });
    addGems(w.hero.pouch, 'fire2', 5); expect(w.combine('fire2')).toBe(false);
  });
  it('fills sockets, and never more than there are', () => {
    const w = ready(), before = w.totals; addGems(w.hero.pouch, 'earth1', 3);
    expect(w.socket('v', 'earth1')).toBe(true); expect(w.totals.maxHp).toBe(Math.round(before.maxHp * 1.11));
    expect(w.socket('v', 'earth1')).toBe(true); expect(w.socket('v', 'earth1')).toBe(false); expect(countGems(w.hero.pouch, 'earth1')).toBe(1);
    expect(w.socket('v', 'fire0')).toBe(false);
  });
  it('only counts gems in gear you are wearing', () => {
    const w = ready(), before = w.totals.attack; addGems(w.hero.pouch, 'fire2', 1); w.socket('s', 'fire2');
    expect(w.totals.attack).toBeCloseTo(before * 1.2); w.unequip('weapon'); expect(w.totals.attack).toBeLessThan(before);
  });
  it('charges gold to remove a gem and gives the gem back', () => {
    const w = ready(); addGems(w.hero.pouch, 'star1', 1); w.socket('s', 'star1');
    expect(w.unsocket('s', 0)).toBe(false); w.hero.gold = GEM_RULES.removeCost[1] + 5;
    expect(w.unsocket('s', 0)).toBe(true); expect(w.hero.gold).toBe(5); expect(w.hero.pouch).toEqual({ star1: 1 }); expect(w.unsocket('s', 0)).toBe(false);
  });
  it('heals with life steal and adds XP with star gems', () => {
    const fight = (gem: GemId | null) => { const w = ready(); if (gem) { addGems(w.hero.pouch, gem, 1); w.socket('s', gem); } w.hero.hp = 40; let xp = 0; for (let k = 0; k < 400; k++) { const m = w.monsters[0]; m.mode = 'idle'; m.hp = 1; m.x = w.hero.x + 0.5; m.y = w.hero.y; w.hero.cool = {}; w.use('spin'); xp += w.events.filter(e => e.type === 'kill').reduce((n, e) => n + (e.type === 'kill' ? e.xp : 0), 0); w.events = []; w.hero.level = 1; w.hero.xp = 0; if (k === 0 && gem === 'blood2') expect(w.hero.hp).toBeCloseTo(40.045); } return xp; };
    fight('blood2'); expect(fight('star2') / fight(null)).toBeCloseTo(1.15, 1);
  });
  it('always drops a gem after a long dry spell, and collects it by walking over it', () => {
    const w = new World(() => 0.5); (w as unknown as { gemDry: number }).gemDry = GEM_RULES.luckyAfter; w.hero.hp = 1e9; w.attack(0);
    for (let i = 0; i < 2400 && !w.events.some(e => e.type === 'took' && e.gem); i++) { const d = w.drops.find(v => v.gem); if (d && i % 30 === 0) w.moveTo(d); w.step(1 / 60); }
    expect(Object.values(w.hero.pouch).reduce((a, b) => a + b, 0)).toBe(1);
  });
  it('saves gems, loads saves from before gems existed, and rejects impossible ones', () => {
    const w = ready(); addGems(w.hero.pouch, 'fire0', 7); w.socket('s', 'fire0'); const s = w.toSave();
    expect(new World(seeded(2), readSave(JSON.stringify(s))).toSave()).toEqual(s);
    const old = JSON.parse(JSON.stringify(flat(s))); delete old.pouch; delete old.gemDry; for (const i of Object.values(old.gear) as Partial<Item>[]) delete i.gems;
    expect(readSave(JSON.stringify(old))?.heroes.knight?.gear.weapon?.gems).toEqual([]); expect(readSave(JSON.stringify(old))?.pouch).toEqual({});
    expect(readSave(JSON.stringify({ ...s, pouch: { fire9: 1 } }))).toBeNull(); expect(readSave(JSON.stringify({ ...s, pouch: { fire0: -1 } }))).toBeNull();
    const stuffed = structuredClone(s); heroIn(stuffed).gear.weapon!.gems = ['fire0', 'fire0']; expect(readSave(JSON.stringify(stuffed))).toBeNull();
  });
});

describe('how the hero looks', () => {
  const blade = (gems: GemId[], quality = 0): Item => ({ id: 'q', base: 'mistcutter', quality, roll: 1, sockets: 2, gems });
  it('starts in a padded coat with a worn sword', () => expect(lookOf({})).toEqual({ armor: -1, sword: -1, bow: false, quality: 0, gems: [], trail: null, aura: null }));
  it('shows the gear you wear', () => expect(lookOf({ weapon: blade([], 3), armor: { ...blade([]), base: 'bambooMail' } })).toMatchObject({ armor: 1, sword: 2, quality: 3 }));
  it('mixes two kinds of gem, strongest first', () => expect(lookOf({ weapon: blade(['fire0', 'star1']) }).gems).toEqual([{ kind: 'star', grade: 1 }, { kind: 'fire', grade: 0 }]));
  it('gives a colored trail to Pure gems, and an aura only to two alike', () => {
    expect(lookOf({ weapon: blade(['fire2', 'fire1']) })).toMatchObject({ trail: 'fire', aura: null });
    expect(lookOf({ weapon: blade(['fire2', 'blood2']) }).aura).toBeNull(); expect(lookOf({ weapon: blade(['fire2', 'fire2']) }).aura).toBe('fire');
  });
  it('ignores gems in other gear', () => expect(lookOf({ ring: { ...blade(['fire2']), base: 'lanternRing' } }).gems).toEqual([]));
  it('keeps blade trails in step with the drawn poses', () => { for (const back of [false, true]) for (const k of [0, 1, 2, 3]) expect(swingAt(k / 3, back).angle).toBeCloseTo(grip(6 + k, back).angle); });
});

describe('the pine forest', () => {
  const pack = (w: World) => w.monsters.filter(m => m.kind === 'sigbin' && m.pack === w.monsters.find(o => o.kind === 'sigbin')!.pack);
  const beside = (w: World) => { const m = pack(w)[0]; w.hero.hp = 1e9; w.hero.x = m.x + 0.8; w.hero.y = m.y; return m; };
  it('keeps sigbin in the forest and boars on the terraces', () => { for (const p of PACKS) expect(p.x >= FOREST && p.x < GROVE).toBe(p.kind === 'sigbin'); });
  it('often lets you walk the trail without waking a pack', () => {
    let quiet = 0; for (let s = 1; s <= 40; s++) { const w = new World(seeded(s)); w.hero.x = 41; w.hero.y = 19; w.moveTo({ x: 49, y: 19 }); for (let i = 0; i < 150; i++) w.step(1 / 60); expect(w.hero.x).toBeGreaterThan(48); if (!w.monsters.some(m => m.kind === 'sigbin' && m.mode === 'chase')) quiet++; }
    expect(quiet).toBeGreaterThan(10);
  });
  it('hides sigbin until you come close, then the whole pack hunts', () => {
    const w = new World(seeded(6)); expect(pack(w).every(m => m.hidden)).toBe(true);
    beside(w); w.step(1 / 60); expect(pack(w).every(m => !m.hidden && m.mode === 'chase')).toBe(true);
  });
  it('lets a hurt sigbin slip behind you once, and it cannot be hit while gone', () => {
    const w = new World(seeded(6)), m = beside(w); w.step(1 / 60); for (const o of pack(w)) if (o !== m) o.mode = 'dead';
    m.hp = m.maxHp * 0.52; w.attack(m.id); for (let i = 0; i < 120 && !m.slip; i++) w.step(1 / 60);
    expect(m.slip).toBeGreaterThan(0); expect(w.hero.target).toBeNull(); const hp = m.hp;
    w.attack(m.id); expect(w.hero.target).toBeNull(); w.use('spin'); expect(m.hp).toBe(hp);
    for (let i = 0; i < 55; i++) w.step(1 / 60); expect(m.slip).toBe(0); expect(Math.hypot(m.x - w.hero.x, m.y - w.hero.y)).toBeLessThan(2);
    for (let i = 0; i < 300 && m.hp > 0; i++) { w.step(1 / 60); expect(m.slip).toBe(0); }
    expect(m.hp).toBeLessThanOrEqual(0);
  });
  it('still drops the best gear from the strongest monsters', () => { const rng = seeded(8); for (let i = 0; i < 500; i++) expect(BASES[rollItem('x', LEVEL_CAP, rng).base].level).toBe(12); });
  it('loads a hero saved at the old level cap', () => {
    const w = new World(seeded(1)); w.hero.level = 5; w.hero.points = 12; const s = readSave(JSON.stringify(w.toSave())); expect(heroIn(s!).level).toBe(5); expect(heroIn(s!).xp).toBe(0);
  });
});

describe('the spirit tree grove', () => {
  const one = (kind: string, x: number, y: number) => { const w = new World(seeded(6)), m = w.monsters.find(o => o.kind === kind)!; for (const o of w.monsters) if (o !== m) { o.mode = 'dead'; o.time = -1e9; } m.x = m.pack.x + 0.5; m.y = m.pack.y + 0.5; w.hero.stats.vitality = 500; w.hero.hp = 1e9; w.hero.x = m.x + x; w.hero.y = m.y + y; w.monsters.length = m.id + 1; return { w, m }; };
  const run = (w: World, n: number, stop = () => false) => { for (let i = 0; i < n && !stop(); i++) w.step(1 / 60); };
  it('keeps its creatures there', () => { for (const p of PACKS) expect(zoneOf(p) === 'grove').toBe(['tiyanak', 'tikbalang', 'kapre'].includes(p.kind)); });
  it('keeps a tiyanak disguised until you are close, and its bite heals it', () => {
    const { w, m } = one('tiyanak', 3.2, 0); run(w, 120); expect(m.hidden).toBe(true);
    w.hero.x = m.x + 2; w.step(1 / 60); expect(m.hidden).toBe(false); w.hero.attackIn = 1e9; m.hp = 10; run(w, 300, () => w.events.some(e => e.type === 'hurt')); expect(m.hp).toBeGreaterThan(10);
  });
  it('lets you sidestep a tikbalang charge, but hits you if you stand still', () => {
    for (const dodge of [false, true]) {
      const { w, m } = one('tikbalang', 2.9, 0); w.hero.attackIn = 1e9; w.step(1 / 60); m.skill = 0; run(w, 30, () => !!m.charge); expect(m.charge).not.toBeNull();
      if (dodge) { w.hero.x -= m.charge!.uy * 1.6; w.hero.y += m.charge!.ux * 1.6; }
      run(w, 200, () => !m.charge); expect(w.events.some(e => e.type === 'hurt')).toBe(!dodge);
    }
  });
  it('makes tikbalang charge in a normal fight', () => { const { w, m } = one('tikbalang', 4, 0); w.attack(m.id); run(w, 600, () => m.mode === 'dead'); expect(w.events.some(e => e.type === 'aim')).toBe(true); });
  it('shows where kapre embers land, and only hurts those inside', () => {
    const { w, m } = one('kapre', 4, 0); w.hero.attackIn = 1e9; run(w, 300, () => w.embers.length > 0); expect(w.embers).toHaveLength(3); expect(Math.hypot(w.embers[0].x - w.hero.x, w.embers[0].y - w.hero.y)).toBeLessThan(0.01);
    m.cast = 1e9; m.x -= 3; w.events = []; w.embers.length = 1; const e = w.embers[0]; w.hero.x = e.x; w.hero.y = e.y + e.radius + 0.2; run(w, 100); expect(w.events.some(v => v.type === 'land')).toBe(true); expect(w.events.some(v => v.type === 'hurt')).toBe(false);
    m.hp = m.maxHp * 0.4; m.cast = 0; m.skill = 0; run(w, 5); expect(w.embers).toHaveLength(5);
  });
  it('rewards beating the kapre', () => {
    const { w, m } = one('kapre', 1.5, 0); m.hp = 1; w.attack(m.id); run(w, 300, () => m.mode === 'dead');
    expect(w.drops.filter(d => d.item).length).toBe(3); expect(w.drops.every(d => !d.item || d.item.quality >= 3)).toBe(true); run(w, 5);
    const gems = w.drops.flatMap(d => d.gem ?? []).length + Object.values(w.hero.pouch).reduce((a, b) => a + b, 0); expect(gems).toBeGreaterThanOrEqual(3); expect((w.hero.tools.plus ?? 0) + w.drops.reduce((n, d) => n + (d.tool === 'plus' ? d.count : 0), 0)).toBe(3); expect(w.hero.gold + w.drops.reduce((n, d) => n + d.gold, 0)).toBe(MONSTERS.kapre.prize!.gold);
  });
});

describe('two characters', () => {
  const player = () => { const w = new World(seeded(1)), h = w.hero; h.level = 3; h.points = 4; h.stats.strength += 2; h.gold = 70; h.tools = { plus: 2 }; h.pouch = { fire1: 1 }; h.bag.push({ id: 'i1', base: 'wovenVest', quality: 2, roll: 1, sockets: 0, gems: [] }, { id: 'i2', base: 'harvestBlade', quality: 1, roll: 1, sockets: 0, gems: [], plus: 3 }); w.equip('i1'); return w; };
  it('cannot switch to one that is not ready', () => { const w = player(), s = w.toSave(); CLASSES.archer.ready = false; try { expect(w.switchTo('archer')).toBe(false); expect(w.switchTo('knight')).toBe(false); expect(w.toSave()).toEqual(s); } finally { CLASSES.archer.ready = true; } });
  it('have their own level, stats and gear, and share the rest', () => {
    const w = player(), before = w.toSave(); expect(w.character('archer')).toBeNull(); expect(w.switchTo('archer')).toBe(true);
    expect(w.hero).toMatchObject({ kind: 'archer', level: 1, xp: 0, points: 0, bag: [], gear: {}, stats: { strength: 5, agility: 5, vitality: 5 }, gold: 70, tools: { plus: 2 }, pouch: { fire1: 1 } }); expect(w.hero.hp).toBe(w.maxHp); expect(w.character('knight')).toEqual(before.heroes.knight);
    w.hero.gold = 90; w.hero.level = 2; w.hero.points = 3; expect(w.switchTo('knight')).toBe(true); expect(w.toSave().heroes.knight).toEqual(before.heroes.knight); expect(w.hero.gold).toBe(90); expect(w.character('archer')?.level).toBe(2);
  });
  it('switch only in town and only alive', () => { const w = player(); w.hero.x = 20; w.hero.y = 34; expect(inCamp(w.hero)).toBe(false); expect(w.switchTo('archer')).toBe(false); Object.assign(w.hero, START, { hp: 0 }); expect(w.switchTo('archer')).toBe(false); w.hero.hp = 1; expect(w.switchTo('archer')).toBe(true); });
  it('are both saved, whichever is played', () => { const w = player(); w.switchTo('archer'); w.hero.bag.push({ id: 'i3', base: 'copperBand', quality: 0, roll: 1, sockets: 0, gems: [] }); const s = w.toSave(), back = readSave(JSON.stringify(s)); expect(back).toEqual(s); expect(JSON.stringify(back)).toBe(JSON.stringify(s)); expect(s.playing).toBe('archer'); const again = new World(seeded(2), back); expect(again.toSave()).toEqual(s); expect(again.switchTo('knight')).toBe(true); expect(again.hero.gear.armor?.id).toBe('i1'); });
  it('keep a hero from every older save as the knight', () => { const s = player().toSave(); for (const v of [2, 3]) expect(readSave(JSON.stringify(flat(s, v)))).toEqual(s); expect(readSave(JSON.stringify(flat(s, 1)))?.heroes.knight?.level).toBe(3); });
  it('reject damaged saves', () => {
    const w = player(); w.switchTo('archer'); const s = w.toSave(), k = s.heroes.knight!, a = s.heroes.archer!, bad = (c: object) => readSave(JSON.stringify({ ...s, ...c }));
    expect(bad({ playing: 'wizard' })).toBeNull(); expect(bad({ playing: 'toString' })).toBeNull(); expect(bad({ heroes: { knight: k } })).toBeNull(); expect(bad({ heroes: { ...s.heroes, wizard: a } })).toBeNull(); expect(bad({ heroes: { knight: { ...k, level: 9 }, archer: a } })).toBeNull(); expect(bad({ heroes: { knight: k, archer: { ...a, bag: k.bag } } })).toBeNull(); expect(bad({ heroes: undefined })).toBeNull();
  });
});

describe('the archer', () => {
  /** An archer in an open field with one boar, which stands still unless told otherwise. */
  const field = (far: number, kind: 'archer' | 'knight' = 'archer') => {
    const w = new World(seeded(4)); if (kind === 'archer') w.switchTo('archer'); const m = w.monsters.find(v => v.kind === 'boar')!; for (const o of w.monsters) if (o !== m) { o.mode = 'dead'; o.time = -1e9; }
    const spot = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].map(([x, y]) => ({ x: m.x + x * far, y: m.y + y * far })).find(p => lineClear(w.map, p, m) && !inCamp(p))!; Object.assign(w.hero, spot, { path: [], target: null }); w.events = []; return { w, m };
  };
  it('shoots from far away, and the arrow needs time to arrive', () => {
    const { w, m } = field(5), at = { ...w.hero }; m.hp = m.maxHp = 1e6; w.attack(m.id); let shot = 0, hit = 0; for (let i = 1; i < 120 && !hit; i++) { w.step(1 / 60); if (!shot && w.arrows.length) { shot = i; expect(m.hp).toBe(1e6); } if (w.events.some(e => e.type === 'hit')) hit = i; }
    expect(shot).toBeGreaterThan(0); expect(hit - shot).toBeGreaterThan(10); expect(m.hp).toBeLessThan(1e6); expect(Math.hypot(w.hero.x - at.x, w.hero.y - at.y)).toBeLessThan(0.2);
  });
  it('must stand still for a moment before each shot, and walking starts it again', () => {
    const { w, m } = field(4), h = w.hero; m.hp = m.maxHp = 1e6; m.cooldown = 1e9; const until = () => { let n = 0; while (!w.arrows.length && n < 300) { w.step(1 / 60); n++; } return n / 60; };
    w.attack(m.id); expect(until()).toBeCloseTo(FIGHT.archer.draw, 1); w.arrows = []; h.attackIn = 0; h.aim = 0; w.attack(m.id); for (let i = 0; i < 15; i++) w.step(1 / 60); expect(w.arrows).toEqual([]);
    const s = { x: h.x, y: h.y }; let moved = false; for (let k = 0; k < 8 && !moved; k++) { w.moveTo({ x: s.x + Math.cos(k * 0.8) * 0.6, y: s.y + Math.sin(k * 0.8) * 0.6 }); w.step(1 / 60); moved = h.x !== s.x || h.y !== s.y; } expect(moved).toBe(true); expect(h.aim).toBe(0);
    h.path = []; w.attack(m.id); expect(until()).toBeGreaterThan(FIGHT.archer.draw - 0.02);
  });
  it('gets no health back while something hunts her, but does after', () => { const { w, m } = field(5), h = w.hero; h.hp = 20; h.sinceHurt = 99; m.mode = 'chase'; m.cooldown = 1e9; w.step(1 / 60); expect(h.hp).toBe(20); m.mode = 'dead'; m.time = -1e9; w.step(1 / 60); expect(h.hp).toBeGreaterThan(20); });
  it('is run down by a boss she keeps away from, and can roll out of its leap', () => {
    const chase = (roll: boolean) => {
      const w = new World(seeded(2)); w.switchTo('archer'); const h = w.hero, m = w.monsters.find(v => v.kind === 'kapre')!, k = MONSTERS.kapre.hurry!; h.level = 12; for (const o of w.monsters) if (o !== m) { o.mode = 'dead'; o.time = -1e9; }
      const a = [0, 1, 2, 3, 4, 5].find(v => lineClear(w.map, m, { x: m.x + Math.cos(v) * 5, y: m.y + Math.sin(v) * 5 }))!; Object.assign(h, { x: m.x + Math.cos(a) * 5, y: m.y + Math.sin(a) * 5, hp: w.maxHp }); m.mode = 'chase'; const seen: World['events'] = []; let ran = 0;
      for (let i = 0; i < 60 * 12; i++) { m.skill = 9; h.attackIn = 9; h.target = null; const was = { x: m.x, y: m.y }; if (!m.rush && !m.windup) { m.x = m.home.x; m.y = m.home.y; m.path = []; } w.step(1 / 60); if (m.rush) ran = Math.max(ran, Math.hypot(m.x - was.x, m.y - was.y) * 60); seen.push(...w.events); w.events = []; if (roll && m.rush && m.windup > 0 && m.windup < 0.2) w.use('roll'); if (seen.some(e => e.type === 'hurt' || e.type === 'dodge')) break; }
      expect(seen.some(e => e.type === 'hurry')).toBe(true); expect(ran).toBeCloseTo(k.speed, 0); return { seen, m };
    };
    const hit = chase(false); expect(hit.seen.some(e => e.type === 'hurt')).toBe(true); expect(hit.m.rush).toBe(false); expect(chase(true).seen.some(e => e.type === 'hurt')).toBe(false);
  });
  it('shoots as fast as before while she stands still', () => { const { w, m } = field(4); m.hp = m.maxHp = 1e6; w.attack(m.id); let shots = 0; for (let i = 0; i < 600; i++) { m.cooldown = 1e9; w.step(1 / 60); shots += w.events.filter(e => e.type === 'swing').length; w.events = []; } expect(shots / 10).toBeCloseTo(w.totals.attackSpeed, 0); expect(shots).toBeGreaterThan(w.totals.attackSpeed * 10 - 2); });
  it('reaches about four times as far as the knight', () => { expect(FIGHT.archer.range / FIGHT.knight.range).toBeCloseTo(4, 0); const { w, m } = field(5, 'knight'); w.attack(m.id); for (let i = 0; i < 6; i++) w.step(1 / 60); expect(w.arrows).toEqual([]); expect(w.events.some(e => e.type === 'swing')).toBe(false); });
  it('hits only one monster with an arrow', () => { const { w, m } = field(4), o = w.monsters.find(v => v !== m && v.kind === 'boar')!; Object.assign(o, { x: m.x + 0.3, y: m.y, mode: 'idle', hp: 500, maxHp: 500 }); m.hp = m.maxHp = 1e6; w.attack(m.id); for (let i = 0; i < 90; i++) w.step(1 / 60); expect(m.hp).toBeLessThan(1e6); expect(o.hp).toBe(500); });
  it('loses arrows whose target is gone, and leaves none behind when switching', () => {
    const { w, m } = field(5); w.attack(m.id); while (!w.arrows.length) w.step(1 / 60); m.mode = 'dead'; m.time = 0; w.step(1 / 60); expect(w.arrows).toEqual([]); expect(w.events.some(e => e.type === 'hit')).toBe(false);
    w.arrows.push({ id: 9, x: 0, y: 0, from: { x: 0, y: 0 }, target: m.id }); Object.assign(w.hero, START); expect(w.switchTo('knight')).toBe(true); expect(w.arrows).toEqual([]);
  });
  it('does not shoot through walls', () => { const { w, m } = field(5); const wall = w.map; let blocked = 0; for (let k = 0; k < 400; k++) { const a = k / 400 * Math.PI * 2, p = { x: m.x + Math.cos(a) * 5, y: m.y + Math.sin(a) * 5 }; if (!lineClear(wall, p, m, 0)) { blocked++; Object.assign(w.hero, p, { target: m.id, path: [], attackIn: 0 }); w.arrows = []; w.step(1 / 600); expect(w.arrows).toEqual([]); } } expect(blocked).toBeGreaterThan(0); });
  it('has a quarter less health, and gains damage from agility', () => {
    const s = { strength: 5, agility: 5, vitality: 5 }; expect(heroMaxHealth(1, s, 'archer') / heroMaxHealth(1, s)).toBeCloseTo(0.75, 2);
    const quick = heroTotals(5, { ...s, agility: 15 }, {}, 'archer'), strong = heroTotals(5, { ...s, strength: 15 }, {}, 'archer'); expect(quick.attack).toBeGreaterThan(strong.attack); expect(quick.attackSpeed).toBeGreaterThan(strong.attackSpeed);
  });
  it('uses bows, and the knight uses swords', () => {
    const w = new World(seeded(1)), give = () => { w.hero.bag.push({ id: 'b', base: 'shortBow', quality: 0, roll: 1, sockets: 0, gems: [] }, { id: 's', base: 'harvestBlade', quality: 0, roll: 1, sockets: 0, gems: [] }, { id: 'v', base: 'wovenVest', quality: 0, roll: 1, sockets: 0, gems: [] }); };
    give(); expect(w.equip('b')).toBe(false); expect(w.equip('s')).toBe(true); expect(w.equip('v')).toBe(true); const wrong = w.toSave(); expect(readSave(JSON.stringify(wrong))).toEqual(wrong);
    w.hero.bag = []; w.hero.gear = {}; w.switchTo('archer'); give(); expect(w.equip('s')).toBe(false); expect(w.equip('b')).toBe(true); expect(w.equip('v')).toBe(true); const s = w.toSave(); expect(readSave(JSON.stringify(s))).toEqual(s);
    s.heroes.archer!.gear.weapon!.base = 'harvestBlade'; expect(readSave(JSON.stringify(s))).toBeNull();
  });
  it('finds and buys bows, never swords', () => {
    const rng = seeded(5), seen = { archer: new Set<string>(), knight: new Set<string>() }; for (const k of CLASS_IDS) { for (let i = 0; i < 6000; i++) { const b: Base = BASES[rollItem('x', 1 + i % 13, rng, 0, k).base]; if (b.slot === 'weapon') { expect(b.for).toBe(k); seen[k].add(b.name); } } expect(seen[k].size).toBe(6); for (const i of stock(12, k)) expect((BASES[i.base] as Base).for ?? k).toBe(k); expect(stock(12, k).some(i => BASES[i.base].slot === 'weapon')).toBe(true); }
    const { w, m } = field(3), found: string[] = []; for (let i = 0; i < 400; i++) { Object.assign(m, { mode: 'idle', hp: 0.1 }); w.drops = []; w.arrows = [{ id: i, x: m.x, y: m.y, from: { x: m.x, y: m.y }, target: m.id }]; w.step(1 / 60); for (const d of w.drops) if (d.item && baseOf(d.item).slot === 'weapon') found.push(baseOf(d.item).for!); } expect(found.length).toBeGreaterThan(5); expect(new Set(found)).toEqual(new Set(['archer']));
  });
  it('forges a bow into the next bow', () => expect(nextLevel({ id: 'x', base: 'hunterBow', quality: 0, roll: 1, sockets: 0, gems: [] })?.base).toBe('mistpiercer'));
  /** The field above, with an archer of level 12 and boars that cannot die, in a line away from her. */
  const line = (...far: number[]) => {
    const { w, m } = field(4), h = w.hero, d = Math.hypot(m.x - h.x, m.y - h.y), ux = (m.x - h.x) / d, uy = (m.y - h.y) / d, boars = w.monsters.filter(v => v.kind === 'boar').slice(0, far.length); h.level = 12;
    for (const v of w.monsters) { v.mode = 'dead'; v.time = -1e9; } boars.forEach((v, k) => Object.assign(v, { x: h.x + ux * far[k], y: h.y + uy * far[k], mode: 'idle', wait: 1e9, goal: null, hp: 1e6, maxHp: 1e6, cooldown: 1e9 })); h.attackIn = 1e9; return { w, h, boars, ux, uy };
  };
  const run = (w: World, s: number) => { const seen: World['events'] = []; w.events = []; for (let i = 0; i < s * 60; i++) { w.step(1 / 60); w.hero.attackIn = 1e9; seen.push(...w.events); w.events = []; } return seen; };
  const hits = (e: World['events'], id: number) => e.filter(v => v.type === 'hit' && v.id === id).length;
  it('learns her skills at levels 1, 3, 5 and 8', () => {
    expect(skillsOf('archer').map(k => SKILLS[k].level)).toEqual([1, 3, 5, 8]); expect(skillsOf('knight').map(k => SKILLS[k].level)).toEqual([1, 3, 5, 8]);
    const { w, h } = line(4); for (const l of [1, 2, 3, 4, 5, 7, 8]) { h.level = l; for (const k of skillsOf('archer')) expect(w.ready(k)).toBe(l >= SKILLS[k].level); } expect(w.ready('spin')).toBe(false); h.level = 2; expect(w.use('roll')).toBe(false); expect(h.roll).toBeNull();
  });
  it('waits for each skill to be ready again', () => { const { w, h } = line(4); expect(w.use('power')).toBe(true); expect(w.use('power')).toBe(false); expect(w.ready('triple')).toBe(true); run(w, SKILLS.power.cooldown - 0.1); expect(w.ready('power')).toBe(false); run(w, 0.2); expect(w.ready('power')).toBe(true); expect(h.cool.power).toBeUndefined(); });
  it('does not waste a skill when nothing is near', () => { const { w, h } = line(4); w.monsters.forEach(m => { m.mode = 'dead'; }); for (const k of ['power', 'triple', 'rain'] as const) expect(w.use(k)).toBe(false); expect(h.cool).toEqual({}); expect(w.events).toEqual([]); });
  it('Power Shot goes through a whole line, once each', () => { const { w, boars } = line(2.2, 3.2, 4.2); w.use('power'); const e = run(w, 0.6); for (const b of boars) expect(hits(e, b.id)).toBe(1); expect(w.bolts).toEqual([]); });
  it('Triple Shot spreads out, and each arrow stops at what it hits', () => {
    const { w, h, boars, ux, uy } = line(3.5, 3.5, 3.5); boars.forEach((b, k) => { const a = Math.atan2(uy, ux) + (k - 1) * TRIPLE.spread; b.x = h.x + Math.cos(a) * 3.5; b.y = h.y + Math.sin(a) * 3.5; }); h.target = boars[1].id; w.use('triple'); expect(w.bolts).toHaveLength(3); const e = run(w, 0.5); for (const b of boars) expect(hits(e, b.id)).toBe(1);
    const near = line(2.2, 3.6); near.h.target = near.boars[0].id; near.w.use('triple'); const f = run(near.w, 0.12); expect(hits(f, near.boars[1].id)).toBe(0);
  });
  it('Arrow Rain hits one place six times in 3 seconds', () => { const { w, h, boars } = line(5, 5); boars[1].x += 6; h.target = boars[0].id; w.use('rain'); const at = { ...w.rains[0] }; let n = 0; w.events = []; for (let i = 0; i < 240; i++) { Object.assign(boars[0], { x: at.x, y: at.y }); h.attackIn = 1e9; w.step(1 / 60); n += hits(w.events, boars[0].id); expect(hits(w.events, boars[1].id)).toBe(0); w.events = []; } expect(n).toBe(6); expect(w.rains).toEqual([]); });
  it('Arrow Rain slows the monsters under it', () => { const go = (rain: boolean) => { const { w, h, boars } = line(5); const m = boars[0], x = m.x, y = m.y; m.mode = 'chase'; h.target = m.id; if (rain) w.use('rain'); run(w, 0.4); return Math.hypot(m.x - x, m.y - y); }; expect(go(false)).toBeGreaterThan(0.3); expect(go(true) / go(false)).toBeCloseTo(RAIN.slow, 1); });
  it('Roll Back moves her away, and nothing can hurt her on the way', () => {
    const { w, h, boars } = line(1); const m = boars[0]; m.mode = 'chase'; const before = Math.hypot(m.x - h.x, m.y - h.y), hp = h.hp = w.maxHp; w.use('roll'); expect(h.roll).not.toBeNull(); expect(w.use('power')).toBe(false); w.events = [];
    w.embers.push({ x: h.x, y: h.y, radius: 3, left: 0.05, wait: 1, damage: 5, from: m.id }); w.step(0.06); expect(w.events.some(e => e.type === 'dodge')).toBe(true); expect(h.hp).toBe(hp); run(w, 0.3); expect(h.roll).toBeNull(); expect(Math.hypot(m.x - h.x, m.y - h.y)).toBeGreaterThan(before + 1);
    w.embers.push({ x: h.x, y: h.y, radius: 3, left: 0.05, wait: 1, damage: 1, from: m.id }); w.step(0.06); expect(h.hp).toBeLessThan(hp);
  });
  it('never rolls through a wall or off the map, from anywhere', () => {
    const { w, h } = line(4), rng = seeded(8), m = w.map; w.monsters.forEach(v => { v.mode = 'dead'; }); let far = 0, n = 0;
    for (let k = 0; k < 600; k++) { const goal = { x: rng() * WIDE, y: rng() * DEEP }, path = findPath(m, START, goal), end = path[path.length - 1]; if (!end) continue; Object.assign(h, { x: end.x, y: end.y, cool: {}, roll: null, path: [] }); const from = { x: h.x, y: h.y }; w.use('roll'); for (let i = 0; i < 40 && h.roll; i++) { const was = { x: h.x, y: h.y }; w.step(1 / 60); expect(canStep(m, Math.floor(was.x), Math.floor(was.y), Math.floor(h.x), Math.floor(h.y))).toBe(true); } expect(h.roll).toBeNull(); n++; if (Math.hypot(h.x - from.x, h.y - from.y) > 1.5) far++; }
    expect(n).toBeGreaterThan(300); expect(far / n).toBeGreaterThan(0.9);
  });
  it('forgets skills in the air when she falls or changes character', () => { const { w, h } = line(5); w.use('power'); w.use('rain'); h.hp = 0; w.step(1 / 60); expect(w.bolts).toEqual([]); expect(w.rains).toEqual([]); h.hp = 10; h.cool = {}; h.target = null; w.use('rain'); Object.assign(h, START); w.switchTo('knight'); expect(w.rains).toEqual([]); expect(h.cool).toEqual({}); });
  it('cannot use the spin of the knight', () => { const { w } = field(1); w.use('spin'); expect(w.hero.cool).toEqual({}); expect(w.events).toEqual([]); });
});

describe('the skills of the knight', () => {
  /** A knight of level 12 beside a monster that cannot die, with everything else gone. */
  const beside = (kind: 'boar' | 'kapre' | 'tikbalang', far: number, others = 0) => {
    const w = new World(seeded(4)), h = w.hero, list = w.monsters.filter(v => v.kind === kind).slice(0, 1 + others), m = list[0]; for (const o of w.monsters) { o.mode = 'dead'; o.time = -1e9; } h.level = 12; h.hp = w.maxHp;
    const a = Array.from({ length: 40 }, (_, k) => k * 0.16).find(v => { const p = { x: m.home.x + Math.cos(v) * far, y: m.home.y + Math.sin(v) * far }; return lineClear(w.map, p, m.home, 0.4) && !inCamp(p); })!, ux = Math.cos(a), uy = Math.sin(a);
    Object.assign(h, { x: m.home.x + ux * far, y: m.home.y + uy * far }); list.forEach((v, k) => Object.assign(v, { x: m.home.x + ux * k * 1.4, y: m.home.y + uy * k * 1.4, mode: 'chase', hp: 1e6, maxHp: 1e6, cooldown: 1e9, skill: 1e9, hidden: false })); h.attackIn = 1e9; w.events = []; return { w, h, m, list };
  };
  const run = (w: World, s: number) => { const seen: World['events'] = [...w.events]; w.events = []; for (let i = 0; i < s * 60; i++) { w.step(1 / 60); w.hero.attackIn = 1e9; seen.push(...w.events); w.events = []; } return seen; };
  it('open at levels 1, 3, 5 and 8, and the archer cannot use them', () => { const { w, h } = beside('boar', 1); for (const l of [1, 2, 3, 4, 5, 7, 8]) { h.level = l; for (const k of skillsOf('knight')) expect(w.ready(k)).toBe(l >= SKILLS[k].level); } h.level = 12; h.kind = 'archer'; for (const k of skillsOf('knight')) expect(w.use(k)).toBe(false); });
  it('Shield Bash stops an attack and holds the monster, but bosses for less time', () => {
    for (const kind of ['boar', 'kapre'] as const) { const { w, h, m } = beside(kind, 1.3), hold = kind === 'boar' ? BASH.stun : BASH.boss; m.windup = 0.1; expect(w.use('bash')).toBe(true); const e = run(w, hold - 0.1); expect(e.some(v => v.type === 'hurt')).toBe(false); expect(e.filter(v => v.type === 'hit')).toHaveLength(1); expect(m.stun).toBeGreaterThan(0); m.cooldown = 0; expect(run(w, 1.6).some(v => v.type === 'hurt')).toBe(true); expect(h.hp).toBeLessThan(w.maxHp); }
  });
  it('Shield Bash breaks the charge of a tikbalang, and needs something close', () => { const { w, m } = beside('tikbalang', 1.2); m.charge = { wait: 0.05, run: 5, ux: 1, uy: 0, hit: false }; expect(w.use('bash')).toBe(true); expect(m.charge).toBeNull(); const far = beside('boar', 4); expect(far.w.use('bash')).toBe(false); expect(far.h.cool).toEqual({}); });
  it('Shield Rush reaches a far monster and hits everything on the way once', () => { const { w, h, m, list } = beside('boar', 5, 2); h.target = m.id; expect(w.use('dash')).toBe(true); const e = run(w, 0.5); expect(h.dash).toBeNull(); expect(Math.hypot(h.x - m.x, h.y - m.y)).toBeLessThan(1.6); for (const v of list) expect(e.filter(x => x.type === 'hit' && x.id === v.id)).toHaveLength(1); });
  it('Shield Rush always ends, and never crosses a wall', () => {
    const { w, h, m } = beside('boar', 3), rng = seeded(3); let n = 0; for (let k = 0; k < 500; k++) { const path = findPath(w.map, START, { x: rng() * WIDE, y: rng() * DEEP }), end = path[path.length - 1]; if (!end) continue; const a = rng() * 7; Object.assign(h, { x: end.x, y: end.y, cool: {}, dash: null, path: [], target: null, hp: w.maxHp }); Object.assign(m, { x: end.x + Math.cos(a) * 4, y: end.y + Math.sin(a) * 4, mode: 'chase' }); if (!w.use('dash')) continue; n++; for (let i = 0; i < 60 && h.dash; i++) { const was = { x: h.x, y: h.y }; w.step(1 / 60); expect(canStep(w.map, Math.floor(was.x), Math.floor(was.y), Math.floor(h.x), Math.floor(h.y))).toBe(true); } expect(h.dash).toBeNull(); } expect(n).toBeGreaterThan(50);
  });
  it('Iron Guard halves damage and hits harder, for 5 seconds', () => {
    const taken = (guard: boolean) => { const { w, h, m } = beside('boar', 1); if (guard) w.use('guard'); let sum = 0; for (let k = 0; k < 200; k++) { if (guard) h.guard = 1; h.hp = w.maxHp; w.embers.push({ x: h.x, y: h.y, radius: 1, left: 0, wait: 1, damage: 3, from: m.id }); w.events = []; w.step(1 / 600); for (const e of w.events) if (e.type === 'hurt') sum += e.amount; } return sum; }; expect(taken(true) / taken(false)).toBeCloseTo(GUARD.taken, 1);
    const given = (guard: boolean) => { const { w, h } = beside('boar', 1); let sum = 0; for (let k = 0; k < 300; k++) { h.cool = {}; h.guard = guard ? 1 : 0; w.events = []; w.use('bash'); for (const e of w.events) if (e.type === 'hit') sum += e.amount; } return sum; }; expect(given(true) / given(false)).toBeCloseTo(GUARD.attack, 1);
    const { w, h } = beside('boar', 3); w.use('guard'); run(w, GUARD.time - 0.1); expect(h.guard).toBeGreaterThan(0); run(w, 0.2); expect(h.guard).toBe(0);
  });
  it('end when he falls or changes character', () => { const { w, h } = beside('boar', 5); w.use('guard'); w.use('dash'); Object.assign(h, START); h.dash = null; expect(w.switchTo('archer')).toBe(true); expect(h.guard).toBe(0); expect(h.dash).toBeNull(); expect(DASH.reach).toBeGreaterThan(FIGHT.knight.range * 3); });
});

describe('boss loot', () => {
  /** Kills one boss many times and counts what it leaves. */
  const farm = (kind: 'alpha' | 'kapre', times: number) => {
    const w = new World(seeded(11)), m = w.monsters.find(v => v.kind === kind)!, out = { items: [] as Item[][], gems: [] as GemId[], stones: 0, extra: 0, rise: 0, ids: new Set<string>() }; w.hero.level = 12;
    for (let k = 0; k < times; k++) {
      Object.assign(w.hero, { x: m.home.x, y: m.home.y + 1.2, hp: w.maxHp, target: null, attackIn: 1e9, cool: {}, path: [] }); w.hero.pouch = {}; w.hero.tools = {}; Object.assign(m, { ...m.home, mode: 'idle', hp: 0.5, hidden: false, slip: 0 }); w.drops = []; w.use('spin'); expect(m.mode).toBe('dead');
      out.items.push(w.drops.flatMap(d => d.item ?? [])); for (const d of w.drops) { if (d.item) out.ids.add(d.item.id); if (d.gem) out.gems.push(d.gem); if (d.tool === 'plus') out.stones += d.count; else if (d.tool === 'rise') out.rise++; else if (d.tool) out.extra++; }
    }
    return out;
  };
  const epics = (l: Item[][]) => l.filter(a => a.some(i => i.quality === 4)).length / l.length, pure = (l: GemId[]) => l.filter(g => g.endsWith('2')).length;
  it('is rich from the kapre', () => {
    const r = farm('kapre', 2000); expect(r.items.every(a => a.length === 3 && a.every(i => i.quality >= 3))).toBe(true); expect(r.ids.size).toBe(6000);
    expect(epics(r.items)).toBeCloseTo(0.72, 1); expect(pure(r.gems) / 2000).toBeCloseTo(0.25, 1); expect(r.gems.length - pure(r.gems)).toBe(6000); expect(r.gems.every(g => !g.endsWith('0'))).toBe(true); expect(r.stones).toBe(6000); expect(r.extra / 2000).toBeCloseTo(0.5, 1); expect(r.rise).toBe(2000);
  });
  it('is good from the alpha, but far from the kapre', () => {
    const r = farm('alpha', 2000); expect(r.items.every(a => a.length === 2 && a[0].quality >= 2 && a[1].quality >= 1)).toBe(true); expect(r.stones).toBe(2000); expect(r.rise / 2000).toBeCloseTo(0.25, 1); expect(epics(r.items)).toBeLessThan(0.25); expect(pure(r.gems) / 2000).toBeLessThan(0.06);
  });
  it('lies apart, where the hero can reach it', () => { const w = new World(seeded(3)), m = w.monsters.find(v => v.kind === 'kapre')!; Object.assign(w.hero, { x: m.x, y: m.y + 1.2, level: 12 }); m.hp = 0.5; w.use('spin'); const at = w.drops.filter(d => d.item); at.forEach((a, i) => at.slice(i + 1).forEach(b => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1))); for (const d of w.drops) expect(findPath(w.map, w.hero, d).length).toBeGreaterThan(0); });
});

describe('the town', () => {
  const shopper = (gold: number) => { const w = new World(seeded(1)); Object.assign(w.hero, COUNTER, { gold }); return w; };
  it('has a shop and an elder you can walk to', () => { const m = buildMap(); expect(findPath(m, START, COUNTER).at(-1)).toEqual(COUNTER); const p = findPath(m, START, ELDER).at(-1)!; expect(Math.hypot(p.x - ELDER.x, p.y - ELDER.y)).toBeLessThan(2); });
  it('only trades at the counter', () => { const w = shopper(1000); w.hero.x = START.x - 5; expect(w.buyTonic()).toBe(false); expect(w.hero.gold).toBe(1000); });
  it('sells tonics that heal, with a wait between them', () => {
    const w = shopper(SHOP.tonic); expect(w.buyTonic()).toBe(true); expect(w.buyTonic()).toBe(false); expect(w.hero.gold).toBe(0); expect(w.hero.tonics).toBe(HERO.tonic.start + 1);
    expect(w.drink()).toBe(false); w.hero.hp = 10; expect(w.drink()).toBe(true); expect(w.hero.hp).toBeCloseTo(10 + w.maxHp * HERO.tonic.heal); expect(w.drink()).toBe(false);
  });
  it('sells gear you can wear and gems, and never past a full bag', () => {
    const w = shopper(1e6); for (const i of stock(w.hero.level)) expect(BASES[i.base].level).toBeLessThanOrEqual(w.hero.level);
    const item = stock(1)[1]; expect(w.buyGear(item.id)).toBe(true); expect(w.hero.gold).toBe(1e6 - buyPrice(item)); expect(w.equip(w.hero.bag[0].id)).toBe(true); expect(w.buyGear('shop-mistcutter-1')).toBe(false);
    expect(w.buyGem('star')).toBe(true); expect(w.hero.pouch).toEqual({ star0: 1 });
    while (w.hero.bag.length < LOOT.bagSize) w.buyGear(item.id); const left = w.hero.gold; expect(w.buyGear(item.id)).toBe(false); expect(w.hero.gold).toBe(left);
  });
  it('buys your loot, gives its gems back, and never pays more than it charges', () => {
    const w = shopper(0), a: Item = { id: 'a', base: 'mistcutter', quality: 2, roll: 1, sockets: 1, gems: ['fire1'] }, b: Item = { ...a, id: 'b', quality: 0, gems: [] }; w.hero.bag.push(a, b);
    expect(w.sellPlain()).toBe(sellPrice(b)); expect(w.hero.bag).toEqual([a]); expect(w.sell('a')).toBe(sellPrice(a)); expect(w.sell('a')).toBe(0);
    expect(w.hero.pouch).toEqual({ fire1: 1 }); expect(w.hero.gold).toBe(sellPrice(a) + sellPrice(b)); expect(buyPrice(b)).toBeGreaterThan(sellPrice(b));
  });
  it('saves tonics, and gives old saves the starting ones', () => { const s = shopper(0).toSave(); expect(readSave(JSON.stringify({ ...s, tonics: 7 }))?.tonics).toBe(7); expect(readSave(JSON.stringify({ ...s, tonics: undefined }))?.tonics).toBe(HERO.tonic.start); expect(readSave(JSON.stringify({ ...s, tonics: 99 }))).toBeNull(); });
});

describe('music', () => {
  const moods = Object.keys(TUNES) as Mood[];
  it('has a tune for the town, every area and the boss', () => { expect(moods.sort()).toEqual(['boss', 'forest', 'grove', 'terraces', 'town']); for (const m of moods) expect(ROUND * barTime(m)).toBeGreaterThan(25); });
  it('keeps every melody note in its scale, inside the bar and not too loud', () => {
    for (const m of moods) for (let n = 0; n < ROUND * 2; n++) for (const x of barOf(m, n)) {
      expect(x.at).toBeGreaterThanOrEqual(0); expect(x.at).toBeLessThan(16); expect(x.len).toBeGreaterThan(0); expect(x.vol).toBeLessThanOrEqual(0.5);
      if (['bell', 'flute', 'pluck', 'bass', 'pad', 'gong'].includes(x.voice)) { expect(TUNES[m].scale).toContain((((x.midi - TUNES[m].root) % 12) + 12) % 12); expect(x.midi).toBeGreaterThan(20); expect(x.midi).toBeLessThan(90); }
    }
  });
  it('uses every melody line and leaves quiet bars to rest', () => { for (const m of moods) { const t = TUNES[m]; expect(t.order).toHaveLength(ROUND); expect(t.lines.every(l => l.length === 16)).toBe(true); expect(new Set(t.order.filter(i => i >= 0)).size).toBe(t.lines.length); expect(t.order).toContain(-1); } });
});

describe('item class colors', () => {
  const rgb = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const light = (c: string) => { const [r, g, b] = rgb(c).map(v => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  it('can be read on the wood panels and under dark text', () => { for (const q of QUALITY) { expect(contrast(q.color, '#4a2b1e')).toBeGreaterThan(4.5); expect(contrast(q.color, '#1d120d')).toBeGreaterThan(4.5); } });
  it('are far apart from each other', () => { QUALITY.forEach((a, i) => QUALITY.slice(i + 1).forEach(b => expect(Math.hypot(...rgb(a.color).map((v, k) => v - rgb(b.color)[k]))).toBeGreaterThan(90))); });
});

describe('saves from before the Unique class', () => {
  const item = (id: string, quality: number) => ({ id, base: 'mistcutter', quality, roll: 1, sockets: 1, gems: [] as GemId[] });
  const old = (...q: number[]) => { const w = new World(seeded(1)); return JSON.stringify({ ...flat(w.toSave(), 1), bag: q.map((v, i) => item(`i${i}`, v)), gear: { weapon: item('worn', 3) } }); };
  it('keep every item in the class it had', () => {
    const s = readSave(old(0, 1, 2, 3))!; expect(heroIn(s).bag.map(i => QUALITY[i.quality].name)).toEqual(['Plain', 'Refined', 'Elite', 'Epic']); expect(QUALITY[heroIn(s).gear.weapon!.quality].name).toBe('Epic');
  });
  it('are converted only once', () => { const s = readSave(old(0, 1, 2, 3))!; expect(s.version).toBe(5); expect(readSave(JSON.stringify(s))).toEqual(s); });
  it('still refuse classes that did not exist', () => expect(readSave(old(4))).toBeNull());
});

describe('tools', () => {
  const setup = (level = 5) => { const w = new World(seeded(2)), i: Item = { id: 'a', base: 'harvestBlade', quality: 3, roll: 1.05, sockets: 0, gems: [] }; w.hero.level = level; w.hero.bag.push(i); return { w, i, h: w.hero }; };
  it('cuts the first socket with an Iron Chisel and the second with a Golden one', () => {
    const { w, i, h } = setup(); h.tools = { chisel: 2 }; expect(w.chisel('a')).toBe(true); expect(i.sockets).toBe(1); expect(w.chisel('a')).toBe(false); expect(h.tools).toEqual({ chisel: 1 });
    h.tools = { goldChisel: 2 }; expect(w.chisel('a')).toBe(true); expect(i.sockets).toBe(2); expect(w.chisel('a')).toBe(false); expect(h.tools).toEqual({ goldChisel: 1 }); expect(w.chisel('nothing')).toBe(false);
  });
  it('will not cut a first socket with a Golden Chisel', () => { const { w, h } = setup(); h.tools = { goldChisel: 1 }; expect(w.chisel('a')).toBe(false); expect(h.tools).toEqual({ goldChisel: 1 }); });
  it('raises gear a level at a time and keeps everything else', () => {
    const { w, i, h } = setup(); i.sockets = 1; i.gems = ['fire1']; h.tools = { forge: 3 }; w.equip('a');
    expect(w.forge('a')).toBe(true); expect(i.base).toBe('terraceKampilan'); expect(h.tools.forge).toBe(2); expect(w.forge('a')).toBe(true);
    expect(i).toEqual({ id: 'a', base: 'mistcutter', quality: 3, roll: 1.05, sockets: 1, gems: ['fire1'] }); expect(h.tools).toEqual({}); h.tools = { forge: 9 }; expect(w.forge('a')).toBe(false); expect(h.tools.forge).toBe(9);
  });
  it('needs enough stones and a high enough hero', () => { const { w, i, h } = setup(2); h.tools = { forge: 5 }; expect(w.forge('a')).toBe(false); h.level = 3; expect(w.forge('a')).toBe(true); h.level = 5; h.tools = { forge: 1 }; expect(w.forge('a')).toBe(false); expect(i.base).toBe('terraceKampilan'); });
  it('sells chisels and stones, but never the Golden Chisel', () => { const { w, h } = setup(); h.gold = 1000; expect(w.buyTool('forge')).toBe(false); Object.assign(h, COUNTER); expect(w.buyTool('chisel')).toBe(true); expect(w.buyTool('forge')).toBe(true); expect(w.buyTool('goldChisel')).toBe(false); expect(h.gold).toBe(1000 - TOOLS.chisel.price - TOOLS.forge.price); expect(h.tools).toEqual({ chisel: 1, forge: 1 }); });
  it('never turns shop stones into a profit', () => { for (const base of Object.keys(BASES) as BaseId[]) { const i: Item = { id: 'x', base, quality: 4, roll: 1, sockets: 0, gems: [] }, up = nextLevel(i); if (up) expect(sellPrice({ ...i, base: up.base }) - sellPrice(i)).toBeLessThan(TOOLS.forge.price * up.stones); } });
  it('saves tools, and lets older saves start with none', () => { const { w, h } = setup(1); h.tools = { chisel: 2, forge: 1 }; const s = w.toSave(); expect(readSave(JSON.stringify(s))?.tools).toEqual({ chisel: 2, forge: 1 }); expect(readSave(JSON.stringify({ ...s, tools: undefined }))?.tools).toEqual({}); for (const tools of [{ hammer: 1 }, { forge: -1 }, { forge: 0.5 }]) expect(readSave(JSON.stringify({ ...s, tools }))).toBeNull(); });
  it('drops every tool, the Golden Chisel least', () => { const rng = seeded(4), n = { chisel: 0, goldChisel: 0, forge: 0, plus: 0, rise: 0 }, all = TOOL_IDS.reduce((a, k) => a + TOOLS[k].weight, 0); for (let k = 0; k < 20000; k++) n[rollTool(rng)]++; for (const k of TOOL_IDS) expect(n[k] / 200).toBeCloseTo(TOOLS[k].weight / all * 100, -0.5); });
});

describe('names', () => {
  it('are tidied up, and refused when they cannot be used', () => {
    for (const [a, b] of [['  Lapu   Lapu ', 'Lapu Lapu'], ['Niño', 'Niño'], ["D'Artagnan-2", "D'Artagnan-2"], ['山田', '山田'], ['x'.repeat(16), 'x'.repeat(16)]]) expect(cleanName(a)).toBe(b);
    for (const bad of ['', '   ', 'x'.repeat(17), '<b>Sam</b>', '-Sam', 'a\u202Eb', 'a' + '\u0338'.repeat(5), 'Sam 😀', 5, null, undefined]) expect(cleanName(bad)).toBeNull();
  });
  it('belong to one character each, and are saved', () => {
    const w = new World(seeded(1)); expect(w.rename('  Datu  Sam ')).toBe(true); expect(w.rename('<x>')).toBe(false); expect(w.hero.name).toBe('Datu Sam');
    w.switchTo('archer'); expect(w.hero.name).toBeUndefined(); expect(w.character('knight')!.name).toBe('Datu Sam'); w.rename('Maya');
    const s = readSave(JSON.stringify(w.toSave()))!; expect(s).toEqual(w.toSave()); expect(s.heroes.knight!.name).toBe('Datu Sam'); const again = new World(seeded(1), s); expect(again.hero.name).toBe('Maya'); again.switchTo('knight'); expect(again.hero.name).toBe('Datu Sam');
  });
  it('are not needed, and a bad one never loses the hero', () => { const w = new World(seeded(1)), s = w.toSave(); expect('name' in heroIn(s)).toBe(false); expect(readSave(JSON.stringify(s))).toEqual(s); for (const name of ['<b>', 7, 'x'.repeat(99)]) { const t = structuredClone(s) as any; t.heroes.knight.name = name; expect(readSave(JSON.stringify(t))).toEqual(s); } });
});

describe('the quick dash', () => {
  const open = (kind: 'knight' | 'archer' = 'knight') => { const w = new World(seeded(6)); if (kind === 'archer') w.switchTo('archer'); for (const m of w.monsters) { m.mode = 'dead'; m.time = -1e9; } w.events = []; return { w, h: w.hero }; };
  const clear = (w: World, reach: number) => { const h = w.hero; for (let a = 0; a < 7; a += 0.2) { const p = { x: h.x + Math.cos(a) * reach, y: h.y + Math.sin(a) * reach }; if (lineClear(w.map, h, p, 0.3)) return p; } throw Error('no room'); };
  const run = (w: World, s: number) => { for (let i = 0; i < s * 60; i++) w.step(1 / 60); };
  it('takes both characters toward a place quickly, from level 1, then needs a rest', () => {
    for (const kind of ['knight', 'archer'] as const) { const { w, h } = open(kind), from = { x: h.x, y: h.y }, to = clear(w, 5); expect(h.level).toBe(1); expect(w.hop(to)).toBe(true); expect(w.hop(to)).toBe(false); run(w, 0.25); expect(h.hop).toBeNull(); expect(Math.hypot(h.x - from.x, h.y - from.y)).toBeCloseTo(HOP.reach, 0); expect(Math.hypot(h.x - to.x, h.y - to.y)).toBeLessThan(5 - HOP.reach + 0.5); expect(w.hop(to)).toBe(false); run(w, HOP.cooldown); expect(w.hop(to)).toBe(true); }
  });
  it('stops at the place when that is near, and works without one', () => { const { w, h } = open(), to = clear(w, 1.6); w.hop(to); run(w, 0.3); expect(Math.hypot(h.x - to.x, h.y - to.y)).toBeLessThan(0.3); h.hopIn = 0; expect(w.hop()).toBe(true); });
  it('goes on walking or fighting afterwards', () => {
    const { w, h } = open(), to = clear(w, 5); w.moveTo(to); w.hop(); run(w, 3); expect(Math.hypot(h.x - to.x, h.y - to.y)).toBeLessThan(0.3);
    const m = w.monsters.find(v => v.kind === 'boar')!; Object.assign(m, { ...m.home, mode: 'idle', time: 9 }); w.attack(m.id); h.hopIn = 0; w.hop(clear(w, 3)); run(w, 0.3); expect(h.target).toBe(m.id);
  });
  it('makes the archer start her shot again, does not stop hits, and is not for the fallen', () => {
    const { w, h } = open('archer'), m = w.monsters.find(v => v.kind === 'boar')!; Object.assign(m, { ...m.home, mode: 'idle', time: 9 }); Object.assign(h, { x: m.home.x, y: m.home.y, target: m.id, aim: 0.4 }); expect(inCamp(h)).toBe(false); w.hop(clear(w, 3)); w.step(1 / 60); expect(h.aim).toBe(0);
    expect(h.hop).not.toBeNull(); w.embers.push({ x: h.x, y: h.y, radius: 3, left: 0, wait: 1, damage: 1, from: m.id }); w.events = []; w.step(1 / 60); expect(w.events.some(e => e.type === 'hurt')).toBe(true); expect(w.events.some(e => e.type === 'dodge')).toBe(false);
    h.hop = null; h.hopIn = 0; h.hp = 0; expect(w.hop()).toBe(false);
  });
  it('never crosses a wall and always ends', () => {
    const { w, h } = open(), rng = seeded(8); let n = 0; for (let k = 0; k < 500; k++) { const path = findPath(w.map, START, { x: rng() * WIDE, y: rng() * DEEP }), end = path[path.length - 1]; if (!end) continue; Object.assign(h, { x: end.x, y: end.y, hop: null, hopIn: 0, path: [], target: null }); const a = rng() * 7; if (!w.hop({ x: h.x + Math.cos(a) * 4, y: h.y + Math.sin(a) * 4 })) { expect(h.hopIn).toBe(0); continue; } n++; for (let i = 0; i < 30; i++) { const x = h.x, y = h.y; w.step(1 / 60); expect(canStep(w.map, Math.floor(x), Math.floor(y), Math.floor(h.x), Math.floor(h.y))).toBe(true); } expect(h.hop).toBeNull(); } expect(n).toBeGreaterThan(200);
  });
});

describe('quality stones', () => {
  const setup = (quality = 0) => { const w = new World(seeded(2)), i: Item = { id: 'a', base: 'harvestBlade', quality, roll: 1.05, sockets: 1, gems: ['fire1'], plus: 3 }; w.hero.bag.push(i); return { w, i, h: w.hero }; };
  it('raise gear one class at a time up to Epic, and keep everything else', () => {
    const { w, i, h } = setup(), was = { ...i, gems: [...i.gems] }; expect(TOOL_RULES.riseStones).toHaveLength(QUALITY.length - 1); h.tools = { rise: 12 }; let left = 12;
    for (let q = 1; q < QUALITY.length; q++) { left -= nextClass(i)!.stones; const before = itemBonus(i).attack; expect(w.raise('a')).toBe(true); expect(i).toEqual({ ...was, quality: q }); expect(h.tools.rise).toBe(left); expect(itemBonus(i).attack).toBeGreaterThan(before); }
    expect(left).toBe(1); expect(nextClass(i)).toBeNull(); h.tools = { rise: 9 }; expect(w.raise('a')).toBe(false); expect(h.tools).toEqual({ rise: 9 });
  });
  it('need enough stones, a real item and a living hero', () => { const { w, i, h } = setup(1); expect(w.raise('a')).toBe(false); h.tools = { rise: 1 }; expect(w.raise('a')).toBe(false); h.tools = { rise: 2 }; expect(w.raise('nothing')).toBe(false); h.hp = 0; expect(w.raise('a')).toBe(false); expect(i.quality).toBe(1); expect(h.tools).toEqual({ rise: 2 }); });
  it('work on worn gear at once, are saved, and are not for sale', () => {
    const { w, i, h } = setup(); w.equip('a'); const a = w.totals.attack; h.tools = { rise: 3 }; expect(w.raise('a')).toBe(true); expect(w.totals.attack).toBeGreaterThan(a); const s = readSave(JSON.stringify(w.toSave()))!; expect(s.tools).toEqual({ rise: 2 }); expect(heroIn(s).gear.weapon!.quality).toBe(1); expect(i.quality).toBe(1);
    h.gold = 9999; Object.assign(h, COUNTER); expect(w.buyTool('rise')).toBe(false); expect(h.gold).toBe(9999);
  });
});

describe('plus stones', () => {
  const setup = () => { const w = new World(seeded(2)), i: Item = { id: 'a', base: 'wovenVest', quality: 1, roll: 1, sockets: 1, gems: ['earth0'] }; w.hero.level = 5; w.hero.bag.push(i); return { w, i, h: w.hero }; };
  it('go from +1 to +9 and no further, using the stones they say', () => {
    const { w, i, h } = setup(); h.tools = { plus: 18 }; expect(TOOL_RULES.plusStones).toHaveLength(PLUS.most);
    for (let k = 1; k <= PLUS.most; k++) { expect(w.strengthen('a')).toBe(true); expect(i.plus).toBe(k); }
    expect(h.tools).toEqual({}); expect(plusSpent(i)).toBe(18); h.tools = { plus: 9 }; expect(nextPlus(i)).toBeNull(); expect(w.strengthen('a')).toBe(false); expect(h.tools).toEqual({ plus: 9 });
  });
  it('need enough stones, a real item and a living hero', () => { const { w, i, h } = setup(); expect(w.strengthen('a')).toBe(false); i.plus = 3; h.tools = { plus: 1 }; expect(w.strengthen('a')).toBe(false); expect(i.plus).toBe(3); h.tools = { plus: 2 }; expect(w.strengthen('nothing')).toBe(false); h.hp = 0; expect(w.strengthen('a')).toBe(false); expect(h.tools).toEqual({ plus: 2 }); });
  it('make every kind of gear stronger, and worn gear counts at once', () => {
    for (const base of ['emberbrand', 'emberPlate', 'emberRing', 'emberBoots'] as BaseId[]) { const i: Item = { id: 'x', base, quality: 2, roll: 1, sockets: 0, gems: [] }, a = itemBonus(i), b = itemBonus({ ...i, plus: 5 }); for (const k of ['attack', 'defense', 'crit', 'move'] as const) expect(b[k]).toBeCloseTo(a[k] * 1.4); }
    const { w, h } = setup(); w.equip('a'); h.tools = { plus: 1 }; h.hp = w.maxHp / 2; const d = w.totals.defense; expect(w.strengthen('a')).toBe(true); expect(w.totals.defense).toBeCloseTo(d * 1.08); expect(h.hp).toBeCloseTo(w.maxHp / 2);
  });
  it('show in the name, and stay when the gear is forged', () => { const { w, i, h } = setup(); expect(itemName(i)).toBe('Refined Chain Hauberk'); i.plus = 4; h.tools = { forge: 1 }; expect(w.forge('a')).toBe(true); expect(itemName(i)).toBe('Refined Steel Plate +4'); expect(i.gems).toEqual(['earth0']); });
  it('are saved, and older saves start with none', () => {
    const { w, i, h } = setup(); h.level = 1; expect(readSave(JSON.stringify(flat(w.toSave(), 2)))).toEqual(w.toSave()); i.plus = 7; const s = w.toSave(); expect(heroIn(readSave(JSON.stringify(s))!).bag[0].plus).toBe(7);
    for (const plus of [-1, 10, 1.5, '3']) expect(readSave(JSON.stringify({ ...flat(s), bag: [{ ...i, plus }] }))).toBeNull(); expect(readSave(JSON.stringify({ ...s, version: 6 }))).toBeNull();
  });
  it('are for sale, but never turn a profit', () => { const { w, i, h } = setup(); h.gold = 200; Object.assign(h, COUNTER); expect(w.buyTool('plus')).toBe(true); expect(h.gold).toBe(0); const before = sellPrice(i); w.strengthen('a'); expect(sellPrice(i) - before).toBe(50); expect(sellPrice(i) - before).toBeLessThan(TOOLS.plus.price); });
  it('protect Plain gear from being sold in bulk', () => { const { w, i, h } = setup(); i.quality = 0; i.plus = 1; h.bag.push({ ...i, id: 'b', gems: [], plus: undefined }); Object.assign(h, COUNTER); w.sellPlain(); expect(h.bag).toEqual([i]); });
});

describe('gear levels', () => {
  const of = (slot: string, kind = 'knight') => (Object.values(BASES) as Base[]).filter(b => b.slot === slot && (b.for ?? kind) === kind).sort((a, b) => a.tier - b.tier);
  it('give every slot one piece at levels 1, 3, 5, 7, 9 and 12, for each character', () => { for (const k of CLASS_IDS) for (const s of SLOTS) { expect(of(s, k).map(b => b.level)).toEqual([1, 3, 5, 7, 9, 12]); expect(of(s, k).map(b => b.tier)).toEqual([0, 1, 2, 3, 4, 5]); } expect(TIERS).toBe(6); });
  it('always get better in every way', () => { for (const c of CLASS_IDS) for (const s of SLOTS) of(s, c).forEach((b, k, all) => { if (k) for (const [n, v] of Object.entries(all[k - 1].bonus)) expect((b.bonus as Record<string, number>)[n]).toBeGreaterThan(v); }); });
  it('have a picture and a forging cost for each step', () => { for (const b of of('weapon')) { expect(SWORDS).toHaveProperty(`${b.tier}`); expect(BOWS).toHaveProperty(`${b.tier}`); } expect(TOOL_RULES.stones).toHaveLength(TIERS - 1); });
  it('can be found from monsters at every level', () => { const rng = seeded(6), seen = new Set<string>(); for (const c of CLASS_IDS) for (let l = 1; l <= 13; l++) for (let k = 0; k < 400; k++) seen.add(rollItem('x', l, rng, 0, c).base); expect(seen.size).toBe(Object.keys(BASES).length); });
});
