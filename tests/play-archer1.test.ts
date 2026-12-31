import { expect, it } from 'vitest';
import { finishStory, playThrough } from './play';

it('an archer can reach the cap and beat the kapre', () => expect(finishStory(playThrough(1, 'even', 'archer')!, 1)).toBeLessThan(40), 120000);
