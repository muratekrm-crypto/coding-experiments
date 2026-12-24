import type { Rng } from '../../engine/rng.ts';
import type { Recipe } from './bank.ts';
import type { Where } from './desk.ts';
import { addNoise, addTone, clamp, finish, glide, hit, hump, lowpass, Modes, Noise, num, seconds, VOICE_SR, warm } from './dsp.ts';
import { EndSounds } from './finale.ts';
import { note } from './timing.ts';

type Buf = Float32Array<ArrayBuffer>;
const sr = VOICE_SR;

/** A rubber stamp with a wooden handle, on a thick page with a table under it: the block, the wood, the slap of the paper; and off it goes again, wet. */
function seal(r: Rng): Buf {
  const out = seconds(0.42, sr), n = new Noise(r), k = r.range(0.97, 1.04);
  const wood = new Modes([[410, 0.03, 0.8], [905, 0.018, 0.55], [1730, 0.008, 0.3]].map(([f, tau, gain]) => ({ f: f! * k, tau: tau!, gain: gain! })), sr);
  for (let j = 0; j < out.length; j++) out[j] = 1.1 * wood.tick(j < 36 ? n.tick() * 0.6 + 0.5 : 0);
  addTone(out, 0, 0.26, (t) => k * (104 + 150 * Math.exp(-t / 0.013)), (t) => 1.05 * hit(0.0012, 0.052)(t), { h2: 0.35, h3: 0.15, sr });
  addNoise(out, n, 0, 0.09, (t) => k * glide(3200, 900, t / 0.03), 0.9, (t) => 0.7 * hit(0.0005, 0.011)(t), { sr });
  addTone(out, 0.15, 0.06, (t) => k * (520 + 4800 * t), (t) => 0.26 * hit(0.003, 0.012)(t), { h2: 0.2, sr });
  addNoise(out, n, 0.146, 0.05, () => 2900, 1.4, (t) => 0.2 * hit(0.002, 0.01)(t), { sr });
  return finish(warm(out, 1.2) as Buf, sr, 0.0005, 0.04);
}
/** One page of a book goes over: air under it, and at the end it lies down. */
function leaf(r: Rng): Buf {
  const d = r.range(0.24, 0.3), out = seconds(d + 0.14, sr), n = new Noise(r);
  addNoise(out, n, 0, d, (t) => glide(700, 2500, (t / d) ** 1.4), 0.9, (t) => 0.6 * hump(0.08, d, 0.05)(t) * (0.8 + 0.2 * Math.sin(t * 160)), { sr });
  for (let t = 0.02; t < d; t += r.range(0.012, 0.04)) addNoise(out, n, t, 0.02, () => r.range(1800, 4200), 1.2, (u) => (0.15 + 0.3 * r.next()) * (t / d) * hit(0.0008, 0.004)(u), { sr });
  addNoise(out, n, d - 0.01, 0.09, () => 620, 0.8, (t) => 0.8 * hit(0.003, 0.018)(t), { sr });
  addTone(out, d - 0.01, 0.1, (t) => 130 + 60 * Math.exp(-t / 0.01), (t) => 0.4 * hit(0.002, 0.02)(t), { sr });
  return finish(out, sr, 0.002, 0.03);
}
/** The clock of a tower at D4, three streets away and at night: bronze with its treble worn off by the roofs. */
function* tower(): Generator<void, Buf> {
  const f = 293.66, out = seconds(3.1, sr);
  for (const [m, g, tau] of [[0.5, 0.5, 1.25], [1, 0.9, 0.95], [1.19, 0.4, 0.62], [1.5, 0.3, 0.5], [2, 0.5, 0.42], [2.52, 0.2, 0.2], [3.01, 0.14, 0.14], [4.07, 0.08, 0.07]] as const) {
    addTone(out, 0, 3, () => f * m, (t) => g * hit(0.004, tau)(t) * (1 + 0.12 * Math.sin(2 * Math.PI * 1.7 * m * t)), { sr });
    yield;
  }
  return finish(lowpass(warm(out, 0.9), 2300, sr) as Buf, sr, 0.001, 0.3);
}
/** Five o'clock. A bird. One. */
function bird(r: Rng, i: number): Buf {
  const out = seconds(0.6, sr), calls = [[0, 0.1, 3100, 3900], [0.14, 0.07, 3700, 3000], [0.24, 0.16, 2900, 4300]].slice(0, 2 + (i % 2)), k = r.range(0.94, 1.05);
  for (const [at, d, a, b] of calls as [number, number, number, number][]) addTone(out, at, d, (t) => k * glide(a, b, t / d) * (1 + 0.03 * Math.sin(2 * Math.PI * 38 * t)), (t) => 0.6 * hump(0.012, d, 0.03)(t), { h2: 0.1, sr });
  return finish(out, sr, 0.002, 0.05);
}

