import { describe, expect, it } from 'vitest';
import { HERO, LEVEL_CAP, MONSTERS, PACKS, XP_TO_NEXT } from '../src/shared/data';
import { COUNTER, ELDER, FOREST, GROVE, START, buildMap, findPath, zoneOf } from '../src/shared/map';
import { GEM_RULES, addGems, countGems, gemEffect, gemName, nextGem, type GemId } from '../src/shared/gems';
import { BASES, LOOT, PLUS, QUALITY, SLOTS, TIERS, itemBonus, itemName, rollItem, type BaseId, type Item } from '../src/shared/items';
import { lookOf } from '../src/client/look';
import { SWORDS, grip, swingAt } from '../src/client/hero';
import { SHOP, buyPrice, sellPrice, stock } from '../src/shared/shop';
import { readSave } from '../src/shared/save';
import { gainXp, heroMaxHealth, rollDamage, xpFor } from '../src/shared/rules';
import { seeded } from './play';
import { ROUND, TUNES, barOf, barTime, type Mood } from '../src/client/music';
import { TOOLS, TOOL_IDS, TOOL_RULES, nextLevel, nextPlus, plusSpent, rollTool } from '../src/shared/tools';
import { World, inCamp } from '../src/shared/world';


describe('rules', () => {
  it('levels up, carries XP over and gives points', () => expect(gainXp(1, XP_TO_NEXT[1] - 5, 12)).toEqual({ level: 2, xp: 7, points: 3 }));
  it('can gain several levels at once', () => expect(gainXp(1, 0, XP_TO_NEXT[1] + XP_TO_NEXT[2])).toEqual({ level: 3, xp: 0, points: 6 }));
  it('stops at the level cap', () => expect(gainXp(1, 0, 1e6)).toEqual({ level: LEVEL_CAP, xp: 0, points: (LEVEL_CAP - 1) * 3 }));
  it('gives less XP for much weaker monsters', () => { expect(xpFor('boar', 1, 2)).toBe(10); expect(xpFor('boar', 1, 4)).toBe(5); });
  it('always deals at least 1 damage', () => expect(rollDamage(0, 0, () => 0).amount).toBe(1));
  it('gives more health for vitality', () => expect(heroMaxHealth(1, { strength: 5, agility: 5, vitality: 6 })).toBeGreaterThan(heroMaxHealth(1, { strength: 5, agility: 5, vitality: 5 })));
});

describe('map', () => {
  const m = buildMap();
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
    const s = played().toSave(), bad = (c: object) => readSave(JSON.stringify({ ...s, ...c }));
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
    const fight = (gem: GemId | null) => { const w = ready(); if (gem) { addGems(w.hero.pouch, gem, 1); w.socket('s', gem); } w.hero.hp = 40; let xp = 0; for (let k = 0; k < 400; k++) { const m = w.monsters[0]; m.mode = 'idle'; m.hp = 1; m.x = w.hero.x + 0.5; m.y = w.hero.y; w.hero.spinIn = 0; w.spin(); xp += w.events.filter(e => e.type === 'kill').reduce((n, e) => n + (e.type === 'kill' ? e.xp : 0), 0); w.events = []; w.hero.level = 1; w.hero.xp = 0; if (k === 0 && gem === 'blood2') expect(w.hero.hp).toBeCloseTo(40.045); } return xp; };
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
    const old = JSON.parse(JSON.stringify(s)); delete old.pouch; delete old.gemDry; for (const i of Object.values(old.gear) as Partial<Item>[]) delete i.gems;
    expect(readSave(JSON.stringify(old))?.gear.weapon?.gems).toEqual([]); expect(readSave(JSON.stringify(old))?.pouch).toEqual({});
    expect(readSave(JSON.stringify({ ...s, pouch: { fire9: 1 } }))).toBeNull(); expect(readSave(JSON.stringify({ ...s, pouch: { fire0: -1 } }))).toBeNull();
    const stuffed = structuredClone(s); stuffed.gear.weapon!.gems = ['fire0', 'fire0']; expect(readSave(JSON.stringify(stuffed))).toBeNull();
  });
});

