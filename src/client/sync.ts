import type { Save } from '../shared/save';
import { readSave } from '../shared/save';

/** Rules for keeping one hero the same in the cloud and on this device. No screen or network code, so it can be tested. */
export interface Row { save: unknown; revision: number; writer: string }
/** The account's row in the database. Every method throws when the database cannot be reached. */
export interface Remote {
  read(): Promise<Row | null>;
  /** Returns the new revision, or null if the account already has a hero. */
  create(save: Save, writer: string): Promise<number | null>;
  /** Saves over revision `from` only. Returns the new revision, or null if the row has moved on. */
  update(save: Save, writer: string, from: number): Promise<number | null>;
  remove(): Promise<void>;
}
/** The account's hero as kept on this device. `dirty` means it has progress the cloud may not have yet. */
export interface Copy { save: Save; revision: number | null; dirty: boolean }

export function readCopy(text: string | null): Copy | null {
  try {
    const c = JSON.parse(text ?? 'null') as Copy, save = c && readSave(JSON.stringify(c.save));
    if (!save || !(c.revision === null || (Number.isInteger(c.revision) && c.revision > 0))) return null;
    return { save, revision: c.revision, dirty: c.dirty !== false };
  } catch { return null; }
}
/** A writer is "device:page", so we can tell our own saves from another device's. */
const deviceOf = (writer: string) => writer.split(':')[0];

export type Plan =
  | { kind: 'play'; save: Save | null; revision: number | null; push: boolean }
  /** Both have progress the other lacks: the player must pick. */
  | { kind: 'choose'; cloud: Save; here: Save; revision: number }
  /** A new account, and this browser has a guest hero that could move in. */
  | { kind: 'bring'; guest: Save }
  /** The cloud has a hero this version cannot read. Never overwrite it. */
  | { kind: 'unreadable' };

/** Decide which hero to play when an account opens. */
export function plan(row: Row | null, copy: Copy | null, guest: Save | null, device: string): Plan {
  if (!row) {
    if (copy && copy.revision === null) return { kind: 'play', save: copy.save, revision: null, push: true };   // made here while offline
    return guest ? { kind: 'bring', guest } : { kind: 'play', save: null, revision: null, push: false };
  }
  const cloud = readSave(JSON.stringify(row.save)); if (!cloud) return { kind: 'unreadable' };
  const newest: Plan = { kind: 'play', save: cloud, revision: row.revision, push: false };
  if (!copy || !copy.dirty || JSON.stringify(copy.save) === JSON.stringify(cloud)) return newest;
  // Nobody else has saved since: this device is simply ahead
  if (copy.revision === row.revision || deviceOf(row.writer) === device) return { kind: 'play', save: copy.save, revision: row.revision, push: true };
  return { kind: 'choose', cloud, here: copy.save, revision: row.revision };
}

export type SaverState = 'saved' | 'saving' | 'offline' | 'conflict';
/** Sends saves to the cloud one at a time, always the latest one. */
export class Saver {
  state: SaverState = 'saved';
  private pending: Save | null = null; private sent = ''; private busy: Promise<void> | null = null; private stopped = false;
  constructor(private remote: Remote, readonly writer: string, public revision: number | null, private onState: (s: SaverState) => void, private onSaved: (save: Save, revision: number, upToDate: boolean) => void) {}
  private set(s: SaverState) { if (s !== this.state) { this.state = s; this.onState(s); } }
  /** Remember the newest hero. Nothing is sent until `flush`. */
  queue(save: Save) { if (this.state !== 'conflict' && !this.stopped && JSON.stringify(save) !== this.sent) this.pending = save; }
  /** Send what is waiting. Safe to call at any time. */
  flush(): Promise<void> { return this.busy ??= this.send().finally(() => { this.busy = null; }); }
  /** Send nothing more, and wait for anything on its way. */
  async stop() { this.stopped = true; this.pending = null; await this.busy; }
  resume() { this.stopped = false; }
  private async send() {
    const save = this.pending; if (!save || this.stopped || this.state === 'conflict') return;
    this.pending = null; this.set('saving');
    try {
      const put = () => this.revision === null ? this.remote.create(save, this.writer) : this.remote.update(save, this.writer, this.revision);
      let got = await put();
      if (got === null) {                                   // someone saved since. If that was us and the answer got lost, carry on from there
        const row = await this.remote.read(); if (row?.writer !== this.writer) { this.pending = null; this.set('conflict'); return; }
        this.revision = row.revision; got = await put(); if (got === null) { this.pending = null; this.set('conflict'); return; }
      }
      this.revision = got; this.sent = JSON.stringify(save); this.onSaved(save, got, !this.pending); this.set('saved');
    } catch { this.pending ??= save; this.set('offline'); }
  }
}
