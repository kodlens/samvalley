import { describe, expect, it } from 'vitest';
import { Saver, plan, readCopy, type Remote, type Row, type SaverState } from '../src/client/sync';
import type { Save } from '../src/shared/save';
import { World } from '../src/shared/world';
import { seeded } from './play';

const hero = (gold: number): Save => ({ ...new World(seeded(1)).toSave(), gold });
/** A stand-in for the database, with the same revision rule. */
class Fake implements Remote {
  row: Row | null = null; down = false; loseAnswer = false; writes = 0;
  private check() { if (this.down) throw new Error('offline'); }
  private put(save: Save, writer: string, revision: number) { this.row = { save: structuredClone(save), writer, revision }; this.writes++; if (this.loseAnswer) { this.loseAnswer = false; throw new Error('answer lost'); } return revision; }
  async read() { this.check(); return this.row; }
  async create(save: Save, writer: string) { this.check(); return this.row ? null : this.put(save, writer, 1); }
  async update(save: Save, writer: string, from: number) { this.check(); return this.row?.revision === from ? this.put(save, writer, from + 1) : null; }
  async remove() { this.check(); this.row = null; }
}
const open = (db: Fake, writer: string, revision: number | null) => { const states: SaverState[] = [], kept: { gold: number; revision: number; clean: boolean }[] = []; return { s: new Saver(db, writer, revision, v => states.push(v), (v, r, c) => kept.push({ gold: v.gold, revision: r, clean: c })), states, kept }; };
const row = (gold: number, revision: number, writer = 'phone:1'): Row => ({ save: hero(gold), revision, writer });

describe('choosing which hero to open', () => {
  it('starts new when there is nothing, and offers a guest hero to a new account', () => { expect(plan(null, null, null, 'pc')).toEqual({ kind: 'play', save: null, revision: null, push: false }); expect(plan(null, null, hero(5), 'pc')).toEqual({ kind: 'bring', guest: hero(5) }); });
  it('never offers the guest hero to an account that has one', () => expect(plan(row(9, 3), null, hero(5), 'pc')).toMatchObject({ kind: 'play', save: { gold: 9 }, revision: 3, push: false }));
  it('takes the cloud hero when this device has nothing new', () => expect(plan(row(9, 4), { save: hero(1), revision: 2, dirty: false }, null, 'pc')).toMatchObject({ kind: 'play', save: { gold: 9 }, push: false }));
  it('keeps offline progress when nobody else played', () => expect(plan(row(9, 4), { save: hero(20), revision: 4, dirty: true }, null, 'pc')).toMatchObject({ kind: 'play', save: { gold: 20 }, revision: 4, push: true }));
  it('trusts this device when the last cloud save was also from it', () => expect(plan(row(9, 5, 'pc:7'), { save: hero(20), revision: 4, dirty: true }, null, 'pc')).toMatchObject({ kind: 'play', save: { gold: 20 }, revision: 5, push: true }));
  it('asks when both have new progress, unless they are the same', () => { expect(plan(row(9, 5), { save: hero(20), revision: 4, dirty: true }, null, 'pc')).toMatchObject({ kind: 'choose', cloud: { gold: 9 }, here: { gold: 20 }, revision: 5 }); expect(plan(row(20, 5), { save: hero(20), revision: 4, dirty: true }, null, 'pc').kind).toBe('play'); });
  it('refuses to replace a cloud hero it cannot read', () => expect(plan({ save: { version: 99 }, revision: 2, writer: 'x:1' }, null, hero(1), 'pc')).toEqual({ kind: 'unreadable' }));
  it('opens a hero made offline on a new account', () => expect(plan(null, { save: hero(3), revision: null, dirty: true }, hero(1), 'pc')).toMatchObject({ kind: 'play', save: { gold: 3 }, push: true }));
  it('ignores a broken copy', () => { for (const t of [null, '', '{', '{"save":{}}', JSON.stringify({ save: hero(1), revision: -1 })]) expect(readCopy(t)).toBeNull(); expect(readCopy(JSON.stringify({ save: hero(1), revision: 2, dirty: false }))).toEqual({ save: hero(1), revision: 2, dirty: false }); });
});

describe('saving to the cloud', () => {
  it('creates, then updates, and skips saves that change nothing', async () => {
    const db = new Fake(), { s, kept } = open(db, 'pc:1', null); s.queue(hero(1)); await s.flush(); s.queue(hero(1)); await s.flush(); s.queue(hero(2)); await s.flush();
    expect(db.writes).toBe(2); expect(db.row).toMatchObject({ revision: 2, save: { gold: 2 } }); expect(kept).toEqual([{ gold: 1, revision: 1, clean: true }, { gold: 2, revision: 2, clean: true }]);
  });
  it('keeps the newest hero while offline and sends it later', async () => { const db = new Fake(), { s, states } = open(db, 'pc:1', null); db.down = true; s.queue(hero(1)); await s.flush(); s.queue(hero(7)); await s.flush(); expect(s.state).toBe('offline'); db.down = false; await s.flush(); expect(db.row).toMatchObject({ save: { gold: 7 } }); expect(states.at(-1)).toBe('saved'); });
  it('carries on when its save worked but the answer was lost', async () => { const db = new Fake(); db.row = row(1, 1); const { s } = open(db, 'pc:1', 1); db.loseAnswer = true; s.queue(hero(5)); await s.flush(); expect(s.state).toBe('offline'); s.queue(hero(6)); await s.flush(); expect(s.state).toBe('saved'); expect(db.row).toMatchObject({ revision: 3, save: { gold: 6 } }); });
  it('stops instead of overwriting another device', async () => { const db = new Fake(); db.row = row(1, 1); const a = open(db, 'pc:1', 1), b = open(db, 'phone:2', 1); b.s.queue(hero(50)); await b.s.flush(); a.s.queue(hero(9)); await a.s.flush(); expect(a.s.state).toBe('conflict'); a.s.queue(hero(10)); await a.s.flush(); expect(db.row).toMatchObject({ save: { gold: 50 }, revision: 2 }); });
  it('stops when the hero was erased elsewhere', async () => { const db = new Fake(), { s } = open(db, 'pc:1', 4); s.queue(hero(9)); await s.flush(); expect(s.state).toBe('conflict'); expect(db.row).toBeNull(); });
  it('sends nothing after stopping', async () => { const db = new Fake(), { s } = open(db, 'pc:1', null); s.queue(hero(1)); await s.stop(); s.queue(hero(2)); await s.flush(); expect(db.writes).toBe(0); });
});
