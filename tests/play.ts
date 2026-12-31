import { expect } from 'vitest';
import type { ClassId } from '../src/shared/classes';
import { LEVEL_CAP, type Stat } from '../src/shared/data';
import { GEM_IDS } from '../src/shared/gems';
import { LOOT, PLUS, QUALITY, baseOf, plusOf, type Item } from '../src/shared/items';
import { COUNTER } from '../src/shared/map';
import { buyPrice, stock } from '../src/shared/shop';
import { World } from '../src/shared/world';

export const seeded = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** How a robot spends its stat points: evenly, or all on one thing. */
export type Build = 'even' | Stat;
const worth = (q?: Item) => q ? QUALITY[q.quality].power * q.roll * (1 + baseOf(q).tier) * (1 + PLUS.each * plusOf(q)) : 0;
/** The archer uses each skill as soon as she can in a fight, and rolls away when something is on top of her. */
function skills(w: World) { const h = w.hero, foes = w.monsters.filter(m => m.mode === 'chase'); if (!foes.length) return; if (h.hp < w.maxHp * 0.6 && foes.some(m => Math.hypot(m.x - h.x, m.y - h.y) < 1.4)) w.use('roll'); if (foes.length > 1 || foes[0].hp > w.totals.attack * 3) { w.use('rain'); w.use('triple'); } w.use('power'); }
/** The knight stuns what is about to hit him, rushes at what is far, and guards against groups and bosses. */
function knightSkills(w: World) { const h = w.hero, foes = w.monsters.filter(m => m.mode === 'chase'), near = foes.filter(m => Math.hypot(m.x - h.x, m.y - h.y) < 2.2); if (near.some(m => m.windup > 0)) w.use('bash'); if (!near.length && foes.some(m => Math.hypot(m.x - h.x, m.y - h.y) < 6)) w.use('dash'); if (near.length > 2 || near.some(m => m.maxHp > 2000)) w.use('guard'); }
/** A simple robot player that goes from level 1 to the cap, shopping in town when it runs low. Each seed has its own test file, so they run at the same time. */
export function playThrough(seed: number, build: Build = 'even', kind: ClassId = 'knight') {
  const w = new World(seeded(seed)); if (kind !== 'knight') expect(w.switchTo(kind)).toBe(true); const h = w.hero, times: string[] = [], found = QUALITY.map(() => 0);
  let gems = 0, combined = 0, fitted = 0; let deaths = 0, kills = 0, t = 0, resting = false, drunk = 0, shopping = false, bought = 0, trips = 0, forged = 0, cut = 0, plused = 0, raised = 0;
  const order: Stat[] = ['strength', 'vitality', 'agility'];
  for (; t < 60 * 3600 && h.level < LEVEL_CAP; t++) {
    if (w.alive && t % 6 === 0) {
      if (h.hp < w.maxHp * 0.4 && w.drink()) drunk++;
      if (w.atShop) {
        while (w.buyTonic()); for (const i of [...h.bag]) w.sell(i.id); shopping = false;
        for (const i of stock(h.level, h.kind).filter(i => i.quality === 1).sort((a, b) => worth(h.gear[baseOf(a).slot]) - worth(h.gear[baseOf(b).slot]))) if (worth(i) > worth(h.gear[baseOf(i).slot]) && h.gold > buyPrice(i) + 60 && w.buyGear(i.id)) { w.equip(h.bag[h.bag.length - 1].id); for (const o of [...h.bag]) w.sell(o.id); bought++; }
      }
      if (!shopping && !w.monsters.some(m => m.mode === 'chase') && (h.bag.length > 18 || (h.tonics < 1 && h.gold >= 120))) { shopping = true; trips++; }
      if (h.points) w.spend(build === 'even' ? order[h.points % 3] : build);
      if (w.monsters.filter(m => m.mode === 'chase' && Math.hypot(m.x - h.x, m.y - h.y) < 2).length > 1) w.use('spin');
      if (kind === 'knight') knightSkills(w);
      if (kind === 'archer') skills(w);
      if (h.hp < w.maxHp * 0.35 && !w.monsters.some(m => m.mode === 'chase')) resting = true;
      if (h.hp > w.maxHp * 0.9 || h.sinceHurt < 1) resting = false;
      for (const i of [...h.bag]) { if (worth(i) > worth(h.gear[baseOf(i).slot])) w.equip(i.id); }
      for (const g of GEM_IDS) while (w.combine(g)) combined++;
      for (const i of Object.values(h.gear)) for (const g of [...GEM_IDS].reverse()) if (w.socket(i.id, g)) fitted++;
      for (const i of Object.values(h.gear)) { if (w.forge(i.id)) forged++; if (w.chisel(i.id)) cut++; if (w.strengthen(i.id)) plused++; if (w.raise(i.id)) raised++; }
      if (shopping) { if (!h.path.length && !w.monsters.some(m => m.mode === 'chase' && Math.hypot(m.x - h.x, m.y - h.y) < 3)) w.moveTo(COUNTER); w.step(1 / 60); w.events = w.events.filter(e => e.type === 'death'); deaths += w.events.length; w.events = []; continue; }
      const loot = w.drops.find(d => d.item && Math.hypot(d.x - h.x, d.y - h.y) < 6);
      if (loot && h.bag.length < LOOT.bagSize && h.pick === null && !w.monsters.some(m => m.mode === 'chase')) w.pickUp(loot.id);
      else if (!resting && h.target === null && h.pick === null) {
        const m = w.monsters.filter(m => m.mode !== 'dead' && m.level <= h.level && m.level >= h.level - 1).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
        if (m) w.attack(m.id);
      }
    }
    w.step(1 / 60);
    for (const e of w.events) { if (e.type === 'death') deaths++; if (e.type === 'kill') kills++; if (e.type === 'took' && e.item) found[e.item.quality]++; if (e.type === 'took' && e.gem) gems++; if (e.type === 'level') times.push(`L${e.level} ${(t / 3600).toFixed(1)}m`); }
    w.events = [];
  }
  console.log(`${kind} ${build} ${seed}: ${times.join(', ')} | kills ${kills}, deaths ${deaths}, gear by quality ${found}, gold ${h.gold}, gems ${gems}, combined ${combined}, fitted ${fitted}, tonics ${drunk}, trips ${trips}, bought ${bought}, forged ${forged}, cut ${cut}, raised ${raised}, plus ${plused} (${Object.values(h.gear).map(plusOf)}), tools left ${JSON.stringify(h.tools)}`);
  expect(h.level).toBe(LEVEL_CAP);
  // Then the kapre: this robot steps out of the ember circles, and nothing more
  const boss = w.monsters.find(m => m.kind === 'kapre')!; let tries = 0, spent = 0; const from = h.tonics;
  for (let i = 0; i < 60 * 900 && boss.mode !== 'dead'; i++) {
    if (w.alive && i % 6 === 0) {
      if (h.hp < w.maxHp * 0.4) w.drink(); if (w.atShop) while (w.buyTonic());
      if (kind === 'archer' && boss.mode === 'chase') skills(w); if (kind === 'knight' && boss.mode === 'chase') { w.use('spin'); knightSkills(w); }
      const e = w.embers.find(v => Math.hypot(v.x - h.x, v.y - h.y) < v.radius + 0.1);
      if (e) { const a = Math.atan2(h.y - e.y, h.x - e.x); w.moveTo({ x: h.x + Math.cos(a) * 2, y: h.y + Math.sin(a) * 2 }); }
      else if (h.target === null && !h.path.length && (boss.mode === 'chase' || h.hp > w.maxHp * 0.95)) w.attack(boss.id);
    }
    w.step(1 / 60); if (boss.mode === 'chase') spent += 1 / 60;
    for (const v of w.events) if (v.type === 'death') { tries++; spent = 0; } w.events = [];
  }
  console.log(`${kind} ${build} ${seed} kapre: ${boss.mode === 'dead' ? 'beaten' : 'NOT beaten'} after ${tries} deaths, last fight ${spent.toFixed(0)} s, tonics ${from} -> ${h.tonics}, health ${Math.round(h.hp)}/${w.maxHp}`);
  expect(boss.mode).toBe('dead');
}
