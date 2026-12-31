import { expect } from 'vitest';
import type { ClassId } from '../src/shared/classes';
import { LEVEL_CAP, type Stat } from '../src/shared/data';
import { GEM_IDS } from '../src/shared/gems';
import { LOOT, PLUS, QUALITY, SLOTS, baseOf, plusOf, type Item } from '../src/shared/items';
import { COUNTER, ELDER } from '../src/shared/map';
import { counts, isHunt, pureGems } from '../src/shared/quests';
import type { Save } from '../src/shared/save';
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
/** Goes to Lolo Andoy whenever he has something, and takes it. True while the robot is busy with that. */
function elder(w: World): boolean {
  const h = w.hero, s = w.quest.state; if (s !== 'new' && s !== 'ready') return false;
  const foe = w.monsters.filter(m => m.mode === 'chase' && m.slip <= 0 && Math.hypot(m.x - h.x, m.y - h.y) < 4).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0]; if (foe) { if (h.target === null) w.attack(foe.id); return true; }   // fight only what attacks on the way
  if (w.atElder) { if (s === 'new') w.acceptQuest(); else if (w.claimQuest() === 'bag full') return false; return true; }
  if (!h.path.length || h.target !== null) w.moveTo({ x: ELDER.x + 1.2, y: ELDER.y + 0.4 }); return true;
}
/** A simple robot player that goes from level 1 to the cap, shopping in town when it runs low. Each seed has its own test file, so they run at the same time. */
export function playThrough(seed: number, build: Build = 'even', kind: ClassId = 'knight', quests = true) {
  const w = new World(seeded(seed)); if (kind !== 'knight') expect(w.switchTo(kind)).toBe(true); const h = w.hero, times: string[] = [], done: string[] = [], found = QUALITY.map(() => 0);
  let gems = 0, combined = 0, fitted = 0; let deaths = 0, kills = 0, t = 0, resting = false, drunk = 0, shopping = false, bought = 0, trips = 0, forged = 0, cut = 0, plused = 0, raised = 0;
  const order: Stat[] = ['strength', 'vitality', 'agility'];
  const note = () => { for (const e of w.events) { if (e.type === 'death') deaths++; if (e.type === 'reward') done.push(`${e.quest.id} L${h.level} ${(t / 3600).toFixed(1)}m`); if (e.type === 'level') times.push(`L${e.level} ${(t / 3600).toFixed(1)}m`); } w.events = []; };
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
      if (quests && !shopping && elder(w)) { w.step(1 / 60); note(); continue; }
      if (shopping) { if (!h.path.length && !w.monsters.some(m => m.mode === 'chase' && Math.hypot(m.x - h.x, m.y - h.y) < 3)) w.moveTo(COUNTER); w.step(1 / 60); w.events = w.events.filter(e => e.type === 'death'); deaths += w.events.length; w.events = []; continue; }
      const loot = w.drops.find(d => d.item && Math.hypot(d.x - h.x, d.y - h.y) < 6);
      if (loot && h.bag.length < LOOT.bagSize && h.pick === null && !w.monsters.some(m => m.mode === 'chase')) w.pickUp(loot.id);
      else if (!resting && h.target === null && h.pick === null) {
        const goal = w.quest.quest.goal, wanted = quests && w.quest.state === 'active' ? w.monsters.filter(m => m.mode !== 'dead' && counts(goal, m.pack) && m.level <= h.level + 1) : [];
        const m = (wanted.length ? wanted : w.monsters.filter(m => m.mode !== 'dead' && m.level <= h.level && m.level >= h.level - 1)).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
        if (m) w.attack(m.id);
      }
    }
    w.step(1 / 60);
    for (const e of w.events) { if (e.type === 'death') deaths++; if (e.type === 'kill') kills++; if (e.type === 'took' && e.item) found[e.item.quality]++; if (e.type === 'took' && e.gem) gems++; if (e.type === 'level') times.push(`L${e.level} ${(t / 3600).toFixed(1)}m`); }
    w.events = [];
  }
  console.log(`${kind} ${build} ${seed}: ${times.join(', ')} | kills ${kills}, deaths ${deaths}, gear by quality ${found}, gold ${h.gold}, gems ${gems}, combined ${combined}, fitted ${fitted}, tonics ${drunk}, trips ${trips}, bought ${bought}, forged ${forged}, cut ${cut}, raised ${raised}, plus ${plused} (${Object.values(h.gear).map(plusOf)}), tools left ${JSON.stringify(h.tools)}`);
  if (quests) console.log(`${kind} ${build} ${seed} quests: ${done.join(', ')}`);
  expect(h.level).toBe(LEVEL_CAP);
  const story = quests ? w.toSave() : null, gear = SLOTS.map(s => h.gear[s] ? `${QUALITY[h.gear[s]!.quality].name} t${baseOf(h.gear[s]!).tier}` : '-').join(', '), power = Math.round(w.totals.attack);
  console.log(`${kind} ${build} ${seed} at the cap: attack ${power}, health ${w.maxHp}, ${gear}`);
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
  return story;
}
/** From the level cap to the end of the story: beats the kapre when he is there, and gathers and combines gems. Returns the minutes it took. */
export function finishStory(save: Save, seed: number) {
  const w = new World(seeded(seed), save), h = w.hero, kind = h.kind, at: Record<string, string> = {}, had = pureGems(h.pouch); let t = 0, deaths = 0, bosses = 0, resting = false;
  for (; t < 3600 * 120 && !isHunt(h.quest); t++) {
    if (w.alive && t % 6 === 0) {
      const foes = w.monsters.filter(m => m.mode === 'chase'), boss = w.monsters.find(m => m.kind === 'kapre')!;
      if (h.hp < w.maxHp * 0.4) w.drink(); if (w.atShop) { while (w.buyTonic()); for (const i of [...h.bag]) w.sell(i.id); }
      for (const i of [...h.bag]) if (worth(i) > worth(h.gear[baseOf(i).slot])) w.equip(i.id);
      for (const g of GEM_IDS) while (w.combine(g));
      if (kind === 'archer') skills(w); else { if (foes.length > 1) w.use('spin'); knightSkills(w); }
      if (h.hp < w.maxHp * 0.35 && !foes.length) resting = true; if (h.hp > w.maxHp * 0.95 || h.sinceHurt < 1) resting = false;
      const e = w.embers.find(v => Math.hypot(v.x - h.x, v.y - h.y) < v.radius + 0.1), loot = w.drops.find(d => Math.hypot(d.x - h.x, d.y - h.y) < 8 && (d.item ? h.bag.length < LOOT.bagSize : true));
      if (e) { const a = Math.atan2(h.y - e.y, h.x - e.x); w.moveTo({ x: h.x + Math.cos(a) * 2, y: h.y + Math.sin(a) * 2 }); }
      else if (elder(w)) { /* busy */ }
      else if (!foes.length && (h.tonics < 2 || h.bag.length >= LOOT.bagSize) && h.gold > 100) { if (!h.path.length) w.moveTo(COUNTER); }
      else if (loot && !foes.length) { if (loot.item) { if (h.pick === null) w.pickUp(loot.id); } else if (!h.path.length) w.moveTo(loot); }
      else if (!resting && h.target === null && h.pick === null && !h.path.length) { const m = boss.mode !== 'dead' && h.hp > w.maxHp * 0.9 ? boss : w.monsters.filter(m => m.mode !== 'dead' && m !== boss && m.level > 9).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0]; if (m) w.attack(m.id); }
    }
    w.step(1 / 60);
    for (const e of w.events) { if (e.type === 'death') deaths++; if (e.type === 'kill' && w.monsters[e.id].kind === 'kapre') bosses++; if (e.type === 'reward') at[e.quest.id] = (t / 3600).toFixed(1); } w.events = [];
  }
  const before = Math.round(w.totals.attack); for (const i of [...h.bag]) if (worth(i) > worth(h.gear[baseOf(i).slot])) w.equip(i.id);
  console.log(`${kind} ${seed} story after the cap: ${isHunt(h.quest) ? 'done' : 'NOT done'} in ${(t / 3600).toFixed(1)} min, rewards at ${JSON.stringify(at)}, kapre ${bosses}, deaths ${deaths}, pure gems ${had} -> ${pureGems(h.pouch)}, attack ${before} -> ${Math.round(w.totals.attack)}`);
  expect(isHunt(h.quest)).toBe(true); return t / 3600;
}
