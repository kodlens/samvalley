import { CAMP, COUNTER, DEEP, ELDER, WIDE, index, type GameMap, type Ground, type Point } from '../shared/map';
import { LEVEL_CAP, PACKS, type Pack } from '../shared/data';
import { counts } from '../shared/quests';
import type { World } from '../shared/world';

/** The whole valley is painted once on a sheet of this size, seen from the same side as the game. */
const TILE = 8, SHEET = { w: (WIDE + DEEP) * TILE, h: (WIDE + DEEP) * TILE / 2 };
/** From a place in the valley to a place on the sheet, and back. */
export const onSheet = (p: Point): Point => ({ x: (p.x - p.y + DEEP) * TILE, y: (p.x + p.y) * TILE / 2 });
export function fromSheet(s: Point): Point | null {
  const d = s.x / TILE - DEEP, sum = s.y * 2 / TILE, p = { x: (sum + d) / 2, y: (sum - d) / 2 };
  return p.x >= 0 && p.y >= 0 && p.x < WIDE && p.y < DEEP ? p : null;
}
/** How a group compares to the hero: too weak to teach much, a fair fight, one to be careful with, or too strong. */
export type Threat = 'weak' | 'fair' | 'careful' | 'strong';
export const threat = (pack: Pack, level: number): Threat => {
  const over = pack.level - level;
  return pack.kind === 'kapre' ? level < LEVEL_CAP ? 'strong' : 'careful' : over >= 2 ? 'strong' : over === 1 || pack.kind === 'alpha' ? 'careful' : over > -4 ? 'fair' : 'weak';
};
const TONE: Record<Threat, string> = { weak: '#c9c1b2', fair: '#a5e08c', careful: '#ffd35e', strong: '#ff8a76' };
const GROUND: Record<Ground, string> = { grass: '#86a753', path: '#dcb87f', paddy: '#6ea7a4', needles: '#5d7345', moss: '#48695f' };
const INK = '#2a1c17', CREAM = '#f7e8c9';
/** The area names stand beside the valley, so they never cover a group. These are places on the sheet. */
const LABELS: { at: Point; name: string; levels: string }[] = [
  { at: { x: 250, y: 62 }, name: 'Rice Terraces', levels: 'Level 1 to 5' }, { at: { x: 225, y: 480 }, name: 'Pine Forest', levels: 'Level 5 to 8' }, { at: { x: 1060, y: 510 }, name: 'Spirit Tree Grove', levels: 'Level 9 to 12' },
];

function paintSheet(m: GameMap): HTMLCanvasElement {
  const e = document.createElement('canvas'); e.width = SHEET.w; e.height = SHEET.h; const c = e.getContext('2d')!;
  const tile = (x: number, y: number, color: string) => { const p = onSheet({ x, y }), T = TILE; c.fillStyle = color; c.beginPath(); c.moveTo(p.x, p.y - 0.4); c.lineTo(p.x + T + 0.6, p.y + T / 2); c.lineTo(p.x, p.y + T + 0.4); c.lineTo(p.x - T - 0.6, p.y + T / 2); c.fill(); };
  for (let y = 0; y < DEEP; y++) for (let x = 0; x < WIDE; x++) { const i = index(x, y); tile(x, y, GROUND[m.ground[i]]); if (m.height[i]) tile(x, y, `rgba(255,246,205,${m.height[i] * 0.07})`); }
  c.strokeStyle = '#5a4028'; c.lineWidth = 2; c.beginPath();                          // the walls between the terraces
  for (let y = 1; y < DEEP; y++) for (let x = 1; x < WIDE; x++) {
    const i = index(x, y), a = onSheet({ x, y }); if (m.stair[i]) continue;
    if (m.height[i] !== m.height[index(x, y - 1)]) { const b = onSheet({ x: x + 1, y }); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); }
    if (m.height[i] !== m.height[index(x - 1, y)]) { const b = onSheet({ x, y: y + 1 }); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); }
  }
  c.stroke();
  for (const p of [...m.props].sort((a, b) => a.x + a.y - b.x - b.y)) {
    const s = onSheet({ x: p.x + 0.5, y: p.y + 0.5 });
    if (p.kind === 'hut') { c.fillStyle = '#7a4a2a'; c.beginPath(); c.moveTo(s.x, s.y - 15); c.lineTo(s.x + 15, s.y + 1); c.lineTo(s.x, s.y + 8); c.lineTo(s.x - 15, s.y + 1); c.fill(); c.fillStyle = '#d9aa5c'; c.beginPath(); c.moveTo(s.x, s.y - 15); c.lineTo(s.x + 15, s.y + 1); c.lineTo(s.x, s.y + 4); c.fill(); }
    else if (p.kind === 'giant') { c.fillStyle = '#263f44'; c.beginPath(); c.ellipse(s.x, s.y - 12, 27, 18, 0, 0, 7); c.fill(); }
    else if (['pine', 'oldpine', 'spirit', 'balete', 'banana'].includes(p.kind)) { c.fillStyle = p.kind === 'spirit' ? '#2d4a50' : p.kind === 'banana' ? '#55853a' : '#34553c'; c.beginPath(); c.moveTo(s.x, s.y - 12); c.lineTo(s.x + 5, s.y + 1); c.lineTo(s.x - 5, s.y + 1); c.fill(); }
    else if (p.kind === 'rock' || p.kind === 'stump') { c.fillStyle = '#7d7c74'; c.fillRect(s.x - 2.5, s.y - 3, 5, 4); }
  }
  return e;
}

