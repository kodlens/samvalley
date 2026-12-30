import type Phaser from 'phaser';
import { INK, line, oval, poly, sheet, type Ctx } from './paint';

/**
 * The hero: a knight of the valley, in SamValley's own design. Faces right; the client flips the picture to face left.
 * The sword is a separate picture, so it can change with your gear and carry effects.
 */
export const HERO_BOX = { w: 130, h: 130, foot: 114 };
/** What the hero wears: -1 is a padded coat, then chainmail, plate, and ever finer full plate for tiers 0 to 5. */
export type ArmorLook = -1 | 0 | 1 | 2 | 3 | 4 | 5;
export interface Grip { x: number; y: number; angle: number }

export const STILL = 10;
/** Where the sword hand is, and which way the blade points, at the four moments of a swing. */
const SWING = { front: [[-15, -76, -2.5], [9, -78, -1.1], [24, -50, 0.15], [17, -32, 1]], back: [[6, -78, -2.2], [17, -74, -0.9], [27, -50, 0], [21, -34, 0.85]] };
const REST = { front: [-19, -40, -1.95], back: [18, -40, -1.05] };
const LUNGE = [-3, 2, 7, 7];

const bob = (pose: number) => pose < 6 ? -Math.abs(Math.cos(pose / 6 * Math.PI * 2)) * 2 : 0;
const lunge = (pose: number) => pose >= 6 && pose < 10 ? LUNGE[pose - 6] : 0;
export function grip(pose: number, back: boolean): Grip {
  const side = back ? 'back' : 'front', k = pose >= 6 && pose < 10 ? SWING[side][pose - 6] : REST[side], sway = pose < 6 ? Math.sin(pose / 6 * Math.PI * 2) * 2 : 0;
  return { x: k[0] + lunge(pose) + sway, y: k[1] + bob(pose), angle: k[2] };
}
/** The same thing, but smooth: `u` runs from 0 to 1 over the whole swing. Used for blade trails. */
export function swingAt(u: number, back: boolean): Grip {
  const v = Math.max(0, Math.min(1, u)) * 3, i = Math.min(2, Math.floor(v)), f = v - i, a = grip(6 + i, back), b = grip(7 + i, back);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, angle: a.angle + (b.angle - a.angle) * f };
}

const SKIN = '#c98f66', SHADE = '#9c6643', STEEL = '#aeb8bf', DARK = '#707c87', SHINE = '#e6ecee', GOLD = '#f0b93a', RED = '#b92f38', DEEP = '#7d1f2e', CREAM = '#f7e8c9', CLOTH = '#5f5148', MAIL = '#87919a';
/** Metal colors for each armor: plain iron, chain, bright steel, mist-touched plate, dark pine, spirit silver, and ember black. */
const METAL = { [-1]: ['#8f8a82', '#625d58', '#bdb7ad'], 0: [STEEL, DARK, SHINE], 1: ['#c3ccd1', '#7c8993', '#f3f7f7'], 2: ['#7f93a6', '#4c5d72', '#c8f0e8'], 3: ['#557263', '#2f4339', '#b5e2bd'], 4: ['#d3cbea', '#8a7bb3', '#ffffff'], 5: ['#574a59', '#2d2432', '#ffb87a'] } as const;
/** Cape, plume, trim and glow of each armor. */
const RED_SET = { cloth: RED, deep: DEEP, trim: GOLD, glow: '#8fe3d2' };
const theme = (a: ArmorLook) => a === 3 ? { cloth: '#2f7a50', deep: '#1c4a33', trim: '#d8c27a', glow: '#ffe066' } : a === 4 ? { cloth: '#6350ad', deep: '#3d3178', trim: '#f0f3fa', glow: '#c3b2ff' } : a === 5 ? { cloth: '#d4501c', deep: '#862811', trim: GOLD, glow: '#ff9a2e' } : RED_SET;
const limb = (c: Ctx, w: number, a: number[], b: number[], d: number[], main: string, shade: string) => { line(c, INK, w + 2.5, [...a, ...b, ...d]); line(c, shade, w, [...a, ...b, ...d]); line(c, main, w * 0.7, [a[0] - 0.9, a[1], b[0] - 0.9, b[1], d[0] - 0.9, d[1]]); };
/** Bends an arm of two equal parts so that it reaches from shoulder to hand. */
function elbow(s: number[], h: number[], dir: number) { const dx = h[0] - s[0], dy = h[1] - s[1], d = Math.hypot(dx, dy) || 1, k = Math.sqrt(Math.max(0, 15 * 15 - d * d / 4)) * dir; return [s[0] + dx / 2 - dy / d * k, s[1] + dy / 2 + dx / d * k]; }
const outline = (c: Ctx, w: number, p: number[]) => { c.strokeStyle = INK; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.stroke(); };
/** The valley's emblem: a five-pointed lantern star. */
const emblem = (c: Ctx, x: number, y: number, r: number, col: string) => { const p: number[] = []; for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? r * 0.45 : r; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } poly(c, col, p); };

