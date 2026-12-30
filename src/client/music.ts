/**
 * SamValley's own music, written as numbers. Nothing here makes a sound: `barOf` says which notes a bar holds,
 * and sound.ts plays them. The bell parts are inspired by the rows of small gongs played in the southern Philippines.
 */
export type Mood = 'town' | 'terraces' | 'forest' | 'grove' | 'boss';
export type Voice = 'bell' | 'gong' | 'flute' | 'pluck' | 'bass' | 'pad' | 'drum' | 'stick' | 'shaker' | 'bird' | 'cricket';
/** `at` and `len` count sixteenths of a bar. */
export interface Note { voice: Voice; at: number; len: number; midi: number; vol: number }
/** One bar of melody: a scale step for each sixteenth, or null for silence. */
type Line = (number | null)[];
interface Tune { bpm: number; root: number; scale: number[]; lead: Voice; vol: number; bass: number[]; lines: Line[]; order: number[] }

const _ = null;
/** Bars in one full round of a tune. */
export const ROUND = 16;
export const TUNES: Record<Mood, Tune> = {
  town: { bpm: 96, root: 67, scale: [0, 2, 4, 7, 9], lead: 'flute', vol: 0.5, bass: [0, 3, 4, 3, 0, 3, 1, 3],
    lines: [[2, _, _, 3, _, _, 4, _, 3, _, _, _, 2, _, 1, _], [0, _, _, 1, _, _, 2, _, 1, _, _, _, _, _, _, _], [4, _, _, 5, _, _, 6, _, 5, _, 4, _, 3, _, _, _], [2, _, 3, _, 2, _, 1, _, 0, _, _, _, _, _, _, _]],
    order: [0, 1, 0, 3, -1, -1, 2, 3, 2, 1, 0, 3, -1, -1, -1, -1] },
  terraces: { bpm: 88, root: 62, scale: [0, 2, 4, 7, 9], lead: 'bell', vol: 0.5, bass: [0, 0, 3, 3, 4, 4, 3, 0],
    lines: [[5, _, 4, _, 3, _, 4, _, 2, _, _, _, 3, _, _, _], [2, _, 3, _, 4, _, 2, _, 1, _, _, _, 0, _, _, _], [7, _, 5, _, 6, _, 4, _, 5, _, 3, _, 4, _, _, _], [3, _, _, 3, _, _, 2, _, 0, _, _, _, _, _, _, _]],
    order: [0, 1, -1, -1, 0, 3, -1, -1, 2, 1, 2, 3, -1, -1, -1, -1] },
  forest: { bpm: 72, root: 57, scale: [0, 3, 5, 7, 10], lead: 'flute', vol: 0.5, bass: [0, 0, 2, 2, 4, 4, 3, 0],
    lines: [[5, _, _, _, _, _, 4, _, 3, _, _, _, _, _, _, _], [3, _, _, _, 4, _, _, _, 2, _, _, _, _, _, _, _], [7, _, _, _, 6, _, 5, _, 4, _, _, _, _, _, _, _]],
    order: [-1, 0, -1, 1, -1, 2, 1, -1, -1, 0, -1, -1, 2, 1, -1, -1] },
  grove: { bpm: 60, root: 52, scale: [0, 1, 5, 7, 8], lead: 'bell', vol: 0.42, bass: [0, 0, 1, 0, 0, 0, 4, 0],
    lines: [[5, _, _, _, _, _, 6, _, _, _, _, _, 5, _, _, _], [8, _, _, 7, _, _, _, _, 5, _, _, _, _, _, _, _], [3, _, _, _, 4, _, _, _, 3, _, _, _, 1, _, _, _]],
    order: [0, -1, 1, -1, -1, 2, -1, 0, -1, -1, 1, -1, 2, -1, -1, -1] },
  boss: { bpm: 138, root: 50, scale: [0, 3, 5, 7, 10], lead: 'bell', vol: 0.5, bass: [0, 0, 0, 1, 0, 0, 4, 3],
    lines: [[5, _, 5, _, 6, _, 5, _, 7, _, 6, _, 5, _, 3, _], [5, _, _, 5, _, _, 8, _, 7, _, _, _, 6, _, _, _], [3, _, 4, _, 5, _, 6, _, 7, _, 8, _, 7, _, 6, _]],
    order: [-1, -1, 0, 0, 1, 1, 0, 2, -1, -1, 0, 1, 0, 1, 2, 2] },
};
/** How long a bar lasts, in seconds. */
export const barTime = (mood: Mood) => 240 / TUNES[mood].bpm;
const pitch = (t: Tune, step: number) => t.root + 12 * Math.floor(step / t.scale.length) + t.scale[((step % t.scale.length) + t.scale.length) % t.scale.length];
/** A steady, repeatable stand-in for chance, so a tune is the same every time it is checked. */
const chance = (n: number, k: number) => { const v = Math.sin(n * 91.7 + k * 47.3) * 9871.13; return v - Math.floor(v); };

