import type Phaser from 'phaser';
import { ARMOR_LOOKS, GOLD, METAL, SHADE, SKIN, STILL, bob, emblem, limb, outline, type ArmorLook, type Grip } from './body';
import { INK, line, oval, poly, sheet, type Ctx } from './paint';

/**
 * The archer: a hooded hunter of the valley, in SamValley's own design. Faces right, like the knight.
 * Her bow is a separate picture, so it can change with her gear and carry effects.
 */
/** Cloak and tunic for each armor: cloth, its shadow, its light, and the trim. */
const CLOTHES: Record<ArmorLook, [string, string, string, string]> = {
  [-1]: ['#5f7f52', '#3f5838', '#86a873', '#c9a468'], 0: ['#3f7a55', '#27513a', '#6fb087', '#e8cf9a'], 1: ['#2f7f86', '#1d545c', '#6cc0c4', GOLD], 2: ['#3a6fa0', '#24486e', '#8fe3d2', '#8fe3d2'],
  3: ['#2f6b3f', '#1b4228', '#7fc08a', '#ffe066'], 4: ['#6350ad', '#3d3178', '#a79be6', '#f0f3fa'], 5: ['#d4501c', '#862811', '#ffb04a', GOLD],
};
const LEATHER = '#7a5238', HIDE = '#543624', HAIR = '#3b2219', LOCK = '#5c3828';

/** Poses 6 to 9 are one shot: half drawn, fully drawn, let go, and lowering the bow. */
export const DRAW = [0, 17, 32];
export const drawOf = (pose: number): 0 | 1 | 2 => pose === 6 ? 1 : pose === 7 ? 2 : 0;
/** Where the bow hand is, and how far the bow is tipped over. */
export function bowGrip(pose: number, back: boolean): Grip {
  if (pose >= 6 && pose < 10) return pose === 9 ? { x: 25, y: -53, angle: 0.12 } : { x: 28, y: -57, angle: 0 };
  const sway = pose < 6 ? Math.sin(pose / 6 * Math.PI * 2) * 2 : 0;
  return { x: (back ? 18 : 19) + sway, y: -44 + bob(pose), angle: 0.42 };
}
/** The other hand and its elbow, for the same four moments. */
const PULL = [[11, -57, -3, -50], [-4, -57, -20, -56], [-9, -58, -22, -61], [-7, -47, -18, -49]];

