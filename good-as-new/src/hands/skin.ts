/**
 * What a hand has been through, as colours: blood under the skin, oil in the creases, burnt tips.
 *
 * The pack says for each point how red it tends to be, how well dirt holds there and where work
 * touches it (`assets-src/hands/marks.py`). Here that becomes numbers of the palette and masks,
 * written into the mesh only when something has changed.
 */
import type { BufferAttribute, BufferGeometry } from 'three';
import { colourIndex, linearColour } from '../world/render/palette.ts';
import type { Colour, Rgb, Slots } from '../world/render/palette.ts';
import { FINGERS } from './pose.ts';
import type { Finger } from './pose.ts';

export const PLACES = [...FINGERS, 'palm', 'back'] as const;
export type SkinPlace = (typeof PLACES)[number];

/** All of it 0 to 1. */
export interface Wear {
  /** Fresh oil and grease, by finger, palm and back. Black, and it shines. */
  readonly oil: Record<SkinPlace, number>;
  /** Soot and brake dust: black and dull. */
  readonly soot: Record<SkinPlace, number>;
  /** Plaster, chalk, road: over everything. */
  dust: number;
  /** What washing doesn't get out any more: creases and nails. Grows over the weeks. */
  worn: number;
  wet: number;
  /** Burnt just now, by finger: red, and red for a while. */
  readonly hot: Record<Finger, number>;
  /** Stiff with cold: red knuckles, pale tips with a little blue. */
  cold: number;
}

const each = <K extends string>(names: readonly K[]): Record<K, number> => Object.fromEntries(names.map((name) => [name, 0])) as Record<K, number>;

export const cleanWear = (): Wear => ({ oil: each(PLACES), soot: each(PLACES), dust: 0, worn: 0, wet: 0, hot: each(FINGERS), cold: 0 });

/** From pale to red, as slots: the skin of anybody is one colour, the others come from it. */
const BLOOD = [['paint_a', 0], ['skin', 0.35], ['extra', 0.6], ['paint_b', 0.82], ['trim', 1]] as const;
/** What fills a crease, from a shadow to old oil. */
const FILLED = [['skin_4', 0.16], ['lip', 0.1], ['felt_brown', 0.5], ['hair_brown', 0.85], ['oil_old', 1]] as const;
/** Skin that oil and soot have rubbed into loses its red before it loses its light; the film on top makes it dark. */
const RUBBED = [['felt_brown', 0.54], ['bakelite_black', 0.95]] as const;

const hex = (c: Rgb): Colour => `#${c.map((v) => {
  const s = Math.min(1, Math.max(0, v));
  return Math.round(255 * (s <= 0.0031308 ? s * 12.92 : 1.055 * s ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0');
}).join('')}`;
const times = (a: Rgb, b: Rgb): Rgb => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const between = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * The slots of a hand with this skin. Everything warm or cold about it follows. Where it is reddest, over the bones, it goes pale when it holds on
 * `tight`, 0 to 1. Beyond that, up to 2, the blood that is kept out of there shows in all the rest. */
export function skinSlots(skin: Colour, cold = 0, burnt = 0, tight = 0): Slots {
  const own = linearColour(skin);
  const chilled = times(own, [0.93, 0.96, 1.08]);
  const calm = between(own, chilled, cold);
  const bones = Math.min(1, tight);
  const base = times(calm, between([1, 1, 1], [1.02, 0.72, 0.64], 0.42 * bones + 0.58 * Math.max(0, tight - 1)));
  const empty = between(calm, [0.97, 0.9, 0.78], 0.78);
  const red = (much: Rgb, fierce: Rgb, bone = 0): Colour => hex(between(times(base, between(much, fierce, burnt)), empty, bone * bones));
  return {
    skin: hex(base),
    paint_a: hex(between(between(base, [0.86, 0.66, 0.5], 0.42), [0.72, 0.66, 0.68], cold * 0.45)),
    extra: red([0.99, 0.82, 0.76], [1.0, 0.74, 0.66], 0.72),
    paint_b: red([0.96, 0.65, 0.58], [1.02, 0.5, 0.4], 0.95),
    trim: red([0.92, 0.5, 0.45], [1.0, 0.28, 0.2], 0.75),
    hair: hex(between(times(base, [1.02, 0.9, 0.86]), [0.88, 0.74, 0.64], 0.38)),
  };
}

/** One point of the skin, as the pack has it. */
interface Points {
  readonly count: number;
  readonly blood: Float32Array;
  readonly holds: Float32Array;
  readonly touched: Float32Array;
  readonly open: Float32Array;
  readonly kind: Uint8Array;
  /** Index into `PLACES`, and how near the end of a finger, 0 to 1. */
  readonly place: Uint8Array;
  readonly tip: Float32Array;
  readonly spot: Float32Array;
}

/** From what the colour of a point is mixed: the nearest step of a row. */
function step(row: readonly (readonly [string, number])[], value: number): number {
  let best = 0;
  for (let i = 1; i < row.length; i++) if (Math.abs(row[i]![1] - value) < Math.abs(row[best]![1] - value)) best = i;
  return colourIndex(row[best]![0] as Parameters<typeof colourIndex>[0]);
}

const ROW = 64;
const BLOODS = Uint8Array.from({ length: ROW }, (_, i) => step(BLOOD, i / (ROW - 1)));
const HAIR = colourIndex('hair');
const PALE = colourIndex('paint_a');
const [SKIN, CREASE, SCAR, NAIL] = [0, 1, 2, 3] as const;

export class Skin {
  readonly #points: Points;
  readonly #mat: BufferAttribute;
  readonly #mask: BufferAttribute;
  #painted = '';

