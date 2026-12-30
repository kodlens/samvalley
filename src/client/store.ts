import type { SoundSettings } from './sound';
import { LEVELS, type EffectLevel } from './effects';
import { readSave } from '../shared/save';
import type { World } from '../shared/world';

/** Keeps the hero in this browser. Only this file needs to change when saves move to an online database. */
const KEY = 'samvalley-save';
let closed = false, warned = false;
export function load() { try { return readSave(localStorage.getItem(KEY)); } catch { return null; } }
/** Returns false the first time saving fails, so the player can be told. */
export function store(world: World): boolean {
  if (closed) return true;
  try { localStorage.setItem(KEY, JSON.stringify(world.toSave())); return true; } catch { const first = !warned; warned = true; return !first; }
}
export function startOver() { closed = true; try { localStorage.removeItem(KEY); } catch { /* nothing was stored */ } location.reload(); }

const FX_KEY = 'samvalley-effects';
export function loadEffects(): EffectLevel { try { const v = localStorage.getItem(FX_KEY) as EffectLevel; if (LEVELS.includes(v)) return v; } catch { /* use the default */ } return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'Low' : 'Full'; }
export function storeEffects(v: EffectLevel) { try { localStorage.setItem(FX_KEY, v); } catch { /* it lasts until the page closes */ } }

const SOUND_KEY = 'samvalley-sound';
const volume = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 1;
export function loadSound(s: SoundSettings) { try { const v = JSON.parse(localStorage.getItem(SOUND_KEY) ?? '{}'); if (typeof v.on === 'boolean') s.on = v.on; if (volume(v.music)) s.music = v.music; if (volume(v.effects)) s.effects = v.effects; } catch { /* use the defaults */ } }
export function storeSound(s: SoundSettings) { try { localStorage.setItem(SOUND_KEY, JSON.stringify(s)); } catch { /* it lasts until the page closes */ } }
