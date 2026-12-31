import type Phaser from 'phaser';
import { paintBows } from './archer';
import { paintSwords } from './hero';
import { INK, line, oval, poly, sheet, type Ctx } from './paint';
import { paintGrove } from './grove';
import { paintSigbin, FOE } from './sigbin';
import { DEEP, WIDE, hash, index, type GameMap, type Prop } from '../shared/map';

/** Every picture in the game is painted here in code. Swap these for real art files later. */
export const TW = 64, TH = 32, RISE = 28;
export const iso = (x: number, y: number, z = 0) => ({ x: (x - y) * TW / 2, y: (x + y) * TH / 2 - z * RISE });
/* ---------- Land ---------- */
/** The land is painted in side-by-side pieces, because phones limit how large one picture can be. */
/** Phones show the land smaller, so it can be painted with fewer dots to save memory. */
export const LAND = { scale: window.matchMedia('(pointer: coarse)').matches ? 1 : 1.5, x: -DEEP * TW / 2 - 8, y: -3 * RISE - 8, w: (WIDE + DEEP) * TW / 2 + 16, h: (WIDE + DEEP) * TH / 2 + 3 * RISE + 80, pieces: 4 };
export const PIECE = LAND.w / LAND.pieces;
function paintLand(s: Phaser.Scene, m: GameMap, piece: number) {
  const left = LAND.x + piece * PIECE, t = s.textures.createCanvas(`land${piece}`, (PIECE + 2) * LAND.scale, LAND.h * LAND.scale)!, c = t.getContext();   // 2 wider, so no seam shows
  c.scale(LAND.scale, LAND.scale); c.translate(-left, -LAND.y);
  const GRASS = ['#7fa04c', '#86a94f', '#78994a', '#8bae55'], MOSS = ['#4c6a5c', '#527061', '#476456', '#577566'], NEEDLES = ['#66794a', '#6b7d4b', '#607246', '#707f4e'], PATH = ['#c9a36c', '#c39c65', '#d0ab75'], h = (x: number, y: number) => x < WIDE && y < DEEP ? m.height[index(x, y)] : -1.4;
  for (let sum = 0; sum < WIDE + DEEP; sum++) for (let x = 0; x < WIDE; x++) {
    const y = sum - x; if (y < 0 || y >= DEEP) continue;
    const mid = (x - y) * TW / 2; if (mid < left - 50 || mid > left + PIECE + 50) continue;
    const i = index(x, y), z = m.height[i], g = m.ground[i], r = hash(x, y);
    const n = iso(x, y, z), e = iso(x + 1, y, z), b = iso(x + 1, y + 1, z), w = iso(x, y + 1, z);
    const top = g === 'path' ? PATH[Math.floor(r * 3)] : g === 'paddy' ? '#6fa3a0' : (g === 'needles' ? NEEDLES : g === 'moss' ? MOSS : GRASS)[Math.floor(r * 4)];
    c.save(); c.lineJoin = 'round'; poly(c, top, [n.x, n.y, e.x, e.y, b.x, b.y, w.x, w.y]); c.strokeStyle = top; c.lineWidth = 1; c.stroke(); c.restore();
    const at = (u: number, v: number) => iso(x + u, y + v, z);
    if (g === 'paddy') {
      const sky = at(0.3 + r * 0.4, 0.5); oval(c, '#a9cdc4', sky.x, sky.y, 15, 4);
      for (let a = 0; a < 3; a++) for (let d = 0; d < 3; d++) { const p = at(0.2 + a * 0.3, 0.2 + d * 0.3), l = 7 + hash(x * 3 + a, y * 3 + d) * 5; line(c, '#3f7a3a', 1.6, [p.x - 3, p.y - l * 0.8, p.x, p.y, p.x + 3, p.y - l * 0.7]); line(c, '#8fc24d', 1.6, [p.x, p.y, p.x, p.y - l]); }
      const dry = (a: number, d: number) => m.ground[index(x + a, y + d)] !== 'paddy' || m.height[index(x + a, y + d)] !== z;
      for (const [on, p, q] of [[dry(0, -1), n, e], [dry(-1, 0), n, w], [dry(1, 0), e, b], [dry(0, 1), w, b]] as const) if (on) { line(c, '#5c6f35', 6, [p.x, p.y + 1, q.x, q.y + 1]); line(c, '#93ad58', 4, [p.x, p.y - 1, q.x, q.y - 1]); }
    } else if (g === 'grass') {
      for (let k = 0; k < 4; k++) { const p = at(hash(x + k, y * 7), hash(x * 5, y + k)); line(c, k % 2 ? '#9cbf60' : '#64863e', 1.4, [p.x - 2, p.y - 4, p.x, p.y, p.x + 2, p.y - 5]); }
      if (r > 0.88) { const p = at(0.5, 0.5); for (const [a, d] of [[-5, 0], [3, -3], [6, 3]]) oval(c, r > 0.94 ? '#f4d35e' : '#f7ece0', p.x + a, p.y + d, 1.9); }
    } else if (g === 'moss') {                                           // damp moss, and pale lights that never quite go out
      for (let k = 0; k < 4; k++) { const p = at(hash(x + k, y * 7), hash(x * 5, y + k)); oval(c, ['#5f8270', '#3f5a50', '#688c74', '#45625a'][k], p.x, p.y, 7 + k * 1.5, 3 + k * 0.6); }
      if (r > 0.8) { const p = at(0.5, 0.5); oval(c, '#8fe3d255', p.x, p.y, 6, 3.4); oval(c, '#c9f3e8', p.x, p.y - 0.5, 1.8, 1.3); }
    } else if (g === 'needles') {                                        // fallen pine needles, and a cone here and there
      for (let k = 0; k < 7; k++) { const p = at(hash(x + k, y * 7), hash(x * 5, y + k)), a = hash(x + k, y + k * 3) * 3.1, u = Math.cos(a) * 5, v = Math.sin(a) * 2.4; line(c, ['#a5834f', '#8a6b40', '#50633a'][k % 3], 1.3, [p.x - u, p.y - v, p.x + u, p.y + v]); }
      if (r > 0.86) { const p = at(0.5, 0.5); oval(c, '#4d3324', p.x, p.y, 3.6, 2.6); oval(c, '#8a6040', p.x - 0.8, p.y - 0.8, 2, 1.3); }
    } else for (let k = 0; k < 3; k++) { const p = at(0.15 + hash(x + k, y) * 0.7, 0.15 + hash(x, y + k) * 0.7); oval(c, k ? '#b48d58' : '#dcbd8c', p.x, p.y, 3.2, 1.7); }
    if (m.stair[i]) for (let k = 0; k < 4; k++) {                        // stone steps climbing to the next terrace
      const v = k * 0.25, up = 1 - v, a = iso(x, y + v, z + up - 0.12), d = iso(x + 1, y + v, z + up - 0.12), a2 = iso(x, y + v + 0.25, z + up - 0.12), d2 = iso(x + 1, y + v + 0.25, z + up - 0.12), drop = RISE * 0.25 + 1;
      poly(c, '#8f8b80', [a2.x, a2.y, d2.x, d2.y, d2.x, d2.y + drop, a2.x, a2.y + drop]); poly(c, '#6d6a62', [d.x, d.y, d2.x, d2.y, d2.x, d2.y + up * RISE, d.x, d.y + up * RISE]); poly(c, k % 2 ? '#bdb7a7' : '#c8c2b1', [a.x, a.y, d.x, d.y, d2.x, d2.y, a2.x, a2.y]);
    }
    for (const [low, p, q, face, edge] of [[h(x, y + 1), w, b, '#9a6b45', '#80563a'], [h(x + 1, y), b, e, '#74492f', '#603b27']] as const) {
      const f = (z - low) * RISE; if (f <= 0) continue;
      poly(c, face, [p.x, p.y, q.x, q.y, q.x, q.y + f, p.x, p.y + f]);
      for (let k = 0; k < 5; k++) { const u = (k + 0.5 + hash(x + k, y) * 0.4) / 5.4, v = 0.35 + hash(x, y + k) * 0.5; oval(c, edge, p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u + f * v, 4.6, 3); oval(c, '#b98a5d', p.x + (q.x - p.x) * u - 1, p.y + (q.y - p.y) * u + f * v - 1, 2.6, 1.4); }
      line(c, '#5f8038', 5, [p.x, p.y + 1.5, q.x, q.y + 1.5]); line(c, '#a3c566', 2, [p.x, p.y, q.x, q.y]);
    }
  }
  t.refresh();
}

