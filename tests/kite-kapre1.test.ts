import { expect, it } from 'vitest';
import { duels } from './kite';

it('the kapre usually falls to an archer who moves well and uses her skills', () => { const r = duels('kapre', 'kite', 'archer', true, 0.6, 16); console.log(`kapre, moving with skills: wins ${r.won}`); expect(r.won).toBeGreaterThan(0.65); }, 60000);