function shield(c: Ctx, x: number, y: number, back: boolean, armor: ArmorLook) {
  const { cloth, deep, trim } = theme(armor);
  c.save(); c.translate(x, y); c.rotate(back ? -0.08 : 0.08);
  c.beginPath(); c.moveTo(-11, -17); c.quadraticCurveTo(0, -21, 11, -17); c.lineTo(11, 0); c.quadraticCurveTo(9, 14, 0, 22); c.quadraticCurveTo(-9, 14, -11, 0); c.closePath();
  c.strokeStyle = INK; c.lineWidth = 6; c.lineJoin = 'round'; c.stroke(); c.strokeStyle = back ? DARK : SHINE; c.lineWidth = 3; c.stroke(); c.fillStyle = back ? '#5f4030' : cloth; c.fill();
  c.clip();
  if (back) { for (const v of [-9, 3]) line(c, '#3f2a20', 3, [-12, v, 12, v]); line(c, '#b98a5d', 3.4, [0, -9, 0, 3]); }
  else { poly(c, deep, [0, -22, 13, -22, 13, 24, 0, 24]); poly(c, CREAM, [-12, 8, 0, -1, 12, 8, 12, 13, 0, 4, -12, 13]); emblem(c, 0, -8, 7, trim); }
  c.restore();
}

function cape(c: Ctx, back: boolean, flow: number, armor: ArmorLook) {
  const { cloth, deep, trim } = theme(armor);
  const p = back ? [-13, -65, 13, -65, 16 - flow * 0.3, -40, 15 - flow, -13, 6 - flow, -9, -3 - flow, -13, -11 - flow, -9, -18 - flow, -14, -16 - flow * 0.3, -40] : [-13, -65, 6, -65, 4, -38, -4 - flow, -11, -13 - flow, -8, -22 - flow * 1.4, -13, -19 - flow, -38];
  outline(c, 3, p); poly(c, cloth, p);
  if (back) { poly(c, deep, [5, -65, 13, -65, 16 - flow * 0.3, -40, 15 - flow, -13, 6 - flow, -9, 6 - flow * 0.4, -38]); for (const x of [-9, -2]) line(c, deep, 1.8, [x * 0.8, -58, x - flow, -16]); emblem(c, -1 - flow * 0.2, -44, 8, trim); }
  else { poly(c, deep, [-6, -64, 6, -65, 4, -38, -4 - flow, -11, -9 - flow, -10]); line(c, deep, 1.8, [-13, -58, -17 - flow, -14]); }
}

