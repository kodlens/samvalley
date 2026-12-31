import { expect } from 'vitest';
import type { ClassId } from '../src/shared/classes';
import { MONSTERS, type MonsterKind } from '../src/shared/data';
import { BASES, type Base, type BaseId, type Slot } from '../src/shared/items';
import { SOUTH, lineClear, type Point } from '../src/shared/map';
import { World, inCamp, present } from '../src/shared/world';
import { seeded } from './play';

/** `stand` fights where it is, `kite` only ever stops to shoot and runs from everything else. */
export type Style = 'stand' | 'kite';
export interface Fight { won: boolean; lost: number; time: number; hurt: number }
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/** One hero of the monsters' own level, in the gear of that level, against one whole pack. No tonics. A `kite` stops to shoot while the nearest monster is more than `nerve` tiles away. `lost` is health lost, compared with full health. */
export function duel(kind: MonsterKind, style: Style, seed: number, who: ClassId = 'archer', skills = false, nerve = 1.4, hops = true): Fight {
  const w = new World(seeded(seed)), h = w.hero; if (who === 'archer') w.switchTo('archer');
  const packs = [...new Set(w.monsters.filter(m => m.kind === kind && m.pack.y < SOUTH).map(m => m.pack))], pack = packs[seed % packs.length], foes = w.monsters.filter(m => m.pack === pack), level = pack.level; h.level = level;
  for (const m of w.monsters) if (m.pack !== pack) { m.mode = 'dead'; m.time = -1e9; }
  for (let p = 0; p < (level - 1) * 3; p++) h.stats[p % 3 === 2 ? 'vitality' : who === 'archer' ? 'agility' : 'strength']++;
  for (const slot of ['weapon', 'armor', 'ring', 'boots'] as Slot[]) { const base = (Object.keys(BASES) as BaseId[]).filter(k => { const b: Base = BASES[k]; return b.slot === slot && (b.for ?? who) === who && b.level <= level; }).sort((a, b) => BASES[b].level - BASES[a].level)[0]; h.gear[slot] = { id: slot, base, quality: 1, roll: 1, sockets: 0, gems: [] }; }
  const home = { x: pack.x + 0.5, y: pack.y + 0.5 }; let spot: Point = home; for (let k = 0; k < 64; k++) { const a = k * 0.7 + seed, p = { x: home.x + Math.cos(a) * 6, y: home.y + Math.sin(a) * 6 }; if (lineClear(w.map, home, p) && !inCamp(p)) { spot = p; break; } }
  Object.assign(h, spot, { hp: w.maxHp }); let lost = 0, hurt = 0, t = 0; w.events = []; w.attack(foes[0].id);
  for (; t < 120 * 60 && w.alive && foes.some(m => m.mode !== 'dead'); t++) {
    const live = foes.filter(present), near = live.filter(m => m.mode === 'chase').sort((a, b) => far(a, h) - far(b, h)); if (h.hp <= 0) break;
    if (skills && near.length) { if (far(near[0], h) < 1.6 || near.some(m => m.rush && m.windup > 0 && m.windup < 0.25)) w.use('roll'); w.use('rain'); w.use('triple'); w.use('power'); w.use('spin'); }
    if (style === 'stand' || !near.length) { if (h.target === null && !h.path.length) { const m = near[0] ?? live.sort((a, b) => far(a, h) - far(b, h))[0]; if (m) w.attack(m.id); } }
    else {
      const shot = near.find(m => far(m, h) < 5 && lineClear(w.map, h, m, 0)), safe = far(near[0], h) > nerve && !near.some(m => m.charge) && !w.embers.some(e => far(e, h) < e.radius + 0.2);
      if (shot && safe && h.attackIn <= 0) { if (h.target === null) w.attack(shot.id); }
      else if (t % 6 === 0) {
        let best: Point | null = null, most = -1e9;
        for (let k = 0; k < 32; k++) {
          const a = k / 32 * Math.PI * 2, at = (s: number) => ({ x: h.x + Math.cos(a) * s, y: h.y + Math.sin(a) * s }); let run = 0; while (run < 4 && lineClear(w.map, h, at(run + 0.5)) && !inCamp(at(run + 0.5))) run += 0.5; if (run < 1) continue; const p = at(run);
          let v = run * 0.25 - Math.max(0, far(p, home) - 8) * 2; for (const m of near) { let gap = 9; for (let s = 0.5; s <= run; s += 0.5) gap = Math.min(gap, far(at(s), m) - Math.max(0, s / w.totals.move * MONSTERS[m.kind].speed)); v += Math.min(gap, 3) * (gap < 1.4 ? 3 : 1) / near.length; if (gap < 1.4) v -= 3; } if (w.embers.some(e => far(e, at(Math.min(run, 2))) < e.radius + 0.2)) v -= 6;
          for (const m of near) if (m.charge) { const side = Math.abs((p.x - m.x) * m.charge.uy - (p.y - m.y) * m.charge.ux); if (side < 1.2) v -= 5; }
          if (v > most) { most = v; best = p; }
        }
        if (best) { w.moveTo(best); if (hops && far(near[0], h) < 2.2) w.hop(best); }
      }
    }
    w.step(1 / 60); for (const e of w.events) if (e.type === 'hurt') { lost += e.amount; hurt++; } w.events = [];
  }
  return { won: w.alive && foes.every(m => m.mode === 'dead'), lost: lost / w.maxHp, time: t / 60, hurt };
}
/** The average of many fights. */
export function duels(kind: MonsterKind, style: Style, who: ClassId = 'archer', skills = false, nerve = 1.4, n = 12, hops = true) {
  const all = Array.from({ length: n }, (_, k) => duel(kind, style, k + 1, who, skills, nerve, hops)), mean = (f: (v: Fight) => number) => all.reduce((s, v) => s + f(v), 0) / n;
  return { won: mean(v => +v.won), lost: mean(v => v.lost), time: mean(v => v.time), hurt: mean(v => v.hurt) };
}
/** Running and shooting, without skills, must cost a fair part of what standing still costs. `nerve` is tried from bold to careful. */
export function notFree(kind: MonsterKind) {
  const cost = (r: { won: number; lost: number }) => r.won < 0.8 ? 1 : r.lost, stand = cost(duels(kind, 'stand')), runs = [0.6, 1.4, 2.3].map(nerve => cost(duels(kind, 'kite', 'archer', false, nerve)));
  console.log(`${kind}: standing costs ${(stand * 100).toFixed(0)}%, running ${runs.map(v => (v * 100).toFixed(0) + '%').join(', ')}`); for (const v of runs) expect(v).toBeGreaterThan(stand * 0.4);
}
