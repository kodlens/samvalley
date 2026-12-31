import type { World } from '../shared/world';
import { HOP, SKILLS, skillsOf, type SkillId } from '../shared/skills';
import type { ClassId } from '../shared/classes';
import type { Point } from '../shared/map';
import { INK, line, oval, poly, type Ctx } from './paint';
import { log } from './ui';

/** The row of skill buttons above the menu, with a small picture on each. */
const $ = (id: string) => document.getElementById(id)!;
const both = (c: Ctx, col: string, w: number, p: number[]) => { line(c, INK, w + 3, p); line(c, col, w, p); };
/** An arrow flying up and to the right, or wherever `turn` points it. */
function arrow(c: Ctx, x: number, y: number, len: number, turn: number, big = 1) {
  c.save(); c.translate(x, y); c.rotate(turn); c.scale(big, big); both(c, '#e0c08a', 2, [-len / 2, 0, len / 2, 0]);
  poly(c, INK, [len / 2 + 6, 0, len / 2 - 5, -6.5, len / 2 - 5, 6.5]); poly(c, '#f3f7f7', [len / 2 + 3.4, 0, len / 2 - 3, -4, len / 2 - 3, 4]);
  for (const m of [-1, 1]) { const p = [-len / 2 - 3, m * 5, -len / 2 + 5, m * 5, -len / 2 + 8, 0, -len / 2, 0]; poly(c, INK, [-len / 2 - 5, m * 6.4, -len / 2 + 6, m * 6.4, -len / 2 + 10, 0, -len / 2 - 1, 0]); poly(c, '#d94436', p); } c.restore();
}
const star = (c: Ctx, x: number, y: number, r: number, col: string) => { const p: number[] = []; for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? r * 0.45 : r; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } poly(c, col, p); };
const ICON: Record<SkillId, (c: Ctx) => void> = {
  spin: c => { for (const [w, col] of [[8, INK], [5, '#b92f38']] as const) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.ellipse(24, 28, 17, 10, 0, 0.5, 5.6); c.stroke(); } both(c, '#f3f7f7', 5, [17, 31, 36, 9]); both(c, '#f0b93a', 3, [13, 25, 23, 34]); },
  bash: c => { const p = [5, 9, 16, 5, 27, 9, 27, 25, 16, 39, 5, 25]; line(c, INK, 5, [...p, 5, 9]); poly(c, '#b92f38', p); poly(c, '#7d1f2e', [16, 5, 27, 9, 27, 25, 16, 39]); star(c, 16, 20, 7, '#f0b93a'); for (const [a, b, d, e] of [[33, 12, 43, 6], [34, 22, 46, 22], [33, 32, 43, 38]]) both(c, '#ffe08a', 2.4, [a, b, d, e]); },
  dash: c => { for (const [y, l] of [[12, 12], [24, 17], [36, 12]]) line(c, '#7d1f2e', 3.4, [3, y, 3 + l, y]); const p = [23, 9, 34, 6, 44, 11, 44, 27, 34, 41, 23, 30]; line(c, INK, 5, [...p, 23, 9]); poly(c, '#b92f38', p); poly(c, '#7d1f2e', [34, 6, 44, 11, 44, 27, 34, 41]); star(c, 33.5, 21, 7, '#f0b93a'); },
  guard: c => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; both(c, '#ffe08a', 2, [24 + Math.cos(a) * 18, 23 + Math.sin(a) * 18, 24 + Math.cos(a) * 21, 23 + Math.sin(a) * 21]); } const p = [13, 11, 24, 7, 35, 11, 35, 26, 24, 40, 13, 26]; line(c, INK, 5, [...p, 13, 11]); poly(c, '#c3ccd1', p); poly(c, '#7c8993', [24, 7, 35, 11, 35, 26, 24, 40]); star(c, 24, 21.5, 7.5, '#f0b93a'); },
  power: c => { for (const [y, l] of [[13, 14], [24, 20], [35, 14]]) line(c, '#2f8f8a', 3, [3, y, 3 + l, y]); arrow(c, 27, 24, 24, 0, 1.25); },
  roll: c => { for (const [w, col] of [[9, INK], [5.5, '#3f7a55']] as const) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(26, 25, 13, -0.4, 4); c.stroke(); } poly(c, INK, [4, 21, 17, 4, 26, 21]); poly(c, '#6fb087', [9, 18.6, 16.6, 8.8, 21.8, 18.6]); oval(c, INK, 26, 25, 4); },
  triple: c => { arrow(c, 25, 11, 20, -0.42, 0.9); arrow(c, 27, 24, 20, 0, 0.9); arrow(c, 25, 37, 20, 0.42, 0.9); },
  rain: c => { oval(c, INK, 24, 40, 20, 6.4); oval(c, '#2f8f8a', 24, 40, 17.4, 4.4); arrow(c, 11, 17, 15, 1.57, 0.8); arrow(c, 25, 24, 15, 1.57, 0.8); arrow(c, 38, 14, 15, 1.57, 0.8); },
};
/** A boot with a wing, flying forward. */
const boot = (c: Ctx) => {
  for (const [y, l] of [[15, 9], [25, 12], [35, 9]]) line(c, '#2f8f8a', 3, [3, y, 3 + l, y]);
  const p = [20, 7, 33, 7, 33, 24, 44, 30, 45, 38, 19, 38]; line(c, INK, 5, [...p, 20, 7]); poly(c, '#a8663a', p); poly(c, '#c98a55', [20, 7, 26, 7, 26, 38, 19, 38]); poly(c, '#5b3320', [19, 35, 45, 35, 45, 40, 19, 40]); line(c, '#f0b93a', 3, [20, 13, 33, 13]);
  const w = [31, 26, 13, 13, 17, 20, 11, 21, 18, 26, 14, 29, 24, 31]; line(c, INK, 3.5, [...w, 31, 26]); poly(c, '#ffffff', w);
};
/** Where the mouse points on the ground, or null on a touch screen. The game fills this in. */
export const pointer: { at: () => Point | null } = { at: () => null };
/** Dash toward the mouse. From the button, dash the way the hero walks or faces. */
export const useHop = (aimed: boolean) => { world.hop(aimed ? pointer.at() : null); };
let world: World, open: () => unknown, shown: ClassId | null = null;

