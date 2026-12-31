import { PACKS } from './data';

/**
 * The valley: rice terraces in the west (x below FOREST), four steps of land that rise away from the camp,
 * then the pine forest, then the spirit tree grove in the far east.
 * South of SOUTH every area runs out into flat lowlands, where the big groups live. Pure data, no graphics.
 */
export const WIDE = 88, DEEP = 64, FOREST = 40, GROVE = 64, SOUTH = 40;
export type Ground = 'grass' | 'path' | 'paddy' | 'needles' | 'moss';
export type Prop = 'pine' | 'banana' | 'balete' | 'rock' | 'hut' | 'fire' | 'lantern' | 'oldpine' | 'stump' | 'fern' | 'mushroom' | 'spirit' | 'root' | 'giant' | 'stall' | 'well' | 'elder';
export interface Point { x: number; y: number }
export interface GameMap {
  ground: Ground[]; height: number[]; stair: boolean[]; blocked: boolean[];
  props: { x: number; y: number; kind: Prop }[];
}
/** The safe ground of Lantern Town. Monsters never enter it. */
export const CAMP = { x: 31.5, y: 34, radius: 7 };
/** Where you stand to trade, and where the village elder is. */
export const COUNTER: Point = { x: 31.9, y: 32.6 }, ELDER: Point = { x: 27.5, y: 34.5 };
export const START: Point = { x: 30.5, y: 35.5 };

export const index = (x: number, y: number) => y * WIDE + x;
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < WIDE && y < DEEP;
export type Zone = 'terraces' | 'forest' | 'grove';
export const zoneOf = (p: Point): Zone => p.x >= GROVE ? 'grove' : p.x >= FOREST ? 'forest' : 'terraces';
export const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

const slope = (x: number, y: number) => y + 0.3 * x + 0.8 * Math.sin(x * 0.35);
const EDGES = [14, 25, 36];
/** The forest and grove floor: a high ridge in the north, a hollow in the south. The edges run straight where a trail crosses. */
const forestHeight = (x: number, y: number) => { const t = y + 1.2 * Math.sin((Math.abs(x - 50.5) < 2 ? 50 : Math.abs(x - 72.5) < 2 ? 72 : x) * 0.5); return t < 11 ? 2 : t < 29 ? 1 : 0; };
const heightOf = (x: number, y: number) => { if (x >= FOREST) return forestHeight(x, y); const t = slope(x, y); return t < EDGES[0] ? 3 : t < EDGES[1] ? 2 : t < EDGES[2] ? 1 : 0; };

