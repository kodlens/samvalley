import { it } from 'vitest';
import { playThrough } from './play';

it('can be played with every point in vitality', () => playThrough(4, 'vitality'), 90000);
