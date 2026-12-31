import { expect, it } from 'vitest';
import { FIGHT } from '../src/shared/data';
import { duels } from './kite';

it('the running robot is good enough to tell: it was hardly hurt when arrows needed no drawing', () => { const was = FIGHT.archer.draw; FIGHT.archer.draw = 0; try { expect(duels('boar', 'kite', 'archer', false, 0).lost).toBeLessThan(0.1); } finally { FIGHT.archer.draw = was; } }, 60000);