function quiver(c: Ctx, x: number, y: number, turn: number, trim: string) {
  c.save(); c.translate(x, y); c.rotate(turn);
  for (const [u, col] of [[-3, '#f7e8c9'], [0.5, '#d94436'], [4, '#f7e8c9']] as const) { line(c, INK, 3.4, [u, -10, u, -19]); line(c, '#c9a468', 1.4, [u, -10, u, -19]); poly(c, INK, [u - 3.2, -15, u, -23, u + 3.2, -15, u, -13]); poly(c, col, [u - 2, -15.6, u, -21, u + 2, -15.6, u, -14.4]); }
  const p = [-6, -12, 6, -12, 4.6, 14, -4.6, 14]; outline(c, 2.6, p); poly(c, LEATHER, p); poly(c, HIDE, [1, -12, 6, -12, 4.6, 14, 1, 14]); line(c, trim, 2, [-5.4, -9, 5.4, -9]); line(c, trim, 1.6, [-4.4, 10, 4.4, 10]); c.restore();
}
function cloak(c: Ctx, back: boolean, f: number, [cloth, deep, , trim]: string[]) {
  const p = back ? [-12, -66, 12, -66, 14 - f * 0.3, -44, 13 - f, -25, 6 - f, -20, -1 - f, -24, -8 - f, -19, -15 - f, -25, -14 - f * 0.3, -44] : [-11, -66, 5, -66, 2, -44, -4 - f, -25, -11 - f, -21, -20 - f * 1.3, -27, -15 - f * 0.6, -46];
  outline(c, 3, p); poly(c, cloth, p);
  if (back) { poly(c, deep, [4, -66, 12, -66, 14 - f * 0.3, -44, 13 - f, -25, 6 - f, -20, 5 - f * 0.4, -44]); line(c, trim, 1.6, [-13 - f, -26, -8 - f, -21.6, -1 - f, -26.4, 6 - f, -22.4, 11.6 - f, -26.4]); }
  else { poly(c, deep, [-5, -65, 5, -66, 2, -44, -4 - f, -25, -9 - f, -22]); line(c, trim, 1.6, [-18 - f * 1.3, -28, -11 - f, -23.4, -5 - f, -27]); }
}
function head(c: Ctx, x: number, back: boolean, armor: ArmorLook, f: number) {
  const [cloth, deep, lit, trim] = CLOTHES[armor], y = -77;
  const hood = back ? [x - 11, y + 11, x - 12, y - 2, x - 7, y - 11, x, y - 14, x + 7, y - 11, x + 12, y - 2, x + 11, y + 11, x, y + 15] : [x + 8, y - 9, x + 2, y - 13.6, x - 6, y - 13, x - 13, y - 9, x - 19 - f * 0.5, y - 1 + f * 0.2, x - 12.6, y - 0.6, x - 11.5, y + 9, x - 5, y + 14, x + 4, y + 13.5, x + 10, y + 5];
  outline(c, 3, hood); poly(c, cloth, hood);
  if (back) { poly(c, deep, [x + 2, y - 13.4, x + 7, y - 11, x + 12, y - 2, x + 11, y + 11, x + 2, y + 14.6, x + 5, y]); line(c, lit, 2, [x - 7, y - 7, x - 9, y + 1]); line(c, deep, 1.4, [x, y - 13, x, y + 13]); return; }
  poly(c, deep, [x - 13, y - 9, x - 19 - f * 0.5, y - 1 + f * 0.2, x - 12.6, y - 0.6, x - 11.5, y + 9, x - 5, y + 14, x - 6, y + 4, x - 8, y - 4]);
  oval(c, INK, x + 3, y + 1.4, 8.9, 10.2); oval(c, SKIN, x + 3.2, y + 1.6, 7.7, 9); poly(c, SHADE, [x - 4, y + 4, x, y + 8, x + 6, y + 8.4, x + 3, y + 10.6, x - 2, y + 9.4]);
  poly(c, HAIR, [x - 5, y + 8, x - 5, y - 4, x + 1, y - 8.4, x + 8, y - 6.6, x + 11, y - 1, x + 10.4, y + 2, x + 7, y - 3, x + 2, y - 3.4, x - 1.6, y + 0.6, x - 2.4, y + 7]); line(c, LOCK, 1.2, [x - 3.4, y + 1, x, y - 4.6, x + 5, y - 5.6]);
  for (const e of [2, 7.6]) { oval(c, '#fff8ec', x + e, y + 2.2, 1.9, 1.8); oval(c, INK, x + e + 0.4, y + 2.3, 1.15, 1.6); line(c, INK, 1.4, [x + e - 2, y + 1, x + e, y + 0.2, x + e + 1.8, y + 0.8]); }
  line(c, '#a5483f', 1.5, [x + 3.6, y + 7.4, x + 5.2, y + 7.9, x + 6.8, y + 7.3]);
  poly(c, cloth, [x - 7, y - 3, x - 4, y - 10, x + 3, y - 13, x + 9, y - 9, x + 11, y - 4, x + 5, y - 8, x - 1, y - 7, x - 4.6, y - 1]); line(c, trim, 1.7, [x - 5.2, y + 9, x - 5.4, y - 1, x - 1.6, y - 7, x + 5, y - 8.2, x + 10.6, y - 4]); line(c, lit, 1.8, [x - 5, y - 9, x + 1, y - 11.6]);
  if (armor === 4) for (const [col, w] of [[INK, 3.8], ['#efe6ff', 1.9]] as const) for (const m of [-1, 1]) line(c, col, w, [x + 1 + m * 5, y - 11, x + 1 + m * 9, y - 18, x + 1 + m * 7.5, y - 23]);
  if (armor === 5) { const p = [x - 4, y - 9, x - 4, y - 16, x, y - 13, x + 3, y - 20, x + 6, y - 13, x + 10, y - 15, x + 9, y - 7, x + 3, y - 10.4]; outline(c, 2, p); poly(c, GOLD, p); oval(c, '#ff9a2e', x + 3, y - 13, 1.6, 2); }
  if (armor === 2 || armor === 3) { oval(c, INK, x + 4, y - 9.4, 2.8); oval(c, trim, x + 4, y - 9.4, 1.8); }
}