  /** `geometry` is what is drawn; its first points are those of `sources`, straight from the pack. `places` tells where on the hand each of them is. */
  constructor(geometry: BufferGeometry, sources: readonly BufferGeometry[], places: (point: number) => { place: SkinPlace; tip: number }) {
    this.#mat = geometry.getAttribute('mat') as BufferAttribute;
    this.#mask = geometry.getAttribute('mask') as BufferAttribute;
    const count = sources.reduce((sum, source) => sum + source.getAttribute('position').count, 0);
    const all: Points = {
      count, blood: new Float32Array(count), holds: new Float32Array(count), touched: new Float32Array(count), open: new Float32Array(count),
      kind: new Uint8Array(count), place: new Uint8Array(count), tip: new Float32Array(count), spot: new Float32Array(count),
    };
    let at = 0;
    for (const source of sources) {
      const [uv1, mask, mat, position] = ['uv1', 'mask', 'mat', 'position'].map((name) => source.getAttribute(name)) as [BufferAttribute, BufferAttribute, BufferAttribute, BufferAttribute];
      for (let i = 0; i < position.count; i++, at++) {
        all.blood[at] = uv1.getX(i);
        all.holds[at] = uv1.getY(i);
        all.touched[at] = mask.getZ(i);
        all.open[at] = mask.getX(i);
        // Creases were drawn with less shine than anything else, scars with more; nails have a colour of their own.
        all.kind[at] = mat.getY(i) === HAIR ? NAIL : mat.getZ(i) < 100 ? CREASE : mat.getZ(i) > 156 ? SCAR : SKIN;
        const { place, tip } = places(at);
        all.place[at] = PLACES.indexOf(place);
        all.tip[at] = tip;
        // The same for points that lie on each other, or a seam would open.
        const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 4000)) as [number, number, number];
        const seed = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
        all.spot[at] = seed - Math.floor(seed);
      }
    }
    this.#points = all;
  }

  /** Writes the state into the mesh, if it is another than last time. */
  paint(wear: Wear): boolean {
    const now = JSON.stringify(wear, (_, value: unknown) => (typeof value === 'number' ? Math.round(value * 50) : value));
    if (now === this.#painted) return false;
    this.#painted = now;
    const { count, blood, holds, touched, open, kind, place, tip, spot } = this.#points;
    const [oils, soots] = [PLACES.map((name) => wear.oil[name]), PLACES.map((name) => wear.soot[name])];
    const hots = PLACES.map((name) => (name === 'palm' || name === 'back' ? 0 : wear.hot[name]));
    const [mat, mask] = [this.#mat.array as Uint8Array, this.#mask.array as Uint8Array];
    for (let i = 0; i < count; i++) {
      const p = place[i]!;
      const [oil, soot] = [oils[p]!, soots[p]!];
      const day = Math.max(oil, soot);
      // Oil runs into the creases long before it covers anything.
      const deep = Math.min(1, wear.worn * 0.75 + Math.min(1, day * 1.9) * (0.55 + 0.45 * touched[i]!));
      const filled = holds[i]! * deep;
      if (kind[i] === NAIL) {
        // Under a nail and round it. The nail itself is only dulled.
        mat[i * 4 + 1] = filled > 0.62 ? FILL[4] : filled > 0.36 ? FILL[3] : blood[i]! < 0.2 ? PALE : HAIR;
      } else if (kind[i] === CREASE) {
        mat[i * 4 + 1] = filled > 0.7 ? FILL[3] : filled > 0.42 ? FILL[2] : filled > 0.2 ? FILL[0] : BLOODS[ROW - 14]!;
      } else if (kind[i] === SCAR) {
        mat[i * 4 + 1] = blood[i]! < 0.08 ? PALE : BLOODS[Math.round(blood[i]! * (ROW - 1))]!;
      } else {
        const knuckle = Math.max(0, blood[i]! - 0.5);
        let red = blood[i]! + wear.cold * (knuckle * 0.9 - tip[i]! * 0.55) + wear.worn * knuckle * 0.35;
        red = Math.max(red, hots[p]! * (0.35 + 0.75 * tip[i]!));
        // Points a shade off: skin is never one colour, and steps of the row would show as bands.
        mat[i * 4 + 1] = BLOODS[Math.min(ROW - 1, Math.max(0, Math.round((red + (spot[i]! - 0.5) * 0.1) * (ROW - 1))))]!;
      }
      // A smear begins at the places touched most and grows from there.
      const on = (much: number) => Math.min(1, Math.max(0, touched[i]! * 1.55 - (1 - much) * 0.55)) * Math.min(1, much * 4);
      const [oily, sooty] = [on(oil), on(soot)];
      const black = Math.max(oily, sooty);
      if (kind[i] === SKIN && black + (spot[i]! - 0.5) * 0.12 > RUBBED[0][1]) mat[i * 4 + 1] = black > RUBBED[1][1] ? RUB[1] : RUB[0];
      mask[i * 4] = 255 * open[i]! * (kind[i] === CREASE ? 0.8 - 0.2 * wear.worn : 1);
      // Dirt that looks up turns to pale dust by itself, so little of it: what is black here is colour and film.
      mask[i * 4 + 2] = 255 * Math.min(1, Math.max(sooty * 0.4, kind[i] === CREASE ? 0 : filled * 0.25, wear.dust * 0.25));
      mask[i * 4 + 3] = 255 * Math.min(1, Math.max(oily * 0.6, sooty * 0.45));
    }
    this.#mat.needsUpdate = this.#mask.needsUpdate = true;
    return true;
  }
}

const RUB = RUBBED.map(([name]) => colourIndex(name)) as [number, number];
const FILL = FILLED.map(([name]) => colourIndex(name)) as [number, number, number, number, number];
