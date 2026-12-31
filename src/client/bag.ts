import { CLASSES } from '../shared/classes';
import { GEMS, GEM_IDS, GEM_KINDS, GEM_RULES, GRADES, countGems, gemEffect, gemGrade, gemKind, gemName, nextGem, type GemId } from '../shared/gems';
import { BASES, LOOT, PLUS, QUALITY, SLOTS, baseOf, fits, itemBonus, itemName, noBonus, plusOf, type Bonus, type Item, type Slot } from '../shared/items';
import { TOOLS, TOOL_IDS, chiselFor, countTools, nextClass, nextLevel, nextPlus, type ToolId } from '../shared/tools';
import type { World } from '../shared/world';
import { artOf, gemUrl, iconUrl, toolUrl } from './icons';
import { play } from './sound';

const $ = (id: string) => document.getElementById(id)!;
const SLOT_NAME: Record<Slot, string> = { weapon: 'Weapon', armor: 'Armor', ring: 'Ring', boots: 'Boots' };
const LABEL: Record<keyof Bonus, string> = { attack: 'Attack', defense: 'Defense', health: 'Health', crit: 'Critical', move: 'Walking speed' };
const show = (k: keyof Bonus, v: number) => k === 'crit' || k === 'move' ? `${(v * 100).toFixed(1)}%` : k === 'health' ? `${Math.round(v)}` : v.toFixed(1);

/** What is chosen on screen. `socket` is the socket being changed on the chosen item. */
const view = { tab: 'gear' as 'gear' | 'gems', item: null as string | null, socket: null as number | null, gem: null as GemId | null, tool: null as ToolId | null };
/** The item that was just raised, so its name can shine once. */
let risen = '', drawn = '', world: World, changed: () => void;

const picture = (src: string) => { const i = document.createElement('img'); i.src = src; i.alt = ''; i.draggable = false; return i; };
const button = (label: string, act: () => void, off = false) => { const b = document.createElement('button'); b.textContent = label; b.disabled = off; b.addEventListener('click', act); return b; };
const line = (text: string, tag = 'p') => { const e = document.createElement(tag); e.textContent = text; return e; };
const did = (ok: boolean, sound: () => void) => { if (ok) { sound(); changed(); } drawn = ''; return ok; };
const choose = (id: string | null) => { view.item = id; view.socket = null; drawn = ''; };

export function setupBag(w: World, onChange: () => void) {
  world = w; changed = onChange;
  const make = (parent: string, id: string) => { const b = document.createElement('button'); b.id = id; b.className = 'cell'; $(parent).append(b); return b; };
  for (const s of SLOTS) make('worn', `worn-${s}`).addEventListener('click', () => { view.tab = 'gear'; choose(world.hero.gear[s]?.id ?? null); });
  for (let i = 0; i < LOOT.bagSize; i++) {
    const b = make('cells', `cell-${i}`);
    b.addEventListener('click', () => choose(world.hero.bag[i]?.id ?? null));
    b.addEventListener('dblclick', () => { const it = world.hero.bag[i]; if (it) wear(it.id); });
  }
  for (const g of [0, 1, 2]) for (const k of GEM_KINDS) { const id = `${k}${g}` as GemId; make('pouch', `gem-${id}`).addEventListener('click', () => { view.gem = id; view.tool = null; drawn = ''; }); }
  for (const k of TOOL_IDS) make('tools', `tool-${k}`).addEventListener('click', () => { view.tool = k; view.gem = null; drawn = ''; });
  $('tabGear').addEventListener('click', () => { view.tab = 'gear'; drawn = ''; });
  $('tabGems').addEventListener('click', () => { view.tab = 'gems'; drawn = ''; });
}
const wear = (id: string) => { if (did(world.equip(id), () => play('wear'))) choose(id); };

function cell(b: HTMLElement, item: Item | undefined, label: string) {
  const locked = !!item && (baseOf(item).level > world.hero.level || !fits(item, world.hero.kind)), name = item ? itemName(item) : label;
  b.replaceChildren(); b.classList.toggle('on', !!item && item.id === view.item && view.tab === 'gear'); b.classList.toggle('locked', locked);
  b.style.setProperty('--q', item ? QUALITY[item.quality].color : 'transparent'); if (item) b.dataset.q = `${item.quality}`; else delete b.dataset.q; b.setAttribute('aria-label', name); b.title = name;
  if (!item) { if (label !== 'Empty') b.textContent = label; return; }
  b.append(picture(iconUrl(artOf(baseOf(item)), baseOf(item).tier)));
  if (plusOf(item)) { const p = line(`+${plusOf(item)}`, 'span'); p.className = 'plus'; b.append(p); }
  if (item.sockets) { const s = document.createElement('span'); s.className = 'sockets'; for (let k = 0; k < item.sockets; k++) { const d = document.createElement('i'), g = item.gems[k]; if (g) d.style.background = GEMS[gemKind(g)].color; s.append(d); } b.append(s); }
}

