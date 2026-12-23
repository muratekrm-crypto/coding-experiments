/**
 * From the separation to the printed sheet: mixes ink and paper as light, lets the plates sit a hair beside each other,
 * makes solid ink a little uneven and rubs it thin along the edges of a box. Plain arrays, no browser needed.
 */
import { hashText } from '../shared/hash';
import { toLight, toScreen, type Rgb } from './colour';

export interface Sheet {
  /** RGBA, 8 bits each, rows from the top. */
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface Character {
  /** Millimetres the label measures: grain and slip are the same size on every label and at every resolution. */
  w: number;
  h: number;
  /** Millimetres each plate sits beside its place, at most. */
  slip: number;
  /** How uneven solid ink is: 0 not at all, 1 a decent press. */
  grain: number;
  /** How much the paper shows its fibres. */
  fibres: number;
  /** x of folded edges, where the ink wears thin. */
  folds: readonly number[];
  /** Names the label. The same name gives the same print. */
  seed: string;
}

/** Bare paper varies by this share of its light at most, solid ink lets this share of the paper through. */
const FIBRES = 0.03;
const MOTTLE = 0.022;
/** Millimetres. */
const FOLD_WEAR = 0.8;

/** The separation is a whole number of times as large as the proof, in both directions. */
export function proof(separation: Sheet, inks: readonly Rgb[], paper: Rgb, width: number, height: number, look: Character): Sheet {
  const times = separation.width / width;
  const down = separation.height / height;
  if (!Number.isInteger(times) || !Number.isInteger(down)) throw new Error('The separation must be a whole number of times larger than the proof');
  const plates = [0, 1, 2].map((plate) => plateOf(separation, plate, times, down, width, height, slipOf(look, plate, separation)));
  const lights = [0, 1, 2].map((plate) => (inks[plate] ?? paper).map(toLight) as [number, number, number]);
  const ground = paper.map(toLight) as [number, number, number];
  const [seed] = hashText(look.seed);
  const data = new Uint8ClampedArray(width * height * 4);
  const [mmX, mmY] = [look.w / width, look.h / height];
  const cover = [0, 0, 0];

  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const [px, py] = [(x + 0.5) * mmX, (y + 0.5) * mmY];
      const cloud = look.grain * (noise(px / 2.3, py / 2.3, seed) + noise(px / 0.9, py / 0.9, seed + 1)) * 0.5;
      const fibre = look.fibres * noise(px / 0.7, py / 3.1, seed + 2);
      let keep = 1 - MOTTLE * cloud;
      for (const fold of look.folds) {
        const near = 1 - Math.abs(px - fold) / FOLD_WEAR;
        if (near > 0) keep *= 1 - 0.3 * near * noise(px / 0.8, py / 5, seed + 3);
      }
      let total = 0;
      for (let plate = 0; plate < 3; plate++) {
        const share = (plates[plate] as Float32Array)[i] as number;
        cover[plate] = share;
        total += share;
      }
      // Where two plates overlap, the inks share the place and get darker, as wet ink on ink does.
      const crowd = total > 1 ? 1 / total : 1;
      const dark = total > 1 ? 1 - 0.45 * Math.min(1, total - 1) : 1;
      const bare = 1 - Math.min(1, total) * keep;
      const sheen = 1 - FIBRES * fibre;
      for (let k = 0; k < 3; k++) {
        let light = bare * (ground[k as 0] as number) * sheen;
        for (let plate = 0; plate < 3; plate++) light += (cover[plate] as number) * crowd * keep * dark * ((lights[plate] as number[])[k] as number);
        data[i * 4 + k] = Math.round(toScreen(light));
      }
      data[i * 4 + 3] = 255;
    }
  }
  return { data, width, height };
}

/** Where a plate sits, in samples of the separation. The first one is the measure of all others. */
function slipOf({ slip, seed, w, h }: Character, plate: number, { width, height }: Sheet): [number, number] {
  if (plate === 0 || slip === 0) return [0, 0];
  const [a, b] = hashText(`${seed}/plate ${plate}`);
  const turn = (a / 4294967296) * Math.PI * 2;
  const far = slip * (0.6 + (0.4 * b) / 4294967296);
  return [Math.round((Math.cos(turn) * far * width) / w), Math.round((Math.sin(turn) * far * height) / h)];
}

/** One plate at the size of the proof, 0 to 1: the mean of all samples that fall into a pixel. */
function plateOf({ data, width, height }: Sheet, plate: number, times: number, down: number, w: number, h: number, [dx, dy]: [number, number]): Float32Array {
  const out = new Float32Array(w * h);
  const share = 1 / (255 * times * down);
  for (let y = 0; y < height; y++) {
    const from = Math.min(height - 1, Math.max(0, y - dy)) * width;
    const to = Math.floor(y / down) * w;
    for (let x = 0; x < width; x++) {
      const sx = x - dx;
      const at = from + (sx < 0 ? 0 : sx >= width ? width - 1 : sx);
      const i = to + ((x / times) | 0);
      out[i] = (out[i] as number) + (data[at * 4 + plate] as number) * share;
    }
  }
  return out;
}

/** Soft noise from 0 to 1, one hill per unit. */
function noise(x: number, y: number, seed: number): number {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - ix, y - iy];
  const [sx, sy] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)];
  const upper = lattice(ix, iy, seed) * (1 - sx) + lattice(ix + 1, iy, seed) * sx;
  const lower = lattice(ix, iy + 1, seed) * (1 - sx) + lattice(ix + 1, iy + 1, seed) * sx;
  return upper * (1 - sy) + lower * sy;
}

function lattice(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
