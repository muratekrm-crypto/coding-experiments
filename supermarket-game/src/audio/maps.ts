/**
 * All files in map/. A new feature gets a file of its own there and one line here. Every event of the simulation has a
 * sound or a reason to be silent in one of them: `node tools/loudness.mjs --coverage` lists those that have neither.
 */
import { cartons } from './map/cartons';
import { day } from './map/day';
import { doors } from './map/doors';
import { furniture } from './map/furniture';
import { glasses } from './map/glasses';
import { interfaceSounds } from './map/interface';
import { minds } from './map/minds';
import { people } from './map/people';
import { radio } from './map/radio';
import { room } from './map/room';
import { stock } from './map/stock';
import { street } from './map/street';
import { till } from './map/till';
import { trade } from './map/trade';
import { walking } from './map/walking';
import type { SoundMap } from './rules';

export const maps: readonly SoundMap[] = [stock, cartons, furniture, till, trade, day, doors, walking, people, room, street, interfaceSounds, radio, minds, glasses];
