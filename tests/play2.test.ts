import { it } from 'vitest';
import { playThrough } from './play';

it('can be played from level 1 to the cap (run 2)', () => playThrough(2), 60000);
