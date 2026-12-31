import type Phaser from 'phaser';
import type { GemKind } from '../shared/gems';
import { BOW_BOX, bowAt } from './archer';
import { SWORDS, SWORD_BOX, swingAt, type Grip } from './hero';
import type { Look } from './look';
import { oval, poly, sheet } from './paint';

export const LEVELS = ['Full', 'Low', 'Off'] as const;
export type EffectLevel = (typeof LEVELS)[number];
/** Colors for each gem: main, light, and the texture of its particles. */
const FX: Record<GemKind, { main: number; light: number; shapes: string[] }> = {
  fire: { main: 0xff7a2f, light: 0xffd873, shapes: ['fxFlame', 'fxDot'] }, lightning: { main: 0x9b7bff, light: 0xefe8ff, shapes: ['fxDot'] },
  earth: { main: 0x6fae4a, light: 0xc9e08a, shapes: ['fxLeaf', 'fxStone'] }, blood: { main: 0xd92f4c, light: 0xff9aa8, shapes: ['fxPuff', 'fxDot'] }, star: { main: 0xffcf3d, light: 0xfff6c2, shapes: ['fxStar'] },
};
/** Glow of each item class. Only Epic swords burn on their own, without any gem. */
const EPIC = 4, GLOW = [0, 0, 0x8fccff, 0xc99aff, 0xff8a2f], LIMIT = 170;

interface Bit { i: Phaser.GameObjects.Image; vx: number; vy: number; lift: number; spin: number; life: number; age: number; size: number; alpha: number; home: boolean }
export interface Held { x: number; y: number; grip: Grip; flip: boolean; back: boolean; tilt: number; depth: number; swing: number; /** How far a bow is drawn. */ draw: 0 | 1 | 2; alive: boolean }

/** Draws the sword or bow and everything that shines on it. */
export class SwordFx {
  level: EffectLevel = 'Full';
  private blade: Phaser.GameObjects.Image; private glow: Phaser.GameObjects.Image; private ink: Phaser.GameObjects.Graphics; private ring: Phaser.GameObjects.Image; private glint: Phaser.GameObjects.Image;
  private bits: Bit[] = []; private spare: Phaser.GameObjects.Image[] = []; private owed: Record<string, number> = {}; private bolt: number[][] = []; private boltIn = 0; private at = { x: 0, y: 0 };

