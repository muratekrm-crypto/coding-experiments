import { CAST, type Look } from '../../people.ts';
import { ROW_Y } from '../backdrop.ts';
import { garageAt } from '../noon/things.ts';
import { COAT } from '../noon/animals.ts';
import type { Folk, Item, Setting, Stop } from '../types.ts';
import { HORIZON, paintBay } from './bay.ts';
import { CORAL, mix, PAPER, PINK, RAY, SAND, SHORE_INK, SKY, STONE } from './colors.ts';
import { SeaLife } from './life.ts';
import { paintShore, RAIL } from './shore.ts';
import { paintThings } from './things.ts';

/** A long bus, seen from far away: nearly twice the way from stop to stop, or both would be in the picture. */
const WAY = 9000;
const ROW = 0.84;
const SPAN = WAY * ROW;
/** Far to the left of the queue: that is where it stands when the bus is long. */
const START = -3780;
const FOOT = 938;
/** On the ledge behind the railing. */
const LEDGE = ROW_Y - 12;

const base = (pic: string, x: number, o: Partial<Item> = {}): Item => ({ pic, x, y: ROW_Y, ...o });
const behind = (pic: string, x: number, o: Partial<Item> = {}): Item => base(pic, x, { back: true, y: LEDGE, ...o });
const over = (pic: string, x: number, o: Partial<Item> = {}): Item => base(pic, x, { over: true, y: LEDGE, ...o });

/** Groups: what belongs together on the quay. */
const boat = (x: number): Item[] => [behind('fishboat', x, { y: LEDGE - 44, bob: 5 }), over('fishhull', x, { y: LEDGE - 44, bob: 5 })];
const garden = (x: number): Item[] => [behind('garden', x), base('samovar', x - 326, { y: LEDGE - 60 }), over('table', x - 180, { y: LEDGE - 56 }), over('table', x + 20, { y: LEDGE - 56 }), over('table', x + 220, { y: LEDGE - 56 })];
const beach = (x: number): Item[] => [behind('sand', x), base('cabins', x - 150, { y: LEDGE - 74 }), base('umbrella0', x + 190, { y: LEDGE - 50 }), base('umbrella1', x + 360, { y: LEDGE - 16, s: 1.1, flip: true })];
const stand = (x: number): Item[] => [behind('stand', x, { y: LEDGE }), over('counter', x, { y: LEDGE })];
const lamps = (...xs: number[]): Item[] => xs.map((x) => over('lamp', x, { y: ROW_Y + 10 }));

const n = Math.ceil(SPAN / RAIL);
const rail: Item[] = Array.from({ length: n }, (_, i) => over('railing', START + ((i + 0.5) * SPAN) / n, { y: ROW_Y }));
/** Things over the water, then the railing before them, then what stands on our side of it. */
const row = (...items: Item[]): Item[] => {
  const front = new Set(['lamp', 'bench', 'ring', 'oleander']);
  return [...items.filter((i) => !front.has(i.pic)), ...rail, ...items.filter((i) => front.has(i.pic)).map((i) => ({ ...i, over: true }))];
};

const look = (name: string, seed: number): Look => ({ ...CAST[name], seed: seed / 10 }) as Look;
const fisher = (x: number, who: string, seed = 3, size = 48): Folk => ({ x, y: LEDGE - 30, size, look: look(who, seed), does: 'fish' });
const guest = (x: number, who: string, seed = 4): Folk => ({ x, y: LEDGE - 66, size: 40, look: look(who, seed), does: 'sit' });
const cook = (x: number, who: string): Folk => ({ x: x - 20, y: LEDGE - 146, size: 46, look: look(who, 5), does: 'mind', floats: x });
const owner = (x: number, who: string): Folk => ({ x: x + 150, y: LEDGE - 92, size: 46, look: look(who, 6), does: 'mind' });

const pennants = (x0: number, x1: number): NonNullable<Stop['laundry']>[number] => ({ from: [x0, ROW_Y - 350], to: [x1, ROW_Y - 350], wash: Array.from({ length: Math.round((x1 - x0) / 48) }, (_, i) => `w_flag${i % 3}`), sag: 40 });
const SHADES: Record<string, number> = { shelter: 236, simit: 150, icecream: 150, scope: 50, bait: 176, pole: 40, catch: 126, rope: 44, tub: 90 };
const thing = (pic: string, x: number, o: Partial<Item> = {}): Item => ({ pic, x, y: FOOT, shade: SHADES[pic], ...o });
const waits = (pic: string, x: number, o: Partial<Item> = {}): Item => thing(pic, x, { waits: true, ...o });
const far = (pic: string, x: number, y = HORIZON + 6, o: Partial<Item> = {}): Item => ({ pic, x, y, ...o });
const gulls = { x: 1716, y: 990, w: 330 };