export function buildMap(): GameMap {
  const n = WIDE * DEEP;
  const m: GameMap = { ground: Array(n).fill('grass'), height: Array(n).fill(0), stair: Array(n).fill(false), blocked: Array(n).fill(false), props: [] };
  for (let y = 0; y < DEEP; y++) for (let x = 0; x < WIDE; x++) m.height[index(x, y)] = heightOf(x, y);

  const path = (x: number, y: number) => { if (inside(x, y)) m.ground[index(x, y)] = 'path'; };
  for (let y = 3; y < 61; y++) { path(29, y); path(30, y); }                       // main road
  for (const [x, edge] of [[11, 2], [11, 1], [20, 1], [20, 0]]) for (const c of [x, x + 1]) {
    let y = 0; while (y < DEEP && slope(c, y) < EDGES[edge]) y++;
    for (let k = -2; k <= 2; k++) path(c, y + k);
  }
  for (let x = 14; x < 30; x++) path(x, 35);                                       // lane to the first herds
  for (let x = 30; x < 35; x++) for (let y = 32; y < 37; y++) path(x, y);          // town square
  for (let x = 31; x < 77; x++) { path(x, 18); path(x, 19); }                       // trail through the forest to the kapre's clearing
  for (let y = 4; y < 61; y++) { path(50, y); path(51, y); path(73, y); path(72, y); }                       // up to the ridge, down to the hollow and into the lowlands
  for (let x = 9; x < 81; x++) { path(x, 48); path(x, 49); }                        // the lowland road, through all three areas
  for (let y = 1; y < DEEP; y++) for (let x = 0; x < WIDE; x++) {
    const i = index(x, y), up = index(x, y - 1);
    m.stair[i] = m.ground[i] === 'path' && m.ground[up] === 'path' && m.height[up] === m.height[i] + 1;
  }

  const nearPath = (x: number, y: number, r: number) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (inside(x + a, y + b) && m.ground[index(x + a, y + b)] === 'path') return true; return false; };
  const starts = [-2, ...EDGES];
  for (let y = 0; y < DEEP; y++) for (let x = FOREST; x < WIDE; x++) if (m.ground[index(x, y)] === 'grass') m.ground[index(x, y)] = x < GROVE ? 'needles' : 'moss';
  for (let y = 1; y < DEEP - 1; y++) for (let x = 1; x < FOREST - 1; x++) {
    const h = m.height[index(x, y)], u = slope(x, y) - starts[3 - h];
    if (h > 0 && u > 2 && u < 9 && (x + h * 3) % 9 < 7 && !nearPath(x, y, 1)) m.ground[index(x, y)] = 'paddy';
    if (y > SOUTH + 1 && x % 10 > 2 && (y - SOUTH) % 8 > 2 && !nearPath(x, y, 1)) m.ground[index(x, y)] = 'paddy';   // square fields in the lowlands
  }

  const put = (x: number, y: number, kind: Prop, solid = true) => { m.props.push({ x, y, kind }); if (solid) m.blocked[index(x, y)] = true; };
  for (const [hx, hy] of [[35, 30], [35, 35], [25, 30], [25, 36]]) { m.props.push({ x: hx + 1, y: hy + 1, kind: 'hut' }); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) m.blocked[index(hx + a, hy + b)] = true; }
  m.props.push({ x: 32, y: 31, kind: 'stall' }); for (const a of [31, 32]) for (const b of [30, 31]) m.blocked[index(a, b)] = true;
  put(27, 34, 'elder'); put(32, 38, 'well'); put(34, 38, 'lantern');
  m.props.push({ x: 82, y: 13, kind: 'giant' }); for (let a = 81; a < 84; a++) for (let b = 12; b < 15; b++) m.blocked[index(a, b)] = true;
  put(64, 17, 'lantern'); put(64, 20, 'lantern'); put(32, 34, 'fire'); put(28, 32, 'lantern'); put(28, 37, 'lantern'); put(3, 3, 'balete');
  put(40, 17, 'lantern'); put(40, 20, 'lantern'); put(40, 47, 'lantern'); put(40, 50, 'lantern'); put(64, 47, 'lantern'); put(64, 50, 'lantern'); put(61, 10, 'balete');
  for (let y = 0; y < DEEP; y++) for (let x = 0; x < WIDE; x++) {
    const i = index(x, y), edge = x === 0 || y === 0 || x === WIDE - 1 || y === DEEP - 1, border = (x === FOREST - 1 || x === GROVE - 1) && m.ground[i] !== 'path';
    if (m.blocked[i]) continue;
    if (edge) { if (hash(x, y) < 0.7) put(x, y, 'pine'); else m.blocked[i] = true; continue; }
    if (border) { put(x, y, hash(x, y) < 0.7 ? 'pine' : 'rock'); continue; }                // a wall of trees between the areas
    if (m.ground[i] === 'moss') {
      const r = hash(x + 9, y + 4), lair = Math.hypot(x - 79, y - 19) < 7, open = lair || nearPath(x, y, 1) || PACKS.some(p => Math.hypot(x - p.x, y - p.y) < 3);
      if (open) { if (r < 0.12) put(x, y, r < 0.05 ? 'fern' : 'mushroom', false); continue; }
      if (r < 0.13) put(x, y, 'spirit'); else if (r < 0.21) put(x, y, 'root'); else if (r < 0.25) put(x, y, 'rock'); else if (r < 0.34) put(x, y, 'fern', false); else if (r < 0.44) put(x, y, 'mushroom', false);
      continue;
    }
    if (m.ground[i] === 'needles') {
      const r = hash(x + 9, y + 4), open = nearPath(x, y, 1) || PACKS.some(p => Math.hypot(x - p.x, y - p.y) < 3);
      if (open) { if (r < 0.1) put(x, y, r < 0.07 ? 'fern' : 'mushroom', false); continue; }
      if (r < 0.15) put(x, y, 'oldpine'); else if (r < 0.24) put(x, y, 'pine'); else if (r < 0.3) put(x, y, 'stump'); else if (r < 0.32) put(x, y, 'rock'); else if (r < 0.44) put(x, y, 'fern', false); else if (r < 0.48) put(x, y, 'mushroom', false);
      continue;
    }
    if (m.ground[i] !== 'grass' || nearPath(x, y, 1)) continue;
    if (Math.hypot(x + 0.5 - CAMP.x, y + 0.5 - CAMP.y) < CAMP.radius + 1 || PACKS.some(p => Math.hypot(x - p.x, y - p.y) < 3)) continue;
    const r = hash(x + 9, y + 4);
    if (r < 0.07) put(x, y, 'pine'); else if (r < 0.1) put(x, y, 'banana'); else if (r < 0.125) put(x, y, 'rock');
  }
  // Close every pocket that cannot be reached from town, so nothing can ever jump into one and get stuck
  const seen = new Set([index(Math.floor(START.x), Math.floor(START.y))]);
  for (const i of seen) { const x = i % WIDE, y = Math.floor(i / WIDE); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (canStep(m, x, y, x + a, y + b)) seen.add(index(x + a, y + b)); }
  for (let i = 0; i < n; i++) if (!seen.has(i)) m.blocked[i] = true;
  return m;
}