/** Draws the sheet and everything that moves on it. `at` turns a place in the valley into a place on this canvas. */
function draw(c: CanvasRenderingContext2D, w: World, at: (p: Point) => Point, size: { w: number; h: number }, big: boolean) {
  const h = w.hero, words = (t: string, x: number, y: number, px: number, color: string, wide = 4) => { c.font = `800 ${px}px "Alegreya Sans",sans-serif`; c.lineWidth = wide; c.strokeStyle = INK; c.strokeText(t, x, y); c.fillStyle = color; c.fillText(t, x, y); };
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const { quest, state } = w.quest, hunted = (p: Pack) => state === 'active' && counts(quest.goal, p); let near: { s: Point; far: number; seen: boolean } | null = null;
  for (const p of PACKS) {
    const s = at({ x: p.x + 0.5, y: p.y + 0.5 }), boss = p.kind === 'kapre' || p.kind === 'alpha', r = (big ? 10 : 8) + (boss ? 2 : 0);
    if (hunted(p)) {                                                                  // a gold ring around the groups the quest asks for
      const far = Math.hypot(p.x - h.x, p.y - h.y), seen = s.x > 0 && s.y > 0 && s.x < size.w && s.y < size.h; if (!near || (seen && !near.seen) || (seen === near.seen && far < near.far)) near = { s, far, seen };
      c.fillStyle = '#ffd35e'; c.beginPath(); c.arc(s.x, s.y, r + (boss ? 7.5 : 4), 0, 7); c.fill();
    }
    if (s.x < -r || s.y < -r || s.x > size.w + r || s.y > size.h + r) continue;
    c.fillStyle = INK; c.beginPath();
    if (boss) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, d = k % 2 ? r : r + 4; c.lineTo(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d); } else c.arc(s.x, s.y, r, 0, 7);
    c.fill(); c.font = `800 ${big ? 14 : 12}px "Alegreya Sans",sans-serif`; c.fillStyle = TONE[threat(p, h.level)]; c.fillText(`${p.level}`, s.x, s.y + 0.5);
    if (big && boss) words(p.kind === 'kapre' ? 'Kapre' : 'Alpha', s.x, s.y + (p.kind === 'kapre' ? -22 : 22), 14, TONE[threat(p, h.level)]);
  }
  if (h.path.length) {                                                                 // the way the hero is walking
    c.beginPath(); for (const p of [h, ...h.path]) { const s = at(p); c.lineTo(s.x, s.y); }
    c.setLineDash([5, 5]); c.lineWidth = 3; c.strokeStyle = CREAM; c.stroke(); c.setLineDash([]);
    const e = at(h.path[h.path.length - 1]); c.lineWidth = 2.5; c.beginPath(); c.arc(e.x, e.y, 5, 0, 7); c.stroke();
  }
  if (!big && near && !near.seen) {                                                     // the nearest one is off the small map: point the way
    const a = Math.atan2(near.s.y - size.h / 2, near.s.x - size.w / 2), k = Math.min((size.w / 2 - 14) / Math.abs(Math.cos(a) || 1e-6), (size.h / 2 - 14) / Math.abs(Math.sin(a) || 1e-6));
    c.save(); c.translate(size.w / 2 + Math.cos(a) * k, size.h / 2 + Math.sin(a) * k); c.rotate(a); c.beginPath(); c.moveTo(11, 0); c.lineTo(-7, -9); c.lineTo(-3, 0); c.lineTo(-7, 9); c.closePath(); c.fillStyle = '#ffd35e'; c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.fill(); c.restore();
  }
  const news = state === 'new' ? '!' : state === 'ready' ? '?' : '';
  for (const [p, letter, color] of [[COUNTER, '$', '#e8a92f'], [ELDER, news || 'L', news ? '#ffd35e' : CREAM]] as const) {
    let s = at(p); if (!big) { const away = Math.hypot(h.x - CAMP.x, h.y - CAMP.y) > 16; if (away && (letter === 'L' || (letter === '$' && news))) continue; s = { x: Math.max(12, Math.min(size.w - 12, s.x)), y: Math.max(12, Math.min(size.h - 12, s.y)) }; }   // the shop waits at the edge of the small map
    c.fillStyle = color; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.roundRect(s.x - 9, s.y - 9, 18, 18, 5); c.fill(); c.stroke(); c.font = '800 14px "Alegreya Sans",sans-serif'; c.fillStyle = INK; c.fillText(letter, s.x, s.y + 1);
  }
  if (big) for (const l of LABELS) { const s = { x: l.at.x * size.w / SHEET.w, y: l.at.y * size.w / SHEET.w }; c.lineWidth = 6; c.strokeStyle = INK; c.font = '600 23px "Grenze Gotisch",Georgia,serif'; c.strokeText(l.name, s.x, s.y); c.fillStyle = CREAM; c.fillText(l.name, s.x, s.y); words(l.levels, s.x, s.y + 19, 14, '#ffd35e'); }
  if (big) { const s = at({ x: 33, y: 39 }); words('Lantern Town', s.x, s.y, 14, CREAM); }
  if (w.alive) { const s = at(h); c.fillStyle = '#e2453a'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(s.x, s.y, 6.5, 0, 7); c.fill(); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.arc(s.x, s.y, 8.5, 0, 7); c.stroke(); }
}

