import { gemGrade, gemKind, type GemId, type GemKind } from '../shared/gems';
import type { Slot } from '../shared/items';

/** Item pictures, painted in code at 48 x 48. `tier` 0 to 2 is how advanced the item is. */
type Ctx = CanvasRenderingContext2D;
const shape = (c: Ctx, fill: string, p: number[]) => { c.fillStyle = fill; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const disc = (c: Ctx, fill: string, x: number, y: number, a: number, b = a) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); };
const stroke = (c: Ctx, col: string, w: number, p: number[]) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };

export function paintIcon(c: Ctx, slot: Slot, tier: number) {
  if (slot === 'weapon') {
    const [blade, shade, trim] = [['#dfe4e4', '#98a3a8', '#e8a92f'], ['#f1f5f5', '#9fadb4', '#e8a92f'], ['#c9f3e8', '#62aea4', '#8fe3d2']][tier], w = 3 + tier * 0.8, end = 20 + tier * 3;
    c.save(); c.translate(22, 26); c.rotate(-0.78);
    shape(c, blade, [-8, -w, end - 6, -w, end, 0, end - 6, w, -8, w]); shape(c, shade, [-8, 0, end, 0, end - 6, w, -8, w]); if (tier === 2) for (const m of [-1, 1]) shape(c, m < 0 ? blade : shade, [-2, m * w, 1, m * (w + 4), 4, m * w]);
    stroke(c, '#5a3426', 5, [-10, 0, -17, 0]); stroke(c, '#e8a92f', 4, [-9, -7 - tier, -9, 7 + tier]); disc(c, '#e8a92f', -20, 0, 3.8); disc(c, tier ? trim : '#b9812a', -20, 0, 1.8); c.restore();
  }
  if (slot === 'armor') {
    const [main, side, lit] = [['#87919a', '#626b74', '#b4bec5'], ['#c3ccd1', '#7c8993', '#f3f7f7'], ['#7f93a6', '#4c5d72', '#c8f0e8']][tier];
    shape(c, main, [10, 9, 19, 6, 24, 10, 29, 6, 38, 9, 42, 20, 35, 23, 35, 42, 13, 42, 13, 23, 6, 20]); shape(c, side, [24, 10, 29, 6, 38, 9, 42, 20, 35, 23, 35, 42, 24, 42]);
    if (tier === 0) { for (let y = 14; y < 41; y += 5) for (let x = 15; x < 35; x += 5) disc(c, x > 24 ? '#4d565f' : lit, x + (y % 2 ? 0 : 2), y, 1.2); shape(c, '#b92f38', [18, 11, 30, 11, 30, 42, 18, 42]); shape(c, '#7d1f2e', [25, 11, 30, 11, 30, 42, 25, 42]); }
    else { stroke(c, lit, 2.6, [15, 13, 16, 22]); stroke(c, side, 2, [14, 29, 24, 32, 34, 29]); stroke(c, '#2a1c17', 1.2, [14, 36, 34, 36]); }
    if (tier === 2) { shape(c, '#fff3d6', [8, 9, 6, 0, 13, 7]); shape(c, '#fff3d6', [40, 9, 42, 0, 35, 7]); stroke(c, '#f0b93a', 2, [13, 11, 24, 15, 35, 11]); }
    const p: number[] = []; for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 2.6 : 5.8; p.push(24 + Math.cos(a) * r, 22 + Math.sin(a) * r); } shape(c, tier === 2 ? '#8fe3d2' : '#f0b93a', p);
  }
  if (slot === 'ring') {
    const [band, light] = [['#b56a3c', '#e09a63'], ['#d9c7a6', '#fff4dc'], ['#d99a2b', '#ffd873']][tier];
    c.lineWidth = 6; c.strokeStyle = band; c.beginPath(); c.ellipse(24, 29, 12, 12, 0, 0, 7); c.stroke(); c.lineWidth = 2; c.strokeStyle = light; c.beginPath(); c.arc(24, 29, 13, 2.6, 4.4); c.stroke();
    if (tier === 0) stroke(c, light, 3, [20, 16, 28, 16]);
    if (tier === 1) { shape(c, '#f2a59b', [14, 15, 24, 3, 34, 15, 24, 19]); for (const x of [18, 24, 30]) stroke(c, '#c9695f', 1.5, [24, 18, x, 9]); }
    if (tier === 2) for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.571; shape(c, k % 2 ? '#fff0b0' : '#d94436', [24, 12, 24 + Math.cos(a - 0.45) * 5, 12 + Math.sin(a - 0.45) * 5, 24 + Math.cos(a) * 10, 12 + Math.sin(a) * 10, 24 + Math.cos(a + 0.45) * 5, 12 + Math.sin(a + 0.45) * 5]); }
  }
  if (slot === 'boots') for (const [x, y] of [[-2, -4], [9, 5]]) {
    c.save(); c.translate(x, y);
    if (tier === 0) { shape(c, '#a98343', [7, 31, 22, 27, 36, 31, 36, 36, 8, 37]); shape(c, '#dbb96c', [7, 29, 22, 25, 36, 29, 36, 32, 8, 33]); stroke(c, '#c4473a', 3, [13, 29, 23, 20, 30, 28]); }
    else { const [m, d] = tier === 1 ? ['#9a6b45', '#6f492e'] : ['#5d5068', '#3e3548']; shape(c, m, [10, 10, 22, 10, 22, 25, 34, 29, 36, 36, 9, 36]); shape(c, d, [9, 32, 36, 32, 36, 37, 9, 37]); stroke(c, tier === 1 ? '#e6cfa0' : '#8fe3d2', 3, [10, 12, 22, 12]); if (tier === 2) shape(c, '#fff3d6', [30, 29, 38, 20, 36, 32]); }
    c.restore();
  }
}
export function paintGold(c: Ctx) { for (const [x, y] of [[15, 33], [31, 34], [23, 27]]) { disc(c, '#9a6a1b', x, y + 3, 10, 7); disc(c, '#f0b93a', x, y, 10, 7); disc(c, '#ffdf85', x - 1, y - 1, 6, 3.6); } }

const cache = new Map<string, string>();
export function iconUrl(slot: Slot, tier: number) {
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
