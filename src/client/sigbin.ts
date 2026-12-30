import type Phaser from 'phaser';
import type { MonsterKind } from '../shared/data';
import { INK, line, oval, poly, sheet, type Ctx } from './paint';

/** Picture size of each monster, how large it is drawn, how tall it stands, and the size of the ring at its feet. */
export const FOE: Record<MonsterKind, { w: number; h: number; foot: number; big: number; top: number; ring: number }> = {
  boar: { w: 110, h: 80, foot: 64, big: 0.82, top: 42, ring: 0.58 }, alpha: { w: 110, h: 80, foot: 64, big: 1.6, top: 82, ring: 0.95 }, sigbin: { w: 190, h: 120, foot: 104, big: 1, top: 60, ring: 0.66 },
  tiyanak: { w: 110, h: 90, foot: 78, big: 0.85, top: 62, ring: 0.5 }, tikbalang: { w: 200, h: 180, foot: 166, big: 1, top: 150, ring: 0.8 }, kapre: { w: 260, h: 260, foot: 238, big: 1.1, top: 248, ring: 1.7 },
};
const FUR = '#4d4a55', DARK = '#322f3b', LIT = '#73707d', SKIN = '#a08a92', EYE = '#ffb03a';
const curve = (c: Ctx, col: string, w: number, p: number[]) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); c.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); c.stroke(); };
const headAt = (pose: number) => pose === 6 ? [23, -13] : pose === 7 ? [31, -15] : [27, -16];

/**
 * The sigbin of Visayan folklore, in SamValley's own design. It walks backwards with its head
 * hanging between its hind legs, so its rump leads the way (to the right here).
 * pose: walk 0-5, winding up 6, lashing its tail 7
 */
function sigbin(c: Ctx, pose: number) {
  const a = pose / 6 * Math.PI * 2, walk = pose < 6, up = pose === 6, lash = pose === 7, bounce = walk ? -Math.abs(Math.sin(a)) * 2.5 : up ? 4 : 0, push = lash ? 5 : up ? -4 : 0;
  const leg = (x: number, hip: number, phase: number, hind: boolean, col: string) => {
    const foot = x + (walk ? Math.sin(a + phase) * 8 : hind ? 3 : -3), lift = walk ? Math.max(0, Math.cos(a + phase)) * 5 : 0, knee = [x + (hind ? -7 : 4) + push * 0.5, hip * 0.5 + bounce];
    const p = [x + push, hip + bounce, knee[0], knee[1], foot, -3 - lift]; line(c, INK, hind ? 10 : 8, p); line(c, col, hind ? 7.5 : 5.5, p); line(c, INK, 5, [foot - 2, -1 - lift, foot + 4, -1 - lift]);
  };
  leg(24, -42, 3.1, true, DARK); leg(-24, -26, 0, false, DARK);
  c.save(); c.translate(push, bounce);
  // Tail: long as a whip
  const tail = up ? [22, -50, 46, -96, -14, -106, -34, -76] : lash ? [22, -50, 34, -78, 52, -56, 70, -26] : [22, -50, 38, -88, 4, -98 + Math.sin(a) * 3, -20, -82 + Math.sin(a) * 5];
  curve(c, INK, 7.5, tail); curve(c, FUR, 5, tail); curve(c, LIT, 1.5, tail);
  const [tx, ty] = tail.slice(6), out = lash ? 1 : -1; poly(c, INK, [tx - out * 5, ty - 6, tx + out * 15, ty + 5, tx - out * 4, ty + 6]); poly(c, SKIN, [tx - out * 3, ty - 3.4, tx + out * 11, ty + 4, tx - out * 2, ty + 3.6]);
  // Neck, running back under the belly
  const [hx, hy] = headAt(pose); curve(c, INK, 13, [-20, -26, -8, -10, 8, -10, hx - 5, hy]); curve(c, DARK, 10, [-20, -26, -8, -10, 8, -10, hx - 5, hy]);
  // Body, high at the rump and low at the shoulders
  const body = (col: string, g: number) => { c.fillStyle = col; c.beginPath(); c.moveTo(-34 - g, -30); c.bezierCurveTo(-28, -46 - g, 0, -52 - g, 16, -58 - g); c.bezierCurveTo(34 + g, -58 - g, 36 + g, -38, 25, -30 + g); c.bezierCurveTo(6, -24 + g, -20, -14 + g, -34 - g, -30); c.fill(); };
  body(INK, 1.6); body(FUR, 0); c.save(); c.beginPath(); c.rect(-40, -34, 90, 30); c.clip(); body(DARK, 0); c.restore(); curve(c, LIT, 5, [-24, -39, -10, -46, 4, -49, 17, -53]);
  for (let k = 0; k < 9; k++) { const x = -28 + k * 5.6, y = -40 - k * 2.1; poly(c, k % 2 ? DARK : INK, [x - 3, y + 3, x - 7, y - 7 - (k % 3) * 3, x + 4, y + 2]); }
  for (const x of [-14, -7, 0]) curve(c, DARK, 1.8, [x, -42 - x * 0.1, x - 3, -36, x - 3, -32, x, -28]);
  c.restore();
  // Head: wide ears, burning eyes and too many teeth
  c.save(); c.translate(hx + push, hy + bounce);
  for (const m of [-1, 1]) { const flap = up ? 9 : lash ? -3 : Math.sin(a) * 2, p = [m * 6 - 1, -6, m * 25 - 2, -17 - flap, m * 27 - 2, -2 - flap * 0.4, m * 9 - 1, 4]; line(c, INK, 3.4, [...p, p[0], p[1]]); poly(c, m < 0 ? DARK : FUR, p); poly(c, SKIN, [m * 10 - 1, -5, m * 22 - 2, -12 - flap * 0.8, m * 22 - 2, -4 - flap * 0.4, m * 11 - 1, 1]); }
  oval(c, INK, 0, 0, 13, 11.5); oval(c, FUR, 0, 0, 11.3, 9.8); oval(c, LIT, -2, -5, 6.5, 3); oval(c, DARK, 3, 5, 8.6, 5.4);
  const jaw = lash || up ? 4 : 1.6; poly(c, INK, [-6, 3, 12, 2, 11, 4 + jaw, 2, 6.5 + jaw, -5, 4 + jaw]); for (let k = 0; k < 5; k++) poly(c, '#fff3d6', [-4 + k * 3.2, 2.8, -1.6 + k * 3.2, 2.7, -2.8 + k * 3.2, 6]);
  eyes(c); c.restore();
  leg(12, -42, 0, true, FUR); leg(-30, -26, 3.1, false, FUR);
}
function eyes(c: Ctx) { for (const x of [-4, 6]) { oval(c, EYE, x, -2.6, 3, 2.5); oval(c, '#fff3c4', x + 0.6, -2.8, 1.2, 1.7); } }

export function paintSigbin(s: Phaser.Scene) {
  const f = FOE.sigbin, make = (key: string, paint: (c: Ctx) => void) => sheet(s, key, f.w, f.h, c => { c.translate(f.w / 2, f.foot); paint(c); });
  for (let p = 0; p < 8; p++) make(`sigbin-${p}`, c => sigbin(c, p));
  make('sigbin-eyes', c => { const [x, y] = headAt(0); c.translate(x, y); c.shadowColor = EYE; c.shadowBlur = 14; eyes(c); eyes(c); });
}