/* ---------- Scenery ---------- */
export const PROP: Record<Prop, { w: number; h: number; foot: number }> = {
  pine: { w: 90, h: 140, foot: 128 }, banana: { w: 100, h: 100, foot: 90 }, balete: { w: 220, h: 220, foot: 196 }, rock: { w: 60, h: 46, foot: 34 },
  hut: { w: 210, h: 210, foot: 160 }, fire: { w: 60, h: 60, foot: 44 }, lantern: { w: 40, h: 90, foot: 82 },
  oldpine: { w: 130, h: 250, foot: 234 }, stump: { w: 60, h: 50, foot: 38 }, fern: { w: 60, h: 44, foot: 34 }, mushroom: { w: 40, h: 34, foot: 26 },
  spirit: { w: 130, h: 170, foot: 152 }, root: { w: 80, h: 56, foot: 42 }, giant: { w: 400, h: 400, foot: 346 }, stall: { w: 150, h: 202, foot: 174 }, well: { w: 80, h: 100, foot: 82 }, elder: { w: 60, h: 104, foot: 94 },
};
function paintProps(s: Phaser.Scene) {
  const make = (k: Prop, f: (c: Ctx) => void) => sheet(s, k, PROP[k].w, PROP[k].h, c => { c.translate(PROP[k].w / 2, PROP[k].foot); f(c); });
  make('pine', c => {
    oval(c, '#2b3a2650', 5, 2, 25, 9); poly(c, '#5a3a28', [-5, 2, -3, -50, 4, -50, 6, 2]);
    for (let k = 0; k < 5; k++) { const y = -22 - k * 19, w = 33 - k * 5.4;
      c.fillStyle = '#2f5b40'; c.beginPath(); c.moveTo(0, y - 34); c.quadraticCurveTo(w * 0.5, y - 9, w, y + 2); c.quadraticCurveTo(w * 0.5, y + 6, 0, y + 9); c.quadraticCurveTo(-w * 0.5, y + 6, -w, y + 2); c.quadraticCurveTo(-w * 0.5, y - 9, 0, y - 34); c.fill();
      c.fillStyle = '#4b8055'; c.beginPath(); c.moveTo(0, y - 34); c.quadraticCurveTo(-w * 0.5, y - 9, -w, y + 2); c.quadraticCurveTo(-w * 0.4, y - 1, -w * 0.12, y + 3); c.closePath(); c.fill(); }
  });
  make('oldpine', c => {                                               // a mountain pine: long bare trunk, crown up high
    oval(c, '#26332650', 6, 3, 34, 12); poly(c, '#7c4c33', [-9, 4, -5, -60, -3, -176, 4, -176, 6, -60, 10, 4]); poly(c, '#5a3425', [3, 4, 2, -176, 4, -176, 6, -60, 10, 4]);
    for (let k = 0; k < 13; k++) { const y = -6 - k * 11; line(c, k % 2 ? '#a06a48' : '#4a2a1e', 1.7, [-5 + (k % 3), y, -2 + (k % 3), y - 6]); }
    for (const [x, y, u, v] of [[-3, -112, -34, -132], [3, -124, 36, -146], [-2, -146, -30, -166]]) line(c, '#5a3425', 4, [x, y, u, v]);
    for (const [x, y, a] of [[-38, -134, 20], [39, -148, 21], [-30, -168, 24], [26, -178, 25], [-4, -192, 30], [2, -212, 19]]) { oval(c, '#264a38', x, y, a, a * 0.52); for (let k = -3; k <= 3; k++) line(c, '#264a38', 3, [x + k * a * 0.28, y, x + k * a * 0.36, y - a * 0.62]); oval(c, '#3c6b4a', x - a * 0.2, y - a * 0.16, a * 0.68, a * 0.28); for (let k = -2; k <= 1; k++) line(c, '#5d8f5c', 2, [x + k * a * 0.28, y - a * 0.1, x + k * a * 0.33, y - a * 0.46]); }
  });
  make('stump', c => { oval(c, '#26332650', 3, 2, 23, 9); poly(c, '#6b4430', [-18, 3, -12, -18, 12, -18, 19, 3, 8, 8, -8, 8]); poly(c, '#4d2f22', [3, 8, 4, -18, 12, -18, 19, 3, 8, 8]); oval(c, '#c69a68', 0, -18, 12.5, 6); oval(c, '#a87a4b', 0, -18, 8, 3.6); oval(c, '#c69a68', 0, -18, 4, 1.8); line(c, '#6b8a45', 4, [-14, -6, -11, -15]); });
  make('fern', c => { for (const [a, l, col] of [[-2.8, 23, '#3d6a3c'], [-0.35, 23, '#3d6a3c'], [-2.3, 25, '#558a49'], [-0.85, 25, '#4b7d43'], [-1.57, 24, '#6fa557']] as const) { const x = Math.cos(a) * l, y = Math.sin(a) * l * 0.95; line(c, col, 2, [0, 0, x * 0.6, y * 0.8 - 3, x, y]); for (let k = 2; k < 7; k++) { const q = k / 7, w = 6 * (1 - q) + 1.5; line(c, col, 2, [x * q - w, y * q - 4, x * q, y * q - 1, x * q + w, y * q - 4]); } } });
  make('mushroom', c => { for (const [x, y, k] of [[-7, 0, 0.8], [5, 2, 1], [1, -6, 0.6]]) { line(c, '#f0e2c4', 4 * k, [x, y, x, y - 8 * k]); c.fillStyle = '#6fc7b7'; c.beginPath(); c.ellipse(x, y - 8 * k, 8 * k, 7 * k, 0, Math.PI, 0); c.fill(); oval(c, '#c9f3e8', x - 2 * k, y - 11 * k, 1.8 * k, 1.2 * k); } });
  make('spirit', c => {                                                // a young balete, its roots wrapped around an older tree
    oval(c, '#1c2a2a50', 5, 3, 36, 12); poly(c, '#2f2a30', [-14, 4, -9, -70, 8, -72, 15, 4]);
    for (let k = 0; k < 7; k++) { const x = -20 + k * 6.6; line(c, k % 2 ? '#6d5f62' : '#4b4148', 5, [x * 1.35, 3 + (k % 2) * 3, x * 0.8, -26, x * 0.25 + (k % 2 ? 5 : -5), -52, x * 0.5, -84]); }
    for (const [x, y, a] of [[-32, -92, 25], [32, -96, 26], [0, -118, 34], [-13, -86, 24], [17, -84, 23]]) oval(c, '#1f3d42', x, y, a, a * 0.66);
    for (const [x, y, a] of [[-35, -99, 16], [-5, -128, 21], [27, -105, 16], [-11, -92, 14]]) oval(c, '#356065', x, y, a, a * 0.5);
    for (let k = 0; k < 9; k++) line(c, '#7f7468', 1.6, [-46 + k * 11.5, -84, -45 + k * 11.5, -58 + (k * 17) % 26]); for (const [x, y] of [[-24, -62], [27, -58], [5, -66]]) { oval(c, '#8fe3d244', x, y, 6); oval(c, '#c9f3e8', x, y, 2); }
  });
  make('root', c => { oval(c, '#1c2a2a50', 3, 3, 30, 10); for (const [col, w, d] of [['#2a1c17', 13, 0], ['#5d5055', 9.5, 0], ['#83757a', 3, -2.5]] as const) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(-25, 2 + d); c.quadraticCurveTo(-16, -38 + d, 4, -21 + d); c.quadraticCurveTo(16, -12 + d, 26, 3 + d); c.stroke(); } line(c, '#5f8a6a', 4, [-15, -19, -7, -26]); });
  make('giant', c => {                                                 // the old balete, home of the kapre
    oval(c, '#16202460', 6, 6, 128, 40);
    for (let k = 0; k < 17; k++) { const x = -72 + k * 9; line(c, ['#6b5a52', '#4d3e3b', '#5c4b46'][k % 3], 17, [x * 1.55, 6 + (k % 3) * 8, x * 1.02, -58, x * 0.55, -200]); line(c, '#8c786c', 2.4, [x * 1.55 - 4, 0 + (k % 3) * 8, x * 1.02 - 4, -58, x * 0.55 - 3, -190]); }
    oval(c, '#120d10', 0, -50, 25, 42); oval(c, '#ffb03a33', 0, -40, 15, 24); oval(c, '#ffb03a', -8, -66, 3, 2.4); oval(c, '#ffb03a', 8, -66, 3, 2.4);
    for (const [x, y, a] of [[-112, -214, 72], [112, -216, 72], [0, -272, 104], [-56, -190, 72], [60, -188, 70]]) oval(c, '#1b373a', x, y, a, a * 0.62);
    for (const [x, y, a] of [[-122, -230, 48], [-26, -300, 66], [72, -240, 48], [-46, -212, 48], [134, -228, 34]]) oval(c, '#30575a', x, y, a, a * 0.48);
    for (let k = 0; k < 24; k++) line(c, k % 2 ? '#7f7060' : '#5c5048', 2.4, [-160 + k * 14, -176 - Math.sin(k / 23 * 3.1) * 8, -158 + k * 14, -112 + (k * 29) % 60]);
    for (const [x, y] of [[-116, -150], [-70, -128], [84, -132], [128, -156], [36, -148], [-24, -140]]) { oval(c, '#ffcf7044', x, y, 13); oval(c, '#ffd27a', x, y, 4.4); }
  });
  make('stall', c => {                                                 // Jeseka Soco's shop
    c.translate(0, -16); oval(c, '#2b3a2650', 4, 6, 58, 27); for (const [x, y] of [[-52, 0], [0, -26], [52, 0]]) line(c, '#5a3a28', 5, [x, y, x, y - 110]);
    c.save(); c.translate(-24, 1);                                       // Jeseka Soco, the shopkeeper who talks like a TV host: an original cartoon, not a portrait of anyone
    const SKIN = '#d9a273', HAIR = '#2a1a18', COAT = '#c9385a';
    oval(c, INK, 6, -72, 14.6, 14.4); oval(c, INK, -4.6, -64, 5.4, 7); oval(c, INK, 16.6, -64, 5.4, 7); oval(c, HAIR, 6, -72, 13, 12.8); oval(c, HAIR, -4.4, -64, 4, 5.6); oval(c, HAIR, 16.4, -64, 4, 5.6);   // short wavy hair
    line(c, INK, 8, [6, -60, 6, -54]); poly(c, INK, [-10, -26, -9, -50, -1, -57, 13, -57, 21, -50, 22, -26]); poly(c, COAT, [-8, -26, -7, -49, 0, -55, 12, -55, 19, -49, 20, -26]);
    poly(c, '#f7efe0', [1, -55.4, 11, -55.4, 6, -36]); poly(c, '#9d2744', [0, -55, 2, -55.4, 6, -37, 3, -40]); poly(c, '#9d2744', [12, -55, 10, -55.4, 6, -37, 9, -40]); line(c, SKIN, 5.4, [6, -60, 6, -54.6]); oval(c, '#ffd35e', -3, -46, 1.7);
    oval(c, INK, 6, -69, 10.2, 11); oval(c, SKIN, 6, -69, 8.8, 9.6); poly(c, HAIR, [-3.4, -69, -3, -76, 2, -80, 10, -80, 15, -76, 15.4, -69, 12.6, -74.4, 7, -76, 2, -74.6]); line(c, '#5a3a34', 1.4, [0, -80, 5, -82, 10, -81]);
    for (const x of [2.4, 9.8]) { oval(c, INK, x, -69.4, 1.3, 1.6); line(c, HAIR, 1.2, [x - 1.9, -73, x, -73.7, x + 1.9, -73]); } for (const x of [-0.4, 12.4]) oval(c, '#e0785f70', x, -65.8, 1.8, 1.2);
    poly(c, INK, [2.2, -66, 9.8, -66, 8.4, -62.4, 6, -61.4, 3.6, -62.4]); poly(c, '#ffffff', [3.4, -65.4, 8.6, -65.4, 7.8, -63.6, 4.2, -63.6]); for (const x of [-3.4, 15.4]) oval(c, '#ffd35e', x, -63, 1.5);
    line(c, INK, 8, [18, -47, 25, -40, 22, -51]); line(c, COAT, 5.4, [18, -47, 24.6, -41, 22.4, -49]); line(c, INK, 5, [22, -51, 19.4, -60]); line(c, '#4a4450', 2.8, [22, -51, 19.6, -59]); oval(c, INK, 19, -62, 4.4); oval(c, '#8d8a96', 19, -62, 3.1); oval(c, '#c9c7d0', 18.2, -63, 1.1); oval(c, INK, 22, -52, 3.7); oval(c, SKIN, 22, -52, 2.6);   // her microphone
    c.restore();
    poly(c, '#b98a55', [-54, -2, 0, 25, 0, 1, -54, -26]); poly(c, '#8a6038', [0, 25, 54, -2, 54, -26, 0, 1]); for (let k = 1; k < 7; k++) { line(c, '#94693d', 1.4, [-54 + k * 7.7, -2 + k * 3.85, -54 + k * 7.7, -26 + k * 3.85]); line(c, '#6d4a2b', 1.4, [k * 7.7, 25 - k * 3.85, k * 7.7, 1 - k * 3.85]); }
    poly(c, '#d9b27a', [-57, -27, 0, 2, 57, -27, 45, -33, 0, -10, -45, -33]);
    for (const [x, y, col] of [[-40, -29, '#e5c33e'], [-33, -26, '#d94436'], [-26, -22, '#e5c33e'], [-19, -19, '#6aa84a']] as const) { oval(c, INK, x, y, 5.4); oval(c, col, x, y, 4.2); } for (const [x, y, col] of [[17, -18, '#6fc7b7'], [28, -23, '#d9688a'], [39, -29, '#8fc46a']] as const) { poly(c, INK, [x - 5.5, y + 3, x - 5.5, y - 7, x - 2.6, y - 10, x - 2.6, y - 15, x + 2.6, y - 15, x + 2.6, y - 10, x + 5.5, y - 7, x + 5.5, y + 3]); poly(c, col, [x - 4, y + 1.6, x - 4, y - 6, x + 4, y - 6, x + 4, y + 1.6]); }
    c.translate(0, -32);
    for (let k = 0; k < 6; k++) { const u = k / 6, v = (k + 1) / 6, col = k % 2 ? '#f7e8c9' : '#b8322a', dark = k % 2 ? '#d8c39b' : '#8d231f'; poly(c, col, [-64 + 64 * u, -78 + 32 * u, -64 + 64 * v, -78 + 32 * v, -32 + 32 * v, -112 + 4 * v, -32 + 32 * u, -112 + 4 * u]); poly(c, dark, [64 * u, -46 - 32 * u, 64 * v, -46 - 32 * v, 32 * v, -108 - 4 * v, 32 * u, -108 - 4 * u]); poly(c, col, [-64 + 64 * u, -78 + 32 * u, -64 + 64 * v, -78 + 32 * v, -64 + 64 * (u + v) / 2, -66 + 32 * (u + v) / 2]); poly(c, dark, [64 * u, -46 - 32 * u, 64 * v, -46 - 32 * v, 64 * (u + v) / 2, -34 - 32 * (u + v) / 2]); }
  });
  make('well', c => { oval(c, '#2b3a2650', 3, 3, 28, 12); poly(c, '#6d6a62', [-22, -12, 22, -12, 20, 4, 0, 12, -20, 4]); for (const [x, y] of [[-14, -2], [-3, 3], [9, 2], [16, -4], [-7, -6], [5, -5]]) oval(c, '#8f8b80', x, y, 5, 3); oval(c, '#bdb7a7', 0, -12, 22, 10); oval(c, '#1f3a40', 0, -12, 16, 7); oval(c, '#6fa3a0', -3, -12, 8, 2.4); for (const x of [-20, 20]) line(c, '#5a3a28', 4, [x, -12, x, -52]); line(c, '#74492f', 4, [-20, -44, 20, -44]); line(c, '#d8b264', 1.6, [2, -44, 2, -22]); poly(c, '#74492f', [-4, -24, 8, -24, 6, -14, -2, -14]); poly(c, '#d8b264', [-30, -48, 0, -70, 0, -60, -26, -42]); poly(c, '#a67f3e', [30, -48, 0, -70, 0, -60, 26, -42]); });
  make('elder', c => {                                                 // Ed Calooy, the ghost hunter: an original cartoon, not a portrait of anyone
    const SKIN = '#c08a5e', BLACK = '#2c2b38', VEST = '#4a4560';
    oval(c, '#2b3a2650', 2, 1, 16, 6); for (const x of [-5, 5]) { line(c, INK, 8.4, [x, -24, x, -3]); line(c, '#46506a', 5.8, [x, -24, x, -4]); line(c, INK, 6.6, [x - 1, -1, x + 4, -1]); line(c, '#6b4a34', 4.2, [x - 1, -1.4, x + 4, -1.4]); }
    line(c, INK, 7.6, [-11, -47, -18, -36, -12, -29]); line(c, BLACK, 5, [-11, -47, -18, -36, -13, -30]);              // the arm that holds the beads
    poly(c, INK, [-14, -20, -14, -50, -5, -56, 5, -56, 14, -50, 14, -20]); poly(c, BLACK, [-12, -22, -12, -49, -4, -54, 4, -54, 12, -49, 12, -22]);
    poly(c, VEST, [-12, -22, -12, -49, -6, -53, -4, -22]); poly(c, VEST, [12, -22, 12, -49, 6, -53, 4, -22]); poly(c, '#5f5a7a', [-12, -22, -12, -49, -9.6, -51, -8.6, -22]); line(c, '#e8a92f', 1.6, [-11, -33, -6, -33]); line(c, '#e8a92f', 1.6, [6, -33, 11, -33]);
    for (const [x, y] of [[-5, -51], [-3.4, -47.6], [0, -46], [3.4, -47.6], [5, -51]]) oval(c, '#b8322a', x, y, 1.7); oval(c, '#ffd35e', 0, -42.6, 2.5);
    oval(c, SKIN, -11.6, -29, 3.3); for (let k = 0; k < 5; k++) oval(c, k % 2 ? '#e8a92f' : '#8a4b2a', -12.6 + Math.sin(k * 1.3) * 2, -25 + k * 3, 1.6);
    const g = c.createRadialGradient(21, -65, 1, 21, -65, 12); g.addColorStop(0, '#c9fff2e0'); g.addColorStop(0.5, '#7fe3d066'); g.addColorStop(1, '#7fe3d000'); c.fillStyle = g; c.fillRect(8, -78, 22, 26);
    line(c, INK, 7.6, [11, -47, 19, -47, 20, -57]); line(c, BLACK, 5, [11, -47, 19, -47, 20, -56]);                    // the raised hand that feels for spirits
    for (const [x, y] of [[17, -68], [20, -70], [23, -69], [25.4, -65]]) { line(c, INK, 3.8, [20.6, -61, x, y]); line(c, SKIN, 2.2, [20.6, -61, x, y]); } oval(c, INK, 20.6, -61, 4.6, 4.8); oval(c, SKIN, 20.6, -61, 3.5, 3.7);
    line(c, INK, 8, [0, -57, 0, -53]); line(c, SKIN, 5.6, [0, -58, 0, -53]);
    oval(c, INK, 0, -66, 11.2, 12); oval(c, INK, -10, -65, 3.2, 4); oval(c, INK, 10, -65, 3.2, 4); oval(c, SKIN, -9.8, -65, 2, 2.8); oval(c, SKIN, 9.8, -65, 2, 2.8); oval(c, SKIN, 0, -66, 9.8, 10.6);
    poly(c, '#1d1a20', [-10.6, -67, -11, -73, -7, -79, 1, -80.4, 8, -78, 11, -72.6, 10.6, -67, 8, -72, 2, -73.6, -4, -72.4, -8.4, -71]); line(c, '#4a4450', 1.3, [-5, -77, 1, -78.4, 6, -76.6]);
    for (const x of [-4, 4]) { c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.arc(x, -66.6, 2.3, 0.25, Math.PI - 0.25); c.stroke(); line(c, '#1d1a20', 1.7, [x - 2.6, -70, x + 2.6, -70.4]); }
    line(c, '#935f3c', 1.3, [0, -65, 0.8, -62.6, -0.6, -62.2]); line(c, INK, 1.4, [-2.6, -59.4, 0, -59, 2.6, -59.4]);
  });
  make('banana', c => {
    oval(c, '#2b3a2650', 4, 2, 22, 8); poly(c, '#8fa35a', [-6, 2, -3, -44, 4, -44, 7, 2]); poly(c, '#6f8444', [1, 2, 1, -44, 4, -44, 7, 2]);
    for (const [a, l, col] of [[-2.7, 40, '#4b8a3c'], [-0.45, 40, '#3c7434'], [-2.1, 44, '#6aa84a'], [-1.05, 44, '#4b8a3c'], [-1.6, 40, '#7dbb55']] as const) { c.save(); c.translate(0, -42); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.5, -13, l, 5); c.quadraticCurveTo(l * 0.5, 10, 0, 0); c.fill(); line(c, '#b8d982', 1.4, [2, 0, l * 0.5, -1, l * 0.9, 4]); c.restore(); }
    for (let k = 0; k < 4; k++) oval(c, '#e5c33e', 6 + k * 3, -33 + (k % 2) * 4, 2.4, 6, 0.3);
  });
  make('balete', c => {
    oval(c, '#2b3a2660', 6, 4, 70, 20);
    for (let k = 0; k < 9; k++) { const x = -34 + k * 8.5; line(c, k % 2 ? '#6b4c3b' : '#523829', 10, [x * 1.4, 4 + (k % 3) * 4, x, -36, x * 0.5, -100]); }
    oval(c, '#1d1512', 0, -34, 11, 19); oval(c, '#9fe0cf', -4, -39, 2); oval(c, '#9fe0cf', 5, -39, 2);
    for (const [x, y, a] of [[-52, -112, 42], [52, -112, 42], [0, -140, 52], [-24, -100, 40], [28, -98, 40]]) oval(c, '#24483a', x, y, a, a * 0.7);
    for (const [x, y, a] of [[-58, -122, 28], [-8, -156, 34], [40, -124, 26], [-20, -116, 26]]) oval(c, '#3d6b4c', x, y, a, a * 0.55);
    for (let k = 0; k < 12; k++) line(c, '#7f6a4d', 1.8, [-72 + k * 13, -94, -70 + k * 13, -60 + (k * 17) % 34]);
  });
  make('rock', c => { oval(c, '#2b3a2650', 3, 2, 23, 9); poly(c, '#7d7c74', [-21, 2, -15, -15, 0, -24, 14, -17, 21, 0, 7, 8, -10, 8]); poly(c, '#a6a496', [-21, 2, -15, -15, 0, -24, 5, -11, -8, -3]); line(c, '#6b8a45', 4, [-13, -14, -1, -22, 6, -20]); });
  make('hut', c => {
    oval(c, '#2b3a2650', 6, 8, 84, 34);
    for (const [x, y] of [[-58, -2], [0, 26], [58, -2], [0, -26]]) line(c, '#5a3a28', 6, [x, y, x, y - 28]);
    poly(c, '#b98a55', [-64, -30, 0, 2, 0, -44, -64, -74]); poly(c, '#8a6038', [0, 2, 64, -30, 64, -74, 0, -44]);
    for (let k = 1; k < 8; k++) { line(c, '#94693d', 1.4, [-64 + k * 8, -30 + k * 4, -64 + k * 8, -74 + k * 4]); line(c, '#6d4a2b', 1.4, [k * 8, 2 - k * 4, k * 8, -44 - k * 4]); }
    poly(c, '#3a2318', [-42, -19, -22, -9, -22, -40, -42, -50]); poly(c, '#ffd27a', [22, -26, 42, -36, 42, -54, 22, -44]); line(c, '#5a3a28', 2, [32, -31, 32, -49]);
    poly(c, '#d8b264', [-82, -62, 0, -22, 0, -128, -30, -118]); poly(c, '#a67f3e', [0, -22, 82, -62, 30, -118, 0, -128]);
    for (let k = 1; k < 9; k++) { const u = k / 9; line(c, '#bd954b', 1.6, [-82 * (1 - u), -62 + 40 * u, -30 * (1 - u), -118 - 10 * u]); line(c, '#8b6831', 1.6, [82 * (1 - u), -62 + 40 * u, 30 * (1 - u), -118 - 10 * u]); }
    line(c, '#6d4a2b', 5, [-32, -118, 0, -129, 32, -118]); for (let k = 0; k < 8; k++) poly(c, ['#b8322a', '#e8a92f'][k % 2], [k * 7 - 58, -47 + k * 3.5, k * 7 - 51, -43.5 + k * 3.5, k * 7 - 54.5, -34 + k * 3.5]);
  });
  make('fire', c => { oval(c, '#ffcf7040', 0, 0, 29, 15); for (let k = 0; k < 8; k++) oval(c, k % 2 ? '#8f8b80' : '#6d6a62', Math.cos(k * 0.785) * 17, Math.sin(k * 0.785) * 8, 5, 4); line(c, '#5a3a28', 5, [-10, 3, 9, -5]); line(c, '#74492f', 5, [-9, -5, 10, 3]); oval(c, '#e8562a', 0, -10, 9, 13); oval(c, '#ffb13d', 0, -8, 6, 9); oval(c, '#fff0b0', 0, -5, 3, 5); });
  make('lantern', c => { oval(c, '#ffcf7038', 0, 0, 19, 8); line(c, '#5a3a28', 4, [0, 0, 0, -56]); oval(c, '#ffd27a55', 0, -62, 18); for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.571; poly(c, k % 2 ? '#e8a92f' : '#d94436', [0, -62, Math.cos(a - 0.5) * 6, -62 + Math.sin(a - 0.5) * 6, Math.cos(a) * 15, -62 + Math.sin(a) * 15, Math.cos(a + 0.5) * 6, -62 + Math.sin(a + 0.5) * 6]); } oval(c, '#fff0b0', 0, -62, 4); });
}

