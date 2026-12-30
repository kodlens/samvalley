import { it } from 'vitest';
import { playThrough } from './play';

it('can be played with every point in agility', () => playThrough(4, 'agility'), 90000);