/** pose: walking 0-5, shooting 6-9, standing 10 */
export function archer(c: Ctx, pose: number, back: boolean, armor: ArmorLook) {
  const walk = pose < 6, shoot = pose >= 6 && pose < 10, a = pose / 6 * Math.PI * 2, up = bob(pose), g = bowGrip(pose, back), f = walk ? 4 + Math.sin(a * 2) * 2 : shoot ? 2 : 0, wear = CLOTHES[armor], [cloth, deep, , trim] = wear, [main, dark, shine] = METAL[armor], plate = armor > 0;
  c.save(); c.translate(0, up); if (!back) { cloak(c, false, f, wear); quiver(c, -13, -56, -0.42, trim); } c.restore();
  const stance: [number, number, number][] = walk ? [[-2.6, Math.sin(a) * 12, Math.max(0, Math.cos(a)) * 6], [3.4, -Math.sin(a) * 12, Math.max(0, -Math.cos(a)) * 6]] : shoot ? [[-3.4, -13, 0], [4, 11, 0]] : [[-3, -8, 0], [4, 8, 0]];
  for (const [hip, foot, lift] of back ? [...stance].reverse() : stance) {
    const h = [hip, -33 + up], q = [foot, -4 - lift], k = [(h[0] + q[0]) / 2 + 3, -18 + up - lift * 0.6]; limb(c, 7.4, h, k, q, '#6b5a4c', '#4a3c32');
    limb(c, 8.2, [k[0] * 0.4 + q[0] * 0.6, k[1] * 0.4 + q[1] * 0.6 - 2], [q[0], q[1] - 3], q, plate ? main : LEATHER, plate ? dark : HIDE);
    const boot = [q[0] - 4, q[1] - 6, q[0] + 3.6, q[1] - 6, q[0] + 4.4, q[1] - 0.6, q[0] + 8.6, q[1] + 1.6, q[0] + 8.6, q[1] + 4, q[0] - 4.4, q[1] + 4]; outline(c, 2.4, boot); poly(c, plate ? main : LEATHER, boot); poly(c, plate ? dark : HIDE, [q[0] - 4.4, q[1] + 2, q[0] + 8.6, q[1] + 2, q[0] + 8.6, q[1] + 4, q[0] - 4.4, q[1] + 4]); line(c, trim, 1.6, [k[0] * 0.4 + q[0] * 0.6 - 3, k[1] * 0.4 + q[1] * 0.6 - 3, k[0] * 0.4 + q[0] * 0.6 + 3, k[1] * 0.4 + q[1] * 0.6 - 3]);
  }
  c.save(); c.translate(0, up);
  // The arm that holds the bow
  const far = [9, -60], hold = [g.x, g.y - up], bent = shoot ? [(far[0] + hold[0]) / 2, (far[1] + hold[1]) / 2 + 2] : [18, -52]; limb(c, 6.4, far, bent, hold, cloth, deep); limb(c, 6.8, [bent[0] * 0.4 + hold[0] * 0.6, bent[1] * 0.4 + hold[1] * 0.6], [bent[0] * 0.2 + hold[0] * 0.8, bent[1] * 0.2 + hold[1] * 0.8], hold, plate ? main : LEATHER, plate ? dark : HIDE); oval(c, INK, hold[0], hold[1], 4.8); oval(c, SKIN, hold[0], hold[1], 3.6);

  // Tunic, narrow at the waist, with a short skirt
  const sway = walk ? Math.sin(a) * 1.6 : 0, skirt = [-7, -42, 7, -42, 13 + sway, -25, 7 + sway, -21.6, 0, -24.4, -7 + sway, -21.6, -13 + sway, -25]; outline(c, 2.8, skirt); poly(c, cloth, skirt); poly(c, deep, [2, -42, 7, -42, 13 + sway, -25, 7 + sway, -21.6, 3, -23.4]); line(c, trim, 1.6, [-11.6 + sway, -26.4, -7 + sway, -23.6, 0, -26.4, 7 + sway, -23.6, 11.6 + sway, -26.4]);
  const chest = [-11, -64, -4, -66.5, 4, -66.5, 11, -64, 9.6, -54, 6.6, -45, 7.6, -39, -7.6, -39, -6.6, -45, -9.6, -54]; outline(c, 2.8, chest); poly(c, plate ? main : armor === 0 ? '#87919a' : '#8a7461', chest); poly(c, plate ? dark : armor === 0 ? '#626b74' : '#65523f', [3, -66.5, 11, -64, 9.6, -54, 6.6, -45, 7.6, -39, 3, -39, 4, -52]);
  if (armor < 0) for (const v of [-60, -56, -52, -48]) line(c, '#d2b48e', 1.2, [-2, v, 2, v + 2.4]);
  if (armor === 0) for (let v = -61; v < -42; v += 4) for (let u = -6; u <= 6; u += 4) oval(c, u > 2 ? '#4d565f' : '#a9b3ba', u + (v / 4 % 2 ? 1.6 : 0), v, 0.95);
  if (plate) { line(c, shine, 2, [-7.6, -61, -6.6, -53]); line(c, dark, 1.5, [-8.6, -52, 0, -48.6, 8.6, -52]); if (armor >= 2 && !back) emblem(c, 0, -57, 4.6, trim); }
  line(c, INK, 5.8, [-7.4, -40.6, 7.4, -40.6]); line(c, HIDE, 3.6, [-7.4, -40.6, 7.4, -40.6]); if (!back) { oval(c, INK, 0, -40.6, 3.2); oval(c, trim, 0, -40.6, 2.1); line(c, INK, 4, [-9, -63, 6, -44]); line(c, LEATHER, 2.4, [-9, -63, 6, -44]); }
  if (back) { cloak(c, true, f, wear); quiver(c, -3, -54, -0.38, trim); }
  line(c, deep, 6.4, [-4, -66.4, 5, -66.4]); head(c, back ? 1 : 2, back, armor, f);
  if (!back) { for (let k = 0; k < 4; k++) { oval(c, INK, -5.6 - k * 0.5, -62 + k * 4.4, 3.6 - k * 0.3, 3.3); oval(c, k % 2 ? LOCK : HAIR, -5.6 - k * 0.5, -62 + k * 4.4, 2.5 - k * 0.3, 2.3); } line(c, trim, 2.2, [-9, -46.4, -5.4, -46.4]); poly(c, HAIR, [-9, -45, -5.4, -45, -7.4, -40]); }

  // The arm that draws the string, always nearest to us
  const near = back ? [-8, -60] : [-9, -60], pull = shoot ? PULL[pose - 6] : [-13 - (walk ? Math.sin(a) * 6 : 0), -38 + (walk ? Math.abs(Math.sin(a)) * -2 : 0), -15, -50];
  limb(c, 6.6, near, [pull[2], pull[3]], [pull[0], pull[1]], cloth, deep); const cuff = [pull[2] * 0.35 + pull[0] * 0.65, pull[3] * 0.35 + pull[1] * 0.65]; line(c, plate ? main : LEATHER, 6.2, [...cuff, pull[2] * 0.15 + pull[0] * 0.85, pull[3] * 0.15 + pull[1] * 0.85]);
  if (armor >= 0) { const w = armor < 1 ? 5.4 : armor < 3 ? 6 : 6.8; oval(c, INK, near[0] - 0.6, near[1] - 1, w + 1.4, w); oval(c, main, near[0] - 0.8, near[1] - 1.4, w, w - 1.4); oval(c, shine, near[0] - 2.4, near[1] - 3, 2, 1.5); if (armor >= 2) line(c, trim, 1.6, [near[0] - w + 1, near[1] + 1.6, near[0] + w - 2, near[1] + 1.6]); }
  oval(c, INK, pull[0], pull[1], 4.8); oval(c, SKIN, pull[0], pull[1], 3.6);
  c.restore();
}

