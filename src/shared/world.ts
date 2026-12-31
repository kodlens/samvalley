import { HERO, MONSTERS, MONSTER_AI, PACKS, type MonsterKind, type Pack, type Stat } from './data';
import { CAMP, COUNTER, START, buildMap, canStep, findPath, lineClear, type GameMap, type Point } from './map';
import { GEM_RULES, addGems, countGems, gemGrade, gemKind, nextGem, rollGem, type GemId, type GemKind, type Pouch } from './gems';
import { BASES, LOOT, baseOf, plusOf, rollItem, type Gear, type Item, type Slot } from './items';
import { gainXp, heroTotals, monsterStats, rollDamage, xpFor, type Rng, type Stats } from './rules';
import type { Save } from './save';
import { TOOLS, TOOL_RULES, addTools, chiselFor, countTools, nextLevel, nextPlus, rollTool, type ToolBox, type ToolId } from './tools';
import { SHOP, buyPrice, sellPrice, stock } from './shop';

/**
 * The whole game simulation, with no graphics, input or browser code.
 * The client sends it commands and draws what it says. Later a server can run this same file.
 */
export interface Hero extends Point {
  level: number; xp: number; points: number; stats: Stats; hp: number;
  path: Point[]; target: number | null; attackIn: number; spinIn: number; sinceHurt: number; deadFor: number;
  gold: number; bag: Item[]; gear: Gear; pouch: Pouch; tools: ToolBox; pick: number | null; tonics: number; tonicIn: number;
}
/** A burning ember on its way down. Whoever still stands in the circle when it lands gets hurt. */
export interface Ember extends Point { radius: number; left: number; wait: number; damage: number; from: number }
/** Something lying on the ground: an item, a gem, a tool or some gold. */
export interface Drop extends Point { id: number; item: Item | null; gem: GemId | null; tool: ToolId | null; gold: number; left: number }
export interface Monster extends Point {
  id: number; kind: MonsterKind; level: number; hp: number; maxHp: number; home: Point; pack: Pack;
  mode: 'idle' | 'chase' | 'return' | 'dead'; wait: number; goal: Point | null; path: Point[]; replan: number;
  windup: number; cooldown: number; time: number;
  /** Seconds until its special attack is ready, seconds left throwing, and the charge it is in: aiming while `wait` > 0, then running. */
  skill: number; cast: number; charge: { wait: number; run: number; ux: number; uy: number; hit: boolean } | null;
  /** For those that hide: lying in wait, seconds left out of sight, and whether it has slipped away in this fight. */
  hidden: boolean; slip: number; slipped: boolean;
}
export type GameEvent =
  | { type: 'swing'; at: Point } | { type: 'spin' }
  | { type: 'hit'; id: number; amount: number; crit: boolean } | { type: 'kill'; id: number; xp: number }
  | { type: 'hurt'; amount: number; id: number } | { type: 'level'; level: number } | { type: 'death' } | { type: 'respawn' }
  | { type: 'took'; item: Item | null; gem: GemId | null; tool: ToolId | null; gold: number } | { type: 'full' }
  | { type: 'wake'; id: number } | { type: 'slip'; id: number } | { type: 'aim'; id: number } | { type: 'throw'; id: number } | { type: 'land'; at: Point; radius: number } | { type: 'drink' };

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/** Can it be seen and hit right now? */
export const present = (m: Monster) => m.mode !== 'dead' && m.slip <= 0;
export const inCamp = (p: Point) => gap(p, CAMP) < CAMP.radius;

export class World {
  readonly map: GameMap = buildMap();
  readonly hero: Hero;
  readonly monsters: Monster[] = [];
  events: GameEvent[] = [];
  drops: Drop[] = [];
  embers: Ember[] = [];
  private made = 0;          // items created so far, used to give each a unique id
  private dry = 0;           // kills since gear last dropped
  private gemDry = 0;        // kills since a gem last dropped
  private dropId = 0;

