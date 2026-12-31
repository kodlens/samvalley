import { ARROW_SPEED, FIGHT, HERO, LOWLAND_XP, MONSTERS, MONSTER_AI, PACKS, type MonsterKind, type Pack, type Stat } from './data';
import { CLASSES, CLASS_IDS, type ClassId } from './classes';
import { CAMP, COUNTER, ELDER, SOUTH, START, buildMap, canStep, findPath, lineClear, type GameMap, type Point } from './map';
import { GEM_RULES, addGems, countGems, gemGrade, gemKind, nextGem, rollGem, type GemId, type GemKind, type Pouch } from './gems';
import { BASES, LOOT, QUALITY, baseOf, fits, plusOf, rollItem, type Gear, type Item, type Slot } from './items';
import { gainXp, heroTotals, monsterStats, rollDamage, xpFor, type Rng, type Stats } from './rules';
import { cleanName } from './names';
import { afterQuest, counts, handOver, isNewLog, needed, newLog, progress, questOf, rewardItem, type Quest, type QuestLog } from './quests';
import { heroIn, type HeroSave, type Save } from './save';
import { TOOLS, TOOL_RULES, addTools, chiselFor, countTools, nextClass, nextLevel, nextPlus, rollTool, type ToolBox, type ToolId } from './tools';
import { BASH, DASH, GUARD, HOP, POWER, RAIN, ROLL, SKILLS, SPIN, TRIPLE, type SkillId } from './skills';
import { SHOP, buyPrice, sellPrice, stock } from './shop';

/**
 * The whole game simulation, with no graphics, input or browser code.
 * The client sends it commands and draws what it says. Later a server can run this same file.
 */
export interface Hero extends Point {
  /** Missing until the player chooses one. */
  name?: string;
  /** Which character this is. Gold, pouch, tools and tonics are shared with the player's other ones. */
  kind: ClassId;
  level: number; xp: number; points: number; stats: Stats; hp: number;
  path: Point[]; target: number | null; attackIn: number; /** How long the hero has stood still, aiming at the target. */ aim: number; sinceHurt: number; deadFor: number;
  gold: number; bag: Item[]; gear: Gear; pouch: Pouch; tools: ToolBox; pick: number | null; tonics: number; tonicIn: number;
  /** Seconds until each skill can be used again. */
  cool: Partial<Record<SkillId, number>>;
  /** The roll she is in: which way, and how many tiles are left. */
  roll: { ux: number; uy: number; left: number } | null;
  /** The Shield Rush he is in: at whom, how many tiles he may still run, and whom he already hit. */
  dash: { target: number; left: number; hit: number[] } | null;
  /** The quick dash everyone has: which way, how many tiles are left, and seconds until the next one. */
  hop: { ux: number; uy: number; left: number } | null; hopIn: number;
  /** Seconds left of Iron Guard. */
  guard: number;
  /** How far this character is with Lolo Andoy's quests. */
  quest: QuestLog;
}
/** A burning ember on its way down. Whoever still stands in the circle when it lands gets hurt. */
export interface Ember extends Point { radius: number; left: number; wait: number; damage: number; from: number }
/** An arrow in the air. It follows its target, and is lost if the target disappears. */
export interface Arrow extends Point { id: number; from: Point; target: number }
/** An arrow from a skill. It flies straight on. Power Shot goes through everything it hits. */
export interface Bolt extends Point { id: number; skill: 'power' | 'triple'; ux: number; uy: number; left: number; hit: number[] }
/** Arrows falling on one place. */
export interface Rain extends Point { left: number; next: number }
/** Something lying on the ground: an item, a gem, some of one tool or some gold. */
export interface Drop extends Point { id: number; item: Item | null; gem: GemId | null; tool: ToolId | null; count: number; gold: number; left: number }
export interface Monster extends Point {
  id: number; kind: MonsterKind; level: number; hp: number; maxHp: number; home: Point; pack: Pack;
  mode: 'idle' | 'chase' | 'return' | 'dead'; wait: number; goal: Point | null; path: Point[]; replan: number;
  windup: number; cooldown: number; time: number;
  /** Seconds until its special attack is ready, seconds left throwing, and the charge it is in: aiming while `wait` > 0, then running. */
  skill: number; cast: number; charge: { wait: number; run: number; ux: number; uy: number; hit: boolean } | null;
  /** For those that hide: lying in wait, seconds left out of sight, and whether it has slipped away in this fight. */
  hidden: boolean; slip: number; slipped: boolean;
  /** Seconds since it could last reach the hero, and whether it has lost patience and runs. */
  away: number; rush: boolean;
  /** Seconds it cannot do anything. */
  stun: number;
}
export type GameEvent =
  | { type: 'swing'; at: Point } | { type: 'skill'; id: SkillId; at: Point } | { type: 'patter'; at: Point } | { type: 'dodge' }
  | { type: 'hit'; id: number; amount: number; crit: boolean } | { type: 'kill'; id: number; xp: number }
  | { type: 'hurt'; amount: number; id: number } | { type: 'level'; level: number } | { type: 'death' } | { type: 'respawn' }
  | { type: 'took'; item: Item | null; gem: GemId | null; tool: ToolId | null; count: number; gold: number } | { type: 'full' }
  | { type: 'wake'; id: number } | { type: 'slip'; id: number } | { type: 'aim'; id: number } | { type: 'throw'; id: number } | { type: 'hurry'; id: number } | { type: 'stun'; id: number } | { type: 'hop' } | { type: 'land'; at: Point; radius: number } | { type: 'drink' }
  | { type: 'quest'; have: number; need: number } | { type: 'reward'; quest: Quest; item: Item | null };

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/** Can it be seen and hit right now? */
export const present = (m: Monster) => m.mode !== 'dead' && m.slip <= 0;
export const inCamp = (p: Point) => gap(p, CAMP) < CAMP.radius;