/* ---------- Bows, aiming right, held at (0, 0) ---------- */
export const BOW_BOX = { w: 66, h: 100, x: 44, y: 50 };
/** -1 is the worn bow she starts with, 0 to 5 are the weapon tiers. `half` is half its height, `deep` how far it bends, `tip` how much the ends curl forward. */
export const BOWS = {
  [-1]: { half: 27, deep: 9, tip: 0, wide: 3, wood: '#8f7a5c', shade: '#65523c', trim: '#7d766b', string: '#cfc3ab' },
  0: { half: 31, deep: 10, tip: 0, wide: 3.6, wood: '#c9a05c', shade: '#8f6a35', trim: '#c4473a', string: '#f3e8d0' },
  1: { half: 37, deep: 12, tip: 30, wide: 4, wood: '#a3623a', shade: '#6d3d22', trim: GOLD, string: '#f3e8d0' },
  2: { half: 39, deep: 12, tip: 34, wide: 4.4, wood: '#8fd6cb', shade: '#3f8a84', trim: '#e9fffa', string: '#d8fff6' },
  3: { half: 40, deep: 13, tip: 30, wide: 4.6, wood: '#5f8a6c', shade: '#2f4f3c', trim: '#ffe066', string: '#fff0b0' },
  4: { half: 42, deep: 14, tip: 38, wide: 4.6, wood: '#efe6ff', shade: '#a493d6', trim: '#7a62c8', string: '#ffffff' },
  5: { half: 44, deep: 14, tip: 38, wide: 5.4, wood: '#6b5a68', shade: '#352a38', trim: '#ff9a2e', string: '#ffd873' },
} as const;
/** A point on the bow, from -1 at the top end to 1 at the bottom. The hand is at 0. */
export function bowAt(look: ArmorLook, u: number) { const b = BOWS[look], over = Math.max(0, Math.abs(u) - 0.76); return { x: -b.deep * u * u + over * b.tip, y: u * b.half }; }
function curve(look: ArmorLook, from: number, to: number, shift = 0) { const p: number[] = []; for (let k = 0; k <= 16; k++) { const at = bowAt(look, from + (to - from) * k / 16); p.push(at.x + shift, at.y); } return p; }

