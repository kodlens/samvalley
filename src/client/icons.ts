import { gemGrade, gemKind, type GemId, type GemKind } from '../shared/gems';
import type { Base, Slot } from '../shared/items';
import { BOWS, bow } from './archer';
import type { ArmorLook } from './body';
import type { ToolId } from '../shared/tools';

/** Item pictures, painted in code at 48 x 48. `tier` 0 to 5 is how advanced the item is. */
type Ctx = CanvasRenderingContext2D;
const shape = (c: Ctx, fill: string, p: number[]) => { c.fillStyle = fill; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const disc = (c: Ctx, fill: string, x: number, y: number, a: number, b = a) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); };
const stroke = (c: Ctx, col: string, w: number, p: number[]) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };

/** Which picture an item uses. Bows and swords share a slot but not a picture. */
export type Art = Slot | 'bow';
export const artOf = (b: Base): Art => b.for === 'archer' ? 'bow' : b.slot;
export function paintIcon(c: Ctx, slot: Art, tier: number) {
  if (slot === 'bow') { c.save(); const k = 24 / BOWS[tier as ArmorLook].half; c.translate(27, 21); c.rotate(-0.78); c.scale(k, k); bow(c, tier as ArmorLook, 17); c.restore(); }
  if (slot === 'weapon') {
    const [blade, shade, trim] = [['#dfe4e4', '#98a3a8', '#e8a92f'], ['#f1f5f5', '#9fadb4', '#e8a92f'], ['#c9f3e8', '#62aea4', '#8fe3d2'], ['#a9cfb4', '#4d7a62', '#ffe066'], ['#f3edff', '#a493d6', '#c3b2ff'], ['#a08aa0', '#5e4b63', '#ff9a2e']][tier], w = 3 + Math.min(tier, 3) * 0.8, end = 20 + Math.min(tier, 2) * 3;
    c.save(); c.translate(22, 26); c.rotate(-0.78);
    shape(c, blade, [-8, -w, end - 6, -w, end, 0, end - 6, w, -8, w]); shape(c, shade, [-8, 0, end, 0, end - 6, w, -8, w]); if (tier === 2 || tier === 5) for (const m of [-1, 1]) shape(c, m < 0 ? blade : shade, [-2, m * w, 1, m * (w + 4), 4, m * w]);
    if (tier === 3) for (const x of [2, 10]) shape(c, shade, [x, w, x + 3, w + 4.5, x + 6, w]); if (tier === 4) for (const m of [-1, 1]) shape(c, m < 0 ? blade : shade, [2, m * w, 9, m * (w + 3), 18, m * w]); if (tier === 5) { stroke(c, '#ff8a2f', 3, [-5, 0, 18, 0]); stroke(c, '#ffe08a', 1.2, [-4, 0, 16, 0]); }
    stroke(c, '#5a3426', 5, [-10, 0, -17, 0]); stroke(c, '#e8a92f', 4, [-9, -7 - Math.min(tier, 3), -9, 7 + Math.min(tier, 3)]); disc(c, '#e8a92f', -20, 0, 3.8); disc(c, tier ? trim : '#b9812a', -20, 0, 1.8); c.restore();
  }
  if (slot === 'armor') {
    const [main, side, lit] = [['#87919a', '#626b74', '#b4bec5'], ['#c3ccd1', '#7c8993', '#f3f7f7'], ['#7f93a6', '#4c5d72', '#c8f0e8'], ['#557263', '#2f4339', '#b5e2bd'], ['#d3cbea', '#8a7bb3', '#ffffff'], ['#8d7590', '#54435a', '#ffc48f']][tier];
    shape(c, main, [10, 9, 19, 6, 24, 10, 29, 6, 38, 9, 42, 20, 35, 23, 35, 42, 13, 42, 13, 23, 6, 20]); shape(c, side, [24, 10, 29, 6, 38, 9, 42, 20, 35, 23, 35, 42, 24, 42]);
    if (tier === 0) { for (let y = 14; y < 41; y += 5) for (let x = 15; x < 35; x += 5) disc(c, x > 24 ? '#4d565f' : lit, x + (y % 2 ? 0 : 2), y, 1.2); shape(c, '#b92f38', [18, 11, 30, 11, 30, 42, 18, 42]); shape(c, '#7d1f2e', [25, 11, 30, 11, 30, 42, 25, 42]); }
    else { stroke(c, lit, 2.6, [15, 13, 16, 22]); stroke(c, side, 2, [14, 29, 24, 32, 34, 29]); stroke(c, '#2a1c17', 1.2, [14, 36, 34, 36]); }
    if (tier === 2) { shape(c, '#fff3d6', [8, 9, 6, 0, 13, 7]); shape(c, '#fff3d6', [40, 9, 42, 0, 35, 7]); stroke(c, '#f0b93a', 2, [13, 11, 24, 15, 35, 11]); }
    if (tier === 3) { stroke(c, '#d8c27a', 2, [13, 11, 24, 15, 35, 11]); for (const m of [-1, 1]) shape(c, lit, [24 + m * 16, 10, 24 + m * 23, 2, 24 + m * 19, 14]); }
    if (tier === 4) { stroke(c, '#7a62c8', 2.4, [13, 11, 24, 15, 35, 11]); for (const m of [-1, 1]) { stroke(c, '#efe6ff', 2.4, [24 + m * 15, 9, 24 + m * 19, 1]); stroke(c, '#efe6ff', 2, [24 + m * 17, 5, 24 + m * 22, 4]); } }
    if (tier === 5) { stroke(c, '#f0b93a', 2.4, [13, 11, 24, 15, 35, 11]); for (const m of [-1, 1]) { shape(c, '#ff9a2e', [24 + m * 13, 9, 24 + m * 22, 0, 24 + m * 18, 13]); stroke(c, '#ff8a2f', 1.8, [24 + m * 8, 27, 24 + m * 5, 32, 24 + m * 8, 38]); } }
    const p: number[] = []; for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 2.6 : 5.8; p.push(24 + Math.cos(a) * r, 22 + Math.sin(a) * r); } shape(c, ['#f0b93a', '#f0b93a', '#8fe3d2', '#ffe066', '#7a62c8', '#ff9a2e'][tier], p);
  }
  if (slot === 'ring') {
    const [band, light] = [['#b56a3c', '#e09a63'], ['#d9c7a6', '#fff4dc'], ['#d99a2b', '#ffd873'], ['#5f7d6a', '#b5e2bd'], ['#b9aede', '#ffffff'], ['#927a95', '#ffc48f']][tier];
    c.lineWidth = 6; c.strokeStyle = band; c.beginPath(); c.ellipse(24, 29, 12, 12, 0, 0, 7); c.stroke(); c.lineWidth = 2; c.strokeStyle = light; c.beginPath(); c.arc(24, 29, 13, 2.6, 4.4); c.stroke();
    if (tier === 0) stroke(c, light, 3, [20, 16, 28, 16]);
    if (tier === 1) { shape(c, '#f2a59b', [14, 15, 24, 3, 34, 15, 24, 19]); for (const x of [18, 24, 30]) stroke(c, '#c9695f', 1.5, [24, 18, x, 9]); }
    if (tier === 2) for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.571; shape(c, k % 2 ? '#fff0b0' : '#d94436', [24, 12, 24 + Math.cos(a - 0.45) * 5, 12 + Math.sin(a - 0.45) * 5, 24 + Math.cos(a) * 10, 12 + Math.sin(a) * 10, 24 + Math.cos(a + 0.45) * 5, 12 + Math.sin(a + 0.45) * 5]); }
  }
  if (slot === 'ring' && tier === 3) { disc(c, '#2f4339', 24, 13, 11, 7.5); disc(c, '#ffe066', 24, 13, 8.5, 5.5); disc(c, '#1d120d', 24, 13, 2, 5); }
  if (slot === 'ring' && tier === 4) { shape(c, '#7a62c8', [24, 1, 33, 11, 24, 22, 15, 11]); shape(c, '#c3b2ff', [24, 1, 24, 22, 15, 11]); for (const m of [-1, 1]) stroke(c, '#8a7bb3', 2.4, [24 + m * 5, 20, 24 + m * 13, 15, 24 + m * 12, 7]); }
  if (slot === 'ring' && tier === 5) { shape(c, '#c43f1c', [24, 0, 32, 9, 34, 17, 24, 23, 14, 17, 16, 9]); shape(c, '#ff9a2e', [24, 5, 30, 14, 24, 21, 18, 14]); shape(c, '#ffe08a', [24, 11, 27, 16, 24, 20, 21, 16]); for (const m of [-1, 1]) shape(c, '#f0b93a', [24 + m * 7, 22, 24 + m * 14, 14, 24 + m * 11, 24]); }
  if (slot === 'boots') for (const [x, y] of [[-2, -4], [9, 5]]) {
    c.save(); c.translate(x, y);
    if (tier === 0) { shape(c, '#a98343', [7, 31, 22, 27, 36, 31, 36, 36, 8, 37]); shape(c, '#dbb96c', [7, 29, 22, 25, 36, 29, 36, 32, 8, 33]); stroke(c, '#c4473a', 3, [13, 29, 23, 20, 30, 28]); }
    else { const [m, d, cuff] = [['#9a6b45', '#6f492e', '#e6cfa0'], ['#5d5068', '#3e3548', '#8fe3d2'], ['#557263', '#2f4339', '#d8c27a'], ['#d3cbea', '#8a7bb3', '#7a62c8'], ['#8d7590', '#5a4860', '#ff9a2e']][tier - 1]; shape(c, m, [10, 10, 22, 10, 22, 25, 34, 29, 36, 36, 9, 36]); shape(c, d, [9, 32, 36, 32, 36, 37, 9, 37]); stroke(c, cuff, 3, [10, 12, 22, 12]); if (tier === 2) shape(c, '#fff3d6', [30, 29, 38, 20, 36, 32]); if (tier === 3) shape(c, '#b5e2bd', [10, 22, 2, 16, 10, 28]); if (tier === 4) for (const v of [15, 21]) shape(c, '#ffffff', [10, v, 1, v - 5, 10, v + 6]); if (tier === 5) { stroke(c, '#ff8a2f', 2.4, [10, 35, 35, 35]); shape(c, '#ff9a2e', [10, 18, 2, 9, 4, 20, 10, 26]); } }
    c.restore();
  }
}
export function paintGold(c: Ctx) { for (const [x, y] of [[15, 33], [31, 34], [23, 27]]) { disc(c, '#9a6a1b', x, y + 3, 10, 7); disc(c, '#f0b93a', x, y, 10, 7); disc(c, '#ffdf85', x - 1, y - 1, 6, 3.6); } }

