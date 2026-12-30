import { it } from 'vitest';
import { playThrough } from './play';

it('can be played with every point in strength', () => playThrough(4, 'strength'), 90000);