describe('how the hero looks', () => {
  const blade = (gems: GemId[], quality = 0): Item => ({ id: 'q', base: 'mistcutter', quality, roll: 1, sockets: 2, gems });
  it('starts in a padded coat with a worn sword', () => expect(lookOf({})).toEqual({ armor: -1, sword: -1, quality: 0, gems: [], trail: null, aura: null }));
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
  it('lets you walk the trail without waking a pack', () => {
    const w = new World(seeded(7)); w.hero.x = 41; w.hero.y = 19; w.moveTo({ x: 49, y: 19 }); for (let i = 0; i < 150; i++) w.step(1 / 60);
    expect(w.hero.x).toBeGreaterThan(48); expect(w.monsters.some(m => m.kind === 'sigbin' && m.mode === 'chase')).toBe(false);
  });
  it('hides sigbin until you come close, then the whole pack hunts', () => {
    const w = new World(seeded(6)); expect(pack(w).every(m => m.hidden)).toBe(true);
    beside(w); w.step(1 / 60); expect(pack(w).every(m => !m.hidden && m.mode === 'chase')).toBe(true);
  });
  it('lets a hurt sigbin slip behind you once, and it cannot be hit while gone', () => {
    const w = new World(seeded(6)), m = beside(w); w.step(1 / 60); for (const o of pack(w)) if (o !== m) o.mode = 'dead';
    m.hp = m.maxHp * 0.52; w.attack(m.id); for (let i = 0; i < 120 && !m.slip; i++) w.step(1 / 60);
    expect(m.slip).toBeGreaterThan(0); expect(w.hero.target).toBeNull(); const hp = m.hp;
    w.attack(m.id); expect(w.hero.target).toBeNull(); w.spin(); expect(m.hp).toBe(hp);
    for (let i = 0; i < 55; i++) w.step(1 / 60); expect(m.slip).toBe(0); expect(Math.hypot(m.x - w.hero.x, m.y - w.hero.y)).toBeLessThan(2);
    for (let i = 0; i < 300 && m.hp > 0; i++) { w.step(1 / 60); expect(m.slip).toBe(0); }
    expect(m.hp).toBeLessThanOrEqual(0);
  });
  it('still drops the best gear from the strongest monsters', () => { const rng = seeded(8); for (let i = 0; i < 500; i++) expect(BASES[rollItem('x', LEVEL_CAP, rng).base].level).toBe(12); });
  it('loads a hero saved at the old level cap', () => {
    const w = new World(seeded(1)); w.hero.level = 5; w.hero.points = 12; const s = readSave(JSON.stringify(w.toSave())); expect(s?.level).toBe(5); expect(s?.xp).toBe(0);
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
    expect(w.drops.filter(d => d.item).length).toBe(2); expect(w.drops.every(d => !d.item || d.item.quality >= 3)).toBe(true); run(w, 5); expect(Object.keys(w.hero.pouch).concat(w.drops.flatMap(d => d.gem ?? []))[0]).toMatch(/1$/); expect(w.hero.gold + w.drops.reduce((n, d) => n + d.gold, 0)).toBe(MONSTERS.kapre.prize!.gold);
  });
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
  const old = (...q: number[]) => { const w = new World(seeded(1)); return JSON.stringify({ ...w.toSave(), version: 1, bag: q.map((v, i) => item(`i${i}`, v)), gear: { weapon: item('worn', 3) } }); };
  it('keep every item in the class it had', () => {
    const s = readSave(old(0, 1, 2, 3))!; expect(s.bag.map(i => QUALITY[i.quality].name)).toEqual(['Plain', 'Refined', 'Elite', 'Epic']); expect(QUALITY[s.gear.weapon!.quality].name).toBe('Epic');
  });
  it('are converted only once', () => { const s = readSave(old(0, 1, 2, 3))!; expect(s.version).toBe(3); expect(readSave(JSON.stringify(s))).toEqual(s); });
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
  it('drops every tool, the Golden Chisel least', () => { const rng = seeded(4), n = { chisel: 0, goldChisel: 0, forge: 0, plus: 0 }, all = TOOL_IDS.reduce((a, k) => a + TOOLS[k].weight, 0); for (let k = 0; k < 20000; k++) n[rollTool(rng)]++; for (const k of TOOL_IDS) expect(n[k] / 200).toBeCloseTo(TOOLS[k].weight / all * 100, -0.5); });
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
    const { w, i, h } = setup(); h.level = 1; expect(readSave(JSON.stringify({ ...w.toSave(), version: 2 }))).toEqual({ ...w.toSave(), version: 3 }); i.plus = 7; const s = w.toSave(); expect(readSave(JSON.stringify(s))?.bag[0].plus).toBe(7);
    for (const plus of [-1, 10, 1.5, '3']) expect(readSave(JSON.stringify({ ...s, bag: [{ ...i, plus }] }))).toBeNull(); expect(readSave(JSON.stringify({ ...s, version: 4 }))).toBeNull();
  });
  it('are for sale, but never turn a profit', () => { const { w, i, h } = setup(); h.gold = 200; Object.assign(h, COUNTER); expect(w.buyTool('plus')).toBe(true); expect(h.gold).toBe(0); const before = sellPrice(i); w.strengthen('a'); expect(sellPrice(i) - before).toBe(50); expect(sellPrice(i) - before).toBeLessThan(TOOLS.plus.price); });
  it('protect Plain gear from being sold in bulk', () => { const { w, i, h } = setup(); i.quality = 0; i.plus = 1; h.bag.push({ ...i, id: 'b', gems: [], plus: undefined }); Object.assign(h, COUNTER); w.sellPlain(); expect(h.bag).toEqual([i]); });
});

describe('gear levels', () => {
  const of = (slot: string) => Object.values(BASES).filter(b => b.slot === slot).sort((a, b) => a.tier - b.tier);
  it('give every slot one piece at levels 1, 3, 5, 7, 9 and 12', () => { for (const s of SLOTS) { expect(of(s).map(b => b.level)).toEqual([1, 3, 5, 7, 9, 12]); expect(of(s).map(b => b.tier)).toEqual([0, 1, 2, 3, 4, 5]); } expect(TIERS).toBe(6); });
  it('always get better in every way', () => { for (const s of SLOTS) of(s).forEach((b, k, all) => { if (k) for (const [n, v] of Object.entries(all[k - 1].bonus)) expect((b.bonus as Record<string, number>)[n]).toBeGreaterThan(v); }); });
  it('have a sword picture and a forging cost for each step', () => { for (const b of of('weapon')) expect(SWORDS).toHaveProperty(`${b.tier}`); expect(TOOL_RULES.stones).toHaveLength(TIERS - 1); });
  it('can be found from monsters at every level', () => { const rng = seeded(6), seen = new Set<string>(); for (let l = 1; l <= 13; l++) for (let k = 0; k < 400; k++) seen.add(rollItem('x', l, rng).base); expect(seen.size).toBe(Object.keys(BASES).length); });
});