/** The takes of the album and of the night, for the bank. */
export const BOOKS = {
  seal: { n: 3, sr, make: (r) => seal(r) },
  leaf: { n: 3, sr, make: (r) => leaf(r) },
  tower: { n: 1, sr, make: () => tower() },
  bird: { n: 2, sr, make: (r, i) => bird(r, i) },
} as const satisfies Record<string, Recipe>;

/** Levels in dB, all in one place. Takes come equally loud. */
const MIX = { seal: 2, leaf: -8, chime: -5.5, tine: -8, drum: -7, clap: -11, lid: -12, tower: -6, bird: -17, flaps: -9, shutter: -6, button: -8, brass: -12, seat: -14 } as const;
/** What the tuned takes were made at. */
const CHIME = 293.66, TINE = 1174.66, BELL = 293.66;

/** What Night Shift does at the edge of the street. */
export type NightSound = 'hour' | 'cards' | 'pick' | 'wish' | 'lost' | 'dawn' | 'curtain' | 'lights' | 'paper' | 'certificate';
export const NIGHT_SOUNDS = ['hour', 'cards', 'pick', 'wish', 'lost', 'dawn', 'curtain', 'lights', 'paper', 'certificate'] as const satisfies readonly NightSound[];
export const ALBUM_SOUNDS = ['open', 'close', 'turn', 'light', 'hop', 'no', 'slide', 'stamp'] as const;

/** Things of paper that lie over the game: the stamp album, and what Night Shift hands out. */
export class PaperSounds extends EndSounds {
  /**
   * The stamp album. `stamp` is a new one landing on its slip: a real rubber stamp, and what a street band would play for it if it had one second. `n` = how many there
   * are now: each has a chord of its own. It is on the bus of the interface, so it can be heard while the street waits.
   */
  album({ what, n = 0, ...w }: { what: (typeof ALBUM_SOUNDS)[number]; n?: number } & Where): void {
    const { audio } = this, ui = { bus: 'ui', rank: 4, max: 4 } as const, at = { x: 960, ...w }, d = w.delay ?? 0;
    const ring = (degree: number, delay: number, gain = 0): void => void this.shot('chime', MIX.chime + gain, { ...at, delay: d + delay }, { ...ui, max: 9, rate: note(audio.tuning, degree) / CHIME, vary: 0.05 });
    switch (what) {
      case 'open':
        this.shot('leaf', MIX.leaf + 2, at, { ...ui, rate: 0.8 });
        this.shot('release', MIX.button, { ...at, delay: d + 0.05 }, { ...ui, rate: 0.8 });
        ring(0, 0.16, -4);
        ring(4, 0.24, -3);
        break;
      case 'close':
        this.shot('leaf', MIX.leaf, at, { ...ui, rate: 1.15 });
        this.shot('seal', MIX.seal - 13, { ...at, delay: d + 0.2 }, { ...ui, rate: 0.72, dull: 900 });
        break;
      case 'turn':
        this.shot('leaf', MIX.leaf + 1, at, { ...ui, vary: 1.2 });
        break;
      case 'light':
        this.shot('dab', -14, at, { ...ui, rank: 1, vary: 1.6 });
        break;
      case 'hop':
        this.shot('press', MIX.button - 2, at, { ...ui, rate: 1.25 });
        ring([4, 7, 5, 9][clamp(Math.floor(num(n)), 0, 1e6) % 4]!, 0.02);
        break;
      case 'no':
        this.shot('tongue', -9, at, { ...ui });
        this.shot('leaf', MIX.leaf - 8, { ...at, delay: d + 0.03 }, { ...ui, rate: 1.5 });
        break;
      case 'slide':
        this.shot('leaf', MIX.leaf - 3, at, { ...ui, rate: 1.35 });
        break;
      case 'stamp': {
        const root = [0, 2, 4, 1, 3][clamp(Math.floor(num(n)), 0, 1e6) % 5]!;
        audio.duck('music', -5, d + 0.7);
        this.shot('seal', MIX.seal, at, { ...ui, rank: 7 });
        // It takes a breath, and then everybody is pleased: three strings up, a fourth on top, two on the rim and one in the middle.
        for (const [k, up] of [0, 2, 4, 7].entries()) ring(root + up, 0.1 + 0.055 * k, k === 3 ? 2 : -1);
        for (const [k, up] of [7, 9, 11].entries()) this.shot('tine', MIX.tine - k, { ...at, delay: d + 0.34 + 0.07 * k }, { ...ui, max: 6, rate: note(audio.tuning, root + up) / TINE, vary: 0.05 });
        for (const t of [0.29, 0.38]) this.shot('tek', MIX.drum - 2, { ...at, delay: d + t }, { ...ui });
        this.shot('dum', MIX.drum + 2, { ...at, delay: d + 0.47 }, { ...ui });
        this.shot('lid', MIX.lid + 2, { ...at, delay: d + 0.47 }, { ...ui });
        for (const t of [0.5, 0.63, 0.74]) this.shot('clap', MIX.clap, { ...at, x: at.x + 160 * audio.rng.range(-1, 1), delay: d + t }, { ...ui, vary: 1.5 });
        break;
      }
      default:
    }
  }

