// Who somebody is: measures, clothes, colours. Nothing here moves.
import { PIGMENTS, tint, type Pigment, type Rgb } from '../paints.ts';

/** What something is made of, as paint: a ground, and a wash over it. */
export interface Stuff {
  ground: Rgb;
  wash: Pigment;
  tone: number;
  /** what its shade side is glazed with */
  shade: Pigment;
}
export const stuff = (pigment: Pigment, strength: number, { wash = pigment, tone = 0.3, shade = 'shade' as Pigment, on = 'paper' as Pigment } = {}): Stuff => ({
  ground: tint(pigment, strength, on), wash, tone, shade,
});
/** Two pigments stirred before they are thinned: skins, mostly. */
export const stirred = (a: Pigment, b: Pigment, t: number, strength: number, rest: { wash?: Pigment; tone?: number; shade?: Pigment } = {}): Stuff => {
  const [p, q] = [tint(a, strength), tint(b, strength)];
  return { ground: [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t], wash: rest.wash ?? a, tone: rest.tone ?? 0.2, shade: rest.shade ?? 'sienna' };
};
export const plain = (pigment: Pigment): Rgb => PIGMENTS[pigment];

export type Hat = 'postcap' | 'straw' | 'flatcap' | 'bonnet' | 'kerchief' | 'bowler' | 'knit' | 'none';
export type Hair = 'short' | 'curls' | 'bun' | 'long' | 'ring' | 'plait' | 'none';
export type Beard = 'none' | 'moustache' | 'full' | 'whiskers';

export interface Look {
  /** 1 is the postie: 62 units to the top of the cap */
  size: number;
  /** widths against the postie's */
  shoulders: number;
  girth: number;
  /** legs against the postie's */
  legs: number;
  head: number;
  /** a bent back, radians */
  stoop: number;
  /** how much life there is in a step, 1 is brisk */
  spring: number;
  /** what their hands do when they do nothing */
  rest: 'hang' | 'hips' | 'clasped' | 'behind' | 'thumbs';

  skin: Stuff;
  hair: Hair;
  hairs: Stuff;
  beard: Beard;
  /** how far the nose sticks out, units */
  nose: number;
  spectacles: boolean;
  pencil: boolean;
  inky: boolean;

  hat: Hat;
  felt: Stuff;
  scarf?: Stuff;
  /** what covers the trunk */
  coat: Stuff;
  /** how far it reaches below the hip, units: 2 a jacket, 11 a coat, 20 a long skirt */
  hem: number;
  /** width of the hem beyond the hip, units */
  flare: number;
  apron?: Stuff;
  buttons: 'two rows' | 'one row' | 'waistcoat' | 'none';
  belt: boolean;
  /** 1 long, 0.5 rolled up to the elbow */
  sleeves: number;
  sleeve?: Stuff;
  trousers: Stuff;
  /** 1 long, 0.6 rolled up below the knee */
  legsOf: number;
  shoes: 'boots' | 'shoes' | 'clogs' | 'bare';
  leather: Stuff;
  satchel?: Stuff;
  /** has a stool, a rod, and time */
  angler?: boolean;
}

export const POSTIE: Look = {
  size: 1, shoulders: 1, girth: 1, legs: 1, head: 1, stoop: 0, spring: 1, rest: 'hang',
  skin: stirred('sienna', 'rose', 0.45, 0.5, { wash: 'sienna', tone: 0.12, shade: 'sienna' }),
  hair: 'curls', hairs: stuff('bark', 0.86, { tone: 0.3, shade: 'ink' }), beard: 'none', nose: 1.2,
  spectacles: false, pencil: false, inky: false,
  hat: 'postcap', felt: stuff('red', 0.92, { tone: 0.35, shade: 'oxblood' }),
  scarf: stuff('red', 0.86, { tone: 0.35, shade: 'oxblood' }),
  coat: stuff('river', 0.7, { wash: 'river', tone: 0.34, shade: 'indigo' }), hem: 9.6, flare: 1.7,
  buttons: 'two rows', belt: true, sleeves: 1,
  trousers: stuff('hair', 0.62, { tone: 0.25 }), legsOf: 1,
  shoes: 'boots', leather: stuff('bark', 0.8, { tone: 0.3, shade: 'ink' }),
  satchel: stuff('sienna', 0.9, { wash: 'road', tone: 0.3, shade: 'lacquer' }),
};

const GREY = stuff('stone', 0.42, { wash: 'frostShade', tone: 0.14, shade: 'shade', on: 'white' });
const STRAW = stuff('ochre', 0.56, { wash: 'ochre', tone: 0.24, shade: 'road' });
const SHIRT = stuff('paperShade', 0.35, { wash: 'paperShade', tone: 0.3, on: 'white' });
const fair = stirred('sienna', 'rose', 0.55, 0.42, { wash: 'rose', tone: 0.12, shade: 'sienna' });
const tanned = stirred('sienna', 'road', 0.22, 0.66, { wash: 'sienna', tone: 0.2, shade: 'road' });
const brown = stirred('road', 'sienna', 0.5, 0.74, { wash: 'road', tone: 0.2, shade: 'bark' });
const dark = stirred('bark', 'road', 0.4, 0.8, { wash: 'bark', tone: 0.2, shade: 'ink' });

