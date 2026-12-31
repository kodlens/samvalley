import { it } from 'vitest';
import { notFree } from './kite';

it('running and shooting is not free against the sigbin', () => notFree('sigbin'), 60000);
