import type { SoundSettings } from './sound';
import { LEVELS, type EffectLevel } from './effects';
import { readSave, type Save } from '../shared/save';
import { Saver, readCopy, type Copy, type Remote, type SaverState } from './sync';
import type { World } from '../shared/world';

/**
 * Keeps the hero. A guest's hero lives only in this browser. An account's hero lives in the cloud,
 * with a copy here so that nothing is lost when the connection drops.
 */
const KEY = 'samvalley-save', COPY = 'samvalley-hero:', ASKED = 'samvalley-asked:', WHO = 'samvalley-account', DEVICE = 'samvalley-device';
/** Seconds between cloud saves while playing. Leaving the page also saves. */
const EVERY = 20;
let closed = false, warned = false, account: { user: string; remote: Remote; saver: Saver } | null = null, listener: (s: SaverState | 'guest') => void = () => {};
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };

export const guestHero = () => readSave(get(KEY));
export const copyOf = (user: string) => readCopy(get(COPY + user));
/** Has this account already been offered the guest hero? Pass true to note that it has. */
export const asked = (user: string, now = false) => { if (now) put(ASKED + user, '1'); return get(ASKED + user) === '1'; };
export interface Who { id: string; email: string }
export const remember = (w: Who | null) => put(WHO, w && JSON.stringify(w));
export function remembered(): Who | null { try { const w = JSON.parse(get(WHO) ?? 'null') as Who; return typeof w?.id === 'string' && typeof w.email === 'string' ? w : null; } catch { return null; } }
/** A random code for this browser, so it can recognize its own cloud saves. */
export function deviceId() { let id = get(DEVICE); if (!id) put(DEVICE, id = crypto.randomUUID()); return id; }

/** From now on, keep the hero in this account. */
export function playAs(user: string, remote: Remote, save: Save | null, revision: number | null, push: boolean): Save | null {
  const keepCopy = (c: Copy) => put(COPY + user, JSON.stringify(c));
  const saver = new Saver(remote, `${deviceId()}:${crypto.randomUUID()}`, revision, s => listener(s), (v, r, clean) => { if (clean && !closed) keepCopy({ save: v, revision: r, dirty: false }); });
  account = { user, remote, saver }; if (save) { keepCopy({ save, revision, dirty: push }); if (push) { saver.queue(save); void saver.flush(); } }
  setInterval(() => void saver.flush(), EVERY * 1000); window.addEventListener('online', () => void saver.flush());
  return save;
}
/** Be told when the cloud save changes state. Called once right away. */
export function onCloud(f: (s: SaverState | 'guest') => void) { listener = f; f(account ? account.saver.state : 'guest'); }
/** Send the hero to the cloud now, if it has an account. */
export const saveNow = () => void account?.saver.flush();

/** Returns false the first time saving fails, so the player can be told. */
export function store(world: World): boolean {
  if (closed || account?.saver.state === 'conflict') return true;
  const save = world.toSave(); let ok: boolean;
  if (account) { const { user, saver } = account; ok = put(COPY + user, JSON.stringify({ save, revision: saver.revision, dirty: true } satisfies Copy)); saver.queue(save); } else ok = put(KEY, JSON.stringify(save));
  const first = !ok && !warned; if (!ok) warned = true; return !first;
}
/** Erase the hero for good. Returns false if the account could not be reached, and then nothing is erased. */
export async function startOver(): Promise<boolean> {
  if (account) {
    if (account.saver.state === 'conflict') return false;
    closed = true; await account.saver.stop();
    try { await account.remote.remove(); } catch { closed = false; account.saver.resume(); return false; }
    put(COPY + account.user, null); asked(account.user, true);
  } else { closed = true; put(KEY, null); }
  location.reload(); return true;
}

const FX_KEY = 'samvalley-effects';
export function loadEffects(): EffectLevel { try { const v = localStorage.getItem(FX_KEY) as EffectLevel; if (LEVELS.includes(v)) return v; } catch { /* use the default */ } return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'Low' : 'Full'; }
export function storeEffects(v: EffectLevel) { try { localStorage.setItem(FX_KEY, v); } catch { /* it lasts until the page closes */ } }

const SOUND_KEY = 'samvalley-sound';
const volume = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 1;
export function loadSound(s: SoundSettings) { try { const v = JSON.parse(localStorage.getItem(SOUND_KEY) ?? '{}'); if (typeof v.on === 'boolean') s.on = v.on; if (volume(v.music)) s.music = v.music; if (volume(v.effects)) s.effects = v.effects; } catch { /* use the defaults */ } }
export function storeSound(s: SoundSettings) { try { localStorage.setItem(SOUND_KEY, JSON.stringify(s)); } catch { /* it lasts until the page closes */ } }