  constructor(private rng: Rng = Math.random, save: Save | null = null) {
    const stats: Stats = save ? { ...save.stats } : { strength: HERO.startStat, agility: HERO.startStat, vitality: HERO.startStat };
    this.made = save?.made ?? 0; this.dry = save?.dry ?? 0; this.gemDry = save?.gemDry ?? 0;
    this.hero = { ...START, level: save?.level ?? 1, xp: save?.xp ?? 0, points: save?.points ?? 0, stats, hp: 1, gold: save?.gold ?? 0, bag: [...(save?.bag ?? [])], gear: { ...save?.gear }, pouch: { ...save?.pouch }, tools: { ...save?.tools }, pick: null, tonics: save?.tonics ?? HERO.tonic.start, tonicIn: 0, path: [], target: null, attackIn: 0, spinIn: 0, sinceHurt: 99, deadFor: 0 };
    this.hero.hp = this.maxHp;
    for (const pack of PACKS) for (let i = 0; i < pack.count; i++) {
      const s = monsterStats(pack.kind, pack.level), at = this.spot(pack);
      this.monsters.push({ ...at, id: this.monsters.length, kind: pack.kind, level: pack.level, hp: s.health, maxHp: s.health, home: at, pack, mode: 'idle', wait: this.rng() * 3, goal: null, path: [], replan: 0, windup: 0, cooldown: 0, time: 0, skill: 1, cast: 0, charge: null, hidden: !!MONSTERS[pack.kind].hides, slip: 0, slipped: false });
    }
  }
  get totals() { return heroTotals(this.hero.level, this.hero.stats, this.hero.gear); }
  get maxHp() { return this.totals.maxHp; }
  get alive() { return this.hero.hp > 0; }

  /* ---- Commands from the player ---- */
  moveTo(p: Point) { if (!this.alive) return; this.hero.target = null; this.hero.pick = null; this.hero.path = findPath(this.map, this.hero, p); }
  attack(id: number) { const m = this.monsters[id]; if (this.alive && m && present(m)) { this.hero.target = id; this.hero.pick = null; } }
  /** Walk to something on the ground and pick it up. */
  pickUp(id: number) {
    const d = this.drops.find(v => v.id === id); if (!d || !this.alive) return;
    this.hero.target = null; this.hero.path = findPath(this.map, this.hero, d); this.hero.pick = id;
  }
  /** Wear an item from the bag. Whatever was worn goes back into the same bag space. */
  equip(id: string): boolean {
    const h = this.hero, at = h.bag.findIndex(i => i.id === id), item = h.bag[at];
    if (!item || !this.alive || baseOf(item).level > h.level) return false;
    const slot = baseOf(item).slot, old = h.gear[slot], share = h.hp / this.maxHp;
    h.bag.splice(at, 1, ...(old ? [old] : [])); h.gear[slot] = item; h.hp = Math.max(1, this.maxHp * share);
    return true;
  }
  unequip(slot: Slot): boolean {
    const h = this.hero, item = h.gear[slot]; if (!item || !this.alive || h.bag.length >= LOOT.bagSize) return false;
    const share = h.hp / this.maxHp; delete h.gear[slot]; h.bag.push(item); h.hp = Math.max(1, this.maxHp * share);
    return true;
  }
  /** Put an item from the bag on the ground. */
  discard(id: string) {
    const h = this.hero, at = h.bag.findIndex(i => i.id === id); if (at < 0 || !this.alive) return;
    this.place(h, { item: h.bag.splice(at, 1)[0] });
  }
  private owned(id: string) { const h = this.hero; return h.bag.find(i => i.id === id) ?? Object.values(h.gear).find(i => i.id === id); }
  /** Changing gems can change maximum health, so keep the same share of it. */
  private keepShare(change: () => void) { const share = this.hero.hp / this.maxHp; change(); this.hero.hp = Math.max(1, this.maxHp * share); }
  /** Put a gem from the pouch into the next empty socket of an item. */
  socket(itemId: string, gem: GemId): boolean {
    const h = this.hero, item = this.owned(itemId);
    if (!this.alive || !item || item.gems.length >= item.sockets || countGems(h.pouch, gem) < 1) return false;
    this.keepShare(() => { addGems(h.pouch, gem, -1); item.gems.push(gem); });
    return true;
  }
  /** Pay to take a gem out. It goes back to the pouch unharmed. */
  unsocket(itemId: string, at: number): boolean {
    const h = this.hero, item = this.owned(itemId), gem = item?.gems[at];
    if (!this.alive || !item || !gem || h.gold < GEM_RULES.removeCost[gemGrade(gem)]) return false;
    this.keepShare(() => { h.gold -= GEM_RULES.removeCost[gemGrade(gem)]; item.gems.splice(at, 1); addGems(h.pouch, gem, 1); });
    return true;
  }
  /** Three gems of the same kind and grade become one of the next grade. */
  combine(gem: GemId): boolean {
    const p = this.hero.pouch, next = nextGem(gem); if (!this.alive || !next || countGems(p, gem) < GEM_RULES.combine) return false;
    addGems(p, gem, -GEM_RULES.combine); addGems(p, next, 1);
    return true;
  }
  /** Cut one more socket into an item: an Iron Chisel makes the first, a Golden Chisel the second. */
  chisel(itemId: string): boolean {
    const h = this.hero, item = this.owned(itemId), tool = item && chiselFor(item); if (!this.alive || !item || !tool || countTools(h.tools, tool) < 1) return false;
    addTools(h.tools, tool, -1); item.sockets++; return true;
  }
  /** Use Forge Stones to turn an item into the next level of its kind. The hero must be able to wear the result. */
  forge(itemId: string): boolean {
    const h = this.hero, item = this.owned(itemId), next = item && nextLevel(item); if (!this.alive || !item || !next || BASES[next.base].level > h.level || countTools(h.tools, 'forge') < next.stones) return false;
    this.keepShare(() => { addTools(h.tools, 'forge', -next.stones); item.base = next.base; }); return true;
  }
  /** Use Plus Stones to raise an item by one +. */
  strengthen(itemId: string): boolean {
    const h = this.hero, item = this.owned(itemId), next = item && nextPlus(item); if (!this.alive || !item || !next || countTools(h.tools, 'plus') < next.stones) return false;
    this.keepShare(() => { addTools(h.tools, 'plus', -next.stones); item.plus = next.plus; }); return true;
  }
  /** Drink a herb tonic. */
  drink(): boolean {
    const h = this.hero; if (!this.alive || h.tonics < 1 || h.tonicIn > 0 || h.hp >= this.maxHp) return false;
    h.tonics--; h.tonicIn = HERO.tonic.cooldown; h.hp = Math.min(this.maxHp, h.hp + this.maxHp * HERO.tonic.heal); this.events.push({ type: 'drink' });
    return true;
  }