/** An arrow lying along x, its point at `tip`. */
function shaft(c: Ctx, tip: number, len: number) {
  line(c, INK, 3.4, [tip - len, 0, tip - 3, 0]); line(c, '#e0c08a', 1.5, [tip - len, 0, tip - 3, 0]); poly(c, INK, [tip + 1.6, 0, tip - 7.4, -4.4, tip - 5.6, 0, tip - 7.4, 4.4]); poly(c, '#e6ecee', [tip, 0, tip - 6, -2.8, tip - 4.8, 0, tip - 6, 2.8]);
  for (const m of [-1, 1]) { poly(c, INK, [tip - len - 2, m * 4.6, tip - len + 1, 0, tip - len + 10, 0, tip - len + 7, m * 4.6]); poly(c, '#d94436', [tip - len, m * 3.4, tip - len + 2, m * 0.6, tip - len + 8, m * 0.6, tip - len + 6, m * 3.4]); }
}
/** `pull` is how far back the string is drawn. */
export function bow(c: Ctx, look: ArmorLook, pull = 0) {
  const b = BOWS[look], all = curve(look, -1, 1), end = bowAt(look, 0.95), core = ['#e9fffa', '#ffe066', '#7a62c8', '#ff8a2f'][look - 2];
  line(c, INK, 2.4, pull ? [end.x, -end.y, -pull, 0, end.x, end.y] : [end.x, -end.y, end.x, end.y]); line(c, b.string, 1.2, pull ? [end.x, -end.y, -pull, 0, end.x, end.y] : [end.x, -end.y, end.x, end.y]);
  if (look === 2) for (const m of [-1, 1]) { const p = [bowAt(look, m * 0.34).x + 1, m * 13, 9, m * 21, bowAt(look, m * 0.6).x + 1, m * 24]; outline(c, 2.2, p); poly(c, b.wood, p); }
  if (look === 3) for (const m of [-1, 1]) for (const u of [0.34, 0.52, 0.7]) { const q = bowAt(look, m * u), p = [q.x + 1, q.y - m * 3, q.x + 11 - u * 5, q.y + m * 4, q.x + 1, q.y + m * 4]; outline(c, 2, p); poly(c, u === 0.52 ? '#7fae8c' : b.shade, p); }
  if (look === 4) for (const [col, w] of [[INK, 4.2], ['#efe6ff', 2]] as const) for (const m of [-1, 1]) { const q = bowAt(look, m * 0.55); line(c, col, w, [q.x, q.y, q.x + 9, q.y + m * 1, q.x + 13, q.y + m * 7]); line(c, col, w, [q.x + 8, q.y + m, q.x + 14, q.y - m * 4]); }
  if (look === 5) for (const m of [-1, 1]) for (const u of [0.38, 0.64]) { const q = bowAt(look, m * u), p = [q.x, q.y - m * 4, q.x + 12, q.y + m * 3, q.x, q.y + m * 4]; outline(c, 2.2, p); poly(c, b.shade, p); line(c, b.trim, 1.4, [q.x + 2, q.y, q.x + 8, q.y + m * 2]); }
  line(c, INK, b.wide + 2.8, all); line(c, b.shade, b.wide, all); line(c, b.wood, b.wide * 0.55, curve(look, -1, 1, 0.7));
  if (core) for (const m of [-1, 1]) line(c, core, look === 5 ? 2 : 1.3, curve(look, m * 0.24, m * 0.86, 0.4)); if (look === 5) for (const m of [-1, 1]) line(c, '#ffe08a', 0.9, curve(look, m * 0.28, m * 0.8, 0.4));
  if (look < 2) for (const m of [-1, 1]) for (const u of [0.42, 0.72]) { const q = bowAt(look, m * u); line(c, b.trim, 1.8, [q.x - b.wide * 0.6, q.y, q.x + b.wide * 0.7, q.y]); }
  line(c, INK, b.wide + 5, [0, -6, 0, 6]); line(c, look > 1 ? '#3b3560' : '#5a3426', b.wide + 2.4, [0, -6, 0, 6]); for (const v of [-6.4, 6.4]) line(c, b.trim, 2, [-3.4, v, 3.4, v]);
  for (const m of [-1, 1]) { const q = bowAt(look, m); oval(c, INK, q.x, q.y, 3); oval(c, b.trim, q.x, q.y, 1.9); }
  if (pull) shaft(c, 40 - pull, 38);
}
export function paintBows(s: Phaser.Scene) {
  for (const look of ARMOR_LOOKS) {
    DRAW.forEach((pull, k) => sheet(s, `bow${look}-${k}`, BOW_BOX.w, BOW_BOX.h, c => { c.translate(BOW_BOX.x, BOW_BOX.y); bow(c, look, pull); }));
    sheet(s, `bowglow${look}`, BOW_BOX.w, BOW_BOX.h, c => { c.translate(BOW_BOX.x, BOW_BOX.y); c.shadowColor = '#fff'; for (const blur of [20, 10]) { c.shadowBlur = blur; line(c, '#fff', BOWS[look].wide, curve(look, -1, 1)); } });
  }
  sheet(s, 'arrow', 52, 14, c => { c.translate(6, 7); shaft(c, 41, 38); });
}
/** The archer on her own, bow in hand, for the menus. */
export function paintArcher(c: Ctx, armor: ArmorLook) { archer(c, STILL, false, armor); const g = bowGrip(STILL, false); c.save(); c.translate(g.x, g.y); c.rotate(g.angle); bow(c, Math.max(0, armor) as ArmorLook); c.restore(); }
