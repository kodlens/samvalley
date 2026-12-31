import { it } from 'vitest';
import { playThrough } from './play';

it('an archer who only raises agility can reach the cap and beat the kapre', () => playThrough(2, 'agility', 'archer'), 120000);
