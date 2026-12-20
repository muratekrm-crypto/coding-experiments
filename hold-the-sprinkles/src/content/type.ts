// The three type roles (docs/SPEC.md, "Type"; D5, D24, D267): a heavy
// condensed signage face for numerals and headings, a highly legible sans for
// body text, and a monospace for tickets and receipts. Each is an open-licence
// face bundled from its @fontsource package in the weights listed here
// (src/ui/fonts.css: a Latin and a Latin Extended file for each weight and each italic weight, the
// Turkish letters split between them). The interface's CSS variables
// (--font-display, --font-body and --font-mono in src/ui/hud.css) and every
// font drawn on a canvas name the stacks below; src/ui/fonts.ts loads every
// face before the page shows any text. tests/content/type.test.ts checks that
// all of these agree, that every face covers the Turkish letters and has
// tabular figures, and that nothing in the source names another font.

export type TypeRole = 'display' | 'body' | 'mono';

export interface TypeFace {
  /** The family, as src/ui/fonts.css declares it. */
  family: string;
  /** The weights bundled: every weight the interface asks of the family. */
  weights: readonly number[];
  /** The italic weights bundled: only those the interface asks in italic (the check's quote, the receipt's quote and credit, the map's line, a canvas check). */
  italics?: readonly number[];
}

export const TYPE: Readonly<Record<TypeRole, TypeFace>> = {
  display: { family: 'Barlow Condensed', weights: [700, 800] },
  body: { family: 'Atkinson Hyperlegible Next', weights: [400, 700], italics: [400] },
  mono: { family: 'IBM Plex Mono', weights: [400, 500, 700], italics: [400, 500] },
};

const q = (family: string): string => `"${family}"`;

/**
 * Each role's font-family list, for CSS and canvases alike: the bundled face (the signage face falls back on
 * the bundled body face), then a generic family, the very last resort for a browser that cannot load the
 * bundled files at all (D266).
 */
export const FONT_STACK: Readonly<Record<TypeRole, string>> = {
  display: `${q(TYPE.display.family)}, ${q(TYPE.body.family)}, sans-serif`,
  body: `${q(TYPE.body.family)}, sans-serif`,
  mono: `${q(TYPE.mono.family)}, monospace`,
};