/** A character nobody has played yet. */
const newHero = (): HeroSave => ({ level: 1, xp: 0, points: 0, stats: { strength: HERO.startStat, agility: HERO.startStat, vitality: HERO.startStat }, bag: [], gear: {} });

export class World {
  readonly map: GameMap = buildMap();
  readonly hero: Hero;
  readonly monsters: Monster[] = [];
  events: GameEvent[] = [];
  drops: Drop[] = [];
  embers: Ember[] = [];
  arrows: Arrow[] = [];
  bolts: Bolt[] = [];
  rains: Rain[] = [];
  private made = 0;          // items created so far, used to give each a unique id
  private dry = 0;           // kills since gear last dropped
  private gemDry = 0;        // kills since a gem last dropped
  private dropId = 0;
  private arrowId = 0;
  private ahead: Point = { x: 0, y: 1 };   // which way the hero last walked
  private resting: Save['heroes'] = {};   // the characters not being played right now

  constructor(private rng: Rng = Math.random, save: Save | null = null) {
    const kind = save?.playing ?? 'knight', mine = structuredClone(save ? heroIn(save) : newHero()); this.resting = structuredClone(save?.heroes ?? {}); delete this.resting[kind];
    this.made = save?.made ?? 0; this.dry = save?.dry ?? 0; this.gemDry = save?.gemDry ?? 0;
    this.hero = { ...START, kind, quest: newLog(), ...mine, hp: 1, gold: save?.gold ?? 0, pouch: { ...save?.pouch }, tools: { ...save?.tools }, pick: null, tonics: save?.tonics ?? HERO.tonic.start, tonicIn: 0, path: [], target: null, attackIn: 0, aim: 0, cool: {}, roll: null, dash: null, hop: null, hopIn: 0, guard: 0, sinceHurt: 99, deadFor: 0 };
    this.hero.hp = this.maxHp;
    for (const pack of PACKS) for (let i = 0; i < pack.count; i++) {
      const s = monsterStats(pack.kind, pack.level), at = this.spot(pack);
      this.monsters.push({ ...at, id: this.monsters.length, kind: pack.kind, level: pack.level, hp: s.health, maxHp: s.health, home: at, pack, mode: 'idle', wait: this.rng() * 3, goal: null, path: [], replan: 0, windup: 0, cooldown: 0, time: 0, skill: 1, cast: 0, charge: null, hidden: !!MONSTERS[pack.kind].hides, slip: 0, slipped: false, away: 0, rush: false, stun: 0 });
    }
  }
  get totals() { return heroTotals(this.hero.level, this.hero.stats, this.hero.gear, this.hero.kind); }
  get maxHp() { return this.totals.maxHp; }
  get alive() { return this.hero.hp > 0; }

