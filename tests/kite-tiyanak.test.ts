import { it } from 'vitest';
import { notFree } from './kite';

it('running and shooting is not free against the tiyanak', () => notFree('tiyanak'), 60000);