function itemDetail(item: Item, worn: boolean): HTMLElement[] {
  const h = world.hero, base = baseOf(item), other = worn ? undefined : h.gear[base.slot], mine = itemBonus(item), theirs = other ? itemBonus(other) : noBonus();
  const title = line(itemName(item), 'strong'); title.className = 'band'; title.style.setProperty('--q', QUALITY[item.quality].color);
  if (risen === item.id) { title.classList.add('risen'); risen = ''; }
  const stats = document.createElement('ul');
  for (const k of Object.keys(LABEL) as (keyof Bonus)[]) {
    if (!mine[k] && !theirs[k]) continue;
    const li = line(`${LABEL[k]} +${show(k, mine[k])}`, 'li'), d = mine[k] - theirs[k]; stats.append(li);
    if (other && Math.abs(d) > 0.0005) { const e = line(` ${d > 0 ? '▲' : '▼'} ${show(k, Math.abs(d))}`, 'em'); e.className = d > 0 ? 'better' : 'worse'; li.append(e); }
  }
  const out = [title, line(`${SLOT_NAME[base.slot]}${base.for ? ` for the ${CLASSES[base.for].name}` : ''}, needs level ${base.level}`, 'small'), stats];
  if (item.sockets) {
    const row = document.createElement('div'); row.className = 'socketRow';
    for (let k = 0; k < item.sockets; k++) {
      const g = item.gems[k], b = button('', () => { view.socket = view.socket === k ? null : k; drawn = ''; }); b.className = 'socket'; b.id = `socket-${k}`; b.classList.toggle('on', view.socket === k);
      if (g) b.append(picture(gemUrl(g)), line(gemEffect(g), 'span')); else b.append(line('Empty socket', 'span'));
      row.append(b);
    }
    out.push(row);
    const at = view.socket, gem = at === null ? undefined : item.gems[at];
    if (at !== null && gem) {
      const cost = GEM_RULES.removeCost[gemGrade(gem)];
      out.push(line(`${gemName(gem)}. Removing it returns it to your pouch.`), button(h.gold < cost ? `Removing costs ${cost} gold` : `Remove for ${cost} gold`, () => { if (did(world.unsocket(item.id, at), () => play('wear'))) view.socket = null; }, !world.alive || h.gold < cost));
    } else if (at !== null) {
      const have = GEM_IDS.filter(g => countGems(h.pouch, g) > 0), list = document.createElement('div'); list.className = 'choices';
      for (const g of have) { const b = button('', () => { if (did(world.socket(item.id, g), () => play('gem'))) view.socket = null; }, !world.alive); b.id = `put-${g}`; b.append(picture(gemUrl(g)), line(`${gemName(g)}: ${gemEffect(g)}`, 'span')); list.append(b); }
      out.push(have.length ? line('Choose a gem to put in:') : line('You have no gems yet. Monsters drop them now and then.'), list);
    }
  }
  const improve = document.createElement('div'); improve.className = 'improve'; out.push(improve);
  const offer = (id: string, tool: ToolId, need: number, label: string, note: string, off: boolean, act: () => boolean, sound: () => void = () => play('forge')) => {
    const have = countTools(h.tools, tool), b = button('', () => did(act(), sound), !world.alive || off || have < need), t = line(label, 'span'); b.id = id;
    if (id === 'raise') { const q = QUALITY[item.quality + 1], chip = line(q.name, 'span'); chip.className = 'chip'; chip.style.background = q.color; t.append(chip); }
    t.append(line(note || `Uses ${need} ${TOOLS[tool].name}${need > 1 ? 's' : ''}. You have ${have}`, 'small')); b.append(picture(toolUrl(tool)), t); improve.append(b);
  };
  const up = nextClass(item);
  const cut = chiselFor(item), next = nextLevel(item), more = nextPlus(item);
  if (more) offer('strengthen', 'plus', more.stones, `Strengthen to +${more.plus}`, '', false, () => world.strengthen(item.id)); else improve.append(line(`+${PLUS.most} is the highest there is.`));
  if (up) offer('raise', 'rise', up.stones, 'Raise to ', '', false, () => world.raise(item.id), () => { play('raise'); risen = item.id; }); else improve.append(line('Epic is the highest class.'));
  if (cut) offer('chisel', cut, 1, item.sockets ? 'Add a second socket' : 'Add a socket', '', false, () => world.chisel(item.id));
  if (next) { const to = BASES[next.base]; offer('forge', 'forge', next.stones, `Upgrade to ${to.name}, level ${to.level}`, to.level > h.level ? `You must reach level ${to.level} first` : '', to.level > h.level, () => world.forge(item.id)); }
  else improve.append(line('This is the highest item level for now.'));
  const acts = document.createElement('div'); acts.className = 'acts';
  if (worn) acts.append(button('Take off', () => did(world.unequip(base.slot), () => play('wear')), !world.alive || h.bag.length >= LOOT.bagSize));
  else acts.append(button('Wear', () => wear(item.id), !world.alive || base.level > h.level || !fits(item, h.kind)), button('Drop', () => { world.discard(item.id); choose(null); changed(); }, !world.alive));
  (acts.children[0] as HTMLElement).id = 'wear'; if (acts.children[1]) (acts.children[1] as HTMLElement).id = 'drop';
  out.push(acts); return out;
}