  /* ---- Characters ---- */
  private pack(): HeroSave { const h = this.hero; return structuredClone({ ...(h.name ? { name: h.name } : {}), level: h.level, xp: h.xp, points: h.points, stats: h.stats, bag: h.bag, gear: h.gear, ...(isNewLog(h.quest) ? {} : { quest: h.quest }) }); }
  /** One of the player's characters, or null if it was never played. */
  character(kind: ClassId): HeroSave | null { return kind === this.hero.kind ? this.hero : this.resting[kind] ?? null; }
  /** Name the character being played. Returns false if the name cannot be used. */
  rename(text: string): boolean { const name = cleanName(text); if (!name) return false; this.hero.name = name; return true; }
  get inTown() { return this.alive && inCamp(this.hero); }
  /** Play as another character. Only in town, where nothing can attack. */
  switchTo(kind: ClassId): boolean {
    const h = this.hero; if (kind === h.kind || !CLASSES[kind].ready || !this.inTown) return false;
    this.resting[h.kind] = this.pack(); const next = this.resting[kind] ?? newHero(); delete this.resting[kind];
    Object.assign(h, { kind, name: undefined, quest: newLog(), ...next, path: [], target: null, pick: null, attackIn: 0, aim: 0, cool: {}, roll: null, dash: null, hop: null, hopIn: 0, guard: 0, sinceHurt: 99, deadFor: 0 }); h.hp = this.maxHp; this.arrows = []; this.bolts = []; this.rains = [];
    return true;
  }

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
    if (!item || !this.alive || baseOf(item).level > h.level || !fits(item, h.kind)) return false;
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
  /** Use Quality Stones to raise an item to the next class. */
  raise(itemId: string): boolean {
    const h = this.hero, item = this.owned(itemId), next = item && nextClass(item); if (!this.alive || !item || !next || countTools(h.tools, 'rise') < next.stones) return false;
    this.keepShare(() => { addTools(h.tools, 'rise', -next.stones); item.quality = next.quality; }); return true;
  }
  /** Drink a herb tonic. */
  drink(): boolean {
    const h = this.hero; if (!this.alive || h.tonics < 1 || h.tonicIn > 0 || h.hp >= this.maxHp) return false;
    h.tonics--; h.tonicIn = HERO.tonic.cooldown; h.hp = Math.min(this.maxHp, h.hp + this.maxHp * HERO.tonic.heal); this.events.push({ type: 'drink' });
    return true;
  }

  /* ---- Quests ---- */
  get atElder() { return this.alive && gap(this.hero, ELDER) < 2.5; }
  /** The quest at hand, and how it stands: not yet open for this level, open to accept, being done, or ready for its reward. */
  get quest(): { quest: Quest; state: 'later' | 'new' | 'active' | 'ready'; have: number; need: number } {
    const h = this.hero, quest = questOf(h.quest), need = needed(quest.goal), have = h.quest.taken ? progress(quest.goal, h.quest.count, h.bag, h.gear, h.pouch) : 0;
    return { quest, state: !h.quest.taken ? h.level < quest.level ? 'later' : 'new' : have >= need ? 'ready' : 'active', have, need };
  }
  acceptQuest(): boolean { if (!this.atElder || this.quest.state !== 'new') return false; this.hero.quest.taken = true; return true; }
  /** Take the reward and move on to the next quest. Says why when it cannot. */
  claimQuest(): 'done' | 'not ready' | 'bag full' {
    const h = this.hero, { quest, state } = this.quest, r = quest.reward; if (!this.atElder || state !== 'ready') return 'not ready';
    if (r.item && h.bag.length >= LOOT.bagSize) return 'bag full';
    if (quest.goal.type === 'bring') for (const g of handOver(h.pouch, quest.goal.count)) addGems(h.pouch, g, -1);
    const item = r.item ? rewardItem(`i${++this.made}`, r.item, h.kind) : null; if (item) h.bag.push(item);
    h.gold += r.gold; h.tonics = Math.min(HERO.tonic.most, h.tonics + (r.tonics ?? 0)); for (const g of r.gems ?? []) addGems(h.pouch, g, 1); for (const [k, n] of Object.entries(r.tools ?? {})) addTools(h.tools, k as ToolId, n);
    h.quest = afterQuest(h.quest); this.events.push({ type: 'reward', quest, item }); if (r.xp) this.learn(r.xp);
    return 'done';
  }
  private countKill(m: Monster) {
    const h = this.hero, g = questOf(h.quest).goal; if (!h.quest.taken || g.type !== 'kill' || !counts(g, m.pack) || h.quest.count >= g.count) return;
    h.quest.count++; this.events.push({ type: 'quest', have: h.quest.count, need: g.count });
  }
  private learn(xp: number) {
    const h = this.hero, g = gainXp(h.level, h.xp, xp), up = g.level > h.level; h.level = g.level; h.xp = g.xp; h.points += g.points;
    if (up) { h.hp = this.maxHp; this.events.push({ type: 'level', level: h.level }); }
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
    const h = this.hero, item = stock(h.level, h.kind).find(i => i.id === id); if (!item || h.bag.length >= LOOT.bagSize || !this.pay(buyPrice(item))) return false;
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
    const h = this.hero, all = { ...structuredClone(this.resting), [h.kind]: this.pack() } as Save['heroes'], heroes: Save['heroes'] = {}; for (const k of CLASS_IDS) if (all[k]) heroes[k] = all[k];   // always in the same order, so equal saves look equal
    return { version: 5, playing: h.kind, heroes, gold: h.gold, made: this.made, dry: this.dry, pouch: { ...h.pouch }, gemDry: this.gemDry, tonics: h.tonics, tools: { ...h.tools } };
  }
  spend(stat: Stat) {
    const h = this.hero; if (h.points < 1 || !this.alive) return;
    const before = this.maxHp; h.points--; h.stats[stat]++; h.hp += this.maxHp - before;
  }