/** Act II: turquoise seaside. */
export const seaside: Setting = {
  id: 'seaside',
  sky: { field: SKY, ray: RAY, heat: mix(CORAL, PAPER, 0.12), covers: true, rays: 24, center: [300, 424], sun: 118 },
  ground: { walk: PAPER, road: mix(PINK, SAND, 0.6), back: STONE, mark: PAPER },
  city: { paint: paintBay, width: 2048, scale: 0.75 },
  street: { paint: (at) => { paintThings(at); paintShore(at); }, width: 2048, scale: 1 },
  life: { coat: COAT, rope: SHORE_INK },
  leg: WAY,
  rowStart: START,
  folk: 40,
  extra: (rng) => new SeaLife(rng),
  far: {
    depth: 0.07,
    period: 3600,
    items: [far('hill2', 700), far('hill2', 2500, undefined, { flip: true, s: 0.9 }), far('hill0', -60), far('hill1', 1560), far('hill0', 2320, undefined, { flip: true }), far('hill1', 3100)],
    drift: [
      { pic: 'cloud0', x: 760, y: 170, speed: 5 }, { pic: 'cloud1', x: 1560, y: 230, s: 0.9, speed: 7 }, { pic: 'cloud0', x: 2440, y: 190, s: 0.8, speed: 6 }, { pic: 'cloud1', x: 3300, y: 110, s: 0.9, speed: 4 },
      { pic: 'cloud1', x: 2800, y: 20, s: 1.2, speed: 4 }, { pic: 'cloud0', x: 1290, y: -150, s: 1.3, speed: 4 }, { pic: 'cloud1', x: 200, y: -260, s: 1.5, speed: 6 }, { pic: 'cloud0', x: 2100, y: -360, s: 1.2, speed: 5 },
    ],
  },
  town: { depth: 0.26, period: 2600, items: [] },
  rowDepth: ROW,
  passing: { depth: 1.5, items: [{ pic: 'bushNear', x: -820, y: 1150 }, { pic: 'postNear', x: 120, y: 1160 }, { pic: 'bushNear', x: 700, y: 1170, flip: true }] },
  garage: garageAt(2690, FOOT),
  stops: [
    {
      name: 'DALGA GEÇME',
      row: row(
        ...garden(-3300), ...beach(-2340), base('pine', -1720), ...boat(-1140), base('pine', -640, { flip: true }), ...boat(1430), ...stand(2250), base('pine', 2720), ...beach(3300),
        ...lamps(-2820, -1500, 640, 1840, 2560), over('ring', -420, { y: ROW_Y - 58 }), over('ring', 960, { y: ROW_Y - 58 }), base('bench', -1880), base('bench', 700), base('oleander', 1980), base('oleander', -2660),
      ),
      folk: [guest(-3560, 'uncle'), guest(-3200, 'grandpa'), fisher(-1880, 'worker'), cook(-1140, 'slick'), fisher(-330, 'bucket'), fisher(110, 'uncle', 2), fisher(860, 'grandpa', 5), cook(1430, 'beard'), owner(2250, 'bald'), fisher(2620, 'beard')],
      laundry: [pennants(-1500, -1500 + 700), pennants(640, 1180), pennants(1840, 2560)],
      steam: [{ x: -1030, y: 700 }, { x: 1540, y: 700, s: 1.1 }, { x: -3626, y: 660 }],
      things: [waits('pole', 66), waits('shelter', 300), { pic: 'name0', x: 330, y: FOOT - 340, waits: true }, waits('tub', -210), thing('rope', 1890)],
      cat: { x: 540, y: FOOT - 2 },
      pigeons: gulls,
    },
    {
      name: 'SİMİT UÇTU',
      row: row(
        ...boat(-3340), base('pine', -2860), ...garden(-2240), ...garden(-760), base('pine', -130), behind('rowboat', 560, { y: LEDGE - 60, bob: 5 }), ...garden(1580), base('pine', 2180, { flip: true }), behind('rowboat', 2620, { y: LEDGE - 60, bob: 5 }), ...stand(3240),
        ...lamps(-2620, -1700, -1300, 300, 1060, 2380), over('ring', -1500, { y: ROW_Y - 58 }), base('bench', 760), base('oleander', -1500), base('bench', 2520),
      ),
      folk: [cook(-3340, 'curls'), guest(-2320, 'clerk'), guest(-2060, 'granny'), fisher(-1580, 'uncle'), guest(-1010, 'bob'), guest(-660, 'uncle', 7), fisher(230, 'worker', 8), fisher(840, 'grandpa'), guest(1330, 'shawl'), guest(1500, 'bald'), guest(1690, 'tourist'), guest(1880, 'granny', 8), fisher(2420, 'bucket'), owner(3240, 'slick')],
      spots: { simit: { x: 270, y: FOOT - 330 } },
      laundry: [pennants(-1700, -1300), pennants(300, 1060)],
      steam: [{ x: -2566, y: 660 }, { x: -1086, y: 660 }, { x: 1254, y: 660 }],
      things: [waits('pole', 62), waits('simit', 300), { pic: 'name1', x: 300, y: FOOT - 330, waits: true }, thing('tub', 1890), waits('rope', -200)],
      cat: { x: 500, y: FOOT - 2 },
      pigeons: gulls,
    },
    {
      name: 'AYAK SUDA',
      row: row(
        base('pine', -3500), ...beach(-2700), ...beach(-1640), base('pine', -1020), ...beach(-260), behind('sand', 620), base('umbrella0', 480, { y: LEDGE - 60 }), base('umbrella1', 780, { y: LEDGE - 30, flip: true }), ...beach(1760), base('pine', 2360), ...boat(2880), ...garden(3520),
        ...lamps(-3180, -2170, -780, 1080, 2090), over('ring', -2170, { y: ROW_Y - 58 }), over('ring', 230, { y: ROW_Y - 58 }), base('bench', -2060), base('oleander', 800),
      ),
      folk: [fisher(-3360, 'beard'), fisher(-2330, 'bucket'), fisher(-960, 'grandpa'), fisher(990, 'uncle'), cook(2880, 'worker'), guest(3290, 'curls'), guest(3460, 'uncle')],
      laundry: [{ from: [-2040, 690], to: [-1890, 700], wash: ['w_towel'], sag: 10 }, { from: [250, 660], to: [470, 670], wash: ['w_suit', 'w_towel'], sag: 16 }, pennants(1080, 1420)],
      steam: [{ x: 2990, y: 700 }],
      things: [waits('pole', 62), waits('icecream', 296), { pic: 'name2', x: 306, y: FOOT - 236, waits: true }, thing('tub', 1890)],
      cat: { x: 500, y: FOOT - 2 },
      pigeons: gulls,
    },
    {
      name: 'HEP ISKA',
      row: row(
        ...stand(-3360), base('pine', -2920), ...boat(-2300), ...stand(-1560), ...stand(-620), base('pine', -160, { flip: true }), ...stand(330), behind('rowboat', 860, { y: LEDGE - 60, bob: 5 }), ...stand(1480), ...stand(1980), base('pine', 2420), ...beach(3000),
        ...lamps(-3060, -1840, -1240, 660, 1140, 2300), base('bench', -2700), base('oleander', -960), base('bench', 960), over('ring', -2000, { y: ROW_Y - 58 }),
      ),
      folk: [owner(-3360, 'uncle'), fisher(-2740, 'grandpa'), cook(-2300, 'bald'), owner(-1560, 'beard'), owner(-620, 'slick'), fisher(-1040, 'bucket'), owner(330, 'clerk'), fisher(900, 'worker'), owner(1480, 'uncle'), owner(1980, 'quiff')],
      laundry: [pennants(-1840, -1240), pennants(660, 1140)],
      steam: [{ x: -2190, y: 700 }],
      things: [waits('pole', 62), waits('scope', 180), thing('rope', 1890)],
      cat: { x: 520, y: FOOT - 2 },
      pigeons: gulls,
    },
    {
      name: 'YEM BİTTİ',
      row: row(
        ...boat(-3400), behind('rowboat', -2760, { y: LEDGE - 60, bob: 5 }), base('pine', -2060), behind('rowboat', -1700, { y: LEDGE - 60, bob: 5 }), ...boat(-820), base('pine', -260), behind('rowboat', 540, { y: LEDGE - 60, bob: 5 }), behind('rowboat', 1330, { y: LEDGE - 60, bob: 5 }), ...boat(1850), base('pine', 2460), ...garden(3160),
        ...lamps(-3060, -1240, 780, 2320), over('ring', -2420, { y: ROW_Y - 58 }), over('ring', 660, { y: ROW_Y - 58 }), base('bench', -1420), base('bench', 1080),
      ),
      folk: [cook(-3400, 'bucket'), fisher(-2900, 'uncle', 6), fisher(-2560, 'worker'), fisher(-2320, 'shawl'), fisher(-1900, 'beard'), fisher(-1530, 'granny'), cook(-820, 'uncle'), fisher(-420, 'grandpa'), fisher(20, 'hijab'), fisher(390, 'bald'), fisher(740, 'beard', 8), fisher(1180, 'quiff'), cook(1850, 'curls'), fisher(2620, 'uncle'), guest(2910, 'shawl'), guest(3080, 'grandpa')],
      laundry: [{ from: [-1400, 640], to: [-1080, 650], wash: ['w_fish', 'w_fish', 'w_fish', 'w_fish', 'w_fish'], sag: 20 }, { from: [780, 600], to: [1170, 610], wash: ['w_fish', 'w_fish', 'w_fish', 'w_fish', 'w_fish', 'w_fish'], sag: 26 }],
      steam: [{ x: -3290, y: 700 }, { x: -710, y: 700 }, { x: 1960, y: 700 }],
      things: [waits('pole', 62), waits('bait', 300), { pic: 'name4', x: 300, y: FOOT - 372, waits: true }, waits('catch', -190), thing('catch', 1900, { s: 0.8 })],
      cat: { x: 520, y: FOOT - 2 },
      pigeons: gulls,
    },
  ],
};
