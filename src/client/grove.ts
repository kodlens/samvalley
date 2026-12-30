import type Phaser from 'phaser';
import { INK, line, oval, poly, sheet, type Ctx } from './paint';
import { hash } from '../shared/map';
import { FOE } from './sigbin';

/**
 * The creatures of the spirit tree grove, taken from Filipino folklore and drawn in SamValley's own design.
 * All face right. Poses: walk 0-5, winding up 6, attacking 7.
 */
const curve = (c: Ctx, col: string, w: number, p: number[]) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); c.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); c.stroke(); };
const limb = (c: Ctx, w: number, p: number[], main: string, shade: string) => { line(c, INK, w + 3, p); line(c, shade, w, p); line(c, main, w * 0.62, p.map((v, i) => i % 2 ? v : v - w * 0.12)); };
const blob = (c: Ctx, col: string, p: number[]) => { c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.stroke(); poly(c, col, p); };
const gait = (pose: number) => { const a = pose / 6 * Math.PI * 2; return { a, walk: pose < 6, up: pose === 6, hit: pose === 7, bob: pose < 6 ? -Math.abs(Math.sin(a)) * 2.5 : 0 }; };

/* ---------- Tiyanak ---------- */
/** The trick: a crying bundle left on the ground. */
function bundle(c: Ctx) {
  oval(c, INK, 0, -12, 25, 14); oval(c, '#c9b48f', 0, -12, 23, 12); oval(c, '#a48d68', 2, -8, 20, 7); oval(c, '#e2d1ac', -5, -17, 14, 5);
  curve(c, '#8d231f', 2.4, [-20, -14, -8, -4, 6, -4, 21, -13]); curve(c, '#8d231f', 2.4, [-17, -19, -6, -10, 6, -10, 18, -19]);
  oval(c, INK, 13, -18, 9.6, 8.6); oval(c, '#3a2c2a', 13, -18, 8, 7); for (const x of [10.5, 16]) { oval(c, '#ff5a3c', x, -18.5, 1.5, 1.2); }
}
function tiyanak(c: Ctx, pose: number) {
  const { a, walk, up, hit, bob } = gait(pose), S = '#8fa08a', D = '#64745f', L = '#b7c6ae', push = hit ? 10 : up ? -5 : 0, low = up ? 5 : hit ? -5 : 0;
  for (const [x, p] of [[-8, 0], [7, 3.1]]) { const f = x + (walk ? Math.sin(a + p) * 7 : 0), l = walk ? Math.max(0, Math.cos(a + p)) * 4 : 0; limb(c, 6, [x + push * 0.4, -18 + bob, x + 5, -10 - l, f, -2 - l], S, D); line(c, INK, 3.4, [f - 1, -1 - l, f + 6, -1 - l]); }
  c.save(); c.translate(push, bob + low);
  limb(c, 5, hit ? [-4, -28, 10, -36, 27, -30] : [-4, -28, -12, -18, -5, -10], S, D);
  oval(c, INK, -1, -24, 14, 12.6); oval(c, S, -1, -24, 12.4, 11); oval(c, D, 1, -20, 10.5, 6.6);
  blob(c, '#c9b48f', [-14, -24, 12, -22, 11, -13, 4, -10, -3, -14, -10, -10, -15, -15]); line(c, '#8d231f', 2, [-13, -20, 11, -18]);   // what is left of its blanket
  oval(c, INK, 7, -44, 20, 17.5); oval(c, S, 7, -44, 18.2, 15.8); oval(c, L, 1, -51, 10, 5.4, -0.3); oval(c, D, 11, -34, 12, 5.5);
  for (const m of [-1, 1]) blob(c, m < 0 ? S : D, m < 0 ? [-9, -48, -24, -58, -15, -39] : [22, -51, 33, -62, 25, -42]);
  for (const [x, y, u, v] of [[-2, -59, -8, -66], [5, -61, 4, -69], [11, -60, 15, -67]]) line(c, INK, 2, [x, y, u, v]);
  for (const x of [3, 16]) { oval(c, INK, x, -46, 5.2, 5); oval(c, '#ff5a3c', x + 0.5, -46, 3.7, 3.5); oval(c, '#ffe0a0', x + 1.2, -46.6, 1.3, 2); } line(c, INK, 2.2, [-3, -53, 6, -50]); line(c, INK, 2.2, [21, -53, 13.5, -50]);
  const jaw = hit ? 11 : up ? 7 : 3.5; oval(c, INK, 10, -35, 10.5, jaw); for (let k = 0; k < 6; k++) { const x = 2.4 + k * 3; poly(c, '#fff3d6', [x, -36 - jaw * 0.6, x + 2.4, -36 - jaw * 0.6, x + 1.2, -32 - jaw * 0.3]); }
  limb(c, 5, hit ? [6, -28, 20, -30, 35, -22] : up ? [6, -28, 14, -38, 22, -48] : [6, -28, 16, -22, 18, -13], S, D);
  const [hx, hy] = hit ? [35, -22] : up ? [22, -48] : [18, -13]; for (const v of [-4, 0, 4]) line(c, '#efe3c8', 2, [hx, hy, hx + 6, hy + v]);
  c.restore();
}

