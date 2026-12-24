import { sky } from '../base/sky';
import type { Look } from '../look';
import { finish } from './finish';
import { hours } from './hours';
import { material } from './kinds';
import { shade } from './shade';

/** A product photograph from 1974 that one can walk into, in the low sun of a harbour far up in the north. */
export const enamel: Look = { id: 'enamel', shade, sky, finish, hours, material, softened: true };