function helmet(c: Ctx, x: number, back: boolean, armor: ArmorLook, flow: number) {
  const [main, dark, shine] = METAL[armor], { cloth, deep, trim, glow } = theme(armor), shut = armor > 0, y = -78;
  if (armor >= 2 && armor !== 4) { const p = [x - 1, y - 11, x - 6, y - 21, x - 15, y - 22 + flow * 0.5, x - 23 + flow, y - 13 + flow, x - 16 + flow * 0.5, y - 14, x - 9, y - 8]; outline(c, 2.6, p); poly(c, cloth, p); line(c, deep, 1.6, [x - 3, y - 13, x - 9, y - 17, x - 17 + flow * 0.6, y - 16]); }
  oval(c, INK, x, y, 11.4, 12.6);
  if (!back && !shut) { oval(c, SKIN, x + 1.4, y + 1.6, 8.6, 9.2); poly(c, SHADE, [x - 7, y + 3, x - 2, y + 7, x + 6, y + 6, x + 3, y + 11, x - 4, y + 10]); line(c, INK, 1.9, [x - 0.8, y - 0.4, x + 2.8, y + 0.6]); line(c, INK, 1.9, [x + 5.4, y + 0.6, x + 8, y - 0.2]); oval(c, INK, x + 1.4, y + 2.5, 1.2, 1.2); oval(c, INK, x + 6.6, y + 2.5, 1.1, 1.2); line(c, INK, 1.4, [x + 2.6, y + 7.4, x + 6.4, y + 7.2]); }
  if (back || shut) { oval(c, main, x, y, 9.8, 11); c.save(); c.beginPath(); c.ellipse(x, y, 9.8, 11, 0, 0, 7); c.clip(); poly(c, dark, [x + 3, y - 12, x + 12, y - 12, x + 12, y + 12, x - 1, y + 12]); oval(c, shine, x - 5, y - 5, 2.4, 4); c.restore(); }
  else { c.fillStyle = main; c.beginPath(); c.moveTo(x - 9.8, y + 1); c.quadraticCurveTo(x - 9, y - 11, x, y - 11.4); c.quadraticCurveTo(x + 9, y - 11, x + 9.8, y - 2); c.lineTo(x - 3, y - 2); c.lineTo(x - 4, y + 8); c.lineTo(x - 9, y + 6); c.closePath(); c.fill(); poly(c, dark, [x + 3, y - 10.8, x + 8, y - 8, x + 9.8, y - 2, x + 4, y - 2]); line(c, shine, 2, [x - 6, y - 6, x - 2, y - 9]); line(c, INK, 1.2, [x - 9, y - 2, x + 9.6, y - 2]); poly(c, main, [x + 3.2, y - 3, x + 5.6, y - 3, x + 5.4, y + 3.4, x + 3.8, y + 3.4]); if (armor === 0) poly(c, MAIL, [x - 9.5, y + 4, x - 3.6, y + 5, x - 2, y + 11.5, x + 5, y + 12.6, x + 2, y + 15.6, x - 10, y + 14.6]); }
  if (!back && shut) { poly(c, INK, [x - 2, y - 2.6, x + 10, y - 1.8, x + 10, y + 1, x - 2, y + 0.6]); if (armor >= 2) { oval(c, glow, x + 2, y - 0.8, 1.5, 1); oval(c, glow, x + 7, y - 0.4, 1.3, 1); } line(c, INK, 1.2, [x + 4, y + 1, x + 4.6, y + 10]); for (const [a, b] of [[1, 5], [1, 7.6], [7, 5], [6.8, 7.6]]) oval(c, INK, x + a, y + b, 0.8); }
  if (armor > 0) line(c, armor >= 2 ? trim : shine, 2, [x - 1, y - 11.5, x - 1, y - 4]);
  const sides = back ? [[-1, 9], [1, 9]] : [[-1, 8], [1, 9]];
  if (armor === 2 || armor === 5) for (const [m, k] of sides) { const p = [x + m * k, y - 4, x + m * (k + 6), y - 9, x + m * (k + 5), y - 17, x + m * (k + 1.4), y - 11, x + m * (k - 1), y - 8]; outline(c, 2, p); poly(c, armor === 5 ? '#3a2f40' : '#fff3d6', p); if (armor === 5) line(c, glow, 1.8, [x + m * (k + 5.2), y - 10, x + m * (k + 4.8), y - 15]); }
  if (armor === 3) for (const [m, k] of sides) { const p = [x + m * (k - 1), y - 6, x + m * (k + 9), y - 16, x + m * (k + 6), y - 8, x + m * (k + 9), y - 5, x + m * (k + 4), y - 1, x + m * (k - 1), y + 2]; outline(c, 2, p); poly(c, m < 0 ? shine : main, p); line(c, dark, 1.2, [x + m * k, y - 3, x + m * (k + 6), y - 11]); }
  if (armor === 4) for (const [col, w] of [[INK, 4.4], ['#efe6ff', 2.2]] as const) for (const [m, k] of sides) { line(c, col, w, [x + m * (k - 1), y - 7, x + m * (k + 5), y - 13, x + m * (k + 4), y - 22]); line(c, col, w, [x + m * (k + 5), y - 13, x + m * (k + 11), y - 17]); line(c, col, w, [x + m * (k + 4.4), y - 18, x + m * (k + 9), y - 23]); }
  if (armor === 5) { const p = [x - 9, y - 6, x - 10, y - 15, x - 5, y - 11, x, y - 20, x + 5, y - 11, x + 9, y - 15, x + 9, y - 6]; outline(c, 2, p); poly(c, trim, p); oval(c, glow, x, y - 11, 2, 2.4); }
}