  /* ---- Skills ---- */
  /** Has this hero learned the skill, and is it ready again? */
  ready(id: SkillId) { const h = this.hero, s = SKILLS[id]; return this.alive && !h.roll && !h.dash && !h.hop && s.for === h.kind && h.level >= s.level && !h.cool[id]; }
  /** The monster a skill goes for: the one being fought, or else the nearest, attackers first. */
  private aimFor(reach: number, body = 0): Monster | null {
    const h = this.hero, can = (m: Monster) => present(m) && gap(m, h) < reach + MONSTERS[m.kind].radius * body && lineClear(this.map, h, m, 0), t = h.target === null ? null : this.monsters[h.target]; if (t && can(t)) return t;
    const rank = (m: Monster) => gap(m, h) + (m.mode === 'chase' ? 0 : 100); return this.monsters.filter(m => !m.hidden && can(m)).sort((a, b) => rank(a) - rank(b))[0] ?? null;
  }
  /** Use a skill. Returns false, and costs nothing, if it is not ready or there is nothing to shoot at. */
  use(id: SkillId): boolean {
    const h = this.hero; if (!this.ready(id)) return false; let at: Point = { x: h.x, y: h.y };
    if (id === 'spin') { this.start(id, at); for (const m of this.monsters) if (present(m) && gap(h, m) < SPIN.radius + MONSTERS[m.kind].radius && lineClear(this.map, h, m, 0)) this.strike(m, SPIN.damage); return true; }
    if (id === 'roll') { this.startRoll(); this.start(id, at); return true; }
    if (id === 'guard') { h.guard = GUARD.time; this.start(id, at); return true; }
    if (id === 'bash' || id === 'dash') {
      const m = id === 'bash' ? this.aimFor(BASH.reach, 1) : this.aimFor(DASH.reach); if (!m) return false;
      h.target = m.id; h.pick = null; h.path = []; this.start(id, { x: m.x, y: m.y }); if (id === 'dash') { h.dash = { target: m.id, left: DASH.reach + 1, hit: [] }; return true; }
      h.attackIn = Math.max(h.attackIn, 0.3); this.stun(m); this.strike(m, BASH.damage); return true;
    }
    const m = this.aimFor({ power: POWER, triple: TRIPLE, rain: RAIN }[id].reach); if (!m) return false;
    at = { x: m.x, y: m.y }; h.target = m.id; h.pick = null; h.path = []; h.attackIn = Math.max(h.attackIn, 0.55); this.start(id, at);
    if (id === 'rain') { this.rains.push({ ...at, left: RAIN.time, next: 0.3 }); return true; }
    const a = Math.atan2(at.y - h.y, at.x - h.x); for (const turn of id === 'triple' ? [-TRIPLE.spread, 0, TRIPLE.spread] : [0]) this.bolts.push({ id: this.arrowId++, skill: id, x: h.x, y: h.y, ux: Math.cos(a + turn), uy: Math.sin(a + turn), left: (id === 'triple' ? TRIPLE : POWER).reach, hit: [] });
    return true;
  }
  /** Stops a monster, and whatever it was about to do. */
  private stun(m: Monster) { const boss = !!MONSTERS[m.kind].prize; m.stun = boss ? BASH.boss : BASH.stun; m.windup = m.cast = 0; m.charge = null; m.rush = false; m.away = 0; this.events.push({ type: 'stun', id: m.id }); }
  /** Runs at the target, hits everyone close to the way, and stops in front of it. */
  private stepDash(dt: number) {
    const h = this.hero, r = h.dash!, t = this.monsters[r.target], hit = (m: Monster) => { r.hit.push(m.id); this.strike(m, DASH.damage); }; if (!present(t)) { h.dash = null; return; }
    const stop = FIGHT[h.kind].range * 0.6 + MONSTERS[t.kind].radius * 0.5, far = gap(h, t) - stop, go = Math.min(DASH.speed * dt, r.left, Math.max(0, far)), x = h.x, y = h.y; if (go > 0) this.go(h, t, go); r.left -= go;
    for (const m of this.monsters) if (m !== t && present(m) && !r.hit.includes(m.id) && gap(m, h) < MONSTERS[m.kind].radius + 0.32 + DASH.wide) hit(m);
    if (gap(h, t) - stop < 0.05) { hit(t); h.dash = null; } else if (r.left <= 0 || gap(h, { x, y }) < go * 0.3) h.dash = null;   // arrived, or something is in the way
  }
  private start(id: SkillId, at: Point) { this.hero.cool[id] = SKILLS[id].cooldown; this.events.push({ type: 'skill', id, at }); }
  /** Away from the nearest attacker, or backward if there is none. Turns aside if something is in the way. */
  private startRoll() {
    const h = this.hero, foe = this.monsters.filter(m => present(m) && (m.mode === 'chase' || m.id === h.target) && gap(m, h) < 9).sort((a, b) => gap(a, h) - gap(b, h))[0], a = foe ? Math.atan2(h.y - foe.y, h.x - foe.x) : Math.atan2(-this.ahead.y, -this.ahead.x); const best = this.wayOut(a, ROLL.reach, [0, 0.5, -0.5, 1, -1, 1.5, -1.5]);
    h.path = []; h.pick = null; h.roll = { ux: Math.cos(a + best.turn), uy: Math.sin(a + best.turn), left: Math.min(ROLL.reach, best.free) };
  }
  /** How far the hero could go in a direction, or in the first of these turns from it that is clearly better. */
  private wayOut(a: number, reach: number, turns: number[]) {
    const h = this.hero; let best = { free: -1, turn: 0 };
    for (const turn of turns) { let free = 0; while (free < reach && lineClear(this.map, h, { x: h.x + Math.cos(a + turn) * (free + 0.2), y: h.y + Math.sin(a + turn) * (free + 0.2) }, 0.1)) free += 0.2; if (free > best.free + 0.4) best = { free, turn }; }
    return best;
  }
  /** The quick dash: toward a place, or else the way the hero is walking or facing. Costs nothing if something is in the way. A fight or a walk goes on afterwards. */
  hop(to?: Point | null): boolean {
    const h = this.hero; if (!this.alive || h.hopIn > 0 || h.hop || h.roll || h.dash) return false;
    const goal = to && gap(to, h) > 0.2 ? to : h.path[0] && gap(h.path[0], h) > 0.05 ? h.path[0] : { x: h.x + this.ahead.x, y: h.y + this.ahead.y }, a = Math.atan2(goal.y - h.y, goal.x - h.x), reach = to && goal === to ? Math.max(1, Math.min(HOP.reach, gap(to, h))) : HOP.reach, best = this.wayOut(a, reach, [0, 0.4, -0.4, 0.8, -0.8]);
    if (best.free < 0.5) return false;
    h.hop = { ux: Math.cos(a + best.turn), uy: Math.sin(a + best.turn), left: Math.min(reach, best.free) }; h.hopIn = HOP.cooldown; this.events.push({ type: 'hop' }); return true;
  }
  private stepSkills(dt: number) {
    if (!this.alive) { this.bolts = []; this.rains = []; return; }
    this.bolts = this.bolts.filter(b => {
      const how = b.skill === 'power' ? POWER : TRIPLE, go = how.speed * dt, x = b.x + b.ux * go, y = b.y + b.uy * go; if (!canStep(this.map, Math.floor(b.x), Math.floor(b.y), Math.floor(x), Math.floor(y))) return false;
      b.x = x; b.y = y; b.left -= go;
      for (const m of this.monsters) if (present(m) && !b.hit.includes(m.id) && gap(m, b) < MONSTERS[m.kind].radius + how.wide) { b.hit.push(m.id); this.strike(m, how.damage); if (b.skill === 'triple') return false; }
      return b.left > 0;
    });
    for (const r of this.rains) { r.left -= dt; if ((r.next -= dt) > 0) continue; r.next += RAIN.every; this.events.push({ type: 'patter', at: { x: r.x, y: r.y } }); for (const m of this.monsters) if (present(m) && gap(m, r) < RAIN.radius + MONSTERS[m.kind].radius * 0.5) this.strike(m, RAIN.damage); }
    this.rains = this.rains.filter(r => r.left > 0);
  }

