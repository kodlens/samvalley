import { it } from 'vitest';
import { playThrough } from './play';

it('an archer can reach the cap and beat the kapre', () => playThrough(1, 'even', 'archer'), 120000);