const cache = new Map<string, string>();
export function iconUrl(slot: Art, tier: number) {
  const key = slot + tier; let url = cache.get(key);
  if (!url) { const e = document.createElement('canvas'); e.width = e.height = 96; const c = e.getContext('2d')!; c.scale(2, 2); paintIcon(c, slot, tier); url = e.toDataURL(); cache.set(key, url); }
  return url;
}

/** Each gem kind has its own outline, so they can be told apart without relying on color. Higher grades are cleaner and brighter. */
const GEM_LOOK: Record<GemKind, { p: number[]; dark: string; mid: string; lit: string }> = {
  fire: { p: [24, 4, 33, 17, 38, 28, 33, 40, 24, 44, 14, 40, 10, 29, 17, 20], dark: '#b23a1e', mid: '#ff7a45', lit: '#ffc08a' },
  lightning: { p: [29, 3, 38, 18, 31, 22, 36, 32, 20, 45, 22, 31, 11, 28, 17, 11], dark: '#6a4bc4', mid: '#b79bff', lit: '#e8deff' },
  earth: { p: [12, 9, 36, 9, 43, 24, 36, 39, 12, 39, 5, 24], dark: '#4d7a37', mid: '#8fc46a', lit: '#d2ee9f' },
  blood: { p: [24, 4, 31, 16, 37, 27, 36, 37, 24, 44, 12, 37, 11, 27, 17, 16], dark: '#98203a', mid: '#f0526b', lit: '#ffb0b6' },
  star: { p: [24, 3, 30, 17, 45, 18, 33, 28, 38, 43, 24, 34, 10, 43, 15, 28, 3, 18, 18, 17], dark: '#b98a12', mid: '#ffd84f', lit: '#fff6c2' },
};
export function paintGem(c: Ctx, id: GemId) {
  const g = GEM_LOOK[gemKind(id)], grade = gemGrade(id), size = [0.68, 0.84, 0.94][grade], n = g.p.length / 2;
  c.save(); c.translate(24, 24); c.scale(size, size); c.translate(-24, -24);
  if (grade === 2) { c.save(); c.globalAlpha = 0.4; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.4; stroke(c, g.lit, 2.5, [24 + Math.cos(a) * 21, 24 + Math.sin(a) * 21, 24 + Math.cos(a) * 25, 24 + Math.sin(a) * 25]); } c.restore(); }
  c.strokeStyle = '#2a1c17'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(g.p[i * 2], g.p[i * 2 + 1]); c.closePath(); c.stroke();
  for (let i = 0; i < n; i++) {                                  // one facet per edge, lit from the upper left
    const x = g.p[i * 2], y = g.p[i * 2 + 1], j = (i + 1) % n, u = g.p[j * 2], v = g.p[j * 2 + 1], light = 48 - (x + u) / 2 - (y + v) / 2;
    shape(c, light > 9 ? g.lit : light > -9 ? g.mid : g.dark, [24, 25, x, y, u, v]);
  }
  if (grade > 0) { c.save(); c.translate(24, 25); c.scale(0.45, 0.45); c.translate(-24, -25); shape(c, grade === 2 ? g.lit : g.mid, g.p); c.restore(); }
  if (grade === 0) { stroke(c, '#2a1c17', 2.2, [17, 13, 23, 21, 19, 28, 28, 37]); stroke(c, '#2a1c17', 1.8, [23, 21, 32, 23]); }
  if (grade === 2) shape(c, '#ffffff', [17, 12, 19, 17, 24, 19, 19, 21, 17, 26, 15, 21, 10, 19, 15, 17]);
  c.restore();
}
export function gemUrl(id: GemId) {
  let url = cache.get(id);
  if (!url) { const e = document.createElement('canvas'); e.width = e.height = 96; const c = e.getContext('2d')!; c.scale(2, 2); paintGem(c, id); url = e.toDataURL(); cache.set(id, url); }
  return url;
}

