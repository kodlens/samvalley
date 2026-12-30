import type Phaser from 'phaser';

/** Small drawing helpers shared by all the art files. */
export type Ctx = CanvasRenderingContext2D;
export const INK = '#2a1c17', Q = 2;

export const poly = (c: Ctx, fill: string, pts: number[]) => { c.fillStyle = fill; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
export const oval = (c: Ctx, fill: string, x: number, y: number, a: number, b = a, r = 0) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill(); };
export const line = (c: Ctx, col: string, w: number, pts: number[]) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); };

export function sheet(s: Phaser.Scene, key: string, w: number, h: number, paint: (c: Ctx) => void) {
  const t = s.textures.createCanvas(key, w * Q, h * Q)!, c = t.getContext(); c.scale(Q, Q); paint(c); t.refresh();
}
