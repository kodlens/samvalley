import { LEVEL_CAP, MONSTERS } from '../shared/data';
import { gemEffect, gemName, type GemId } from '../shared/gems';
import { LOOT, QUALITY, baseOf, itemName, type Item } from '../shared/items';
import { handOver, isHunt, rewardItem, type Goal, type Quest } from '../shared/quests';
import { TOOLS, type ToolId } from '../shared/tools';
import type { World } from '../shared/world';
import { artOf, gemUrl, iconUrl, tonicUrl, toolUrl } from './icons';
import { about } from './shop';
import { play } from './sound';

const $ = (id: string) => document.getElementById(id)!;
const el = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
/** The goal in a few words, for the tracker and the progress bar. */
export const goalText = (g: Goal): string => g.type === 'kill' ? `Defeat ${MONSTERS[g.kind].name}${g.south ? ' in the lowlands' : ''}` : g.type === 'wear' ? 'Put on a piece of gear' : g.type === 'gem' ? 'Put a gem in a socket' : g.type === 'plus' ? `Raise gear to +${g.plus}` : 'Collect Pure gems';

interface Links { keep: () => void; say: (text: string, color?: string) => void; visit: () => void; map: () => void }
let world: World, links: Links, tip = '', thanks: { quest: Quest; item: Item | null } | null = null, full = false, drawn = '', before = '', state = '';

function gift(picture: string, name: string, color: string, note = '', quality?: number) {
  const r = el('div', '', 'ware gift'), img = document.createElement('img'), text = el('span', name); if (quality !== undefined) { r.dataset.q = `${quality}`; r.style.setProperty('--q', color); }
  img.src = picture; img.alt = ''; img.draggable = false; text.style.color = color; if (note) text.append(el('small', note)); r.append(img, text); return r;
}
function gifts(q: Quest, item: Item | null): HTMLElement[] {
  const r = q.reward, h = world.hero, out: HTMLElement[] = [el('p', `${r.gold} gold${r.xp && h.level < LEVEL_CAP ? `, ${r.xp} XP` : ''}`, 'coins')];
  if (item) out.push(gift(iconUrl(artOf(baseOf(item)), baseOf(item).tier), itemName(item), QUALITY[item.quality].color, `${about(item)}${baseOf(item).level > h.level ? `. Needs level ${baseOf(item).level}` : ''}`, item.quality));
  if (r.tonics) out.push(gift(tonicUrl(), `${r.tonics} Herb Tonics`, '#f7e8c9'));
  for (const g of r.gems ?? []) out.push(gift(gemUrl(g), gemName(g), '#f7e8c9', gemEffect(g)));
  for (const [k, n] of Object.entries(r.tools ?? {})) { const t = TOOLS[k as ToolId]; out.push(gift(toolUrl(k as ToolId), `${t.name}${n > 1 ? ` x${n}` : ''}`, t.color, t.about)); }
  return out;
}

export function setupQuests(w: World, l: Links) {
  world = w; links = l;
  $('tracker').addEventListener('click', () => { $('tracker').blur(); const s = world.quest.state; if (s === 'active') links.map(); else if (s !== 'later') links.visit(); });
  $('questDo').addEventListener('click', () => {
    const { quest, state: now } = world.quest; full = false;
    if (now === 'new' && world.acceptQuest()) { thanks = null; play('accept'); links.keep(); if (world.quest.state !== 'ready') { $('quests').hidden = true; links.say(`Quest accepted: ${quest.title}`, '#ffd35e'); } }
    else if (now === 'ready') {
      const got = world.claimQuest(); full = got === 'bag full';
      if (got === 'done') { const e = [...world.events].reverse().find(v => v.type === 'reward'); thanks = { quest, item: e?.type === 'reward' ? e.item : null }; play('reward'); links.keep(); $('questBody').scrollTop = 0; }
    } else $('quests').hidden = true;
    drawn = '';
  });
}
export function openQuests(advice: string) { for (const p of ['shop', 'bag', 'stats', 'sounds', 'heroes', 'map']) $(p).hidden = true; $('quests').hidden = false; tip = advice; thanks = null; full = false; drawn = ''; $('questBody').scrollTop = 0; }

function drawWindow() {
  if ($('quests').hidden) return; if (!world.atElder) { $('quests').hidden = true; return; }
  const h = world.hero; if (h.bag.length < LOOT.bagSize) full = false;
  const { quest, state: now, have, need } = world.quest, key = JSON.stringify([h.quest, h.kind, now, have, h.level, h.pouch, full, !!thanks]); if (key === drawn) return; drawn = key;
  const list: HTMLElement[] = [];
  if (thanks) list.push(el('p', `“${thanks.quest.thanks}”`, 'words'), el('h3', 'You received'), ...gifts(thanks.quest, thanks.item), el('hr'));
  if (now === 'later') list.push(el('h3', 'No quest right now'), el('p', `Come back at level ${quest.level}. I will have something for you.`));
  else {
    list.push(el('h3', quest.title), el('p', `“${quest.ask}”`, 'words'));
    if (now !== 'new') { const bar = el('div', '', 'bar xp'), fill = el('i'); fill.style.transform = `scaleX(${have / need})`; bar.append(fill, el('span', `${goalText(quest.goal)}: ${have} / ${need}`)); list.push(bar); }
    if (quest.goal.type === 'bring' && now === 'ready') { const take = handOver(h.pouch, need), names = [...new Set(take)].map((g: GemId) => `${gemName(g)}${take.filter(v => v === g).length > 1 ? ` x${take.filter(v => v === g).length}` : ''}`); list.push(el('p', `He will take: ${names.join(', ')}`, 'warn')); }
    list.push(el('h3', 'Reward'), ...gifts(quest, quest.reward.item ? rewardItem('look', quest.reward.item, h.kind) : null));
  }
  if (full) list.push(el('p', 'Your bag is full. Make room for the reward first.', 'warn'));
  if (now !== 'ready' && !thanks) list.push(el('p', `Tip: ${tip}`, 'tip'));
  $('questBody').replaceChildren(...list); $('questDo').textContent = now === 'new' ? 'Accept quest' : now === 'ready' ? 'Take the reward' : 'Close';
}
/** Runs every frame: the window, the tracker under the health bar, and the news when something changes. */
export function updateQuests() {
  drawWindow();
  const { quest, state: now, have, need } = world.quest, who = `${world.hero.kind} ${world.hero.quest.id} ${world.hero.quest.hunts}`, key = `${who} ${now} ${have}`; if (key === before) return;
  const same = before.startsWith(`${who} `), t = $('tracker');
  if (same && now === 'ready' && state === 'active') { play('ready'); links.say(`${quest.title}: done. Go back to Lolo Andoy`, '#ffd35e'); }
  if (same && now === 'new' && state === 'later') links.say('Lolo Andoy has a new quest for you', '#ffd35e');
  if (same && now === 'active' && state === 'active') { t.classList.remove('beat'); void t.offsetWidth; t.classList.add('beat'); }
  before = key; state = now; t.dataset.state = now;
  t.replaceChildren(el('b', now === 'new' ? isHunt(world.hero.quest) ? 'New hunt' : 'New quest' : quest.title), el('span', now === 'new' ? 'Talk to Lolo Andoy' : now === 'later' ? `Opens at level ${quest.level}` : now === 'ready' ? 'Done! Go back to Lolo Andoy' : `${goalText(quest.goal)}: ${have}/${need}`));
}
