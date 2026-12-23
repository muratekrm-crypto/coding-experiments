/**
 * Every system of the game, one line each. New ones go to the end: they are set up in this order,
 * so each finds the state of those above it. Their order within a tick comes from `part`.
 */
import type { SimSystem } from '../types';
import { bodies } from './bodies';
import { clock } from './clock';
import { player } from './player';
import { shop } from './shop';

export const systems: SimSystem[] = [
  clock,
  player,
  shop,
  bodies,
];