  /* ---- One tick ---- */
  step(dt: number) {
    const { x, y } = this.hero; this.stepHero(dt); if (this.hero.x !== x || this.hero.y !== y || this.hero.target === null) this.hero.aim = 0; if (!this.hero.roll) { const d = gap(this.hero, { x, y }); if (d > 0.001 && d < 1) this.ahead = { x: (this.hero.x - x) / d, y: (this.hero.y - y) / d }; }
    this.stepArrows(dt); this.stepSkills(dt);
    for (const m of this.monsters) this.stepMonster(m, dt);
    this.stepEmbers(dt);
    this.separate();
    this.stepDrops(dt);
  }

  private spot(pack: Pack): Point {
    for (let i = 0; i < 40; i++) {
      const a = this.rng() * Math.PI * 2, r = pack.count > 1 ? Math.sqrt(this.rng()) * (pack.y > SOUTH ? 3.4 : 2.2) : 0, p = { x: pack.x + 0.5 + Math.cos(a) * r, y: pack.y + 0.5 + Math.sin(a) * r };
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
  private place(at: Point, what: { item?: Item; gem?: GemId; tool?: ToolId; count?: number; gold?: number }, want?: Point) {
    let p: Point = { x: at.x, y: at.y };
    if (want && lineClear(this.map, at, want, 0.1)) p = want; else
    for (let i = 0; i < 10; i++) { const a = this.rng() * Math.PI * 2, q = { x: at.x + Math.cos(a) * 0.7, y: at.y + Math.sin(a) * 0.7 }; if (lineClear(this.map, at, q, 0.1)) { p = q; break; } }
    this.drops.push({ ...p, id: this.dropId++, item: what.item ?? null, gem: what.gem ?? null, tool: what.tool ?? null, count: what.count ?? 1, gold: what.gold ?? 0, left: LOOT.lifetime });
  }
  /** Lays things out in an even circle, so a big reward does not end up in one pile. */
  private spread(at: Point, radius: number, things: { item?: Item; gem?: GemId; tool?: ToolId; count?: number; gold?: number }[]) {
    const from = this.rng() * Math.PI * 2;
    things.forEach((t, k) => { const a = from + k / things.length * Math.PI * 2; this.place(at, t, { x: at.x + Math.cos(a) * radius, y: at.y + Math.sin(a) * radius }); });
  }
  private rollLoot(m: Monster) {
    const prize = MONSTERS[m.kind].prize;
    if (prize) {
      const best = QUALITY.length - 1, gem = (grade: 0 | 1 | 2) => ({ gem: `${gemKind(rollGem(this.rng))}${grade}` as GemId });
      this.spread(m, 2.1, prize.items.map((q, k) => ({ item: rollItem(`i${++this.made}`, m.level, this.rng, k === 0 && this.rng() < prize.epic ? best : q, this.hero.kind) })));
      this.spread(m, 1.1, [...prize.gems.map(gem), ...(this.rng() < prize.pure ? [gem(2)] : []), { tool: 'plus', count: prize.stones }, ...(this.rng() < 0.5 ? [{ tool: prize.tool }] : []), ...(this.rng() < prize.rise ? [{ tool: 'rise' as const }] : []), { gold: prize.gold }]);
      this.dry = this.gemDry = 0; return;
    }
    if (this.rng() < LOOT.gearChance || this.dry >= LOOT.luckyAfter) { this.dry = 0; this.place(m, { item: rollItem(`i${++this.made}`, m.level, this.rng, 0, this.hero.kind) }); } else this.dry++;
    if (this.rng() < GEM_RULES.dropChance || this.gemDry >= GEM_RULES.luckyAfter) { this.gemDry = 0; this.place(m, { gem: rollGem(this.rng) }); } else this.gemDry++;
    if (this.rng() < TOOL_RULES.dropChance) this.place(m, { tool: rollTool(this.rng) });
    if (this.rng() < LOOT.goldChance) this.place(m, { gold: LOOT.gold + Math.floor(this.rng() * LOOT.goldPerLevel * (m.level + 1)) });
  }
  private stepDrops(dt: number) {
    const h = this.hero; let taken = -1;
    for (const d of this.drops) {
      d.left -= dt; if (!this.alive) continue;
      if (!d.item) { if (gap(d, h) < LOOT.goldReach && lineClear(this.map, h, d, 0)) { h.gold += d.gold; if (d.gem) addGems(h.pouch, d.gem, 1); if (d.tool) addTools(h.tools, d.tool, d.count); d.left = 0; this.events.push({ type: 'took', item: null, gem: d.gem, tool: d.tool, count: d.count, gold: d.gold }); } continue; }
      if (h.pick === d.id && gap(d, h) < LOOT.reach) taken = d.id;
    }
    if (taken >= 0) {
      const d = this.drops.find(v => v.id === taken)!; h.pick = null; h.path = [];
      if (h.bag.length >= LOOT.bagSize) this.events.push({ type: 'full' });
      else { h.bag.push(d.item!); d.left = 0; this.events.push({ type: 'took', item: d.item, gem: null, tool: null, count: 1, gold: 0 }); }
    }
    this.drops = this.drops.filter(d => d.left > 0);
    if (h.pick !== null && (!h.path.length || !this.drops.some(d => d.id === h.pick))) h.pick = null;
  }

  private wake(m: Monster) {
    if (m.mode !== 'idle') return;
    m.mode = 'chase'; m.away = 0; m.rush = false; m.skill = MONSTERS[m.kind].charge ? 0.1 + this.rng() * 1.5 : 1; const { hides, prize } = MONSTERS[m.kind]; if (prize) this.events.push({ type: 'wake', id: m.id }); if (!hides) return;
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
    const h = this.hero, me = this.totals, r = rollDamage(me.attack * multiplier * (h.guard > 0 ? GUARD.attack : 1), me.crit, this.rng);
    if (me.lifeSteal) h.hp = Math.min(me.maxHp, h.hp + Math.min(r.amount, m.hp) * me.lifeSteal);
    m.hp -= r.amount; this.events.push({ type: 'hit', id: m.id, ...r });
    for (const o of this.monsters) if (o.mode === 'idle' && (o === m || (o.pack === m.pack && gap(o, m) < MONSTER_AI.callRadius))) this.wake(o);
    if (m.hp > 0) {
      const slips = MONSTERS[m.kind].slips;
      if (slips && !m.slipped && m.hp < m.maxHp * slips.below) { m.slipped = true; m.slip = slips.time; m.windup = 0; if (h.target === m.id) h.target = null; this.events.push({ type: 'slip', id: m.id }); }
      return;
    }
    m.mode = 'dead'; m.time = 0; m.windup = m.cast = 0; m.charge = null; if (MONSTERS[m.kind].embers) this.embers = this.embers.filter(e => e.from !== m.id); if (h.target === m.id) h.target = null;
    const plain = Math.round(xpFor(m.kind, m.level, h.level) * (m.pack.y > SOUTH ? LOWLAND_XP : 1));
    const xp = me.xpBonus ? Math.floor(plain * (1 + me.xpBonus) + this.rng()) : plain;   // the leftover fraction becomes a chance of 1 more
    this.events.push({ type: 'kill', id: m.id, xp }); this.rollLoot(m); this.countKill(m); this.learn(xp);
  }

  private hurt(m: Monster, power: number) {
    if (this.hero.roll) { this.events.push({ type: 'dodge' }); return; }
    const h = this.hero, amount = rollDamage(monsterStats(m.kind, m.level).damage * power * (1 - this.totals.blocked) * (h.guard > 0 ? GUARD.taken : 1), 0, this.rng).amount;
    h.hp = Math.max(0, h.hp - amount); h.sinceHurt = 0; this.events.push({ type: 'hurt', amount, id: m.id });
    const drain = MONSTERS[m.kind].drain; if (drain) m.hp = Math.min(m.maxHp, m.hp + amount * drain);
    if (h.hp <= 0) { h.deadFor = 0; h.dash = null; h.hop = null; h.guard = 0; h.path = []; h.target = h.pick = null; this.embers = []; this.events.push({ type: 'death' }); }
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
  private stepArrows(dt: number) {
    this.arrows = this.arrows.filter(a => {
      const m = this.monsters[a.target], d = gap(a, m), go = ARROW_SPEED * dt; if (!this.alive || !present(m)) return false;
      if (d <= go + MONSTERS[m.kind].radius * 0.5) { this.strike(m, 1); return false; }
      a.x += (m.x - a.x) / d * go; a.y += (m.y - a.y) / d * go; return true;
    });
  }
  private stepHero(dt: number) {
    const h = this.hero, me = this.totals, fight = FIGHT[h.kind];
    if (!this.alive) {
      if ((h.deadFor += dt) >= HERO.respawn) { Object.assign(h, START, { hp: this.maxHp, deadFor: 0, path: [], target: null, sinceHurt: 99 }); this.events.push({ type: 'respawn' }); }
      return;
    }
    h.attackIn = Math.max(0, h.attackIn - dt); for (const k of Object.keys(h.cool) as SkillId[]) if ((h.cool[k]! -= dt) <= 0) delete h.cool[k];
    h.tonicIn = Math.max(0, h.tonicIn - dt); h.sinceHurt += dt;
    // Out in the wild, health only comes back once nothing is hunting the hero
    if (h.sinceHurt > HERO.regenDelay && (inCamp(h) || !this.monsters.some(m => m.mode === 'chase'))) h.hp = Math.min(this.maxHp, h.hp + this.maxHp * (inCamp(h) ? HERO.regenCamp : HERO.regen) * dt);
    h.guard = Math.max(0, h.guard - dt);
    h.hopIn = Math.max(0, h.hopIn - dt);
    if (h.hop) {
      const go = Math.min(h.hop.left, HOP.speed * dt); if (!this.shift(h, h.hop.ux * go, h.hop.uy * go) || (h.hop.left -= go) <= 0.001) { h.hop = null; const end = h.path[h.path.length - 1]; if (end) h.path = findPath(this.map, h, end); }
      return;
    }
    if (h.dash) { this.stepDash(dt); return; }
    if (h.roll) { const go = Math.min(h.roll.left, ROLL.reach / ROLL.time * dt); if (!this.shift(h, h.roll.ux * go, h.roll.uy * go) || (h.roll.left -= go) <= 0.001) h.roll = null; return; }
    const t = h.target === null ? null : this.monsters[h.target];
    if (!t || !present(t)) {
      h.target = null; this.walk(h, me.move * dt);
      if (!h.path.length && h.pick === null) {                                      // standing still: fight back against whoever is attacking
        const foe = this.monsters.filter(m => m.mode === 'chase' && present(m) && gap(m, h) < Math.max(2.4, fight.range)).sort((a, b) => gap(a, h) - gap(b, h))[0];
        if (foe) h.target = foe.id;
      }
      return;
    }
    const reach = fight.range + MONSTERS[t.kind].radius - 0.36;
    if (gap(h, t) > reach || !lineClear(this.map, h, t, 0)) {
      if (lineClear(this.map, h, t)) { h.path = []; this.go(h, t, me.move * dt); }
      else { const end = h.path[h.path.length - 1]; if (!end || gap(end, t) > 1) h.path = findPath(this.map, h, t); this.walk(h, me.move * dt); }
      return;
    }
    h.path = []; h.aim += dt;
    if (h.attackIn > 0 || h.aim < fight.draw) return;
    h.attackIn = 1 / me.attackSpeed;
    this.events.push({ type: 'swing', at: { x: t.x, y: t.y } });
    if (fight.arrows) { this.arrows.push({ id: this.arrowId++, x: h.x, y: h.y, from: { x: h.x, y: h.y }, target: t.id }); return; }
    const beside = this.monsters.filter(m => m !== t && present(m) && gap(m, t) < HERO.cleaveRadius && gap(m, h) < reach + 0.5);
    this.strike(t, 1); for (const m of beside) this.strike(m, HERO.cleave);
  }

  private stepMonster(m: Monster, dt: number) {
    const k = MONSTERS[m.kind], h = this.hero, d = gap(m, h), pace = (k.hurry && m.rush ? k.hurry.speed : k.speed) * (this.rains.some(r => gap(m, r) < RAIN.radius) ? RAIN.slow : 1); m.time += dt;
    if (m.mode === 'dead') {
      if (m.time > (k.prize?.respawn ?? MONSTER_AI.respawn)) {
        m.home = this.spot(m.pack);
        for (let i = 0; i < 12 && gap(m.home, h) < 2.5; i++) m.home = this.spot(m.pack);   // not on top of the hero
        Object.assign(m, m.home, { hp: m.maxHp, mode: 'idle', path: [], goal: null, time: 0, cooldown: 0, skill: 1, cast: 0, charge: null, hidden: !!k.hides, slip: 0, slipped: false, away: 0, rush: false, stun: 0 }); }
      return;
    }
    m.cooldown = Math.max(0, m.cooldown - dt);
    if (m.stun > 0) { m.stun = Math.max(0, m.stun - dt); if (m.slip <= 0) return; }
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
    if (k.hurry && !m.rush && (m.away = d < k.range ? 0 : m.away + dt) > k.hurry.after) { m.rush = true; this.events.push({ type: 'hurry', id: m.id }); }
    if (this.special(m, d, dt)) return;
    if (m.windup > 0) {
      if ((m.windup -= dt) <= 0) {
        m.windup = 0; m.cooldown = k.cooldown * (0.85 + this.rng() * 0.3);
        if (d < k.range + 0.45 + (m.rush && k.hurry ? k.hurry.leap : 0)) this.hurt(m, 1);
        m.rush = false; m.away = 0;
      }
      return;
    }
    const clear = lineClear(this.map, m, h, 0.1);
    if (d < k.range && clear) { if (m.rush && k.hurry) m.windup = k.hurry.windup; else if (!m.cooldown) m.windup = k.windup; return; }
    if (clear) { m.path = []; this.go(m, h, pace * dt); }
    else { if ((m.replan -= dt) <= 0) { m.replan = 0.6; m.path = findPath(this.map, m, h); } this.walk(m, pace * dt); }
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
