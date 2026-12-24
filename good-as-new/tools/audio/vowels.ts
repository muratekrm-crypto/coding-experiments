/**
 * The eight vowels of Turkish against published measurements, and the tool that found the tubes:
 *
 *   node tools/audio/vowels.ts            resonances of the tubes in `mouth-shapes.ts`, and how far off they are
 *   node tools/audio/vowels.ts --fit      bends them again until they fit, and prints new tables
 */
import { MAN, MAN_LENGTH, POINTS, REST, VOWELS, WOMAN, WOMAN_LENGTH } from '../../src/audio/dsp/mouth-shapes.ts';
import { Tract } from '../../src/audio/dsp/mouth-tract.ts';
import { fft } from './analyse.ts';

const RATE = 48000;

/**
 * F1 to F4 in Hz, vowels spoken alone, means of ten men and ten women from Ankara:
 * O. Malkoç, "Türkçe ünlü formant frekans değerleri ve bu değerlere dayalı ünlü dörtgeni",
 * Dil Dergisi 146 (2009), 71-85. In the order of `VOWELS`.
 */
export const PUBLISHED: Readonly<Record<'man' | 'woman', readonly (readonly number[])[]>> = {
  man: [[642, 1128, 2714, 3707], [470, 1866, 2563, 3715], [396, 1500, 2479, 3782], [306, 2111, 2897, 3751],
    [483, 860, 2733, 3668], [469, 1510, 2439, 3554], [379, 980, 2490, 3558], [333, 1769, 2337, 3342]],
  woman: [[771, 1338, 2998, 4168], [578, 2205, 2961, 4128], [492, 1629, 2976, 4232], [430, 2591, 3325, 4308],
    [564, 959, 2976, 3794], [543, 1636, 2764, 3947], [452, 961, 2940, 3825], [424, 1938, 2742, 3694]],
};

/** Peaks of the tube alone, with the folds shut: 24 diameters in centimetres. */
export function tube(diameters: ArrayLike<number>, length: number, count = 4): number[] {
  const tract = new Tract(RATE, length);
  const walls = Float64Array.from({ length: tract.count }, (_, i) => {
    const x = ((i + 0.5) / tract.count) * POINTS - 0.5;
    const k = Math.max(0, Math.min(POINTS - 2, Math.floor(x)));
    const f = Math.max(0, Math.min(1, x - k));
    return diameters[k]! * (1 - f) + diameters[k + 1]! * f;
  });
  tract.reach(walls, 0, 0, 1);
  const n = 8192;
  const click = new Float64Array(n);
  click[0] = 1;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  tract.run(click, new Float64Array(n).fill(0.985), new Float64Array(n), 0, re, n);
  fft(re, im);
  const p = Float64Array.from({ length: n / 2 }, (_, i) => Math.log(re[i]! ** 2 + im[i]! ** 2 + 1e-30));
  const found: number[] = [];
  for (let i = 12; i < n / 2 - 1 && found.length < count; i++) {
    const [a, b, c] = [p[i - 1]!, p[i]!, p[i + 1]!];
    if (b > a && b >= c) found.push(((i + (a - c) / (2 * (a - 2 * b + c))) * RATE) / n);
  }
  return found;
}

/** Bends of the tube that may be mixed: half waves along its length, long ones easier than short ones. */
const BENDS = 9;
const WEIGHTS = [1, 1, 0.7, 0.35];

function bent(from: readonly number[], bends: readonly number[]): Float64Array {
  return Float64Array.from(from, (d, i) => {
    let s = 0;
    for (let m = 0; m < BENDS; m++) s += bends[m]! * Math.cos((Math.PI * m * (i + 0.5)) / POINTS);
    // The first two points are the tube of the larynx, which hardly moves.
    return Math.max(0.35, Math.min(3.2, (d / 100) * Math.exp((i < 2 ? 0.15 : 0.5) * s)));
  });
}

/** Small steps downhill, one bend after the other, each step shorter where it stops helping. */
function fit(from: readonly number[], length: number, goal: readonly number[]): Float64Array {
  const lips = from[POINTS - 1]! / 100;
  const cost = (bends: readonly number[]): number => {
    const walls = bent(from, bends);
    const peaks = tube(walls, length);
    const off = goal.reduce((sum, hz, i) => sum + (WEIGHTS[i]! * Math.log((peaks[i] ?? 9999) / hz)) ** 2, 0);
    return off + 0.02 * Math.log(walls[POINTS - 1]! / lips) ** 2 + bends.reduce((sum, c, m) => sum + 4e-4 * c * c * (1 + 0.3 * m * m), 0);
  };
  const bends = new Array<number>(BENDS).fill(0);
  const steps = new Array<number>(BENDS).fill(0.08);
  let best = cost(bends);
  for (let round = 0; round < 40; round++) {
    for (let m = 0; m < BENDS; m++) {
      const old = bends[m]!;
      const better = [old + steps[m]!, old - steps[m]!].find((value) => {
        bends[m] = value;
        const now = cost(bends);
        if (now >= best) return false;
        best = now;
        return true;
      });
      bends[m] = better ?? old;
      steps[m] = steps[m]! * (better === undefined ? 0.6 : 1.2);
    }
  }
  return bent(from, bends);
}

if (import.meta.main) {
  const fitting = process.argv.includes('--fit');
  for (const [who, table, length] of [['man', MAN, MAN_LENGTH], ['woman', WOMAN, WOMAN_LENGTH]] as const) {
    console.log(`\n${who}, ${length} cm`);
    for (let row = 0; row < REST; row++) {
      const goal = PUBLISHED[who][row]!;
      const walls = fitting ? fit(table[row]!, length, goal) : table[row]!.map((d) => d / 100);
      const text = tube(walls, length).map((hz, i) => `${hz.toFixed(0).padStart(5)} (${((hz / goal[i]! - 1) * 100).toFixed(1).padStart(5)} %)`);
      console.log(`  ${VOWELS[row]}  ${text.join('  ')}`);
      if (fitting) console.log(`     [${Array.from(walls, (d) => Math.round(d * 100)).join(', ')}],`);
    }
  }
}