  constructor(private s: Phaser.Scene) {
    sheet(s, 'fxDot', 12, 12, c => { c.globalAlpha = 0.35; oval(c, '#fff', 6, 6, 5.5); c.globalAlpha = 1; oval(c, '#fff', 6, 6, 3); });
    sheet(s, 'fxFlame', 14, 20, c => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(8, 1); c.quadraticCurveTo(15, 12, 7, 19); c.quadraticCurveTo(-1, 13, 5, 8); c.quadraticCurveTo(8, 6, 8, 1); c.fill(); });
    sheet(s, 'fxLeaf', 16, 10, c => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(1, 5); c.quadraticCurveTo(8, -3, 15, 5); c.quadraticCurveTo(8, 12, 1, 5); c.fill(); });
    sheet(s, 'fxStone', 12, 12, c => poly(c, '#fff', [2, 8, 3, 3, 8, 1, 11, 6, 8, 11]));
    sheet(s, 'fxPuff', 32, 32, c => { const g = c.createRadialGradient(16, 16, 1, 16, 16, 15); g.addColorStop(0, '#ffffffdd'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
    sheet(s, 'fxStar', 18, 18, c => { const p: number[] = []; for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 3.4 : 8.4; p.push(9 + Math.cos(a) * r, 9 + Math.sin(a) * r); } poly(c, '#fff', p); });
    sheet(s, 'fxGlint', 24, 24, c => poly(c, '#fff', [12, 0, 13.6, 10.4, 24, 12, 13.6, 13.6, 12, 24, 10.4, 13.6, 0, 12, 10.4, 10.4]));
    sheet(s, 'fxAura', 120, 60, c => { c.scale(1, 0.5); const g = c.createRadialGradient(60, 60, 26, 60, 60, 58); g.addColorStop(0, '#ffffff00'); g.addColorStop(0.55, '#ffffffcc'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, 120, 120); });
    this.ring = s.add.image(0, 0, 'fxAura').setDepth(-3.5).setVisible(false); this.glow = s.add.image(0, 0, 'glow-1').setVisible(false);
    this.blade = s.add.image(0, 0, 'sword-1'); this.ink = s.add.graphics(); this.glint = s.add.image(0, 0, 'fxGlint').setVisible(false);
  }
  private get share() { return this.level === 'Full' ? 1 : this.level === 'Low' ? 0.35 : 0; }

  private bit(shape: string, x: number, y: number, o: Partial<Omit<Bit, 'i' | 'age'>> & { tint: number; depth: number }) {
    if (this.bits.length >= LIMIT) return;
    const i = (this.spare.pop() ?? this.s.add.image(0, 0, shape)).setTexture(shape).setPosition(x, y).setTint(o.tint).setDepth(o.depth).setVisible(true).setAngle(shape === 'fxFlame' ? 0 : Math.random() * 360);
    this.bits.push({ i, vx: o.vx ?? 0, vy: o.vy ?? 0, lift: o.lift ?? 0, spin: o.spin ?? 0, life: o.life ?? 0.6, age: 0, size: o.size ?? 0.4, alpha: o.alpha ?? 1, home: o.home ?? false }); this.step(this.bits[this.bits.length - 1], 0);
  }
  private step(b: Bit, dt: number) {
    b.age += dt; const q = Math.min(1, b.age / b.life);
    if (b.home) { b.vx += (this.at.x - b.i.x) * dt * 26; b.vy += (this.at.y - b.i.y) * dt * 26; b.vx *= 0.93; b.vy *= 0.93; }
    b.vy += b.lift * dt; b.i.x += b.vx * dt; b.i.y += b.vy * dt; b.i.angle += b.spin * dt; b.i.setAlpha(b.alpha * (1 - q * q)).setScale(b.size * (1 - q * 0.45));
  }

  /** One particle of a gem's element, starting at a point. `force` throws it outward. */
  private element(kind: GemKind, x: number, y: number, grade: number, depth: number, force = 0) {
    const f = FX[kind], a = Math.random() * Math.PI * 2, r = force * (0.4 + Math.random() * 0.6), vx = Math.cos(a) * r, vy = Math.sin(a) * r * 0.75, big = 1 + grade * 0.22, shape = f.shapes[Math.random() < 0.7 ? 0 : f.shapes.length - 1], tint = Math.random() < 0.4 ? f.light : f.main;
    if (kind === 'fire') this.bit(shape, x, y, { tint, depth, vx: vx + (Math.random() - 0.5) * 8, vy: vy - 16, lift: -45, life: 0.35 + Math.random() * 0.3, size: 0.3 * big });
    if (kind === 'lightning') this.bit(shape, x, y, { tint, depth, vx: vx * 1.4 + (Math.random() - 0.5) * 50, vy: vy * 1.4 + (Math.random() - 0.5) * 50, life: 0.16 + Math.random() * 0.12, size: 0.26 * big });
    if (kind === 'earth') this.bit(shape, x, y, { tint: shape === 'fxStone' ? 0x9b8a72 : tint, depth, vx: vx + (Math.random() - 0.5) * 16, vy: vy - 14, lift: force ? 210 : 34, spin: (Math.random() - 0.5) * 400, life: 0.6 + Math.random() * 0.4, size: 0.3 * big });
    if (kind === 'blood') this.bit(shape, x, y, { tint, depth, vx, vy: vy + (force ? 0 : 4), lift: force ? 0 : 14, life: 0.55 + Math.random() * 0.35, size: 0.3 * big, alpha: 0.75, home: force > 0 });
    if (kind === 'star') this.bit(shape, x, y, { tint, depth, vx: vx + (Math.random() - 0.5) * 10, vy: vy - 7, spin: 120, life: 0.5 + Math.random() * 0.5, size: 0.24 * big });
  }

  /** A burst where a hit lands. */
  hit(look: Look, x: number, y: number) {
    if (look.quality === EPIC) for (let k = 0; k < Math.round(7 * this.share); k++) this.element('fire', x, y, 1, 891, 90);
    for (const g of look.gems) for (let k = 0; k < Math.round((4 + g.grade * 4) * this.share); k++) this.element(g.kind, x, y, g.grade, 891, 75 + g.grade * 30);
  }

  /** What an arrow leaves behind it: a spark of each gem in the bow, and fire if it is Epic. */
  arrow(look: Look, x: number, y: number, depth: number, dt: number) {
    if (look.quality === EPIC && Math.random() < 70 * this.share * dt) this.element('fire', x, y, 1.5, depth);
    for (const g of look.gems) if (Math.random() < (30 + g.grade * 25) * this.share * dt) this.element(g.kind, x, y, g.grade, depth);
  }

  update(dt: number, look: Look, h: Held) {
    const m = h.flip ? -1 : 1, turn = (x: number, y: number) => { const c = Math.cos(h.tilt), s = Math.sin(h.tilt); return { x: h.x + x * c - y * s, y: h.y + x * s + y * c }; };
    /** A point on the blade: `d` along it, `w` across it. */
    const point = (g: Grip, d: number, w = 0) => { const c = Math.cos(g.angle), s = Math.sin(g.angle); return turn(m * (g.x + c * d - s * w), g.y + s * d + c * w); };
    const reach = SWORDS[look.sword].reach, hand = point(h.grip, 0), angle = m * h.grip.angle + h.tilt, ox = look.bow ? BOW_BOX.x / BOW_BOX.w : SWORD_BOX.x / SWORD_BOX.w, t = this.s.time.now / 1000, on = this.share > 0 && h.alive;
    /** A place on the weapon: `u` from 0 to 1 along the blade or from end to end of the bow, `w` a little to the side. */
    const along = (u: number, w = 0) => { if (!look.bow) return point(h.grip, 7 + u * (reach - 7), w); const b = bowAt(look.sword, u * 2 - 1); return point(h.grip, b.x + w, b.y); };
    this.at = turn(0, -48);
    this.blade.setTexture(look.bow ? `bow${look.sword}-${h.draw}` : `sword${look.sword}`).setPosition(hand.x, hand.y).setOrigin(h.flip ? 1 - ox : ox, 0.5).setFlipX(h.flip).setRotation(angle).setScale(0.5).setDepth(h.depth + 0.002).setAlpha(h.alive ? 1 : 0.75);

    const lead = look.gems[0], tint = lead ? FX[lead.kind].main : GLOW[look.quality], strength = Math.max(lead ? 0.3 + lead.grade * 0.2 : 0, [0, 0, 0.3, 0.5, 0.8][look.quality]) * (0.85 + Math.sin(t * 3) * 0.15);
    this.glow.setVisible(on && strength > 0); if (this.glow.visible) this.glow.setTexture(`${look.bow ? 'bowglow' : 'glow'}${look.sword}`).setPosition(hand.x, hand.y).setOrigin(h.flip ? 1 - ox : ox, 0.5).setFlipX(h.flip).setRotation(angle).setScale(0.5).setTint(tint).setAlpha(strength).setDepth(h.depth + 0.001);
    this.ink.clear().setDepth(h.depth + 0.003);
    const wait = (t % 2.6) / 0.45; this.glint.setVisible(on && look.quality > 0 && wait < 1); if (this.glint.visible) { const p = along(wait * 0.94, look.bow ? 0 : -1); this.glint.setPosition(p.x, p.y).setScale(Math.sin(wait * Math.PI) * 0.42).setAngle(wait * 90).setTint(look.quality === EPIC ? 0xffe7a0 : 0xffffff).setDepth(h.depth + 0.004); }
    this.ring.setVisible(on && !!look.aura);

    if (on) {
      const every = (key: string, rate: number, make: () => void) => { let n = Math.min(4, (this.owed[key] ?? 0) + rate * this.share * dt); while (n >= 1) { make(); n--; } this.owed[key] = n; };
      const some = () => along(Math.random(), (Math.random() - 0.5) * 5);
      for (const g of look.gems) every(g.kind, [6, 13, 24][g.grade] * (g.kind === 'lightning' ? 0.5 : g.kind === 'star' ? 0.55 : 1), () => { const p = some(); this.element(g.kind, p.x, p.y, g.grade, h.depth + 0.004); });
      if (look.quality === EPIC) every('epic', 20, () => { const p = some(); this.element('fire', p.x, p.y, 1.5, h.depth + 0.004); });
      const zap = look.gems.find(g => g.kind === 'lightning');
      if (zap) {
        if ((this.boltIn -= dt) <= 0) { this.boltIn = 0.07; this.bolt = Array.from({ length: zap.grade + 1 }, () => { const from = Math.random() * 0.45, to = from + 0.3 + Math.random() * 0.25; return Array.from({ length: 6 }, (_, k) => [from + (to - from) * k / 5, k % 5 ? (Math.random() - 0.5) * 11 : 0]).flat(); }); }
        for (const [w, col, al] of [[2.6, FX.lightning.main, 0.7], [1, FX.lightning.light, 1]] as const) for (const b of this.bolt) { this.ink.lineStyle(w, col, al).beginPath(); for (let k = 0; k < b.length; k += 2) { const p = along(b[k], b[k + 1]); if (k) this.ink.lineTo(p.x, p.y); else this.ink.moveTo(p.x, p.y); } this.ink.strokePath(); }
      }
      // Trail behind a swing: plain steel is faint, a Pure gem leaves its color
      if (!look.bow && h.swing > 0 && h.swing < 1) {
        const f = look.trail ? FX[look.trail] : null, n = 9, from = Math.max(0, h.swing - 0.45);
        for (let k = 0; k < n; k++) {
          const a = swingAt(from + (h.swing - from) * k / n, h.back), b = swingAt(from + (h.swing - from) * (k + 1) / n, h.back), inner = f ? 0.35 : 0.7, p = [point(a, reach), point(b, reach), point(b, reach * inner), point(a, reach * inner)];
          this.ink.fillStyle(f ? f.main : 0xffffff, (k + 1) / n * (f ? 0.6 : 0.3)).fillPoints(p as Phaser.Math.Vector2[], true); if (f) this.ink.lineStyle(2, f.light, (k + 1) / n).lineBetween(p[0].x, p[0].y, p[1].x, p[1].y);
        }
      }
      if (look.aura) {
        const f = FX[look.aura], kind = look.aura; this.ring.setPosition(h.x, h.y).setTint(f.main).setAlpha(0.75 + Math.sin(t * 2.4) * 0.15).setScale(0.42 + Math.sin(t * 2.4) * 0.012);
        every('aura', 20, () => { const a = Math.random() * Math.PI * 2, y = Math.sin(a); this.element(kind, h.x + Math.cos(a) * 24, h.y + y * 12, 1, h.depth + (y > 0 ? 0.005 : -0.005)); });
      }
    }
    for (const b of this.bits) this.step(b, dt);
    this.bits = this.bits.filter(b => { if (b.age < b.life) return true; b.i.setVisible(false); this.spare.push(b.i); return false; });
  }
}
