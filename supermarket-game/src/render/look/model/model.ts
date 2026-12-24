/**
 * Somebody built this town on a table, and it is alive: painted wood, card, felt, foil and clay from close by, lit by a
 * lamp that stands right beside it. People move twelve times a second, like everything that is moved by hand.
 */
import type { Look } from '../look';
import { finish } from './finish';
import { hours } from './hours';
import { grain, material } from './kinds';
import { shade } from './shade';
import { sky } from './sky';

export const model: Look = { id: 'model', shade, sky, finish, hours, material, grain, rides: true, steps: 12 };