  /**
   * Night Shift. `hour`: a tower clock strikes `n`, and at five there is a bird. `cards`: the three places that hang down at a junction, and `pick` is one of them. `wish`: one
   * of the three has come true, `lost`: not tonight. `dawn`. `curtain` and `lights`: the shutter between the story and the night, down and up. `paper`: the certificate comes, and
   * `certificate` is the seal on it; `n` 0..3 how many wishes came true.
   */
  night({ what, n = 1, ...w }: { what: NightSound; n?: number } & Where): void {
    const { audio } = this, ui = { bus: 'ui', rank: 5, max: 6 } as const, at = { x: 960, ...w }, d = w.delay ?? 0, many = Math.round(clamp(num(n), 0, 12));
    const strike = (times: number, gain = 0): void => {
      for (let k = 0; k < times; k++) this.shot('tower', MIX.tower + gain - 0.4 * k, { x: 1500, ...w, delay: d + 0.62 * k }, { bus: 'effects', rank: 5, max: 6, rate: note(audio.tuning, 0) / BELL / 2, vary: 0 });
    };
    const sings = (times: number, from: number): void => {
      for (let k = 0; k < times; k++) this.shot('bird', MIX.bird - 1.5 * (k % 3), { x: 300 + 560 * (k % 3), delay: d + from + 0.42 * k + 0.2 * audio.rng.next() }, { bus: 'effects', rank: 2, max: 4, i: k, vary: 1 });
    };
    switch (what) {
      case 'hour':
        strike(Math.max(1, many));
        if (many === 5) sings(1, 3.4);
        break;
      case 'dawn':
        strike(6, -1);
        sings(7, 0.5);
        break;
      case 'cards':
        for (let k = 0; k < 3; k++) this.shot('flaps', MIX.flaps, { x: 480 + 480 * k, delay: d + 0.11 * k }, { ...ui, i: k, rate: 1 + 0.08 * k });
        break;
      case 'pick':
        this.shot('press', MIX.button + 2, at, { ...ui });
        this.shot('seal', MIX.seal - 5, { ...at, delay: d + 0.03 }, { ...ui, rate: 1.15 });
        break;
      case 'wish':
        audio.duck('music', -4, d + 0.8);
        for (const [k, up] of [0, 2, 4, 7, 9, 11].entries()) this.shot('chime', MIX.chime - 1 + 0.5 * (k === 5 ? 3 : 0), { ...at, delay: d + 0.06 * k }, { ...ui, max: 9, rate: note(audio.tuning, up) / CHIME, vary: 0.05 });
        for (const [k, up] of [11, 14].entries()) this.shot('tine', MIX.tine, { ...at, delay: d + 0.42 + 0.09 * k }, { ...ui, rate: note(audio.tuning, up) / TINE, vary: 0.05 });
        break;
      case 'lost':
        for (const [k, up] of [4, 2, 1].entries()) this.shot('chime', MIX.chime - 3 - 2 * k, { ...at, delay: d + 0.19 * k }, { ...ui, rate: note(audio.tuning, up) / CHIME / 2, vary: 0.05 });
        break;
      case 'curtain':
      case 'lights':
        this.shot('gate', MIX.shutter - (what === 'lights' ? 3 : 0), at, { ...ui, i: what === 'lights' ? 1 : 0, rate: what === 'lights' ? 1.25 : 1.1 });
        break;
      case 'paper':
        this.shot('leaf', MIX.leaf + 3, at, { ...ui, rate: 0.7 });
        this.shot('paper', MIX.leaf, { ...at, delay: d + 0.12 }, { ...ui });
        break;
      case 'certificate':
        this.shot('seal', MIX.seal + 1, at, { ...ui, rate: 0.9, rank: 7 });
        for (let k = 0; k <= many; k++) for (const up of [0, 2, 4]) this.shot('chime', MIX.chime - 3, { ...at, delay: d + 0.14 + 0.16 * k + 0.02 * up }, { ...ui, max: 12, rate: note(audio.tuning, up + 2 * k) / CHIME, vary: 0.05 });
        break;
      default:
    }
  }
}
