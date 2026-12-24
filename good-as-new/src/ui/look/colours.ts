/**
 * Every colour of the paper interface, taken from the palette of the game (docs/style.md, section 3)
 * and named after what it colours here. A look that moves the palette moves the paper along.
 */
import { PALETTE } from '../../world/render/palette.ts';
import type { ColourName } from '../../world/render/palette.ts';

export const INKS = {
  /** Printed text and most writing. */
  ink: 'ink',
  /** The printed parts of a form, and what comes through carbon paper. */
  carbon: 'carbon_blue',
  /** The second colour of a printer who charges for a third. */
  second: 'red',
  pencil: 'charcoal',
  marker: 'black',
  stamp: 'purple',
  chalk: 'white',
  /** What is marked by the hand of the player. */
  mark: 'red',
} as const satisfies Record<string, ColourName>;

export const STOCKS = {
  till: 'white',
  form: 'paper',
  copy: 'paper_yellow',
  cardboard: 'card',
  manila: 'beige',
  exercise: 'white',
  slate: 'charcoal',
} as const satisfies Record<string, ColourName>;

export const TAPES = ['navy', 'red', 'green_dark', 'bakelite_brown', 'purple', 'black', 'sanayi_blue', 'brown', 'sour_cherry', 'olive'] as const satisfies readonly ColourName[];

export type Ink = keyof typeof INKS;
export type Stock = keyof typeof STOCKS;

export const hex = (name: ColourName): string => `#${PALETTE[name].toLowerCase()}`;
export const ink = (name: Ink): string => hex(INKS[name]);
export const stock = (name: Stock): string => hex(STOCKS[name]);

type Rgb = [number, number, number];
const parts = (colour: string): Rgb => [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16)) as Rgb;

/** The colour with a share of another one in it. */
export function mix(colour: string, other: string, share: number): string {
  const [a, b] = [parts(colour), parts(other)];
  return `#${a.map((value, i) => Math.round(value + (b[i]! - value) * share).toString(16).padStart(2, '0')).join('')}`;
}

export function clear(colour: string, alpha: number): string {
  const [r, g, b] = parts(colour);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** How well one colour can be read on the other, from 1 to 21. Text needs 4.5. */
export function contrast(a: string, b: string): number {
  const light = (colour: string) => {
    const [r, g, bl] = parts(colour).map((value) => {
      const c = value / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as Rgb;
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [one, two] = [light(a), light(b)];
  return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
}

/** Who has which embossed tape. Everybody else gets one by the letters of their name. */
const OWN: Readonly<Record<string, ColourName>> = {
  sabri: 'overall_blue', melek: 'purple', zeyno: 'green_dark', cengiz: 'black', seref: 'red', nurten: 'olive', riza: 'bakelite_brown',
  hayri: 'brown', fikret: 'rust', bayram: 'sanayi_blue', perihan: 'sour_cherry', rustu: 'navy', gulizar: 'red', anahit: 'purple',
};

export function tapeOf(who: string): string {
  const own = OWN[who];
  if (own !== undefined) return hex(own);
  let sum = 0;
  for (const letter of who) sum = (sum * 31 + letter.codePointAt(0)!) % 9973;
  return hex(TAPES[sum % TAPES.length]!);
}

/** The colours as custom properties for the style sheet. */
export function colourSheet(): string {
  const names: ColourName[] = ['ink', 'white', 'chalk', 'paper', 'paper_yellow', 'card', 'cream', 'red', 'tomato', 'mustard', 'charcoal', 'black',
    'carbon_blue', 'purple', 'sanayi_blue', 'green_dark', 'navy', 'beige', 'grey_dark', 'pine', 'oak', 'walnut', 'yellow', 'brown', 'soot'];
  return names.map((name) => `--${name.replaceAll('_', '-')}:${hex(name)}`).join(';');
}
