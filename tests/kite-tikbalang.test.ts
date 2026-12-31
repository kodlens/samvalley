import { it } from 'vitest';
import { notFree } from './kite';

it('running and shooting is not free against the tikbalang', () => notFree('tikbalang'), 60000);
