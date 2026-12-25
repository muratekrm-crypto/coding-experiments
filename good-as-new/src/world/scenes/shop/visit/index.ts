/** One part of the shop: a visit from the gate to the farewell (docs/visit.md). Who comes in by the side door has nobody to talk to. */
import type { Shop } from '../../shop.ts';
import type { Part } from '../parts.ts';
import { Visiting } from './visiting.ts';

export const visit = (shop: Shop): Part => (shop.alone ? {} : new Visiting(shop, shop.papers));