  /* ---- The town shop ---- */
  get atShop() { return this.alive && gap(this.hero, COUNTER) < 2.5; }
  private pay(cost: number) { if (!this.atShop || this.hero.gold < cost) return false; this.hero.gold -= cost; return true; }
  buyTonic(): boolean { if (this.hero.tonics >= HERO.tonic.most || !this.pay(SHOP.tonic)) return false; this.hero.tonics++; return true; }
  buyGem(kind: GemKind): boolean { if (!this.pay(SHOP.gem)) return false; addGems(this.hero.pouch, `${kind}0`, 1); return true; }
  /** Tools with no price are never for sale. */
  buyTool(id: ToolId): boolean { if (!TOOLS[id].price || !this.pay(TOOLS[id].price)) return false; addTools(this.hero.tools, id, 1); return true; }
  /** `id` is one of the items the shop shows for the hero's level. */
  buyGear(id: string): boolean {
    const h = this.hero, item = stock(h.level).find(i => i.id === id); if (!item || h.bag.length >= LOOT.bagSize || !this.pay(buyPrice(item))) return false;
    h.bag.push({ ...item, id: `i${++this.made}` }); return true;
  }
  /** Sells something from the bag. Gems inside it go back to the pouch. Returns the gold earned. */
  sell(id: string): number {
    const h = this.hero, at = h.bag.findIndex(i => i.id === id); if (!this.atShop || at < 0) return 0;
    const [item] = h.bag.splice(at, 1), gold = sellPrice(item); for (const g of item.gems) addGems(h.pouch, g, 1);
    h.gold += gold; return gold;
  }
  /** Plain gear worth nothing special: anything with a + is left out, so it is never sold by accident. */
  get plainGear() { return this.hero.bag.filter(i => i.quality === 0 && !plusOf(i)); }
  sellPlain(): number { return this.plainGear.reduce((n, i) => n + this.sell(i.id), 0); }
  toSave(): Save {
    const h = this.hero;
    return { version: 3, level: h.level, xp: h.xp, points: h.points, stats: { ...h.stats }, gold: h.gold, bag: structuredClone(h.bag), gear: structuredClone(h.gear), made: this.made, dry: this.dry, pouch: { ...h.pouch }, gemDry: this.gemDry, tonics: h.tonics, tools: { ...h.tools } };
  }
  spend(stat: Stat) {
    const h = this.hero; if (h.points < 1 || !this.alive) return;
    const before = this.maxHp; h.points--; h.stats[stat]++; h.hp += this.maxHp - before;
  }
  spin() {
    const h = this.hero; if (!this.alive || h.spinIn > 0) return;
    h.spinIn = HERO.spin.cooldown; this.events.push({ type: 'spin' });
    for (const m of this.monsters) if (present(m) && gap(h, m) < HERO.spin.radius + MONSTERS[m.kind].radius && lineClear(this.map, h, m, 0)) this.strike(m, HERO.spin.multiplier);
  }

