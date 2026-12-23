import { CAST, type Look } from '../../people.ts';
import { ROW_Y } from '../../street/backdrop.ts';
import { COAT, paintAnimals } from '../../street/noon/animals.ts';
import { LEG } from '../../street/trip.ts';
import type { Halt, Lodger, Realm, Thing } from '../types.ts';
import { POCKET_INK } from './colors.ts';
import { paintFar } from './far.ts';
import { tape } from './floor.ts';
import { HEM, paintHouses } from './houses.ts';
import { PocketLife } from './life.ts';
import { PocketLining } from './lining.ts';
import { paintThings } from './things.ts';

const ROW = 0.72;
const SPAN = LEG * ROW;
const START = -1200;
const FOOT = 938;

const base = (pic: string, x: number, o: Partial<Thing> = {}): Thing => ({ pic, x, y: ROW_Y, soft: 0.5, ...o });
const n = Math.ceil(SPAN / HEM);
const row = (...items: Thing[]): Thing[] => [...Array.from({ length: n }, (_, i) => base('hem', START + ((i + 0.5) * SPAN) / n, { back: true, soft: 0 })), ...items];
const SHADES: Record<string, number> = { shelter0: 236, shelter1: 236, shelter2: 236, pole: 40, change: 110, pin: 120, crumbs: 100, buttons: 110 };
const thing = (pic: string, x: number, o: Partial<Thing> = {}): Thing => ({ pic, x, y: FOOT, shade: SHADES[pic], turns: SHADES[pic]! < 200 && pic !== 'pole' ? 2 : 0, ...o });
const stopAt = (k: number): Thing[] => [thing('pole', 64, { waits: true }), thing(`shelter${k}`, 306, { waits: true })];

const look = (name: string, seed: number): Look => ({ ...CAST[name], seed: seed / 10 }) as Look;
const guest = (x: number, y: number, who: string, seed: number, o: Partial<Lodger> = {}): Lodger => ({ x, y: ROW_Y + y, size: 34, look: look(who, seed), arms: 'hips', ...o });
const wash = (x0: number, y0: number, x1: number, y1: number, w: readonly string[], sag = 20): NonNullable<Halt['laundry']>[number] => ({ from: [x0, y0], to: [x1, y1], wash: w, sag });
const moths = { x: 1716, y: 990, w: 330 };

const stops: Halt[] = [
  {
    // Left pocket. The cat is at home, and it is also on the roof of the stop. Nobody has ever seen it change places.
    name: 'SOL CEP',
    row: row(base('spool', -1000), base('crumb', -560), base('lint', -190, { s: 0.8 }), base('candy', 330, { s: 0.6 }), base('kedi', 970), base('button', 1480), base('glove', 1900), base('lint', 2240)),
    lodgers: [guest(1380, -4, 'granny', 3, { legs: 1, size: 30 }), guest(1900, -120, 'curls', 5, { size: 20 })],
    laundry: [wash(1235, 760, 1290, 770, ['w_socks'], 6), wash(-860, 470, -740, 500, ['w_socks'], 14)],
    things: [...stopAt(0), thing('change', 1890), thing('crumbs', -250)],
    cat: { x: 200, y: FOOT - 326 },
    pigeons: moths,
  },
  {
    // The square: buttons on one side, small change on the other.
    name: 'DÜĞME MEYDANI',
    row: row(base('match', -980), base('glove', -560), base('button', -120, { s: 0.7 }), base('lint', 400, { s: 0.62 }), base('coins', 920), base('button', 1390), base('spool', 1760), base('crumb', 2160)),
    lodgers: [guest(776, -86, 'student', 2, { legs: 1, size: 28 }), guest(1064, -86, 'hijab', 6, { legs: 1, size: 28 }), guest(1240, -4, 'uncle', 4, { legs: 1, size: 30 })],
    laundry: [wash(1530, 520, 1660, 480, ['w_shirt'], 16)],
    things: [...stopAt(1), thing('buttons', 1890), thing('pin', -260)],
    cat: { x: 430, y: FOOT - 334 },
    pigeons: moths,
  },
  {
    // Under the lining, where even the matches burn lower.
    name: 'ASTAR ALTI',
    row: row(base('kedi', -930, { flip: false }), base('candy', -450), base('spool', -120, { s: 0.6 }), base('crumb', 380, { s: 0.6 }), base('glove', 880), base('match', 1320), base('lint', 1650), base('candy', 1960), base('button', 2300)),
    lodgers: [guest(1440, -156, 'sleeper', 7, { size: 28, arms: 'hang' }), guest(1830, -4, 'baker', 8, { legs: 1, size: 30 })],
    laundry: [wash(1080, 520, 1170, 560, ['w_socks'], 10)],
    things: [...stopAt(2), thing('pin', 1890), thing('change', -250)],
    cat: { x: 200, y: FOOT - 322 },
    pigeons: moths,
  },
];

/** Depth 2: a street in the lining, among what has been lost. */
export const pocket: Realm = {
  id: 'pocket',
  city: { paint: paintFar, width: 2048, scale: 0.75 },
  street: { paint: (at) => { paintThings(at); paintHouses(at); paintAnimals(at); }, width: 2048, scale: 1 },
  leg: LEG,
  rowDepth: ROW,
  rowStart: START,
  depths: { outside: 0.2, lining: 0.2, far: 0.2, town: 0.38, passing: 1.5 },
  coat: COAT,
  rope: POCKET_INK,
  folk: 16,
  pile: { y: 655, size: 0.66 },
  stops,
  lining: () => new PocketLining(),
  floor: tape,
  life: (rng, lining) => new PocketLife(rng, lining),
};