let world: World, sheet: HTMLCanvasElement, last = 0, shown = false;
const $ = (id: string) => document.getElementById(id)!;
/** Get a canvas ready at its size on screen, sharp on every display. */
function ready(e: HTMLCanvasElement) {
  const w = e.clientWidth, h = e.clientHeight, sharp = Math.min(2, window.devicePixelRatio || 1); if (!w || !h) return null;
  if (e.width !== Math.round(w * sharp) || e.height !== Math.round(h * sharp)) { e.width = Math.round(w * sharp); e.height = Math.round(h * sharp); }
  const c = e.getContext('2d')!; c.setTransform(sharp, 0, 0, sharp, 0, 0); c.clearRect(0, 0, w, h); return { c, w, h };
}
export function setupMap(w: World, go: (p: Point) => void, visit: (who: 'shop' | 'elder') => void) {
  world = w; sheet = paintSheet(w.map);
  const leave = () => { $('map').hidden = true; };
  $('chart').addEventListener('click', e => {
    const b = $('chart').getBoundingClientRect(), k = SHEET.w / b.width, x = e.clientX - b.left, y = e.clientY - b.top;
    for (const [who, p] of [['shop', COUNTER], ['elder', ELDER]] as const) { const s = onSheet(p); if (Math.hypot(s.x / k - x, s.y / k - y) < 16) { visit(who); leave(); return; } }
    const to = fromSheet({ x: x * k, y: y * k }); if (to && w.alive) { go(to); leave(); }
  });
  for (const who of ['shop', 'elder'] as const) $(`to-${who}`).addEventListener('click', () => { if (w.alive) { visit(who); leave(); } });
}
export function updateMap() {
  const open = !$('map').hidden, now = performance.now(), opened = open && !shown; shown = open;
  if (now - last < 60 && !opened) return; last = now;
  const h = world.hero, me = onSheet(h);
  if (open) {
    const e = $('chart') as HTMLCanvasElement, r = ready(e); if (!r) return; const k = r.w / SHEET.w;
    if (opened) { const f = e.parentElement!; f.scrollLeft = me.x * k - f.clientWidth / 2; f.scrollTop = me.y * k - f.clientHeight / 2; }   // on a phone the map is wider than the screen
    r.c.drawImage(sheet, 0, 0, r.w, r.h); draw(r.c, world, p => { const s = onSheet(p); return { x: s.x * k, y: s.y * k }; }, r, true); return;
  }
  const r = ready($('mini') as HTMLCanvasElement); if (!r) return; const k = 0.5, x = r.w / 2 - me.x * k, y = r.h / 2 - me.y * k;
  r.c.fillStyle = '#7f9f95'; r.c.fillRect(0, 0, r.w, r.h); r.c.drawImage(sheet, x, y, SHEET.w * k, SHEET.h * k);
  draw(r.c, world, p => { const s = onSheet(p); return { x: s.x * k + x, y: s.y * k + y }; }, r, false);
}