/** pose: walking 0-5, swinging 6-9, standing 10 */
function knight(c: Ctx, pose: number, back: boolean, armor: ArmorLook) {
  const walk = pose < 6, a = pose / 6 * Math.PI * 2, up = bob(pose), go = lunge(pose), g = grip(pose, back), flow = walk ? 5 + Math.sin(a * 2) * 2 : go * 1.1, [main, dark, shine] = METAL[armor], plate = armor > 0, { trim, glow } = theme(armor);
  c.save(); c.translate(go, up); if (!back) cape(c, false, flow, armor); c.restore();
  const stance: [number, number, number][] = walk ? [[-3, Math.sin(a) * 13, Math.max(0, Math.cos(a)) * 6], [4, -Math.sin(a) * 13, Math.max(0, -Math.cos(a)) * 6]] : [[-4, -12, 0], [5, 12 + Math.max(0, go) * 1.2, 0]];
  for (const [hip, foot, lift] of back ? [...stance].reverse() : stance) {
    const h = [hip + go * 0.6, -35 + up], f = [foot, -4 - lift], k = [(h[0] + f[0]) / 2 + 4, -19 + up - lift * 0.6];
    limb(c, 9.5, h, k, f, plate ? main : armor === 0 ? MAIL : CLOTH, plate ? dark : armor === 0 ? '#626b74' : '#41362f');
    const boot = [f[0] - 4.6, f[1] - 7, f[0] + 4, f[1] - 7, f[0] + 5, f[1] - 1, f[0] + 9.5, f[1] + 1.4, f[0] + 9.5, f[1] + 4, f[0] - 5, f[1] + 4]; outline(c, 2.6, boot); poly(c, armor < 0 ? '#6b4630' : main, boot); poly(c, armor < 0 ? '#4b2f20' : dark, [f[0] + 1, f[1] - 7, f[0] + 4, f[1] - 7, f[0] + 5, f[1] - 1, f[0] + 9.5, f[1] + 1.4, f[0] + 9.5, f[1] + 4, f[0] + 1, f[1] + 4]);
    if (armor >= 0) { oval(c, INK, k[0], k[1], 5.8); oval(c, main, k[0] - 0.3, k[1] - 0.3, 4.4); oval(c, shine, k[0] - 1.4, k[1] - 1.6, 1.5); }
  }
  c.save(); c.translate(go, up);
  const near = back ? [12, -60] : [-12, -60], far = back ? [-12, -60] : [11, -60], hold = back ? [-19, -45] : [19, -45], sleeve = armor < 0 ? CLOTH : armor === 0 ? MAIL : main, under = armor < 0 ? '#41362f' : armor === 0 ? '#626b74' : dark;
  limb(c, 7, far, elbow(far, hold, back ? 1 : -1), hold, sleeve, under); shield(c, hold[0], hold[1] + 1, back, armor);

  // Body: padded coat, chainmail, or plate, under a tabard
  const chest = [-14, -64, -5, -67, 5, -67, 14, -64, 12, -50, 10, -36, 12, -27, -12, -27, -10, -36, -12, -50];
  outline(c, 3, chest); poly(c, plate ? main : armor === 0 ? MAIL : '#8a7461', chest); poly(c, plate ? dark : armor === 0 ? '#626b74' : '#65523f', [5, -67, 14, -64, 12, -50, 10, -36, 12, -27, 4, -27, 5, -50]);
  if (armor < 0) for (const x of [-8, -3, 2, 7]) line(c, '#4f4032', 1.3, [x * 1.1, -62, x * 0.9, -29]);
  if (armor === 0) for (let v = -62; v < -28; v += 4) for (let u = -10; u <= 10; u += 4) oval(c, u > 3 ? '#4d565f' : '#a9b3ba', u + (v / 4 % 2 ? 2 : 0), v, 1);
  if (plate) { line(c, shine, 2.4, [-10, -61, -8, -51]); line(c, dark, 1.6, [-11, -46, 0, -43, 11, -46]); for (const y of [-34, -30]) line(c, dark, 1.4, [-11, y, 11, y]); }
  if (armor > -1 && armor < 2 && !back) { const cloth = [-6, -63, 6, -63, 6, -37, 7 + flow * 0.4, -17, -6 + flow * 0.4, -17, -6, -37]; poly(c, INK, [-7.2, -64, 7.2, -64, 7.2, -37, 8.4 + flow * 0.4, -15.8, -7.4 + flow * 0.4, -15.8, -7.2, -37]); poly(c, RED, cloth); poly(c, DEEP, [2, -63, 6, -63, 6, -37, 7 + flow * 0.4, -17, 2 + flow * 0.4, -17]); emblem(c, 0, -51, 5.4, GOLD); }
  if (armor >= 2) { if (!back) emblem(c, 0, -54, 6, glow); if (armor === 5 && !back) for (const m of [-1, 1]) line(c, glow, 1.6, [m * 8, -52, m * 5, -47, m * 8, -42]); for (const x of [-9, -3, 3, 9]) { const p = [x - 3.4, -35, x + 3.4, -35, x + 3, -23, x, -19.6, x - 3, -23]; outline(c, 2, p); poly(c, x > 0 ? dark : main, p); } line(c, trim, 1.6, [-9, -62, 0, -59.6, 9, -62]); }
  line(c, INK, 6.4, [-10, -37, 10, -37]); line(c, '#6b4630', 4, [-10, -37, 10, -37]); if (!back) { poly(c, GOLD, [-2.6, -39.8, 2.6, -39.8, 2.6, -34.2, -2.6, -34.2]); oval(c, INK, 0, -37, 1); }
  if (back) cape(c, true, flow, armor); else { oval(c, INK, -11.5, -62, 3.4); oval(c, trim, -11.5, -62, 2.2); }
  line(c, armor < 0 ? RED : armor === 0 ? MAIL : dark, 7, [-4, -67, 5, -67]); helmet(c, back ? 1 : 3, back, armor, flow * 0.5);

  // Sword arm, always nearest to us
  const hand = [g.x - go, g.y - up], mid = elbow(near, hand, pose === 6 && !back ? -1 : 1); limb(c, 8, near, mid, hand, sleeve, under);
  const pad = armor < 0 ? 5.6 : armor === 0 ? 6.6 : armor < 3 ? 8 : 9; if (armor >= 4) { const m = back ? 1 : -1, p = [near[0] - 5, near[1] - 5, near[0] + m * 9, near[1] - 17, near[0] + 5, near[1] - 4]; outline(c, 2.2, p); poly(c, armor === 5 ? glow : shine, p); } oval(c, INK, near[0], near[1] - 0.6, pad + 1.6, pad); oval(c, armor < 0 ? '#8a7461' : main, near[0] - 0.4, near[1] - 1.2, pad, pad - 1.4); if (armor >= 0) { line(c, shine, 1.8, [near[0] - pad * 0.6, near[1] - 2.6, near[0] - 0.5, near[1] - pad * 0.7]); if (armor >= 2) line(c, trim, 1.6, [near[0] - pad * 0.8, near[1] + 1.6, near[0] + pad * 0.7, near[1] + 1.8]); }
  oval(c, INK, hand[0], hand[1], 5.6); oval(c, armor < 0 ? '#6b4630' : main, hand[0], hand[1], 4.3); oval(c, armor < 0 ? '#8f6446' : shine, hand[0] - 1.2, hand[1] - 1.4, 1.4);
  c.restore();
}

