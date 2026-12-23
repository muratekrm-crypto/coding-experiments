import type { Look } from '../look';
import { finish } from './finish';
import { hours } from './hours';
import { shade } from './shade';
import { sky } from './sky';

/** The plain look: honest materials in good light. */
export const base: Look = { id: 'base', shade, sky, finish, hours };
