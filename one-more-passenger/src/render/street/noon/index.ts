import { makeLook } from '../../people.ts';
import { ROW_Y } from '../backdrop.ts';
import type { Item, Setting } from '../types.ts';
import { LEG } from '../trip.ts';
import { COAT, paintAnimals } from './animals.ts';
import { paintCity } from './city.ts';
import { BUTTER, INK, mix, PAPER, RAY, ROW_INK, SKY, SUNFLOWER, TOMATO, TURQUOISE } from './colors.ts';
import { paintHouses } from './houses.ts';
import { garageAt, paintThings } from './things.ts';

const ROW = 0.72;
/** One stretch of the row is this long. */
const SPAN = LEG * ROW;
const START = -1200;
const FOOT = 938;

const base = (pic: string, x: number, o: Partial<Item> = {}): Item => ({ pic, x, y: ROW_Y, ...o });
/** Garden wall all the way, then the houses. */
const row = (...houses: Item[]): Item[] => {
  const n = Math.ceil(SPAN / 480);
  const step = SPAN / n;
  return [...Array.from({ length: n }, (_, i) => base('wall', START + (i + 0.5) * step, { back: true })), ...houses];
};
const SHADE: Record<string, number> = { shelter: 236, fountain: 150, kiosk: 176, pole: 40, lamp: 38, tins: 90, crates: 136, tyres: 70, judas: 120, table: 104, parasol: 34 };
const thing = (pic: string, x: number, o: Partial<Item> = {}): Item => ({ pic, x, y: FOOT, shade: SHADE[pic], ...o });
const ground = (pic: string, x: number, y = ROW_Y): Item => ({ pic, x, y });