let tonic = '';
/** A small green bottle, for the herb tonic. */
export function tonicUrl() {
  if (tonic) return tonic;
  const e = document.createElement('canvas'); e.width = e.height = 96; const c = e.getContext('2d')!; c.scale(2, 2);
  const shape = (col: string, p: number[]) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  shape('#2a1c17', [17, 7, 31, 7, 31, 18, 39, 27, 39, 41, 34, 45, 14, 45, 9, 41, 9, 27, 17, 18]); shape('#dfeee0', [19, 12, 29, 12, 29, 19, 37, 28, 37, 40, 33, 43, 15, 43, 11, 40, 11, 28, 19, 19]);
  shape('#5fae5a', [13, 28, 35, 28, 37, 30, 37, 40, 33, 43, 15, 43, 11, 40, 11, 30]); shape('#8fd884', [14, 29, 20, 29, 19, 41, 14, 40]); shape('#b98a55', [18, 6, 30, 6, 29, 13, 19, 13]); shape('#f7e8c9', [21, 32, 27, 32, 27, 35, 30, 35, 30, 39, 27, 39, 27, 42, 21, 42, 21, 39, 18, 39, 18, 35, 21, 35]);
  return tonic = e.toDataURL();
}

export function paintTool(c: Ctx, id: ToolId) {
  if (id === 'forge') {
    shape(c, '#2a1c17', [11, 13, 25, 4, 40, 12, 45, 29, 35, 44, 13, 44, 3, 29]); shape(c, '#5b5160', [13, 15, 25, 7, 38, 14, 42, 29, 34, 41, 14, 41, 6, 28]); shape(c, '#837688', [13, 15, 25, 7, 28, 18, 16, 25, 6, 28]);
    for (const [col, w] of [['#c43f1c', 6], ['#ff8f3a', 3.6], ['#ffe08a', 1.4]] as const) { stroke(c, col, w, [28, 12, 23, 22, 30, 28, 25, 38]); stroke(c, col, w * 0.8, [23, 22, 14, 27]); stroke(c, col, w * 0.8, [30, 28, 37, 26]); }
    return;
  }
  if (id === 'plus') {
    shape(c, '#2a1c17', [24, 2, 41, 13, 41, 35, 24, 46, 7, 35, 7, 13]); shape(c, '#1f8f86', [24, 5, 38, 15, 38, 33, 24, 43, 10, 33, 10, 15]); shape(c, '#46c9b8', [24, 5, 38, 15, 24, 24, 10, 33, 10, 15]); shape(c, '#a8f5e6', [24, 5, 24, 11, 14, 17, 10, 15]);
    for (const [col, w] of [['#0f4a48', 9], ['#ffffff', 5]] as const) { stroke(c, col, w, [24, 15, 24, 33]); stroke(c, col, w, [15, 24, 33, 24]); }
    return;
  }
  if (id === 'rise') {
    // A jewel cut from the colors of the five classes, with an arrow pointing up
    const top = [9, 16, 16, 5, 32, 5, 39, 16]; shape(c, '#2a1c17', [5, 16, 14, 2, 34, 2, 43, 16, 24, 46]); shape(c, '#62e04e', [9, 16, 17, 16, 24, 42]); shape(c, '#5ab4ff', [17, 16, 24, 16, 24, 42]); shape(c, '#c77dff', [24, 16, 31, 16, 24, 42]); shape(c, '#ff9a2e', [31, 16, 39, 16, 24, 42]);
    shape(c, '#ffd3ec', top); shape(c, '#ffffff', [16, 5, 24, 5, 17, 16, 9, 16]); for (const [col, w] of [['#2a1c17', 7], ['#ffffff', 3.4]] as const) { stroke(c, col, w, [24, 31, 24, 15]); stroke(c, col, w, [17, 21, 24, 14, 31, 21]); }
    return;
  }
  const [lit, mid, dark] = id === 'goldChisel' ? ['#fff0a8', '#f2bd35', '#a87414'] : ['#eef5f7', '#a9bcc7', '#647783'];
  c.save(); c.translate(24, 24); c.rotate(0.72);
  shape(c, '#2a1c17', [-8, -24, 8, -24, 8, -4, 9, 14, 0, 25, -9, 14, -8, -4]); shape(c, '#8a5230', [-6, -22, 6, -22, 5, -5, -5, -5]); shape(c, '#b9784a', [-6, -22, -1, -22, -1, -5, -5, -5]);
  shape(c, dark, [-6, -6, 6, -6, 6, -1, -6, -1]); shape(c, mid, [-4, -1, 4, -1, 7, 14, 0, 22, -7, 14]); shape(c, lit, [-4, -1, 0, -1, 0, 22, -7, 14]);
  if (id === 'goldChisel') { stroke(c, '#d94436', 3, [-5, -13, 5, -13]); disc(c, '#ffffff', -2, 9, 1.5); }
  c.restore();
}
export function toolUrl(id: ToolId) {
  let url = cache.get(id);
  if (!url) { const e = document.createElement('canvas'); e.width = e.height = 96; const c = e.getContext('2d')!; c.scale(2, 2); paintTool(c, id); url = e.toDataURL(); cache.set(id, url); }
  return url;
}