  /* ---- One tick ---- */
  step(dt: number) {
    this.stepHero(dt);
    for (const m of this.monsters) this.stepMonster(m, dt);
    this.stepEmbers(dt);
    this.separate();
    this.stepDrops(dt);
  }

  private spot(pack: Pack): Point {
    for (let i = 0; i < 40; i++) {
      const a = this.rng() * Math.PI * 2, r = pack.count > 1 ? Math.sqrt(this.rng()) * 2.2 : 0, p = { x: pack.x + 0.5 + Math.cos(a) * r, y: pack.y + 0.5 + Math.sin(a) * r };
      if (lineClear(this.map, { x: pack.x + 0.5, y: pack.y + 0.5 }, p)) return p;
    }
    return { x: pack.x + 0.5, y: pack.y + 0.5 };
  }
  private go(o: Point, to: Point, distance: number): boolean {
    const d = gap(o, to); if (d <= distance) { return this.shift(o, to.x - o.x, to.y - o.y); }
    return this.shift(o, (to.x - o.x) / d * distance, (to.y - o.y) / d * distance);
  }
  private shift(o: Point, dx: number, dy: number): boolean {
    const free = (x: number, y: number) => canStep(this.map, Math.floor(o.x), Math.floor(o.y), Math.floor(x), Math.floor(y));
    if (free(o.x + dx, o.y + dy)) { o.x += dx; o.y += dy; return true; }
    if (free(o.x + dx, o.y)) { o.x += dx; return true; }
    if (free(o.x, o.y + dy)) { o.y += dy; return true; }
    return false;
  }
  private walk(o: Point & { path: Point[] }, distance: number) {
    const next = o.path[0]; if (!next) return;
    if (gap(o, next) <= distance) { o.x = next.x; o.y = next.y; o.path.shift(); return; }
    if (!this.go(o, next, distance)) o.path = [];
  }

  /* ---- Loot ---- */
  private place(at: Point, what: { item?: Item; gem?: GemId; tool?: ToolId; gold?: number }) {
    let p: Point = { x: at.x, y: at.y };
    for (let i = 0; i < 10; i++) { const a = this.rng() * Math.PI * 2, q = { x: at.x + Math.cos(a) * 0.7, y: at.y + Math.sin(a) * 0.7 }; if (lineClear(this.map, at, q, 0.1)) { p = q; break; } }
    this.drops.push({ ...p, id: this.dropId++, item: what.item ?? null, gem: what.gem ?? null, tool: what.tool ?? null, gold: what.gold ?? 0, left: LOOT.lifetime });
  }
  private rollLoot(m: Monster) {
    const prize = MONSTERS[m.kind].prize;
    if (prize) {
      for (let i = 0; i < prize.items; i++) this.place(m, { item: rollItem(`i${++this.made}`, m.level, this.rng, prize.atLeast) });
      this.place(m, { gem: `${gemKind(rollGem(this.rng))}${prize.gemGrade}` }); this.place(m, { gold: prize.gold }); if (this.rng() < 0.5) this.place(m, { tool: prize.tool }); this.dry = this.gemDry = 0; return;
    }
    if (this.rng() < LOOT.gearChance || this.dry >= LOOT.luckyAfter) { this.dry = 0; this.place(m, { item: rollItem(`i${++this.made}`, m.level, this.rng) }); } else this.dry++;
    if (this.rng() < GEM_RULES.dropChance || this.gemDry >= GEM_RULES.luckyAfter) { this.gemDry = 0; this.place(m, { gem: rollGem(this.rng) }); } else this.gemDry++;
    if (this.rng() < TOOL_RULES.dropChance) this.place(m, { tool: rollTool(this.rng) });
    if (this.rng() < LOOT.goldChance) this.place(m, { gold: LOOT.gold + Math.floor(this.rng() * LOOT.goldPerLevel * (m.level + 1)) });
  }
  private stepDrops(dt: number) {
    const h = this.hero; let taken = -1;
    for (const d of this.drops) {
      d.left -= dt; if (!this.alive) continue;
      if (!d.item) { if (gap(d, h) < LOOT.goldReach && lineClear(this.map, h, d, 0)) { h.gold += d.gold; if (d.gem) addGems(h.pouch, d.gem, 1); if (d.tool) addTools(h.tools, d.tool, 1); d.left = 0; this.events.push({ type: 'took', item: null, gem: d.gem, tool: d.tool, gold: d.gold }); } continue; }
      if (h.pick === d.id && gap(d, h) < LOOT.reach) taken = d.id;
    }
    if (taken >= 0) {
      const d = this.drops.find(v => v.id === taken)!; h.pick = null; h.path = [];
      if (h.bag.length >= LOOT.bagSize) this.events.push({ type: 'full' });
      else { h.bag.push(d.item!); d.left = 0; this.events.push({ type: 'took', item: d.item, gem: null, tool: null, gold: 0 }); }
    }
    this.drops = this.drops.filter(d => d.left > 0);
    if (h.pick !== null && (!h.path.length || !this.drops.some(d => d.id === h.pick))) h.pick = null;
  }

