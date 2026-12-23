import { CAST, type Look } from '../../people.ts';
import { ROW_Y } from '../../street/backdrop.ts';
import { COAT, paintAnimals } from '../../street/noon/animals.ts';
import { LEG } from '../../street/trip.ts';
import type { Halt, Lodger, Realm, Thing } from '../types.ts';
import { carpet } from './carpet.ts';
import { PLUSH_INK } from './colors.ts';
import { paintFar } from './far.ts';
import { BENCH, paintHouses } from './houses.ts';
import { PlushLife } from './life.ts';
import { PlushLining } from './lining.ts';
import { paintThings } from './things.ts';

const ROW = 0.72;
const SPAN = LEG * ROW;
const START = -1200;
const FOOT = 938;

const base = (pic: string, x: number, o: Partial<Thing> = {}): Thing => ({ pic, x, y: ROW_Y, soft: 0.8, ...o });
const n = Math.ceil(SPAN / BENCH);
/** The endless bench, then what is built on it. */
const row = (...items: Thing[]): Thing[] => [...Array.from({ length: n }, (_, i) => base('bench', START + ((i + 0.5) * SPAN) / n, { back: true, soft: 0 })), ...items];

const look = (name: string, seed: number): Look => ({ ...CAST[name], seed: seed / 10 }) as Look;
const SHADES: Record<string, number> = { shelter0: 236, shelter1: 236, shelter2: 236, shelter3: 250, shelter4: 236, pole: 50, wool: 90, bags: 120, tea: 80, shoes: 110, case: 120 };
const thing = (pic: string, x: number, o: Partial<Thing> = {}): Thing => ({ pic, x, y: FOOT, shade: SHADES[pic], turns: SHADES[pic] && SHADES[pic]! < 200 && pic !== 'pole' ? 2 : 0, ...o });
const waits = (pic: string, x: number, o: Partial<Thing> = {}): Thing => thing(pic, x, { waits: true, ...o });
const stopAt = (k: number): Thing[] => [waits('pole', 64), waits(`shelter${k}`, 306)];

/** The barber, and the customer who has been aboard for weeks. */
const barber = (x: number): Thing[] => [base('barber', x), base('chair', x + 4, { y: ROW_Y - 4 })];
const cuts = (x: number): Lodger[] => [
  { x: x + 4, y: ROW_Y - 62, size: 40, look: look('sleeper', 4), arms: 'hang', mood: 'asleep' },
  { x: x + 92, y: ROW_Y - 2, size: 42, look: look('slick', 3), legs: 1, arms: 'reach', minds: [-90, -100] },
];
/** Upstairs on a pair of seats. */
const rides = (x: number, a: string, b: string): Lodger[] => [
  { x: x - 120, y: ROW_Y - 160, size: 50, look: look(a, 2), arms: 'hang' },
  { x: x + 120, y: ROW_Y - 160, size: 50, look: look(b, 7), arms: 'hang' },
];
const seller = (x: number, who: string): Lodger => ({ x, y: ROW_Y - 118, size: 38, look: look(who, 6), arms: 'hips' });
const guest = (x: number, who: string, y = -38): Lodger => ({ x, y: ROW_Y + y, size: 40, look: look(who, 5), arms: 'hips' });
const crumbs = { x: 1716, y: 990, w: 330 };
const washing = (x0: number, y0: number, x1: number, y1: number, wash: readonly string[], sag = 30): NonNullable<Halt['laundry']>[number] => ({ from: [x0, y0], to: [x1, y1], wash, sag });