/** Act I: sunflower noon. */
export const noon: Setting = {
  id: 'noon',
  sky: { field: SKY, ray: RAY, heat: mix(PAPER, TOMATO, 0.5), rays: 22, center: [1010, 560] },
  ground: { walk: PAPER, road: mix(TURQUOISE, INK, 0.1), back: mix(BUTTER, SUNFLOWER, 0.4), mark: PAPER },
  city: { paint: paintCity, width: 2048, scale: 0.75 },
  street: {
    paint: (at) => {
      paintThings(at);
      paintHouses(at);
      paintAnimals(at);
    },
    width: 2048,
    scale: 1,
  },
  life: { coat: COAT, rope: ROW_INK },
  far: {
    depth: 0.07,
    period: 3600,
    items: [
      ground('tower', -760, 720), ground('hill0', -1080), ground('domes', 180, 800), ground('hill1', -330), ground('hill2', 720), ground('tower', 1620, 760), ground('hill0', 1660), ground('hill1', 2240, 930),
    ],
    drift: [
      { pic: 'cloud0', x: -420, y: 250, speed: 5 }, { pic: 'cloud1', x: 640, y: 150, speed: 8 }, { pic: 'cloud0', x: 1700, y: 330, s: 0.8, speed: 6 },
      { pic: 'cloud1', x: 2300, y: 60, s: 1.2, speed: 4 }, { pic: 'cloud0', x: 1150, y: -210, s: 1.3, speed: 4 }, { pic: 'cloud1', x: 60, y: -330, s: 1.5, speed: 6 },
    ],
  },
  town: {
    depth: 0.26,
    period: 2600,
    items: [
      ['block1', -1190], ['block0', -980], ['block3', -760], ['block4', -530], ['block2', -350], ['block1', -160], ['block3', 90], ['block0', 310], ['block4', 500], ['block3', 730], ['block2', 940], ['block1', 1130], ['block0', 1330],
    ].map(([pic, x], i) => ({ pic: pic as string, x: x as number, y: ROW_Y + 24 + (i % 3) * 14, flip: i % 4 === 1 })),
  },
  rowDepth: ROW,
  passing: {
    depth: 1.5,
    items: [{ pic: 'bushNear', x: -820, y: 1150 }, { pic: 'postNear', x: 120, y: 1160 }, { pic: 'bushNear', x: 700, y: 1170, flip: true }],
  },
  garage: garageAt(2620, FOOT),
  stops: [
    {
      name: 'DAR KAPI',
      row: row(
        base('flats', -1010), base('garden', -640), base('barber', -240), base('tea', 236), base('garden', 690), base('wooden', 1080), base('stairs', 1390), base('bakery', 1722), base('radio', 2120),
      ),
      things: [thing('pole', 66), thing('shelter', 300), { pic: 'name0', x: 330, y: FOOT - 266 }, thing('tins', 1890), thing('table', -190)],
      laundry: [{ from: [462, 470], to: [930, 500], wash: ['w_shirt', 'w_long', 'w_socks', 'w_cloth', 'w_pants', 'w_shirt'], sag: 34 }],
      steam: [{ x: 136, y: 420 }, { x: 1822, y: 388, s: 1.2 }],
      cat: { x: 176, y: FOOT - 288 },
      pigeons: { x: 1716, y: 990, w: 330 },
      keeper: { x: 396, y: 672, size: 40, look: makeLook('regular', 5) },
    },
    {
      name: 'SIKIŞIK MEYDAN',
      row: row(
        base('tailor', -1030), base('stairs', -735), base('flats', -420), base('grocer', 190), base('stairs', 540), base('radio', 850), base('garden', 1240), base('barber', 1640), base('tea', 2080),
      ),
      things: [thing('pole', 62), thing('parasol', 330), thing('crates', 170), { pic: 'name1', x: 330, y: FOOT - 196 }, thing('lamp', 1900)],
      laundry: [{ from: [-262, 420], to: [-24, 520], wash: ['w_cloth', 'w_pants', 'w_socks'], sag: 22 }, { from: [404, 540], to: [690, 560], wash: ['w_long', 'w_shirt', 'w_cloth'], sag: 26 }],
      steam: [{ x: 1980, y: 420 }],
      cat: { x: 412, y: FOOT - 330 },
      pigeons: { x: 1716, y: 990, w: 330 },
      keeper: { x: 176, y: 640, size: 40, look: makeLook('regular', 11) },
    },
    {
      name: 'KEDİBAŞI',
      row: row(
        base('radio', -1020), base('wooden', -660), base('garden', -270), base('barber', 210), base('bakery', 600), base('flats', 980), base('garden', 1380), base('grocer', 1830), base('stairs', 2190),
      ),
      things: [thing('judas', 200, { s: 0.92 }), thing('pole', 62), { pic: 'name2', x: 290, y: FOOT - 206 }, thing('tyres', 1880)],
      laundry: [{ from: [-90, 470], to: [60, 480], wash: ['w_shirt', 'w_socks'], sag: 14 }, { from: [780, 430], to: [830, 420], wash: ['w_pants'], sag: 6 }],
      steam: [{ x: 700, y: 390 }],
      cat: { x: 372, y: FOOT - 228 },
      pigeons: { x: 1716, y: 990, w: 330 },
      keeper: { x: 474, y: 682, size: 40, look: makeLook('regular', 23) },
    },
    {
      name: 'NEFES YOKUŞU',
      row: row(
        base('grocer', -970), base('garden', -540), base('tailor', -160), base('stairs', 146), base('wooden', 460), base('tea', 880), base('flats', 1310), base('stairs', 1620), base('tailor', 1920), base('garden', 2290),
      ),
      things: [thing('pole', 62), thing('fountain', 300), { pic: 'name3', x: 300, y: FOOT - 272 }, thing('tins', 500), thing('lamp', 1890)],
      laundry: [{ from: [-20, 440], to: [330, 450], wash: ['w_socks', 'w_shirt', 'w_long', 'w_pants', 'w_cloth'], sag: 30 }],
      steam: [{ x: 780, y: 420 }],
      cat: { x: 196, y: FOOT - 346 },
      pigeons: { x: 1716, y: 990, w: 330 },
      keeper: { x: 430, y: 600, size: 40, look: makeLook('regular', 31) },
    },
    {
      name: 'BİRAZ DAHA',
      row: row(
        base('wooden', -1020), base('bakery', -640), base('stairs', -300), base('radio', 30), base('flats', 410), base('garden', 800), base('grocer', 1240), base('barber', 1660), base('wooden', 2040), base('stairs', 2330),
      ),
      things: [thing('pole', 62), thing('kiosk', 300), { pic: 'name4', x: 300, y: FOOT - 252 }, thing('tyres', 540), thing('tins', 1900)],
      laundry: [{ from: [204, 400], to: [250, 410], wash: ['w_socks'], sag: 4 }, { from: [570, 420], to: [820, 520], wash: ['w_cloth', 'w_long', 'w_shirt'], sag: 24 }],
      steam: [{ x: -540, y: 390 }],
      cat: { x: 214, y: FOOT - 346 },
      pigeons: { x: 1716, y: 990, w: 330 },
      keeper: { x: 440, y: 580, size: 40, look: makeLook('regular', 47) },
    },
  ],
};