function gemDetail(id: GemId): HTMLElement[] {
  const n = countGems(world.hero.pouch, id), next = nextGem(id), title = line(gemName(id), 'strong'); title.style.color = GEMS[gemKind(id)].color;
  const out = [title, line(`${gemEffect(id)} when placed in gear you wear. You have ${n}.`)];
  if (!next) return [...out, line('This is the highest grade.')];
  const b = button(n < GEM_RULES.combine ? `Needs ${GEM_RULES.combine} to combine` : `Combine ${GEM_RULES.combine} into a ${gemName(next)}`, () => did(world.combine(id), () => play('combine')), !world.alive || n < GEM_RULES.combine); b.id = 'combine';
  return [...out, line(`${GEM_RULES.combine} of these make 1 ${gemName(next)}: ${gemEffect(next)}.`), b];
}

function toolDetail(id: ToolId): HTMLElement[] {
  const t = TOOLS[id], title = line(t.name, 'strong'); title.style.color = t.color;
  return [title, line(`${t.about}. You have ${countTools(world.hero.tools, id)}.`), line('To use it, open the Gear tab and choose an item.'), line(id === 'rise' ? 'Monsters rarely drop it. The Alpha sometimes has one, and the kapre always does.' : t.price ? 'Monsters drop it now and then, and Jeseka Soco sells it.' : 'Monsters rarely drop it. The kapre has it half the time.')];
}

export function updateBag() {
  const h = world.hero, key = JSON.stringify([h.kind, h.bag, h.gear, h.pouch, h.tools, h.level, h.gold, view, world.alive]);
  if (key === drawn) return; drawn = key;
  const gear = view.tab === 'gear', total = GEM_IDS.reduce((n, g) => n + countGems(h.pouch, g), 0) + TOOL_IDS.reduce((n, k) => n + countTools(h.tools, k), 0);
  $('gold').textContent = `${h.gold} gold`; $('space').textContent = gear ? `${h.bag.length} of ${LOOT.bagSize} spaces used` : 'Gems and tools take no bag space.';
  $('tabGear').setAttribute('aria-pressed', `${gear}`); $('tabGems').setAttribute('aria-pressed', `${!gear}`); $('tabGems').textContent = total ? `Gems, tools (${total})` : 'Gems, tools';
  $('cells').hidden = !gear; $('pouch').hidden = $('tools').hidden = gear;
  for (const s of SLOTS) cell($(`worn-${s}`), h.gear[s], SLOT_NAME[s]);
  for (let i = 0; i < LOOT.bagSize; i++) cell($(`cell-${i}`), h.bag[i], 'Empty');
  for (const id of GEM_IDS) {
    const b = $(`gem-${id}`), n = countGems(h.pouch, id); b.replaceChildren(picture(gemUrl(id))); b.title = gemName(id); b.setAttribute('aria-label', `${gemName(id)}, you have ${n}`);
    b.classList.toggle('none', !n); b.classList.toggle('on', view.gem === id); b.classList.toggle('ready', n >= GEM_RULES.combine && !!nextGem(id));
    if (n) { const c = line(`${n}`, 'span'); c.className = 'count'; b.append(c); }
  }
  for (const k of TOOL_IDS) {
    const b = $(`tool-${k}`), n = countTools(h.tools, k); b.replaceChildren(picture(toolUrl(k))); b.title = TOOLS[k].name; b.setAttribute('aria-label', `${TOOLS[k].name}, you have ${n}`); b.classList.toggle('none', !n); b.classList.toggle('on', view.tool === k);
    if (n) { const c = line(`${n}`, 'span'); c.className = 'count'; b.append(c); }
  }
  const worn = Object.values(h.gear).find(i => i.id === view.item), item = worn ?? h.bag.find(i => i.id === view.item);
  const parts = gear ? (item ? itemDetail(item, !!worn) : null) : view.gem ? gemDetail(view.gem) : view.tool ? toolDetail(view.tool) : null;
  $('detail').hidden = !parts; $('bagHint').hidden = !!parts; if (parts) $('detail').replaceChildren(...parts);
  $('bagHint').textContent = gear ? 'Choose an item to see what it does. Double-click to wear it.' : `Rows are ${GRADES.join(', ')}. Choose a gem to see what it does.`;
}
