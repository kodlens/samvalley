import { CLASSES, CLASS_IDS, type ClassId } from '../shared/classes';
import { NAME_MOST } from '../shared/names';
import type { World } from '../shared/world';
import { heroPortrait } from './hero';
import { lookOf } from './look';
import { play } from './sound';

/** The character screen: see your characters and change which one you play. */
const $ = (id: string) => document.getElementById(id)!;
let world: World, switched: (kind: ClassId) => void, drawn = '', asked = '';
const box = () => $('nameText') as HTMLInputElement, note = (t: string, bad = false) => { $('nameNote').textContent = t; $('nameNote').classList.toggle('bad', bad); };
/** Opens the name box, ready to type. */
export const askName = () => { asked = ''; updateHeroes(); box().focus(); box().select(); };

export function setupHeroes(w: World, onSwitch: (kind: ClassId) => void, onName: () => void) {
  world = w; switched = onSwitch;
  $('nameForm').addEventListener('submit', e => {
    e.preventDefault(); if (!world.rename(box().value)) { note(box().value.trim() ? `Use letters and numbers, ${NAME_MOST} at most.` : 'Type a name first.', true); return; }
    box().value = world.hero.name!; box().blur(); note(`Your ${CLASSES[world.hero.kind].name} is now called ${world.hero.name}.`); play('item'); drawn = ''; onName();
  });
}

function card(kind: ClassId): HTMLElement {
  const info = CLASSES[kind], mine = world.character(kind), here = world.hero.kind === kind, box = document.createElement('div'), img = document.createElement('img'), text = document.createElement('div'), name = document.createElement('strong'), level = document.createElement('small'), about = document.createElement('p'), b = document.createElement('button');
  box.className = 'fighter'; box.classList.toggle('on', here); box.classList.toggle('soon', !info.ready);
  img.src = heroPortrait(kind, lookOf(mine?.gear ?? {}).armor); img.alt = ''; img.draggable = false;
  name.textContent = mine?.name ?? info.name; level.textContent = mine ? `Level ${mine.level}${mine.name ? ` ${info.name}` : ''}` : info.ready ? 'New' : ''; about.textContent = info.blurb; text.append(name, level, about);
  b.id = `choose-${kind}`; b.textContent = here ? 'Playing now' : !info.ready ? 'Coming soon' : world.inTown ? `Play as ${info.name}` : 'Return to town to switch'; b.disabled = here || !info.ready || !world.inTown;
  b.addEventListener('click', () => { if (world.switchTo(kind)) { play('level'); $('heroes').hidden = !!world.hero.name; switched(kind); } drawn = ''; });
  box.append(img, text, b); return box;
}
export function updateHeroes() {
  if ($('heroes').hidden) return;
  if (asked !== world.hero.kind) { asked = world.hero.kind; box().value = world.hero.name ?? ''; $('nameLabel').textContent = `Name of your ${CLASSES[world.hero.kind].name}`; note(''); }
  const key = JSON.stringify([world.hero.name, world.hero.kind, world.hero.gear.armor, world.inTown, CLASS_IDS.map(k => [world.character(k)?.name, world.character(k)?.level, CLASSES[k].ready])]); if (key === drawn) return; drawn = key;
  $('fighters').replaceChildren(...CLASS_IDS.map(card));
}
