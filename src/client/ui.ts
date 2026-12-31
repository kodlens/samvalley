import { setupBag, updateBag } from './bag';
import { setupShop, updateShop } from './shop';
import { askName, setupHeroes, updateHeroes } from './heroes';
import { CLASSES, CLASS_IDS, readyClasses } from '../shared/classes';
import { LEVELS, type SwordFx } from './effects';
import { setupSkills, updateSkills, useHop, useSkill } from './skillbar';
import { loadSound, onCloud, startOver, store, storeEffects, storeSound } from './store';
import { FIGHT, HERO, LEVEL_CAP, MONSTERS, STAT_INFO, XP_TO_NEXT, type Stat } from '../shared/data';
import type { Zone } from '../shared/map';
import type { World } from '../shared/world';
import { updateMap } from './map';
import { setupQuests, updateQuests } from './quests';
import { applySound, play, sound, startSound } from './sound';

const $ = (id: string) => document.getElementById(id)!;
const text = (id: string, v: string) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
const fill = (id: string, v: number) => { $(id).style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`; };
let timer = 0;
export function banner(message: string, ms = 2200) { $('banner').textContent = message; $('banner').classList.add('on'); clearTimeout(timer); timer = window.setTimeout(() => $('banner').classList.remove('on'), ms); }
/** A short message that fades from the lower left. */
export function log(message: string, color = '#f7e8c9') { const e = document.createElement('div'); e.textContent = message; e.style.color = color; $('log').append(e); while ($('log').children.length > 5) $('log').firstChild!.remove(); setTimeout(() => e.remove(), 4500); }
export const keep = (world: World) => { if (!store(world)) log('This browser is not letting the game save your progress.', '#ff9d8a'); };
/** Name the place the hero just walked into, and set its mood. */
const PLACES: Record<Zone, { name: string; level: number; warning: string; hint: string }> = {
  terraces: { name: 'The Rice Terraces', level: 1, warning: '', hint: '' },
  forest: { name: 'The Pine Forest', level: 5, warning: 'Sigbin hunt here. Come back at level 5.', hint: 'Watch for eyes between the trees' },
  grove: { name: 'The Spirit Tree Grove', level: 9, warning: 'The spirits here are strong. Come back at level 9.', hint: 'If you hear a baby cry, do not trust it' },
};
/** The first step into the lowlands in the south. */
export const lowlands = () => log('The lowlands. Monsters live in bigger groups here, and give 30% more XP', '#ffd35e');
export function zone(z: Zone, level: number) {
  const p = PLACES[z]; for (const k of ['forest', 'grove']) $('haze').classList.toggle(k, z === k);
  banner(p.name); if (p.hint) log(level < p.level ? p.warning : p.hint, level < p.level ? '#ff9d8a' : '#ffd35e');
}
/** What the village elder says, depending on how far you have come. */
export const advice = (level: number) => level < 3 ? 'The boars west of town are a good start. Sell what you do not need to Jeseka Soco.' : level < 5 ? 'Follow the road south to the lowlands. The groups are bigger there, and give more XP.' : level < 9 ? 'Take the trail east to the pine forest. A sigbin you have hurt will come at you from behind.' : level < 12 ? 'When a tikbalang stops and lowers its head, step aside. It cannot turn.' : 'The kapre waits past the grove. Carry tonics, never stand where his embers fall, and roll or step aside when he runs at you.';
export const playing = () => $('help').hidden && $('moved').hidden;

export function setupUi(world: World, returning: boolean, fx: SwordFx, visit: (who: 'shop' | 'elder') => void) {
  const showFx = () => { $('effects').textContent = `Weapon effects: ${fx.level}`; }; showFx();
  $('effects').addEventListener('click', () => { fx.level = LEVELS[(LEVELS.indexOf(fx.level) + 1) % LEVELS.length]; storeEffects(fx.level); showFx(); });
  setupBag(world, () => keep(world)); setupShop(world, () => keep(world)); setupHeroes(world, kind => { keep(world); banner(`Playing as ${world.hero.name ?? CLASSES[kind].name}`); }, () => keep(world));
  $('play').textContent = returning ? `Continue as ${world.hero.name ? `${world.hero.name}, ` : ''}level ${world.hero.level} ${CLASSES[world.hero.kind].name}` : 'Enter the valley'; ($('play') as HTMLButtonElement).disabled = false;
  onCloud(s => {
    text('cloud', { guest: 'Playing as a guest. Your hero is kept in this browser only.', saved: 'Your hero is saved to your account.', saving: 'Saving to your account...', offline: 'Could not reach your account. Your progress is kept here and sent later.', conflict: 'Your hero was opened somewhere else.' }[s]);
    text('openAccount', s === 'guest' ? 'Save online with an account' : 'Account'); $('moved').hidden = s !== 'conflict';
  });
  for (const s of Object.keys(STAT_INFO) as Stat[]) {
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = `<span>${s[0].toUpperCase() + s.slice(1)}<small id="i-${s}"></small></span><b id="v-${s}"></b><button id="add-${s}" aria-label="Add a point to ${s}">+</button>`;
    $('rows').append(row); $(`add-${s}`).addEventListener('click', () => { world.spend(s); keep(world); });
  }
  const panels = ['shop', 'bag', 'stats', 'sounds', 'heroes', 'map', 'quests'], toggle = (id: string) => { const show = $(id).hidden; for (const p of panels) $(p).hidden = p !== id || !show; play('click'); };
  const stats = () => { toggle('stats'); $('sure').hidden = true; $('restart').hidden = false; text('erases', CLASS_IDS.filter(k => world.character(k)).length > 1 ? 'This erases all your characters, gold and gear for good.' : 'This erases your level, gold and gear for good.'); }, bag = () => toggle('bag');
  const volumes = ['music', 'effects'] as const, input = (k: string) => $(`vol-${k}`) as HTMLInputElement;
  const showSound = () => { $('sound').querySelector('b')!.textContent = sound.on ? 'Sound' : 'Muted'; text('mute', sound.on ? 'Mute all sound' : 'Turn sound on'); for (const k of volumes) { input(k).value = `${Math.round(sound[k] * 100)}`; text(`show-${k}`, `${Math.round(sound[k] * 100)}%`); } };
  const heard = () => { applySound(); storeSound(sound); showSound(); }, mute = () => { sound.on = !sound.on; heard(); };
  loadSound(sound); showSound();
  for (const k of volumes) { input(k).addEventListener('input', () => { sound[k] = +input(k).value / 100; sound.on = true; heard(); }); input(k).addEventListener('change', () => { input(k).blur(); if (k === 'effects') play('hit'); }); }
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => { if (playing()) startSound(); });
  const drink = () => { if (!world.drink() && world.alive && !world.hero.tonics) log('No tonics left. The town shop sells them.', '#ff9d8a'); };
  const press = (id: string, f: () => void) => $(id).addEventListener('click', e => { (e.currentTarget as HTMLElement).blur(); f(); });
  setupSkills(world, playing); press('tonic', () => { if (playing()) drink(); }); press('openStats', stats); press('openBag', bag); press('openMap', () => toggle('map')); press('openHeroes', () => toggle('heroes')); press('openName', () => { toggle('heroes'); askName(); });
  setupQuests(world, { keep: () => keep(world), say: log, visit: () => { if (playing()) visit('elder'); }, map: () => toggle('map') });
  let chosen = false;   // a new player picks a character once
  press('restart', () => { $('sure').hidden = false; $('restart').hidden = true; }); press('keep', () => { $('sure').hidden = true; $('restart').hidden = false; }); press('erase', () => void startOver().then(ok => { if (!ok) log('Could not reach your account, so nothing was erased.', '#ff9d8a'); }));
  for (const b of document.querySelectorAll('.close')) b.addEventListener('click', () => { b.closest('section')!.hidden = true; play('click'); });
  press('openAccount', () => { $('stats').hidden = true; $('play').textContent = 'Keep playing'; $('help').hidden = false; }); press('reload', () => location.reload()); press('sound', () => toggle('sounds')); press('mute', mute);
  press('play', () => { $('help').hidden = true; startSound(); if ($('play').textContent !== 'Keep playing') banner('The Rice Terraces'); if (!returning && !chosen && readyClasses().length > 1) { chosen = true; toggle('heroes'); } });
  window.addEventListener('keydown', e => {
    if (e.target instanceof HTMLInputElement && e.target.type === 'text') { if (e.code === 'Escape') e.target.blur(); return; }   // typing a name, not playing
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !playing()) return;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) useHop(true); }
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (n) useSkill(+n[1] - 1);
    if (e.code === 'KeyQ') drink();
    if (e.code === 'KeyC') stats();
    if (e.code === 'KeyB') bag();
    if (e.code === 'KeyN') toggle('map');
    if (e.code === 'Escape') for (const p of panels) $(p).hidden = true;
    if (e.code === 'KeyF') { const h = world.hero, near = world.drops.filter(d => d.item && Math.hypot(d.x - h.x, d.y - h.y) < 7).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0]; if (near) world.pickUp(near.id); }
    if (e.code === 'KeyM') mute();
  });
}
export function updateUi(world: World, hover: number | null) {
  const h = world.hero, cap = h.level >= LEVEL_CAP;
  text('level', `${h.level}`); fill('hp', h.hp / world.maxHp); text('hpText', `${Math.ceil(h.hp)} / ${world.maxHp}`);
  fill('xp', cap ? 1 : h.xp / XP_TO_NEXT[h.level]); text('xpText', cap ? 'Highest level for now' : `XP ${h.xp} / ${XP_TO_NEXT[h.level]}`);
  updateSkills(); updateMap(); updateQuests();
  $('tonicCover').style.transform = `scaleY(${h.tonicIn / HERO.tonic.cooldown})`; text('tonics', `${h.tonics}`); updateShop(); updateHeroes(); text('heroName', h.name ?? CLASSES[h.kind].name); text('heroKind', `Level ${h.level} ${CLASSES[h.kind].name}`); text('openName', h.name ? 'Change name' : 'Name your hero');
  $('openStats').classList.toggle('new', h.points > 0); text('points', h.points ? `${h.points} points to spend` : 'Level up to earn points');
  for (const s of Object.keys(STAT_INFO) as Stat[]) { text(`v-${s}`, `${h.stats[s]}`); text(`i-${s}`, FIGHT[h.kind].stats[s]); ($(`add-${s}`) as HTMLButtonElement).disabled = h.points < 1; }
  const me = world.totals; const extra = [me.lifeSteal ? `Life steal ${+(me.lifeSteal * 100).toFixed(1)}%.` : '', me.xpBonus ? `Bonus XP ${+(me.xpBonus * 100).toFixed(1)}%.` : ''].filter(Boolean).join(' ');
  text('totals', `Attack ${me.attack.toFixed(0)}, ${me.attackSpeed.toFixed(2)} hits a second, ${(me.crit * 100).toFixed(0)}% critical. Defense ${me.defense.toFixed(0)}, blocks ${(me.blocked * 100).toFixed(0)}% of damage. ${extra}`.trim());
  if (!$('bag').hidden) updateBag();
  const m = world.monsters[h.target ?? hover ?? -1], show = !!m && m.mode !== 'dead'; $('target').hidden = !show;
  if (show) { text('tName', `${MONSTERS[m.kind].name}, level ${m.level}`); fill('tHp', m.hp / m.maxHp); text('tBlurb', MONSTERS[m.kind].blurb); }
}
