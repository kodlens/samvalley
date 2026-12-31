import { INK, line, poly, type Ctx } from './paint';

/** Sizes, colors and limbs that all the player's characters share. */
export const HERO_BOX = { w: 130, h: 130, foot: 114 };
/** What the hero wears: -1 is a padded coat, then chainmail, plate, and ever finer full plate for tiers 0 to 5. */
export type ArmorLook = -1 | 0 | 1 | 2 | 3 | 4 | 5;
export const ARMOR_LOOKS: ArmorLook[] = [-1, 0, 1, 2, 3, 4, 5];
export interface Grip { x: number; y: number; angle: number }
/** The standing pose. 0 to 5 are walking and 6 to 9 are attacking. */
export const STILL = 10;
export const bob = (pose: number) => pose < 6 ? -Math.abs(Math.cos(pose / 6 * Math.PI * 2)) * 2 : 0;

export const SKIN = '#c98f66', SHADE = '#9c6643', STEEL = '#aeb8bf', DARK = '#707c87', SHINE = '#e6ecee', GOLD = '#f0b93a', RED = '#b92f38', DEEP = '#7d1f2e', CREAM = '#f7e8c9', CLOTH = '#5f5148', MAIL = '#87919a';
/** Metal colors for each armor: plain iron, chain, bright steel, mist-touched plate, dark pine, spirit silver, and ember black. */
export const METAL = { [-1]: ['#8f8a82', '#625d58', '#bdb7ad'], 0: [STEEL, DARK, SHINE], 1: ['#c3ccd1', '#7c8993', '#f3f7f7'], 2: ['#7f93a6', '#4c5d72', '#c8f0e8'], 3: ['#557263', '#2f4339', '#b5e2bd'], 4: ['#d3cbea', '#8a7bb3', '#ffffff'], 5: ['#574a59', '#2d2432', '#ffb87a'] } as const;
export const limb = (c: Ctx, w: number, a: number[], b: number[], d: number[], main: string, shade: string) => { line(c, INK, w + 2.5, [...a, ...b, ...d]); line(c, shade, w, [...a, ...b, ...d]); line(c, main, w * 0.7, [a[0] - 0.9, a[1], b[0] - 0.9, b[1], d[0] - 0.9, d[1]]); };
/** Bends an arm of two equal parts so that it reaches from shoulder to hand. */
export function elbow(s: number[], h: number[], dir: number) { const dx = h[0] - s[0], dy = h[1] - s[1], d = Math.hypot(dx, dy) || 1, k = Math.sqrt(Math.max(0, 15 * 15 - d * d / 4)) * dir; return [s[0] + dx / 2 - dy / d * k, s[1] + dy / 2 + dx / d * k]; }
export const outline = (c: Ctx, w: number, p: number[]) => { c.strokeStyle = INK; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.stroke(); };
/** The valley's emblem: a five-pointed lantern star. */
export const emblem = (c: Ctx, x: number, y: number, r: number, col: string) => { const p: number[] = []; for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? r * 0.45 : r; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } poly(c, col, p); };