/** Height of the ground at any point, including the slope of a stair. */
export function groundZ(m: GameMap, x: number, y: number) {
  const tx = Math.max(0, Math.min(WIDE - 1, Math.floor(x))), ty = Math.max(0, Math.min(DEEP - 1, Math.floor(y))), i = index(tx, ty);
  return m.height[i] + (m.stair[i] ? 1 - (y - ty) : 0);
}

export function canStep(m: GameMap, ax: number, ay: number, bx: number, by: number): boolean {
  if (!inside(bx, by) || m.blocked[index(bx, by)]) return false;
  if (ax === bx && ay === by) return true;
  if (ax !== bx && ay !== by) return canStep(m, ax, ay, bx, ay) && canStep(m, bx, ay, bx, by) && canStep(m, ax, ay, ax, by) && canStep(m, ax, by, bx, by);
  const a = index(ax, ay), b = index(bx, by);
  if (ax !== bx) return m.height[a] === m.height[b] && m.stair[a] === m.stair[b];
  const [top, low] = ay < by ? [a, b] : [b, a];
  return m.stair[low] ? m.height[top] === m.height[low] + 1 : m.height[top] === m.height[low];
}

export function lineClear(m: GameMap, a: Point, b: Point, radius = 0.22) {
  const d = Math.hypot(b.x - a.x, b.y - a.y); if (d < 0.01) return true;
  const nx = -(b.y - a.y) / d * radius, ny = (b.x - a.x) / d * radius, steps = Math.ceil(d / 0.1);
  for (const side of radius ? [-1, 1, 0] : [0]) {                                   // both edges, and the middle: the end can lie in a corner that both edges miss
    let px = Math.floor(a.x + nx * side), py = Math.floor(a.y + ny * side);
    for (let i = 1; i <= steps; i++) {
      const x = Math.floor(a.x + (b.x - a.x) * i / steps + nx * side), y = Math.floor(a.y + (b.y - a.y) * i / steps + ny * side);
      if (!canStep(m, px, py, x, y)) return false;
      px = x; py = y;
    }
  }
  return true;
}

/** A* over the tiles. If the goal cannot be reached, it leads to the closest place that can. */
export function findPath(m: GameMap, from: Point, to: Point): Point[] {
  const sx = Math.floor(from.x), sy = Math.floor(from.y), gx = Math.floor(to.x), gy = Math.floor(to.y);
  const cost = new Map<number, number>([[index(sx, sy), 0]]), came = new Map<number, number>(), done = new Set<number>();
  const guess = (i: number) => Math.hypot(i % WIDE - gx, Math.floor(i / WIDE) - gy);
  // The tiles to look at next, as a heap: the most promising one is always first
  const open: { i: number; f: number }[] = []; let best = index(sx, sy);
  const push = (i: number, f: number) => { let k = open.length; open.push({ i, f }); while (k) { const up = (k - 1) >> 1; if (open[up].f <= f) break; open[k] = open[up]; k = up; } open[k] = { i, f }; };
  const pop = () => { const top = open[0], last = open.pop()!; if (open.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1].f < open[c].f) c++; if (open[c].f >= last.f) break; open[k] = open[c]; k = c; } open[k] = last; } return top.i; };
  push(best, guess(best));
  while (open.length) {
    const i = pop(); if (done.has(i)) continue; done.add(i);
    if (guess(i) < guess(best)) best = i;
    if (guess(i) === 0) break;
    const x = i % WIDE, y = Math.floor(i / WIDE);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if ((!a && !b) || !canStep(m, x, y, x + a, y + b)) continue;
      const j = index(x + a, y + b), c = cost.get(i)! + (a && b ? Math.SQRT2 : 1);
      if (done.has(j) || c >= (cost.get(j) ?? Infinity)) continue;
      cost.set(j, c); came.set(j, i); push(j, c + guess(j));
    }
  }
  const points: Point[] = [];
  for (let i: number | undefined = best; i !== undefined; i = came.get(i)) points.unshift({ x: i % WIDE + 0.5, y: Math.floor(i / WIDE) + 0.5 });
  if (guess(best) === 0) points[points.length - 1] = { x: to.x, y: to.y };
  const out: Point[] = []; let at: Point = from, i = 0;                             // straighten the route
  while (i < points.length) { let j = points.length - 1; while (j > i && !lineClear(m, at, points[j])) j--; out.push(points[j]); at = points[j]; i = j + 1; }
  return out;
}
