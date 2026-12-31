import { CLASSES, CLASS_IDS, type ClassId } from '../shared/classes';
import type { World } from '../shared/world';
import { heroPortrait } from './hero';
import { lookOf } from './look';
import { play } from './sound';

/** The character screen: see your characters and change which one you play. */
const $ = (id: string) => document.getElementById(id)!;
let world: World, switched: (kind: ClassId) => void, drawn = '';

export function setupHeroes(w: World, onSwitch: (kind: ClassId) => void) { world = w; switched = onSwitch; }

function card(kind: ClassId): HTMLElement {
  const info = CLASSES[kind], mine = world.character(kind), here = world.hero.kind === kind, box = document.createElement('div'), img = document.createElement('img'), text = document.createElement('div'), name = document.createElement('strong'), level = document.createElement('small'), about = document.createElement('p'), b = document.createElement('button');
  box.className = 'fighter'; box.classList.toggle('on', here); box.classList.toggle('soon', !info.ready);
  img.src = heroPortrait(kind, lookOf(mine?.gear ?? {}).armor); img.alt = ''; img.draggable = false;
  name.textContent = info.name; level.textContent = mine ? `Level ${mine.level}` : info.ready ? 'New' : ''; about.textContent = info.blurb; text.append(name, level, about);
  b.id = `choose-${kind}`; b.textContent = here ? 'Playing now' : !info.ready ? 'Coming soon' : world.inTown ? `Play as ${info.name}` : 'Return to town to switch'; b.disabled = here || !info.ready || !world.inTown;
  b.addEventListener('click', () => { if (world.switchTo(kind)) { play('level'); $('heroes').hidden = true; switched(kind); } drawn = ''; });
  box.append(img, text, b); return box;
}
export function updateHeroes() {
  if ($('heroes').hidden) return;
  const key = JSON.stringify([world.hero.kind, world.hero.gear.armor, world.inTown, CLASS_IDS.map(k => [world.character(k)?.level, CLASSES[k].ready])]); if (key === drawn) return; drawn = key;
  $('fighters').replaceChildren(...CLASS_IDS.map(card));
}