const stops: Halt[] = [
  {
    // The first sight of it all. Low houses behind those who wait: the window must be free.
    name: 'KOLTUK ALTI',
    row: row(base('urn', -1010), base('cases', -560), ...barber(-90), base('fern', 316, { s: 0.62 }), base('seats', 940), base('simits', 1340), base('bag', 1730), base('kiosk', 2160)),
    lodgers: [...cuts(-90), ...rides(940, 'granny', 'clerk'), seller(2160, 'uncle')],
    laundry: [washing(-350, 480, -290, 490, ['w_socks'], 10), washing(1130, 470, 1250, 480, ['w_shirt'], 14), washing(1400, 420, 1660, 460, ['w_long', 'w_socks', 'w_cloth'], 26)],
    steam: [{ x: -900, y: 470, s: 1.1 }, { x: -492, y: 330 }],
    things: [...stopAt(0), thing('wool', 1890), thing('shoes', -250)],
    cat: { x: 176, y: FOOT - 316 },
    pigeons: crumbs,
  },
  {
    name: 'BAGAJ ÜSTÜ',
    row: row(...barber(-1010), base('cases', -600), base('radio', -170), base('umbrella', 260, { s: 0.62 }), base('cases', 800), base('hats', 1200), base('cases', 1640), base('fern', 2080)),
    lodgers: [guest(107, 'curls', -24), ...cuts(-1010)],
    laundry: [washing(1000, 440, 1090, 440, ['w_pants'], 8), washing(1310, 420, 1440, 430, ['w_shirt', 'w_socks'], 16), washing(-846, 440, -790, 450, ['w_socks'], 8)],
    steam: [{ x: 872, y: 330 }, { x: -532, y: 330 }],
    things: [...stopAt(1), thing('case', 1900), thing('case', -240, { s: 0.9 })],
    cat: { x: 430, y: FOOT - 320 },
    pigeons: crumbs,
  },
  {
    name: 'CAM KENARI',
    row: row(base('seats', -960), base('simits', -540), base('urn', -140), base('fern', 420, { s: 0.6 }), base('bag', 800), base('umbrella', 1270), base('kiosk', 1720), base('seats', 2180)),
    lodgers: [...rides(-960, 'uncle', 'shawl'), ...rides(2180, 'tourist', 'beard'), seller(1720, 'grandpa'), guest(1044, 'hijab'), guest(1192, 'student')],
    laundry: [washing(-460, 470, -300, 480, ['w_cloth', 'w_socks'], 16), washing(1010, 440, 1090, 440, ['w_shirt'], 10)],
    steam: [{ x: -30, y: 470, s: 1.1 }],
    things: [...stopAt(2), thing('tea', 1890), thing('bags', -240)],
    cat: { x: 200, y: FOOT - 300 },
    pigeons: crumbs,
  },
  {
    name: 'ARKA BEŞLİ',
    row: row(base('kiosk', -1010), ...barber(-560), base('umbrella', -60), base('radio', 420, { s: 0.7 }), base('seats', 930), base('hats', 1370), base('urn', 1760), base('fern', 2150)),
    lodgers: [seller(-1010, 'clerk'), ...cuts(-560), ...rides(930, 'wrestler', 'bob'), guest(-286, 'baker'), guest(-138, 'granny')],
    laundry: [washing(1500, 430, 1610, 440, ['w_long'], 10), washing(-340, 520, -250, 520, ['w_socks'], 8)],
    steam: [{ x: 1870, y: 470, s: 1.1 }],
    things: [...stopAt(3), thing('bags', 1890), thing('wool', -250)],
    cat: { x: 470, y: FOOT - 304 },
    pigeons: crumbs,
  },
  {
    name: 'AYAKTA YOLCU',
    row: row(base('bag', -1000), base('fern', -620), base('simits', -260), base('hats', 380, { s: 0.55 }), base('urn', 800), ...barber(1240), base('cases', 1700), base('umbrella', 2170)),
    lodgers: [...cuts(1240), guest(1944, 'worker'), guest(2092, 'quiff')],
    laundry: [washing(-540, 460, -330, 470, ['w_shirt', 'w_pants'], 20), washing(970, 460, 1040, 470, ['w_socks'], 8), washing(1450, 440, 1500, 450, ['w_socks'], 6)],
    steam: [{ x: 910, y: 470, s: 1.1 }, { x: 1772, y: 330 }],
    things: [...stopAt(4), thing('shoes', 1890), thing('case', -240)],
    cat: { x: 200, y: FOOT - 290 },
    pigeons: crumbs,
  },
];

/** Depth 1: the street inside the bus. */
export const plush: Realm = {
  id: 'plush',
  city: { paint: paintFar, width: 2048, scale: 0.75 },
  street: { paint: (at) => { paintThings(at); paintHouses(at); paintAnimals(at); }, width: 2048, scale: 1 },
  leg: LEG,
  rowDepth: ROW,
  rowStart: START,
  depths: { outside: 0.2, lining: 0.2, far: 0.2, town: 0.38, passing: 1.5 },
  coat: COAT,
  rope: PLUSH_INK,
  folk: 26,
  pile: { y: 655, size: 0.66 },
  stops,
  lining: () => new PlushLining(),
  floor: carpet,
  life: (rng, lining) => new PlushLife(rng, lining),
};