/* ---------- Baboy-ramo ---------- */
/** pose: walk 0-5, winding up 6, biting 7 */
function boar(c: Ctx, pose: number, alpha: boolean) {
  const a = pose / 6 * Math.PI * 2, up = pose === 6, bite = pose === 7, body = alpha ? '#4c3a46' : '#6b4b3c', dark = alpha ? '#33262f' : '#4a3229', lit = alpha ? '#6b5463' : '#8c6650', mist = alpha ? '#c58bf0' : '#8fe3d2';
  for (const [x, p, col] of [[-17, 0, dark], [15, 3.1, dark], [-12, 3.1, body], [20, 0, body]] as const) { const d = pose < 6 ? Math.sin(a + p) * 5 : 0; line(c, col, 7, [x, -18, x + d, -4]); line(c, INK, 6, [x + d, -2, x + d + 2, -2]); }
  c.save(); if (up) { c.translate(-6, 0); c.rotate(-0.13); } if (bite) { c.translate(9, 0); c.rotate(0.1); }
  oval(c, body, -2, -27, 28, 17); oval(c, dark, 0, -20, 24, 10); oval(c, lit, -6, -35, 19, 7, -0.1);
  line(c, dark, 3, [-28, -32, -35, -37, -33, -43]);
  for (let k = 0; k < 8; k++) { const x = -23 + k * 6, y = -39 - Math.sin(k / 7 * 3.1) * 6; poly(c, k % 2 ? mist : dark, [x - 4, y + 5, x - 7, y - 8 - (k % 3) * 3, x + 4, y + 4]); }
  oval(c, body, 24, -29, 15, 13); poly(c, dark, [14, -39, 13, -51, 23, -41]); poly(c, lit, [20, -40, 23, -51, 28, -39]);
  const jaw = bite ? 3 : 0; poly(c, dark, [30, -24 + jaw, 44, -23 + jaw, 43, -17 + jaw, 28, -17 + jaw]); poly(c, lit, [28, -36, 45, -30, 46, -21, 30, -21]); oval(c, '#c98879', 45, -26, 4, 5.5); oval(c, INK, 45.5, -27.5, 1.2); oval(c, INK, 45.5, -24, 1.2);
  line(c, '#fff3d6', alpha ? 5 : 3.6, alpha ? [34, -20, 43, -23, 44, -37] : [35, -20, 41, -23, 41, -31]);
  oval(c, mist, 27, -34, 3.4, 2.6); oval(c, '#fff', 28, -34, 1.3);
  if (alpha) { line(c, '#d8a5a0', 2, [16, -36, 24, -22]); line(c, '#d8a5a0', 2, [-14, -38, -6, -26]); }
  c.restore();
}

