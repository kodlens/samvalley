import { it } from 'vitest';
import { playThrough } from './play';

it('can be played from level 1 to the cap (run 3)', () => playThrough(3), 60000);
