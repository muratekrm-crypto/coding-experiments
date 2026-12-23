import { clamp } from './curve.ts';
import { cloud, random } from './random.ts';

export type Pen2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Rgb = readonly [number, number, number];

/** The palette of design section 9. */
export const PALETTE = {
  paper: '#F3EAD3',
  paperShade: '#E2D3B0',
  ink: '#2A2320',
  hair: '#6E5E4C',
  river: '#1B4B8F',
  water: '#6FA6C4',
  road: '#8E4A22',
  sienna: '#C98F5A',
  sap: '#5E7A3B',
  meadow: '#A9B772',
  ochre: '#D3A95A',
  frost: '#E4EEF3',
  frostShade: '#9FB4CF',
  indigo: '#2C3160',
  lamp: '#F4C35A',
  red: '#D6402B',
} as const;

const rgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const stir = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const P = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, rgb(v)])) as Record<keyof typeof PALETTE, Rgb>;

/** Everything on the paintbox: the palette, and what a painter would stir from it. Nothing else is ever used. */
export const PIGMENTS = {
  ...P,
  /** a pencil's grey: warm, never neutral */
  graphite: stir(P.ink, P.hair, 0.55),
  /** shade under and inside leaves */
  leaf: stir(P.sap, P.indigo, 0.22),
  deep: stir(P.sap, P.indigo, 0.5),
  young: stir(P.meadow, P.lamp, 0.2),
  needle: stir(P.meadow, P.water, 0.35),
  fir: stir(stir(P.sap, P.river, 0.3), P.indigo, 0.12),
  bark: stir(P.road, P.ink, 0.35),
  wood: stir(P.sienna, P.hair, 0.42),
  oldWood: stir(P.hair, P.paperShade, 0.5),
  thatch: stir(stir(P.ochre, P.hair, 0.2), P.paperShade, 0.12),
  straw: stir(P.ochre, P.paperShade, 0.45),
  glass: stir(stir(P.frostShade, P.indigo, 0.5), P.ink, 0.45),
  tile: stir(P.sienna, P.road, 0.45),
  slate: stir(P.frostShade, P.indigo, 0.42),
  stone: stir(P.paperShade, P.hair, 0.3),
  shade: stir(P.hair, P.indigo, 0.45),
  lacquer: stir(P.road, P.ink, 0.28),
  brass: stir(P.ochre, P.road, 0.22),
  oxblood: stir(P.red, P.ink, 0.42),
  rose: stir(P.red, P.paper, 0.45),
  rubber: stir(P.sienna, P.paper, 0.42),
  white: stir(P.frost, [255, 255, 255], 0.6),
  /** paper that has not lain in the sun */
  cream: stir(P.paper, [255, 255, 255], 0.55),
} satisfies Record<string, Rgb>;

export type Pigment = keyof typeof PIGMENTS;

/** What it is laid on with. Each takes to the paper in its own way. */
export type Medium = 'wash' | 'ink' | 'pencil';

export const css = ([r, g, b]: Rgb) => `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;

/** The colour a thin wash of a pigment makes on bare paper, for ground that has to hide what stands behind it. */
export function tint(pigment: Pigment, strength: number, on: Pigment = 'paper'): Rgb {
  const p = PIGMENTS[pigment];
  const ground = PIGMENTS[on];
  const at = (i: 0 | 1 | 2) => ground[i] * (1 - strength + (strength * p[i]) / 255);
  return [at(0), at(1), at(2)];
}

export type Sheet2D = OffscreenCanvas | HTMLCanvasElement;
export type MakeCanvas = (width: number, height: number) => Sheet2D;

export const plainCanvas: MakeCanvas = (width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

/** All pens draw in main memory: a graphics card is slow at thousands of small shapes, and the sheet is read back anyway. */
export const penOf = (canvas: Sheet2D) => canvas.getContext('2d', { willReadFrequently: true }) as Pen2D;

const TILE = 256;

/**
 * The paintbox: every pigment as it lies on rough paper, once as a wash, once as ink, once as pencil.
 * Given null instead of a way to make canvases (in tests of pure geometry) it hands out plain colours.
 */
export class Paints {
  #make: MakeCanvas | null;
  #grain = new Map<Medium, Sheet2D>();
  #ready = new Map<string, CanvasPattern | string>();

  constructor(make: MakeCanvas | null = plainCanvas) {
    this.#make = make;
  }

  get(ctx: Pen2D, pigment: Pigment, medium: Medium): CanvasPattern | string {
    const key = `${medium} ${pigment}`;
    let style = this.#ready.get(key);
    if (style === undefined) {
      style = this.#mix(ctx, pigment, medium);
      this.#ready.set(key, style);
    }
    return style;
  }

  /** The paper under a medium, made when it is first needed. It takes a moment: whoever paints in slices asks beforehand. */
  grain(medium: Medium): Sheet2D | undefined {
    let grain = this.#grain.get(medium);
    if (!grain && this.#make) {
      grain = this.#make(TILE, TILE);
      penOf(grain).putImageData(new ImageData(grainOf(medium), TILE, TILE), 0, 0);
      this.#grain.set(medium, grain);
    }
    return grain;
  }

  #mix(ctx: Pen2D, pigment: Pigment, medium: Medium): CanvasPattern | string {
    const colour = css(PIGMENTS[pigment]);
    if (!this.#make) return colour;
    const grain = this.grain(medium)!;
    const tile = this.#make(TILE, TILE);
    const pen = penOf(tile);
    pen.drawImage(grain, 0, 0);
    pen.globalCompositeOperation = 'source-in';
    pen.fillStyle = colour;
    pen.fillRect(0, 0, TILE, TILE);
    return ctx.createPattern(tile, 'repeat') ?? colour;
  }
}

/** How much of the colour stays on each spot of the paper, as the alpha of a tile that repeats. */
function grainOf(medium: Medium): Uint8ClampedArray<ArrayBuffer> {
  const r = random(medium.length * 977);
  // The tooth of the paper: noise two pixels wide, so that it survives when the picture is drawn a little smaller.
  const raw = Float32Array.from({ length: TILE * TILE }, () => r());
  const at = (x: number, y: number) => raw[(y & (TILE - 1)) * TILE + (x & (TILE - 1))];
  const out = new Uint8ClampedArray(TILE * TILE * 4);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const tooth = (at(x, y) * 2 + at(x + 1, y) + at(x, y + 1) + at(x + 1, y + 1)) / 5;
      const pool = cloud(x / 32, y / 32, 8, 1) * 0.6 + cloud(x / 16, y / 16, 16, 2) * 0.4;
      let a: number;
      if (medium === 'wash') {
        // Pigment settles in the hollows, and gathers in slow pools as the sheet dries.
        a = 0.8 + 0.2 * pool + (tooth < 0.42 ? (0.42 - tooth) * 1.1 : (0.42 - tooth) * 0.35);
      } else if (medium === 'ink') {
        a = 0.93 + 0.09 * pool - (tooth > 0.74 ? (tooth - 0.74) * 2.4 : 0);
      } else {
        // Graphite only takes to the peaks.
        a = clamp((tooth - 0.2 + 0.1 * pool) * 2.5, 0.24, 0.94);
      }
      out[(y * TILE + x) * 4 + 3] = clamp(a) * 255;
    }
  }
  return out;
}
