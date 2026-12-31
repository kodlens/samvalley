import { expect, it } from 'vitest';
import { finishStory, playThrough } from './play';

it('can be played from level 1 to the cap (run 1)', () => expect(finishStory(playThrough(1)!, 1)).toBeLessThan(40), 90000);
