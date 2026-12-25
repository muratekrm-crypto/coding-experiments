/**
 * Where people stand, sit and lean while something is going on. Metres, as in `places/shop.ts`, and
 * most of them are its marks. Whoever writes a scene names a place and never a coordinate.
 */
import { MARKS } from '../places/shop.ts';
import type { Mark } from '../places/shop.ts';
import { STREET_MARKS } from '../places/street.ts';

export interface Spot extends Mark {
  /** How many fit. Without it one, and whoever comes second goes to `or`. */
  readonly room?: number;
  readonly or?: string;
  /** Can't be seen from in here. Whoever goes there has gone. */
  readonly away?: true;
  /** At the car in the pit, and nowhere if there is none. */
  readonly car?: true;
}

const spot = (x: number, z: number, turn: number, more: Omit<Spot, 'at' | 'turn'> = {}): Spot => ({ at: [x, 0, z], turn, ...more });

const TABLE = {
  // ---- Sabri Usta's
  stool: MARKS['sabri.stool'],
  /** On his feet, a palm on the wing, across from you. */
  'his wing': { ...MARKS['sabri.wing'], car: true },
  'his bench': spot(2.35, -2.9, -90),
  /** The iron post that holds up the roof. It brings him the street. */
  post: spot(-2.2, 1.4, 90, { or: 'gate' }),
  chain: spot(1.75, 4.6, 160),
  /** The nose of the car under the tarpaulin. */
  tarp: spot(-3.4, 0.2, 60),
  shelf: spot(2.35, -4.4, -90, { or: 'his bench' }),
  spanners: spot(1.9, -5.4, -90),

  // ---- For whoever has come
  'your side': { ...MARKS['owner.wing'], or: 'roof', car: true },
  roof: spot(-1.25, 0.4, -90, { or: 'gate', car: true }),
  passenger: spot(1.2, 0.3, 90, { or: 'roof', car: true }),
  tail: spot(0.9, 2.5, 20, { or: 'gate', car: true }),
  seat: spot(-0.36, 0.3, 0, { car: true }),
  /** Behind the driver. Whoever sits in there stays in there. */
  'back seat': spot(-0.4, 1.15, 0, { car: true }),
  chair: spot(2.2, 2.3, 60, { or: 'tyres' }),
  tyres: { at: [-2.2, 0, 3.4], turn: -40, or: 'step' },
  step: spot(2.1, 5.2, 150, { room: 2 }),
  calendar: spot(1.75, -6, -90, { or: 'step' }),
  bench: spot(2.35, -1.9, -90, { or: 'chair' }),
  /** Where money is counted, and falls. */
  pay: MARKS['owner.pay'],
  gate: spot(0.2, 5.1, 180, { room: 2, or: 'step' }),
  door: { ...MARKS['owner.door'], or: 'step' },
  outside: spot(0.75, 6.6, 10, { room: 3 }),
  cat: spot(1.9, 3, 0),

  // ---- With you, wherever you are
  you: spot(-0.5, -2.7, -20, { room: 2 }),
  tea: MARKS['tea.door'],
  /** Between his chair and the car, where he writes. */
  floor: spot(1.55, 0, 90),

  // ---- Outside
  apron: { ...MARKS['car.apron'], room: 2 },
  truck: { ...MARKS['tow.truck'], room: 2 },
  kerb: { ...MARKS['car.kerb'], room: 3 },
  across: { ...STREET_MARKS['cengiz.door'], room: 3 },
  street: spot(0, 12, 90, { room: 9 }),
  away: spot(-30, 10, 90, { room: 99, away: true }),
} as const satisfies Record<string, Spot>;

export type SpotId = keyof typeof TABLE;
export const SPOTS: Readonly<Record<SpotId, Spot>> = TABLE;
