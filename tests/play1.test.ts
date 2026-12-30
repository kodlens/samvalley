import { it } from 'vitest';
import { playThrough } from './play';

it('can be played from level 1 to the cap (run 1)', () => playThrough(1), 60000);