/* ---------- Tikbalang ---------- */
function tikbalang(c: Ctx, pose: number) {
  const { a, walk, up, hit, bob } = gait(pose), S = '#7a4f3a', D = '#553326', L = '#9d6b4d', MANE = '#231a24', lean = hit ? 26 : up ? -6 : 5, drop = hit ? 16 : up ? 9 : 0;
  // Legs far too long for its body, on hooves
  for (const [hip, p, far] of [[6, 3.1, 1], [-7, 0, 0]] as const) {
    const f = hit ? (far ? 34 : -46) : up ? (far ? 20 : -20) : hip + Math.sin(a + p) * 20, l = walk ? Math.max(0, Math.cos(a + p)) * 9 : hit && !far ? 14 : 0, h = [hip, -64 + bob + drop], k = [(hip + f) / 2 + 13, -40 + drop * 0.7 - l], n = [f - 5, -17 - l];
    limb(c, 9, [...h, ...k, ...n, f, -5 - l], far ? D : S, far ? '#40261c' : D); poly(c, INK, [f - 5, -8 - l, f + 5, -8 - l, f + 9, 1 - l, f - 7, 1 - l]); poly(c, '#5d5560', [f - 3.4, -7 - l, f + 3.6, -7 - l, f + 6.6, -0.6 - l, f - 5, -0.6 - l]);
  }
  c.save(); c.translate(0, bob + drop); const top = [lean, -103];
  limb(c, 7.5, hit ? [top[0] + 8, -98, 30, -84, 14, -66] : up ? [top[0] + 8, -98, 26, -78, 36, -98] : [top[0] + 8, -98, 24, -82, 27 + Math.sin(a) * 5, -54], D, '#40261c');
  curve(c, MANE, 6, [-8, -66, -26, -66, -30, -48, -27 + Math.sin(a) * 3, -34]);
  blob(c, S, [-11, -62, 11, -62, top[0] + 17, -100, top[0] + 9, -110, top[0] - 11, -109, top[0] - 17, -98]); poly(c, D, [3, -62, 11, -62, top[0] + 17, -100, top[0] + 9, -110, top[0] + 3, -96]);
  for (const v of [-92, -85, -78]) line(c, D, 1.8, [lean * 0.6 - 7, v, lean * 0.6 + 2, v + 1.5]); oval(c, L, top[0] - 8, -101, 6, 4);
  blob(c, '#3d5a4a', [-12, -68, 12, -68, 14, -50, 5, -44, 0, -51, -6, -43, -13, -51]); line(c, '#e8a92f', 2, [-12, -66, 12, -66]);
  // Horse head and mane
  const hx = top[0] + (hit ? 15 : 8), hy = hit ? -114 : up ? -114 : -127; limb(c, 12, [top[0], -106, hx - 3, hy + 6], S, D);
  c.save(); c.translate(hx, hy); c.rotate(hit ? 0.35 : up ? 0.75 : 0.2);
  for (let k = 0; k < 6; k++) curve(c, MANE, 6, [-3 - k, -12 + k * 5, -14, -13 + k * 5, -19, -5 + k * 6, -25 - (hit ? 10 : 0) + Math.sin(a + k) * 2, 1 + k * 6]);
  blob(c, S, [-9, -10, 2, -14, 13, -8, 32, 5, 34, 13, 27, 17, 9, 11, -6, 12]); poly(c, D, [-6, 12, 9, 11, 27, 17, 34, 13, 14, 6, -4, 3]); poly(c, L, [0, -12, 12, -7, 26, 2, 10, -2]);
  blob(c, S, [-6, -10, -7, -26, 1, -13]); blob(c, D, [2, -13, 5, -28, 9, -11]); oval(c, INK, 9, -3, 4.2, 3.4); oval(c, '#ff8a3a', 9.6, -3, 2.8, 2.2); oval(c, '#fff0b0', 10.2, -3.4, 1); oval(c, INK, 29.5, 8, 1.6, 2); line(c, INK, 1.8, [18, 13, 30, 14]); for (const x of [20, 24, 28]) poly(c, '#efe3c8', [x, 12.4, x + 2.6, 12.8, x + 1.2, 16]);
  if (hit || up) for (const k of [0, 1]) oval(c, '#ffffff66', 40 + k * 7, 9 - k * 3, 4 + k * 2, 3 + k);
  c.restore();
  const hand = hit ? [-30, -80] : up ? [-16, -62] : [-14 - Math.sin(a) * 6, -52]; limb(c, 8, [top[0] - 13, -99, hit ? -4 : -19, hit ? -92 : -78, ...hand], S, D); for (const v of [-4, 0, 4]) line(c, '#efe3c8', 2.2, [hand[0], hand[1], hand[0] + v, hand[1] + 8]);
  c.restore();
}