  private wake(m: Monster) {
    if (m.mode !== 'idle') return;
    m.mode = 'chase'; m.skill = MONSTERS[m.kind].charge ? 0.1 + this.rng() * 1.5 : 1; const { hides, prize } = MONSTERS[m.kind]; if (prize) this.events.push({ type: 'wake', id: m.id }); if (!hides) return;
    if (m.hidden) { m.hidden = false; this.events.push({ type: 'wake', id: m.id }); }
    for (const o of this.monsters) if (o.pack === m.pack && gap(o, m) < hides.call) this.wake(o);
  }
  /** A hunter that slipped away comes back on the hero's far side, with a moment to react. */
  private pounce(m: Monster) {
    const h = this.hero, d = gap(m, h) || 1, p = { x: h.x + (h.x - m.x) / d * 1.25, y: h.y + (h.y - m.y) / d * 1.25 };
    if (this.alive && !inCamp(p) && lineClear(this.map, h, p)) { m.x = p.x; m.y = p.y; }
    m.slip = 0; m.path = []; m.cooldown = Math.max(m.cooldown, 0.5); this.events.push({ type: 'wake', id: m.id });
  }
  private strike(m: Monster, multiplier: number) {
    const h = this.hero, me = this.totals, r = rollDamage(me.attack * multiplier, me.crit, this.rng);
    if (me.lifeSteal) h.hp = Math.min(me.maxHp, h.hp + Math.min(r.amount, m.hp) * me.lifeSteal);
    m.hp -= r.amount; this.events.push({ type: 'hit', id: m.id, ...r });
    for (const o of this.monsters) if (o.mode === 'idle' && (o === m || (o.pack === m.pack && gap(o, m) < MONSTER_AI.callRadius))) this.wake(o);
    if (m.hp > 0) {
      const slips = MONSTERS[m.kind].slips;
      if (slips && !m.slipped && m.hp < m.maxHp * slips.below) { m.slipped = true; m.slip = slips.time; m.windup = 0; if (h.target === m.id) h.target = null; this.events.push({ type: 'slip', id: m.id }); }
      return;
    }
    m.mode = 'dead'; m.time = 0; m.windup = m.cast = 0; m.charge = null; if (MONSTERS[m.kind].embers) this.embers = this.embers.filter(e => e.from !== m.id); if (h.target === m.id) h.target = null;
    const plain = xpFor(m.kind, m.level, h.level);
    const xp = me.xpBonus ? Math.floor(plain * (1 + me.xpBonus) + this.rng()) : plain;   // the leftover fraction becomes a chance of 1 more
    const g = gainXp(h.level, h.xp, xp), up = g.level > h.level;
    this.events.push({ type: 'kill', id: m.id, xp }); this.rollLoot(m);
    h.level = g.level; h.xp = g.xp; h.points += g.points;
    if (up) { h.hp = this.maxHp; this.events.push({ type: 'level', level: h.level }); }
  }