/** The picture for this armor, side and pose. Each armor is painted the first time it is needed. */
export function heroKey(s: Phaser.Scene, armor: ArmorLook, back: boolean, pose: number) {
  const name = (b: boolean, p: number) => `hero${armor}-${b ? 'b' : 'f'}-${p}`;
  if (!s.textures.exists(name(back, pose))) for (const b of [false, true]) for (let p = 0; p <= STILL; p++) sheet(s, name(b, p), HERO_BOX.w, HERO_BOX.h, c => { c.translate(HERO_BOX.w / 2, HERO_BOX.foot); knight(c, p, b, armor); });
  return name(back, pose);
}

/* ---------- Swords, pointing right, held at (0, 0) ---------- */
export const SWORD_BOX = { w: 98, h: 44, x: 20, y: 22 };
/** -1 is the worn sword you start with, 0 to 5 are the weapon tiers. `reach` is how long the blade is. */
export const SWORDS = {
  [-1]: { reach: 29, blade: [5, -2.8, 24, -2.4, 29, 0, 24, 2.4, 5, 2.8], cut: [5, 0, 29, 0, 24, 2.4, 5, 2.8], metal: '#b9b2a2', shade: '#8a8375' },
  0: { reach: 37, blade: [5, -3.2, 31, -2.6, 37, 0, 31, 2.6, 5, 3.2], cut: [5, 0, 37, 0, 31, 2.6, 5, 3.2], metal: '#dfe4e4', shade: '#98a3a8' },
  1: { reach: 47, blade: [5, -3.6, 40, -2.8, 47, 0, 40, 2.8, 5, 3.6], cut: [5, 0, 47, 0, 40, 2.8, 5, 3.6], metal: '#f1f5f5', shade: '#9fadb4' },
  2: { reach: 53, blade: [5, -4, 12, -4, 16, -7, 19, -4, 43, -4.4, 53, 0, 43, 4.4, 19, 4, 16, 7, 12, 4, 5, 4], cut: [5, 0, 53, 0, 43, 4.4, 19, 4, 16, 7, 12, 4, 5, 4], metal: '#c9f3e8', shade: '#62aea4' },
  3: { reach: 56, blade: [5, -3.6, 14, -4.4, 30, -5.6, 46, -6.4, 56, -2, 47, 2.4, 36, 3.4, 33, 6.4, 29, 3.8, 23, 6.6, 20, 3.8, 5, 3.6], cut: [5, 0, 30, -0.6, 56, -2, 47, 2.4, 36, 3.4, 33, 6.4, 29, 3.8, 23, 6.6, 20, 3.8, 5, 3.6], metal: '#a9cfb4', shade: '#4d7a62' },
  4: { reach: 60, blade: [5, -3.4, 18, -3, 26, -6.4, 40, -6, 60, 0, 40, 6, 26, 6.4, 18, 3, 5, 3.4], cut: [5, 0, 60, 0, 40, 6, 26, 6.4, 18, 3, 5, 3.4], metal: '#f3edff', shade: '#a493d6' },
  5: { reach: 66, blade: [5, -5, 12, -5, 15, -9, 21, -5.4, 34, -5.8, 38, -8.6, 43, -5.8, 54, -5.4, 66, 0, 54, 5.4, 43, 5.8, 38, 8.6, 34, 5.8, 21, 5.4, 15, 9, 12, 5, 5, 5], cut: [5, 0, 66, 0, 54, 5.4, 43, 5.8, 38, 8.6, 34, 5.8, 21, 5.4, 15, 9, 12, 5, 5, 5], metal: '#6b5a68', shade: '#3b2f3e' },
} as const;
export type SwordLook = keyof typeof SWORDS;
function sword(c: Ctx, look: SwordLook) {
  const s = SWORDS[look], b = [...s.blade], wide = [5, 6, 8, 9, 9, 10, 11][look + 1], trim = look < 0 ? '#7d766b' : look > 2 ? theme(look as ArmorLook).trim : GOLD, core = ['#7f8d95', '#2f6f6a', '#24523d', '#7a62c8', '#ff8a2f'][look - 1], jewel = [RED, '#8fe3d2', '#ffe066', '#c3b2ff', '#ff9a2e'][look - 1];
  outline(c, 2.8, b); poly(c, s.metal, b); poly(c, s.shade, [...s.cut]);
  if (look > 0) line(c, core, look === 5 ? 3 : 1.6, [8, 0, s.reach * (look === 5 ? 0.8 : 0.68), 0]); if (look === 5) line(c, '#ffe08a', 1.1, [9, 0, s.reach * 0.74, 0]);
  if (look < 0) for (const [x, y] of [[13, -1], [20, 1]]) oval(c, '#8d5f40', x, y, 1.4, 0.9);
  line(c, INK, 6, [-11, 0, 3, 0]); line(c, look > 1 ? '#3b3560' : '#5a3426', 3.8, [-11, 0, 3, 0]); for (const x of [-8, -4, 0]) line(c, look < 0 ? '#3f2a20' : '#c9a468', 1.2, [x, -1.6, x + 1.4, 1.6]);
  line(c, INK, 5.6, [4, -wide, 4, wide]); line(c, trim, 3.4, [4, -wide, 4, wide]); if (look > 1) for (const m of [-1, 1]) line(c, trim, 3, [4, m * wide, 8, m * (wide + 1.4)]);
  oval(c, INK, -13.4, 0, 4.2); oval(c, trim, -13.4, 0, 2.9); if (look > 0) oval(c, jewel, -13.4, 0, 1.4);
}
export function paintSwords(s: Phaser.Scene) {
  for (const look of Object.keys(SWORDS).map(Number) as SwordLook[]) {
    sheet(s, `sword${look}`, SWORD_BOX.w, SWORD_BOX.h, c => { c.translate(SWORD_BOX.x, SWORD_BOX.y); sword(c, look); });
    // A soft white copy of the blade's outline, tinted later to make it glow
    sheet(s, `glow${look}`, SWORD_BOX.w, SWORD_BOX.h, c => { c.translate(SWORD_BOX.x, SWORD_BOX.y); c.shadowColor = '#fff'; for (const blur of [22, 12]) { c.shadowBlur = blur; poly(c, '#fff', [...SWORDS[look].blade]); } });
  }
}
