/** Every action and who does it. */
import type { Action } from '../timing';
import { drop, flatten, open, pour, putDown, store, sweep, take } from './cartons';
import { lift, lower } from './glasses';
import { face, pick, price, set } from './shelf';
import { stroke } from './fur';
import { flip, point, tap, turn, wave } from './signs';
import { card, carry, coin, gather, give, note, press, pull, scan, shut, stamp, tear } from './till';
import type { Maker } from './work';

export const makers: Readonly<Record<Action, Maker>> = {
  take, put: putDown, store, open, pour, sweep, flatten, drop,
  face, price, pick, place: set,
  scan, press, coin, note, give, card, pull, tear, carry, shut, gather, stamp,
  tap, turn, flip, lift, lower, wave, point, stroke,
};