/** What most people have in common */
const plainly: Look = {
  ...POSTIE, hat: 'none', scarf: undefined, satchel: undefined, buttons: 'one row', belt: false, hair: 'short',
  coat: stuff('hair', 0.6), hem: 2.6, flare: 0.8, trousers: stuff('shade', 0.55), shoes: 'shoes', leather: stuff('bark', 0.85, { shade: 'ink' }),
};

export const ANGLER: Look = {
  ...plainly, angler: true, size: 1.06, shoulders: 1.08, girth: 1.2, head: 1.04, stoop: 0.2, spring: 0.7, nose: 2.1,
  skin: tanned, hair: 'short', hairs: GREY, beard: 'full', hat: 'straw', felt: STRAW,
  coat: stuff('sap', 0.62, { wash: 'hair', tone: 0.3 }), hem: 2.8, flare: 0.5, buttons: 'waistcoat', sleeves: 0.5, sleeve: SHIRT,
  trousers: stuff('slate', 0.62, { wash: 'slate', tone: 0.2 }), legsOf: 0.66, shoes: 'bare',
};

/** The mapmaker. About sixty, and she has mislaid her pencil. */
export const HANNE: Look = {
  ...plainly, size: 0.97, shoulders: 0.9, girth: 1.06, stoop: 0.07, spring: 0.9, rest: 'clasped', nose: 1.5,
  skin: fair, hair: 'bun', hairs: GREY, spectacles: true, pencil: true, inky: true,
  coat: stuff('slate', 0.72, { wash: 'indigo', tone: 0.2, shade: 'indigo' }), hem: 19.4, flare: 4, buttons: 'one row', sleeves: 0.5, sleeve: SHIRT,
  apron: stuff('paperShade', 0.3, { wash: 'paperShade', tone: 0.25, on: 'white' }),
};

export const VILLAGERS = {
  /** keeps the shop, and counts on her fingers */
  baker: { ...plainly, size: 0.98, shoulders: 1.08, girth: 1.36, rest: 'hips', skin: fair, hair: 'bun', hairs: stuff('road', 0.75), hat: 'kerchief', felt: stuff('water', 0.75, { wash: 'river', tone: 0.15 }), coat: stuff('ochre', 0.62, { wash: 'sienna', tone: 0.25, shade: 'road' }), hem: 18.8, flare: 3.4, sleeves: 0.5, apron: SHIRT, buttons: 'none' },
  shepherd: { ...plainly, size: 1.1, shoulders: 1, girth: 0.88, legs: 1.08, rest: 'behind', skin: dark, hair: 'short', hairs: stuff('ink', 0.85, { shade: 'ink' }), beard: 'moustache', hat: 'flatcap', felt: stuff('oldWood', 0.85, { shade: 'bark' }), coat: stuff('oldWood', 0.8, { wash: 'hair', tone: 0.25 }), hem: 6, flare: 1.2, trousers: stuff('sap', 0.6), shoes: 'boots' },
  miller: { ...plainly, size: 1.05, shoulders: 1.22, girth: 1.42, rest: 'thumbs', skin: fair, hair: 'ring', hairs: GREY, beard: 'whiskers', nose: 2.2, coat: stuff('stone', 0.6, { wash: 'hair', tone: 0.2 }), buttons: 'waistcoat', sleeve: SHIRT, sleeves: 0.5, trousers: stuff('hair', 0.62), apron: undefined, stoop: 0.05 },
  widow: { ...plainly, size: 0.86, shoulders: 0.86, girth: 0.98, stoop: 0.3, spring: 0.5, rest: 'clasped', skin: tanned, hair: 'bun', hairs: GREY, hat: 'bonnet', felt: stuff('shade', 0.8, { shade: 'ink' }), coat: stuff('shade', 0.78, { wash: 'indigo', tone: 0.25, shade: 'indigo' }), hem: 19.4, flare: 3, nose: 2 },
  girl: { ...plainly, size: 0.7, shoulders: 0.86, girth: 0.94, legs: 0.96, head: 1.24, skin: brown, hair: 'plait', hairs: stuff('ink', 0.8, { shade: 'ink' }), hat: 'none', coat: stuff('meadow', 0.9, { wash: 'sap', tone: 0.25 }), hem: 10, flare: 3.6, buttons: 'none', apron: SHIRT, trousers: stuff('cream', 0.4), shoes: 'boots', nose: 0.8, spring: 1.4 },
  boy: { ...plainly, size: 0.76, shoulders: 0.9, girth: 0.9, legs: 0.98, head: 1.2, skin: fair, hair: 'curls', hairs: stuff('sienna', 0.95, { wash: 'road', tone: 0.3, shade: 'road' }), hat: 'knit', felt: stuff('fir', 0.7), coat: stuff('sienna', 0.75, { wash: 'road', tone: 0.25 }), hem: 3, trousers: stuff('slate', 0.6), legsOf: 0.75, shoes: 'clogs', nose: 0.8, spring: 1.4 },
} satisfies Record<string, Look>;