  private hurt(m: Monster, power: number) {
    const h = this.hero, amount = rollDamage(monsterStats(m.kind, m.level).damage * power * (1 - this.totals.blocked), 0, this.rng).amount;
    h.hp = Math.max(0, h.hp - amount); h.sinceHurt = 0; this.events.push({ type: 'hurt', amount, id: m.id });
    const drain = MONSTERS[m.kind].drain; if (drain) m.hp = Math.min(m.maxHp, m.hp + amount * drain);
    if (h.hp <= 0) { h.deadFor = 0; h.path = []; h.target = h.pick = null; this.embers = []; this.events.push({ type: 'death' }); }
  }
  private stepEmbers(dt: number) {
    for (const e of this.embers) {
      if ((e.left -= dt) > 0) continue;
      this.events.push({ type: 'land', at: { x: e.x, y: e.y }, radius: e.radius });
      if (this.alive && !inCamp(this.hero) && gap(e, this.hero) < e.radius) this.hurt(this.monsters[e.from], e.damage);
    }
    this.embers = this.embers.filter(e => e.left > 0);
  }
  /** Special attacks. Returns true while one is keeping the monster busy. */
  private special(m: Monster, d: number, dt: number): boolean {
    const { charge, embers } = MONSTERS[m.kind], h = this.hero; m.skill -= dt;
    if (m.charge && charge) {
      const c = m.charge; if (c.wait > 0) { c.wait -= dt; return true; }
      const step = charge.speed * dt, x = m.x + c.ux * step, y = m.y + c.uy * step, free = canStep(this.map, Math.floor(m.x), Math.floor(m.y), Math.floor(x), Math.floor(y)) && !inCamp({ x, y });
      if (free) { m.x = x; m.y = y; c.run -= step; }
      if (!c.hit && gap(m, h) < 0.95) { c.hit = true; this.hurt(m, charge.power); }
      if (!free || c.run <= 0) { m.charge = null; m.cooldown = 1.3; }                  // winded for a moment: time to strike back
      return true;
    }
    if (m.cast > 0) { m.cast -= dt; return true; }
    if (m.skill > 0 || m.windup > 0) return false;
    if (charge && d > 0.01 && d < charge.to && lineClear(this.map, m, h, 0.2)) {
      m.skill = charge.every; m.path = []; m.charge = { wait: charge.wait, run: charge.reach, ux: (h.x - m.x) / d, uy: (h.y - m.y) / d, hit: false }; this.events.push({ type: 'aim', id: m.id }); return true;
    }
    if (embers) {
      const angry = m.hp < m.maxHp * embers.rage; m.skill = embers.every * (angry ? 0.65 : 1); m.cast = 0.5;
      for (let i = 0; i < embers.count + (angry ? 2 : 0); i++) {
        const a = this.rng() * Math.PI * 2, r = i ? 1.5 + this.rng() * 2 : 0, wait = embers.wait + i * 0.12;   // the first always aims at the hero
        this.embers.push({ x: h.x + Math.cos(a) * r, y: h.y + Math.sin(a) * r, radius: embers.radius, left: wait, wait, damage: embers.power, from: m.id });
      }
      this.events.push({ type: 'throw', id: m.id }); return true;
    }
    return false;
  }
  private stepHero(dt: number) {
    const h = this.hero, me = this.totals;
    if (!this.alive) {
      if ((h.deadFor += dt) >= HERO.respawn) { Object.assign(h, START, { hp: this.maxHp, deadFor: 0, path: [], target: null, sinceHurt: 99 }); this.events.push({ type: 'respawn' }); }
      return;
    }
    h.attackIn = Math.max(0, h.attackIn - dt); h.spinIn = Math.max(0, h.spinIn - dt); h.tonicIn = Math.max(0, h.tonicIn - dt); h.sinceHurt += dt;
    if (h.sinceHurt > HERO.regenDelay) h.hp = Math.min(this.maxHp, h.hp + this.maxHp * (inCamp(h) ? HERO.regenCamp : HERO.regen) * dt);
    const t = h.target === null ? null : this.monsters[h.target];
    if (!t || !present(t)) {
      h.target = null; this.walk(h, me.move * dt);
      if (!h.path.length && h.pick === null) {                                      // standing still: fight back against whoever is attacking
        const foe = this.monsters.filter(m => m.mode === 'chase' && present(m) && gap(m, h) < 2.4).sort((a, b) => gap(a, h) - gap(b, h))[0];
        if (foe) h.target = foe.id;
      }
      return;
    }
    const reach = HERO.range + MONSTERS[t.kind].radius - 0.36;
    if (gap(h, t) > reach || !lineClear(this.map, h, t, 0)) {
      if (lineClear(this.map, h, t)) { h.path = []; this.go(h, t, me.move * dt); }
      else { const end = h.path[h.path.length - 1]; if (!end || gap(end, t) > 1) h.path = findPath(this.map, h, t); this.walk(h, me.move * dt); }
      return;
    }
    h.path = [];
    if (h.attackIn > 0) return;
    h.attackIn = 1 / me.attackSpeed;
    this.events.push({ type: 'swing', at: { x: t.x, y: t.y } });
    const beside = this.monsters.filter(m => m !== t && present(m) && gap(m, t) < HERO.cleaveRadius && gap(m, h) < reach + 0.5);
    this.strike(t, 1); for (const m of beside) this.strike(m, HERO.cleave);
  }

