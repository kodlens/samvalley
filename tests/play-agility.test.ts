import { it } from 'vitest';
import { playThrough } from './play';

it('can be played with every point in agility, without quests', () => playThrough(4, 'agility', 'knight', false), 90000);
