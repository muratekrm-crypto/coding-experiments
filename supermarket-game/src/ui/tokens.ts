/**
 * Everything the interface is measured with. Inks come from src/data/specs/palette.json, the one place where a colour
 * has a number; the rest stands here. In CSS all of it is a variable: `var(--ink)`, `var(--s3)`, `var(--t-flip)`.
 */
import paletteJson from '../data/specs/palette.json';
import type { Ink } from '../data/types';

export type { Ink } from '../data/types';
export const inks = paletteJson as Record<Ink, string>;

/**
 * Sizes are in rem: 15 px at 1280 × 720, 18 px at 1920 × 1080, times the text size of the settings. See css/base.css.
 * Few sizes: one that is read, one a step smaller for what goes with it, four that are seen.
 */
export const TYPE = {
  small: 0.875,
  body: 1,
  lead: 1.25,
  title: 1.75,
  head: 3.25,
  loud: 4.25,
} as const;
export type TypeSize = keyof typeof TYPE;

export const FACES = {
  /** The voice of the shop: titles, big numbers, prices, stamps. */
  shop: "'Caprasimo', 'Caprasimo Stand-in', serif",
  /** Everything one reads. */
  read: "'Schibsted Grotesk', 'Schibsted Stand-in', sans-serif",
  /** What machines print. */
  machine: "'Courier Prime', 'Courier Stand-in', monospace",
  /** Dot's hand, and only hers. */
  dot: "'Covered By Your Grace', 'Grace Stand-in', cursive",
} as const;
export type Face = keyof typeof FACES;

/** Steps of a grid of 0.25 rem: s1 is one of them. */
export const SPACES = [1, 2, 3, 4, 6, 8, 12, 16] as const;

/** Seconds. Paper moves in 120 to 220 ms. */
export const TIMES = {
  /** A press, a change of colour. */
  press: 0.08,
  /** Turning over, small slides. */
  flip: 0.12,
  /** Sliding in and out. */
  slide: 0.18,
  /** Tearing off, putting down a whole page. */
  tear: 0.22,
} as const;

/** Pixels: nobody has to read anything smaller, in however small a window. */
export const SMALLEST = 11;

/** What lies on what, from below. */
export const LAYERS = { pins: 10, hud: 20, aim: 30, screens: 40, slips: 60, hint: 70 } as const;

/**
 * The accent changes with the section, the paper does not. `flat` is for surfaces and carries ink; `deep` is for type
 * and rules on paper and carries milk. Both pairs reach a contrast of 4.5, which tests/ui/contrast.test.ts checks.
 */
export interface Accent {
  flat: Ink;
  deep: Ink;
}
export const SECTIONS = {
  shop: { flat: 'lamp', deep: 'berry' },
  orders: { flat: 'coral', deep: 'berry' },
  prices: { flat: 'lamp', deep: 'walnut' },
  money: { flat: 'leaf', deep: 'bottle' },
  people: { flat: 'blush', deep: 'plum' },
  town: { flat: 'sky', deep: 'sea' },
  notebook: { flat: 'butter', deep: 'cocoa' },
  plan: { flat: 'mint', deep: 'navy' },
  staff: { flat: 'lilac', deep: 'plum' },
} as const satisfies Record<string, Accent>;
export type Section = keyof typeof SECTIONS;

/** Papers and boards things are printed on, with the ink that is used for type of less weight. */
export const STOCKS = {
  milk: { ink: 'ink', soft: 'cocoa' },
  paper: { ink: 'ink', soft: 'cocoa' },
  oat: { ink: 'ink', soft: 'cocoa' },
  butter: { ink: 'ink', soft: 'cocoa' },
  lamp: { ink: 'ink', soft: 'soot' },
  coral: { ink: 'ink', soft: 'ink' },
  blush: { ink: 'ink', soft: 'soot' },
  mint: { ink: 'ink', soft: 'soot' },
  sky: { ink: 'ink', soft: 'soot' },
  ice: { ink: 'ink', soft: 'cocoa' },
  leaf: { ink: 'ink', soft: 'ink' },
  lilac: { ink: 'ink', soft: 'soot' },
  bottle: { ink: 'milk', soft: 'butter' },
  navy: { ink: 'milk', soft: 'butter' },
  plum: { ink: 'milk', soft: 'butter' },
  berry: { ink: 'milk', soft: 'milk' },
  soot: { ink: 'milk', soft: 'sand' },
} as const satisfies Partial<Record<Ink, { ink: Ink; soft: Ink }>>;
export type Stock = keyof typeof STOCKS;

/** `--milk`, `--t-flip`, … as one block of CSS. */
export function tokensAsCss(): string {
  const kebab = (name: string) => name.replaceAll('_', '-');
  const root = [
    ...Object.entries(inks).map(([name, colour]) => [kebab(name), colour]),
    ...Object.entries(TYPE).map(([name, size]) => [`size-${name}`, size < 1 ? `max(${SMALLEST}px, ${size}rem)` : `${size}rem`]),
    ...Object.entries(FACES).map(([name, families]) => [`face-${name}`, families]),
    ...SPACES.map((steps) => [`s${steps}`, `round(nearest, ${steps * 0.25}rem, 1px)`]),
    ...Object.entries(TIMES).map(([name, seconds]) => [`t-${name}`, `${seconds * 1000}ms`]),
    ...Object.entries(LAYERS).map(([name, level]) => [`layer-${name}`, String(level)]),
  ];
  const rule = (selector: string, pairs: string[][]) => `${selector}{${pairs.map(([name, value]) => `--${name}:${value}`).join(';')}}`;
  return [
    rule(':root', root as string[][]),
    ...Object.entries(SECTIONS).map(([name, { flat, deep }]) => rule(`[data-section='${name}']`, [['flat', `var(--${flat})`], ['deep', `var(--${deep})`]])),
    ...Object.entries(STOCKS).map(([name, { ink, soft }]) =>
      rule(`[data-stock='${name}']`, [['stock', `var(--${name})`], ['type', `var(--${ink})`], ['soft', `var(--${soft})`]]),
    ),
  ].join('\n');
}

let written = false;
/** Once per page, before anything is drawn. */
export function writeTokens(): void {
  if (written) return;
  written = true;
  const sheet = document.createElement('style');
  sheet.textContent = tokensAsCss();
  // Before our own style sheets, so that those can refine what stands here.
  document.head.prepend(sheet);
}