/* ---------- Kapre ---------- */
function kapre(c: Ctx, pose: number) {
  const { a, walk, up, hit, bob } = gait(pose), S = '#4a3a33', D = '#30241f', L = '#6b5548', lean = hit ? 12 : up ? -8 : 0, fur = (x: number, y: number, k = 1) => line(c, D, 2.6, [x, y, x - 3 * k, y + 8, x + 1, y + 5]);
  for (const [hip, p, far] of [[20, 3.1, 1], [-20, 0, 0]] as const) {
    const f = hip * 1.15 + (walk ? Math.sin(a + p) * 13 : 0), l = walk ? Math.max(0, Math.cos(a + p)) * 7 : 0; limb(c, 27, [hip * 0.8, -76 + bob, hip + 7, -44 - l, f, -14 - l], far ? D : S, far ? '#231a16' : D);
    blob(c, far ? D : S, [f - 14, -14 - l, f + 12, -14 - l, f + 25, -2 - l, f + 23, 4 - l, f - 15, 4 - l]); for (const t of [8, 14, 20]) oval(c, '#c9b48f', f + t, 1 - l, 2.6, 2);
  }
  c.save(); c.translate(lean, bob * 1.4);
  const farHand = hit ? [82, -66] : up ? [52, -196] : [60 + Math.sin(a) * 6, -72]; limb(c, 23, [38, -150, up ? 70 : 66, up ? -158 : -112, ...farHand], D, '#231a16'); oval(c, INK, farHand[0], farHand[1], 15, 14); oval(c, D, farHand[0], farHand[1], 13, 12);
  blob(c, S, [-36, -74, 36, -74, 52, -128, 50, -158, 28, -174, -28, -174, -52, -158, -53, -126]); poly(c, D, [12, -74, 36, -74, 52, -128, 50, -158, 28, -174, 22, -130]); oval(c, L, -22, -146, 17, 11, -0.3); oval(c, D, 3, -98, 23, 15);
  for (let k = 0; k < 22; k++) fur(-40 + hash(k, 3) * 80, -160 + hash(7, k) * 72);
  // A wrap of balete roots and leaves
  blob(c, '#3d5a3c', [-39, -84, 39, -84, 42, -56, 26, -44, 14, -56, 2, -40, -12, -55, -26, -43, -42, -57]); for (let k = 0; k < 8; k++) oval(c, k % 2 ? '#5d8f4c' : '#2c4530', -33 + k * 9.5, -66 + (k % 3) * 5, 6, 3.6, 0.8); line(c, '#8a6a48', 6, [-39, -84, 0, -79, 39, -84]);
  // Head, sunk between the shoulders, with a long beard
  const y = -188; oval(c, INK, 7, y, 32, 30); oval(c, S, 7, y, 30, 28); oval(c, D, 13, y + 12, 23, 14); for (let k = 0; k < 11; k++) line(c, INK, 5, [-20 + k * 5, y - 21 - Math.sin(k / 10 * 3.1) * 8, -25 + k * 5.4, y - 33 - Math.sin(k / 10 * 3.1) * 9 - (k % 3) * 3]);
  oval(c, S, -23, y, 6, 9); oval(c, L, 1, y - 12, 18, 6); line(c, INK, 6, [-7, y - 8, 9, y - 4]); line(c, INK, 6, [32, y - 8, 18, y - 4]);
  for (const x of [3, 24]) { oval(c, INK, x, y + 0.5, 6.4, 5); oval(c, '#ffb03a', x + 0.6, y + 0.8, 4.5, 3.4); oval(c, '#fff3c4', x + 1.4, y + 0.4, 1.6); } oval(c, L, 15, y + 9, 7.5, 5.5); oval(c, D, 12, y + 11, 1.8); oval(c, D, 18, y + 11, 1.8);
  for (let k = 0; k < 8; k++) curve(c, k % 2 ? INK : D, 7, [-11 + k * 6.4, y + 18, -12 + k * 6.4, y + 32, -5 + k * 5, y + 38, -2 + k * 4.4, y + 50 - Math.abs(k - 3.5) * 4]);
  if (hit || up) { oval(c, INK, 14, y + 20, 12, 7); for (const x of [7, 12, 17]) poly(c, '#efe3c8', [x, y + 14.6, x + 4, y + 14.6, x + 2, y + 20]); }
  line(c, INK, 10, [20, y + 19, 46, y + 13]); line(c, '#8a5a35', 7, [20, y + 19, 44, y + 13.4]); line(c, '#b98a55', 2, [22, y + 16.6, 42, y + 12]); oval(c, '#ff6a2a', 46, y + 13, 5, 5); oval(c, '#ffd873', 47, y + 12.4, 2.6);   // his great rolled tobacco
  for (const [k, r] of [[0, 5], [1, 7], [2, 10]]) oval(c, '#d9d4cc44', 52 + k * 6 + Math.sin(a + k) * 2, y - 1 - k * 13, r * 1.3, r);
  const hand = hit ? [70, -52] : up ? [-40, -206] : [-62 - Math.sin(a) * 6, -70]; limb(c, 25, [-42, -152, hit ? 10 : -74, hit ? -112 : up ? -166 : -112, ...hand], S, D); oval(c, INK, hand[0], hand[1], 17, 15.6); oval(c, S, hand[0], hand[1], 15, 13.6); oval(c, L, hand[0] - 4, hand[1] - 5, 6, 4);
  c.restore();
}

export function paintGrove(s: Phaser.Scene) {
  const make = (kind: 'tiyanak' | 'tikbalang' | 'kapre', key: string, f: (c: Ctx) => void) => sheet(s, `${kind}-${key}`, FOE[kind].w, FOE[kind].h, c => { c.translate(FOE[kind].w / 2, FOE[kind].foot); f(c); });
  for (let p = 0; p < 8; p++) { make('tiyanak', `${p}`, c => tiyanak(c, p)); make('tikbalang', `${p}`, c => tikbalang(c, p)); make('kapre', `${p}`, c => kapre(c, p)); }
  make('tiyanak', 'cry', bundle);
}