/** Use the skill on button `n`, counting from 0. */
export function useSkill(n: number) {
  const id = skillsOf(world.hero.kind)[n]; if (!id || !world.alive) return;
  if (world.hero.level < SKILLS[id].level) log(`${SKILLS[id].name} opens at level ${SKILLS[id].level}`, '#ff9d8a');
  else if (world.ready(id) && !world.use(id)) log('No monster within reach', '#ff9d8a');
}
/** `playing` tells whether the game is running, or waiting behind a menu. */
export function setupSkills(w: World, playing: () => unknown) { world = w; open = playing; updateSkills(); }
export function updateSkills() {
  const h = world.hero;
  if (shown !== h.kind) {
    shown = h.kind; $('skills').replaceChildren(...skillsOf(h.kind).map((id, n) => {
      const b = document.createElement('button'), s = SKILLS[id], art = document.createElement('canvas'), c = art.getContext('2d'), name = document.createElement('b'), key = document.createElement('kbd'), cover = document.createElement('i'), left = document.createElement('span');
      art.width = art.height = 96; if (c) { c.scale(2, 2); ICON[id](c); } name.textContent = s.name; key.textContent = `${n + 1}`; b.id = `skill-${id}`; b.title = `${s.blurb} (${n + 1})`; left.className = 'left';
      b.append(art, name, key, cover, left); b.addEventListener('click', () => { b.blur(); if (open()) useSkill(n); }); return b;
    }));
    const b = document.createElement('button'), art = document.createElement('canvas'), c = art.getContext('2d'), name = document.createElement('b'), key = document.createElement('kbd'), left = document.createElement('span'); art.width = art.height = 96; if (c) { c.scale(2, 2); boot(c); }
    name.textContent = 'Dash'; key.textContent = 'Space'; b.id = 'dash'; b.title = 'Dash a short way, toward the mouse (Space)'; left.className = 'left'; b.append(art, name, key, document.createElement('i'), left); b.addEventListener('click', () => { b.blur(); if (open()) useHop(false); }); $('skills').append(b);
  }
  const d = $('dash'), wait = h.hopIn > 0 ? `${Math.ceil(h.hopIn)}` : ''; d.querySelector('i')!.style.transform = `scaleY(${h.hopIn / HOP.cooldown})`; if (d.querySelector('.left')!.textContent !== wait) d.querySelector('.left')!.textContent = wait;
  for (const id of skillsOf(h.kind)) {
    const b = $(`skill-${id}`), s = SKILLS[id], cool = h.cool[id] ?? 0, locked = h.level < s.level, t = locked ? `Level ${s.level}` : cool > 0 ? `${Math.ceil(cool)}` : '';
    b.classList.toggle('locked', locked); b.querySelector('i')!.style.transform = `scaleY(${locked ? 1 : cool / s.cooldown})`; const left = b.querySelector('.left')!; if (left.textContent !== t) left.textContent = t;
  }
}