  private stepMonster(m: Monster, dt: number) {
    const k = MONSTERS[m.kind], h = this.hero, d = gap(m, h); m.time += dt;
    if (m.mode === 'dead') {
      if (m.time > (k.prize?.respawn ?? MONSTER_AI.respawn)) {
        m.home = this.spot(m.pack);
        for (let i = 0; i < 12 && gap(m.home, h) < 2.5; i++) m.home = this.spot(m.pack);   // not on top of the hero
        Object.assign(m, m.home, { hp: m.maxHp, mode: 'idle', path: [], goal: null, time: 0, cooldown: 0, skill: 1, cast: 0, charge: null, hidden: !!k.hides, slip: 0, slipped: false }); }
      return;
    }
    m.cooldown = Math.max(0, m.cooldown - dt);
    if (m.slip > 0) { if ((m.slip -= dt) <= 0) this.pounce(m); return; }
    const canSee = this.alive && !inCamp(h);
    if (m.mode === 'idle') {
      if (canSee && d < (k.sight ?? MONSTER_AI.sight) && lineClear(this.map, m, h, 0)) { this.wake(m); return; }
      if (m.hidden && k.hides?.still) return;
      if (m.goal) { if (gap(m, m.goal) < 0.1 || !this.go(m, m.goal, dt)) m.goal = null; }
      else if ((m.wait -= dt) <= 0) { m.wait = 2 + this.rng() * 4; const p = this.spot(m.pack); if (lineClear(this.map, m, p)) m.goal = p; }
      return;
    }
    if (m.mode === 'return') {
      m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.3 * dt);
      if (gap(m, m.home) < 0.3) { m.mode = 'idle'; m.goal = null; m.hidden = !!k.hides; m.slipped = false; }
      else if (m.time > 15) { m.x = m.home.x; m.y = m.home.y; }
      else { if (!m.path.length) m.path = findPath(this.map, m, m.home); this.walk(m, k.speed * 1.3 * dt); }
      return;
    }
    if (!canSee || gap(m, m.home) > MONSTER_AI.leash) { m.mode = 'return'; m.time = 0; m.windup = m.cast = 0; m.charge = null; m.path = []; return; }
    if (this.special(m, d, dt)) return;
    if (m.windup > 0) {
      if ((m.windup -= dt) <= 0) {
        m.windup = 0; m.cooldown = k.cooldown * (0.85 + this.rng() * 0.3);
        if (d < k.range + 0.45) this.hurt(m, 1);
      }
      return;
    }
    const clear = lineClear(this.map, m, h, 0.1);
    if (d < k.range && clear) { if (!m.cooldown) m.windup = k.windup; return; }
    if (clear) { m.path = []; this.go(m, h, k.speed * dt); }
    else { if ((m.replan -= dt) <= 0) { m.replan = 0.6; m.path = findPath(this.map, m, h); } this.walk(m, k.speed * dt); }
  }

  private separate() {
    const list = this.monsters.filter(m => present(m) && gap(m, this.hero) < 14);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], need = MONSTERS[a.kind].radius + MONSTERS[b.kind].radius + 0.08, d = gap(a, b);
        if (d >= need) continue;
        const p = (need - d) / 2, ux = d > 0.001 ? (b.x - a.x) / d : 1, uy = d > 0.001 ? (b.y - a.y) / d : 0;
        this.shift(a, -ux * p, -uy * p); this.shift(b, ux * p, uy * p);
      }
      const a = list[i], d = gap(a, this.hero), need = MONSTERS[a.kind].radius + 0.32;
      if (this.alive && d < need && d > 0.001) this.shift(a, (a.x - this.hero.x) / d * (need - d), (a.y - this.hero.y) / d * (need - d));
    }
  }
}