/** Every note in bar number `n` of a tune. Small details differ from round to round, so it does not feel like a short loop. */
export function barOf(mood: Mood, n: number): Note[] {
  const t = TUNES[mood], out: Note[] = [], at = n % ROUND, low = t.bass[n % t.bass.length];
  const add = (voice: Voice, when: number, len: number, midi: number, vol: number) => out.push({ voice, at: when, len, midi, vol });
  const line = t.lines[t.order[at]];
  if (line) line.forEach((s, i) => {
    if (s === null) return;
    let len = 1; while (i + len < 16 && line[i + len] === null && len < 8) len++;
    add(t.lead, i, len, pitch(t, s), t.vol * (i % 4 ? 0.8 : 1));
  });
  const root = pitch(t, low);
  if (mood === 'town') {
    [0, 2, 4, 2, 3, 2, 4, 2].forEach((k, i) => add('pluck', i * 2, 2, pitch(t, low + k) - 12, i ? 0.2 : 0.3));
    add('bass', 0, 7, root - 24, 0.34); add('bass', 8, 6, root - 24, 0.24);
    for (let i = 0; i < 16; i += 2) add('shaker', i, 1, 0, i % 4 ? 0.05 : 0.09);
  }
  if (mood === 'terraces') {
    add('bass', 0, 8, root - 24, 0.34); if (n % 2) add('bass', 10, 5, root - 24, 0.22);
    [0, 2, 1, 2].forEach((k, i) => add('pluck', i * 4 + (i % 2), 3, pitch(t, low + k) - 12, 0.17));
    add('drum', 0, 2, 45, 0.24); add('drum', 10, 2, 50, 0.12);
    if (at % 8 === 0) add('gong', 0, 16, root - 12, 0.3);
    if (chance(n, 1) > 0.55) add('bird', Math.floor(chance(n, 2) * 12), 2, 88 + Math.floor(chance(n, 3) * 6), 0.07);
  }
  if (mood === 'forest') {
    if (n % 2 === 0) { add('pad', 0, 32, root - 12, 0.2); add('pad', 0, 32, pitch(t, low + 2) - 12, 0.14); }
    add('drum', 0, 3, 40, 0.24); add('drum', 6, 2, 40, 0.11);
    if (at % 4 === 3) [10, 12, 14].forEach((i, k) => add('stick', i, 1, 74 - k * 3, 0.11));
    if (chance(n, 4) > 0.7) add('bird', Math.floor(chance(n, 5) * 12), 3, 80 + Math.floor(chance(n, 6) * 5), 0.05);
  }
  if (mood === 'grove') {
    if (n % 2 === 0) { add('pad', 0, 32, root - 12, 0.22); add('pad', 0, 32, pitch(t, low + 3) - 12, 0.12); }
    if (at % 4 === 0) add('gong', 0, 16, root - 12, 0.34);
    if (at % 4 === 2) add('drum', 0, 4, 34, 0.26);
    add('cricket', chance(n, 7) > 0.5 ? 4 : 9, 4, 98, 0.035);
  }
  if (mood === 'boss') {
    [0, 3, 6, 8, 11, 14].forEach(i => add('drum', i, 2, i % 8 ? 45 : 36, i % 8 ? 0.28 : 0.5));
    for (let i = 0; i < 16; i += 2) add('stick', i, 1, 70, i % 4 ? 0.07 : 0.12);
    [0, 2, 4, 6, 8, 10, 12, 14].forEach(i => add('bass', i, 2, root - 12 + (i === 14 ? 12 : 0), 0.26));
    if (at % 4 === 0) add('gong', 0, 16, root - 12, 0.4);
  }
  return out;
}
