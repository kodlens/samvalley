import { expect, it } from 'vitest';
import { duels } from './kite';

it('the kapre usually beats an archer who only runs and shoots', () => { const r = duels('kapre', 'kite', 'archer', false, 0.6, 16); console.log(`kapre, running without skills: wins ${r.won}`); expect(r.won).toBeLessThan(0.5); }, 60000);