export function paintAll(s: Phaser.Scene, m: GameMap) {
  for (let k = 0; k < LAND.pieces; k++) paintLand(s, m, k);
  paintProps(s); paintSigbin(s); paintGrove(s);
  paintSwords(s); paintBows(s);
  for (const kind of ['boar', 'alpha']) for (let p = 0; p < 8; p++) sheet(s, `${kind}-${p}`, FOE.boar.w, FOE.boar.h, c => { c.translate(FOE.boar.w / 2, FOE.boar.foot); boar(c, p, kind === 'alpha'); });
  sheet(s, 'shadow', 60, 30, c => oval(c, '#1c241e', 30, 15, 27, 12));
  // A soft shaft of light over Unique, Elite and Epic loot, taller for the better ones
  sheet(s, 'beam', 40, 130, c => { for (let k = 0; k < 9; k++) { const w = 34 - k * 3.6, g = c.createLinearGradient(0, 0, 0, 130); g.addColorStop(0, '#ffffff00'); g.addColorStop(0.75, '#ffffff16'); g.addColorStop(1, '#ffffff30'); c.fillStyle = g; c.beginPath(); c.moveTo(20 - w / 2, 0); c.lineTo(20 + w / 2, 0); c.lineTo(20 + w / 2, 124); c.ellipse(20, 124, w / 2, 5, 0, 0, Math.PI); c.closePath(); c.fill(); } });
  sheet(s, 'ring', 60, 32, c => { c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.ellipse(30, 16, 25, 12, 0, 0, 7); c.stroke(); });
  sheet(s, 'spark', 12, 12, c => oval(c, '#ffffff', 6, 6, 5));
  sheet(s, 'mist', 256, 128, c => { c.scale(1, 0.5); const g = c.createRadialGradient(128, 128, 5, 128, 128, 126); g.addColorStop(0, '#f1f8f2cc'); g.addColorStop(1, '#f1f8f200'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); });
}
