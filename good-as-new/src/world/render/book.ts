/**
 * Every number a shader looks up by index lives in one small float texture:
 *
 *     row 0       the palette in linear light
 *     rows 1-7    the craft table, one column per material (the layout is in glsl/surface.ts)
 *     rows 8-15   colour schemes: eight slots each, 32 schemes to a row
 *
 * So a look, a repaint or a new car changes a few floats and never a shader.
 */
import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three';
import { CRAFT_NAMES, craftIndex } from './craft.ts';
import type { CraftTable } from './craft.ts';
import { COLOUR_NAMES, FIRST_SLOT, PALETTE, SLOTS, SLOT_DEFAULTS, colourIndex, linearColour } from './palette.ts';
import type { Colour, ColourName, Palette, Rgb, Slots } from './palette.ts';

export const BOOK_WIDTH = 256;
export const CRAFT_ROW = 1;
export const SCHEME_ROW = 8;
const SCHEMES_PER_ROW = BOOK_WIDTH / SLOTS.length;
const SCHEME_ROWS = 8;
export const MAX_SCHEMES = SCHEMES_PER_ROW * SCHEME_ROWS;
const HEIGHT = SCHEME_ROW + SCHEME_ROWS;

/** What `craft.json` says about a picture: its layer in the array, size in metres, steepest slope, average tone. */
export interface PictureFacts {
  layer: number;
  tile: number;
  slope: number;
  mean: number;
}

export class Book {
  readonly data = new Float32Array(BOOK_WIDTH * HEIGHT * 4);
  readonly texture: DataTexture;
  #palette: Palette = PALETTE;
  readonly #schemes: (Slots | null)[] = [{}];
  readonly #own = new Map<string, number>();

  constructor() {
    this.texture = new DataTexture(this.data, BOOK_WIDTH, HEIGHT, RGBAFormat, FloatType);
    this.texture.minFilter = this.texture.magFilter = NearestFilter;
    this.texture.generateMipmaps = false;
    this.setPalette({});
  }

  #put(row: number, column: number, x: number, y: number, z: number, w: number): void {
    this.data.set([x, y, z, w], (row * BOOK_WIDTH + column) * 4);
    this.texture.needsUpdate = true;
  }

  colour(index: number): Rgb {
    return [this.data[index * 4] ?? 0, this.data[index * 4 + 1] ?? 0, this.data[index * 4 + 2] ?? 0];
  }

  /** Names left out keep their usual value. */
  setPalette(changes: Partial<Palette>): void {
    this.#palette = { ...PALETTE, ...changes };
    COLOUR_NAMES.forEach((name, i) => {
      const [r, g, b] = linearColour(name, this.#palette);
      this.#put(0, i, r, g, b, 1);
    });
    this.#schemes.forEach((slots, i) => {
      if (slots !== null) this.#writeScheme(i, slots);
    });
  }

  setCrafts(table: CraftTable, facts: (picture: string) => PictureFacts): void {
    CRAFT_NAMES.forEach((name, column) => {
      const c = table[name];
      const { layer, tile, slope, mean } = facts(c.picture);
      // So bright that the average of the surface is the colour the palette says.
      const average = (i: 0 | 1 | 2) => c.low[i] + (c.high[i] - c.low[i]) * mean;
      const even = 1 / (average(0) * 0.2126 + average(1) * 0.7152 + average(2) * 0.0722);
      const evened = ([r, g, b]: Rgb): Rgb => [r * even, g * even, b * even];
      const under = c.under ?? [name, null];
      this.#put(CRAFT_ROW, column, layer, 1 / tile, c.bump * slope, c.hollow);
      this.#put(CRAFT_ROW + 1, column, ...evened(c.low), c.metal);
      this.#put(CRAFT_ROW + 2, column, ...evened(c.high), c.clouds);
      this.#put(CRAFT_ROW + 3, column, ...c.rough, c.coat, c.coatRough);
      this.#put(CRAFT_ROW + 4, column, c.fuzz, c.bleed, c.streak, c.soak);
      this.#put(CRAFT_ROW + 5, column, craftIndex(under[0]), under[1] === null ? -1 : colourIndex(under[1]), c.deep, c.flakes);
      this.#put(CRAFT_ROW + 6, column, mean, c.far, c.close, 0);
    });
  }

  #writeScheme(scheme: number, slots: Slots): void {
    const row = SCHEME_ROW + Math.floor(scheme / SCHEMES_PER_ROW);
    const column = (scheme % SCHEMES_PER_ROW) * SLOTS.length;
    SLOTS.forEach((slot, i) => {
      const [r, g, b] = linearColour(slots[slot] ?? SLOT_DEFAULTS[slot], this.#palette);
      this.#put(row, column + i, r, g, b, 1);
    });
  }

  /** Reserves a set of slot colours for one object and returns its number. Scheme 0 is the default. */
  addScheme(slots: Slots): number {
    const free = this.#schemes.indexOf(null);
    const scheme = free > 0 ? free : this.#schemes.length;
    if (scheme >= MAX_SCHEMES) throw new Error(`More than ${MAX_SCHEMES} colour schemes in use. Did somebody forget removeScheme?`);
    this.setScheme(scheme, slots);
    return scheme;
  }

  setScheme(scheme: number, slots: Slots): void {
    this.#schemes[scheme] = slots;
    this.#writeScheme(scheme, slots);
  }

  removeScheme(scheme: number): void {
    if (scheme > 0) this.#schemes[scheme] = null;
  }

  /** A palette number for any colour, for merged things that brought their own. Own colours stay for good. */
  numberOf(colour: Colour): number {
    if (!colour.startsWith('#')) return colourIndex(colour as ColourName);
    const known = this.#own.get(colour);
    if (known !== undefined) return known;
    const number = COLOUR_NAMES.length + this.#own.size;
    if (number >= FIRST_SLOT) throw new Error(`The palette has no room left for ${colour}`);
    this.#own.set(colour, number);
    this.#put(0, number, ...linearColour(colour), 1);
    return number;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
