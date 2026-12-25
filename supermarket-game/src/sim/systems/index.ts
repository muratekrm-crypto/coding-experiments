/**
 * Every system of the game, one line each. New ones go to the end: they are set up in this order,
 * so each finds the state of those above it. Their order within a tick comes from `part`.
 */
import type { SimSystem } from '../types';
import { arrivals } from './arrivals';
import { attention } from './attention';
import { bodies } from './bodies';
import { cartons } from './cartons';
import { changes } from './changes';
import { clock } from './clock';
import { day } from './day';
import { faces } from './faces';
import { minds } from './minds';
import { money } from './money';
import { movement } from './movement';
import { orders } from './orders';
import { player } from './player';
import { prices } from './prices';
import { radio } from './radio';
import { shop } from './shop';
import { slots } from './slots';
import { stats } from './stats';
import { tills } from './tills';

export const systems: SimSystem[] = [
  clock,
  player,
  shop,
  bodies,
  money,
  prices,
  slots,
  cartons,
  orders,
  stats,
  day,
  movement,
  tills,
  radio,
  minds,
  attention,
  arrivals,
  changes,
  faces,
];
