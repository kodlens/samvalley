import { HERO } from '../shared/data';
import { GEM_KINDS, countGems, gemEffect, gemName, type GemId } from '../shared/gems';
import { LOOT, QUALITY, baseOf, itemBonus, itemName, type Bonus, type Item } from '../shared/items';
import { SHOP, buyPrice, sellPrice, stock } from '../shared/shop';
import { TOOLS, TOOL_IDS, countTools } from '../shared/tools';
import type { World } from '../shared/world';
import { artOf, gemUrl, iconUrl, tonicUrl, toolUrl } from './icons';
import { play } from './sound';

const $ = (id: string) => document.getElementById(id)!;
const NAMES: Record<keyof Bonus, (v: number) => string> = {
  attack: v => `+${v.toFixed(1)} attack`, defense: v => `+${v.toFixed(0)} defense`, health: v => `+${v} health`, crit: v => `+${(v * 100).toFixed(1)}% critical`, move: v => `+${(v * 100).toFixed(1)}% speed`,
};
export const about = (i: Item) => { const b = itemBonus(i); return [...(Object.keys(NAMES) as (keyof Bonus)[]).filter(k => b[k]).map(k => NAMES[k](b[k])), ...(i.sockets ? [`${i.sockets} socket${i.sockets > 1 ? 's' : ''}`] : [])].join(', '); };
let world: World, changed: () => void, tab: 'buy' | 'sell' = 'buy', drawn = '';

function row(id: string, picture: string, name: string, color: string, note: string, price: string, off: boolean, act: () => boolean, quality?: number) {
  const r = document.createElement('div'), img = document.createElement('img'), text = document.createElement('span'), small = document.createElement('small'), b = document.createElement('button');
  r.className = 'ware'; if (quality !== undefined) { r.dataset.q = `${quality}`; r.style.setProperty('--q', color); } img.src = picture; img.alt = ''; img.draggable = false; text.textContent = name; text.style.color = color; small.textContent = note; text.append(small);
  b.id = id; b.textContent = price; b.disabled = off; b.setAttribute('aria-label', `${tab === 'buy' ? 'Buy' : 'Sell'} ${name}, ${price}`);
  b.addEventListener('click', () => { if (act()) { play('coin'); changed(); } drawn = ''; }); r.append(img, text, b); return r;
}
const head = (t: string) => { const h = document.createElement('h3'); h.textContent = t; return h; };

export function setupShop(w: World, onChange: () => void) {
  world = w; changed = onChange;
  for (const t of ['buy', 'sell'] as const) $(`tab-${t}`).addEventListener('click', () => { tab = t; drawn = ''; $('wares').scrollTop = 0; });
  $('closeShop').addEventListener('click', () => { $('shop').hidden = true; });
}
export function openShop() { $('bag').hidden = $('stats').hidden = $('sounds').hidden = $('heroes').hidden = $('quests').hidden = $('map').hidden = true; $('shop').hidden = false; tab = 'buy'; drawn = ''; }

export function updateShop() {
  if ($('shop').hidden) return;
  if (!world.atShop) { $('shop').hidden = true; return; }
  const h = world.hero, key = JSON.stringify([tab, h.kind, h.gold, h.bag, h.pouch, h.level, h.tonics, h.tools]); if (key === drawn) return; drawn = key;
  $('shopGold').textContent = `${h.gold} gold`; for (const t of ['buy', 'sell']) $(`tab-${t}`).setAttribute('aria-pressed', `${t === tab}`);
  const list: HTMLElement[] = [], full = h.bag.length >= LOOT.bagSize;
  if (tab === 'buy') {
    list.push(head('Supplies'), row('buy-tonic', tonicUrl(), 'Herb Tonic', '#f7e8c9', `Heals ${HERO.tonic.heal * 100}% of your health. You have ${h.tonics} of ${HERO.tonic.most}`, `${SHOP.tonic}`, h.gold < SHOP.tonic || h.tonics >= HERO.tonic.most, () => world.buyTonic()));
    list.push(head(full ? 'Gear (your bag is full)' : 'Gear'));
    for (const i of stock(h.level, h.kind)) list.push(row(i.id, iconUrl(artOf(baseOf(i)), baseOf(i).tier), itemName(i), QUALITY[i.quality].color, about(i), `${buyPrice(i)}`, full || h.gold < buyPrice(i), () => world.buyGear(i.id), i.quality));
    list.push(head('Tools'));
    for (const k of TOOL_IDS) if (TOOLS[k].price) list.push(row(`buy-${k}`, toolUrl(k), TOOLS[k].name, TOOLS[k].color, `${TOOLS[k].about}. You have ${countTools(h.tools, k)}`, `${TOOLS[k].price}`, h.gold < TOOLS[k].price, () => world.buyTool(k)));
    list.push(head('Gems'));
    for (const k of GEM_KINDS) { const g: GemId = `${k}0`; list.push(row(`buy-${g}`, gemUrl(g), gemName(g), '#f7e8c9', `${gemEffect(g)}. You have ${countGems(h.pouch, g)}`, `${SHOP.gem}`, h.gold < SHOP.gem, () => world.buyGem(k))); }
  } else {
    const plain = world.plainGear, sum = plain.reduce((n, i) => n + sellPrice(i), 0);
    if (plain.length > 1) { const b = document.createElement('button'); b.id = 'sellPlain'; b.textContent = `Sell all ${plain.length} Plain items for ${sum} gold`; b.addEventListener('click', () => { if (world.sellPlain()) { play('coin'); changed(); } drawn = ''; }); list.push(b); }
    for (const i of h.bag) list.push(row(`sell-${i.id}`, iconUrl(artOf(baseOf(i)), baseOf(i).tier), itemName(i), QUALITY[i.quality].color, about(i) + (i.gems.length ? '. You keep its gems' : ''), `${sellPrice(i)}`, false, () => world.sell(i.id) > 0, i.quality));
    if (!h.bag.length) { const p = document.createElement('p'); p.textContent = 'Your bag is empty. Gear you wear is not listed here.'; list.push(p); }
  }
  const at = $('wares').scrollTop, focus = document.activeElement?.id; $('wares').replaceChildren(...list); $('wares').scrollTop = at; if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
}
