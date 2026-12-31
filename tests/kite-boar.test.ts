import { it } from 'vitest';
import { notFree } from './kite';

it('running and shooting is not free against the boar', () => notFree('boar'), 60000);
