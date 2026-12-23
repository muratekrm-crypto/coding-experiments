/**
 * What lies under all the single sounds of a street: the road beyond the houses, wind in the
 * mulberry tree and at the shutter, crickets on a warm evening. Nothing in it can be followed, and
 * all of it moves.
 */
import { Band, Drift, Hush, Patter } from './air-band.ts';
import { CHUNK, Modes, Rand, clamp, pole, sane, step } from './core.ts';
import { soften } from './hit.ts';

export interface BedParams {
  /** Traffic far away, 0 to 1. */
  road: number;
  /** 0 is still, 1 a storm. */
  wind: number;
  /** How many leaves the tree still has, 0 to 1, and how dry they are. */
  leaves: number;
  dry: number;
  crickets: number;
  /** How far the shutter is open. What is rolled up can't rattle, and a gap sings. */
  open: number;
  /** Above so many Hz nothing of road and tree arrives, and how much of them does. */
  bright: number;
  loud: number;
  /** The same for the shutter. */
  gap: number;
}

export const BED_OUTPUTS = ['road', 'tree', 'gap'] as const;

const SHEET = [[118, 0.03, 0.8], [203, 0.025, 1], [337, 0.02, 1], [541, 0.018, 0.9], [872, 0.016, 0.7], [1390, 0.016, 0.5], [2260, 0.018, 0.35]] as const;
const CRICKETS = [4350, 4820, 4610] as const;

export class Bed {
  readonly outputs = BED_OUTPUTS;
  readonly #rate: number;
  readonly #chance = new Rand(0x5a3d);
  readonly #to: BedParams = { road: 0, wind: 0, leaves: 1, dry: 0.3, crickets: 0, open: 1, bright: 8000, loud: 1, gap: 1 };
  readonly #is: BedParams = { ...this.#to };
  readonly #bands: readonly Band[];
  readonly #g = new Float64Array(12);
  readonly #patter: Patter;
  readonly #hush: Hush;
  readonly #sheet: Modes;
  readonly #swell = new Drift(0x11);
  readonly #lorry = new Drift(0x12);
  readonly #gust = new Drift(0x13);
  readonly #flaw = new Drift(0x14);
  readonly #eddy = new Drift(0x15);
  readonly #sing = new Drift(0x16);
  readonly #noise = new Float64Array(CHUNK);
  readonly #puffs = new Float64Array(CHUNK);
  readonly #far = new Float64Array(CHUNK);
  readonly #tree = new Float64Array(CHUNK);
  readonly #dull = new Float64Array(CHUNK);
  readonly #near = new Float64Array(CHUNK);
  readonly #knocks = new Float64Array(CHUNK * 3);
  /** Of each cricket: its tone, and where it is in its song. */
  readonly #tone = new Float64Array(3);
  readonly #song = Float64Array.of(0.1, 0.5, 0.8);
  readonly #pulse = new Float64Array(3);

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    this.#bands = Array.from({ length: 12 }, () => new Band(sampleRate));
    this.#hush = new Hush(sampleRate, 0x5a3e, 500);
    this.#patter = new Patter(sampleRate, 0x77);
    this.#sheet = new Modes(sampleRate, SHEET.length);
    SHEET.forEach(([hz, loss, gain], k) => this.#sheet.tune(k, hz, loss, gain));
  }

  set(p: Partial<BedParams>): void {
    const to = this.#to;
    for (const key of ['road', 'wind', 'leaves', 'dry', 'crickets', 'open'] as const) to[key] = sane(p[key], 0, 1, to[key]);
    to.bright = sane(p.bright, 60, 18000, to.bright);
    to.loud = sane(p.loud, 0, 4, to.loud);
    to.gap = sane(p.gap, 0, 4, to.gap);
  }

  render(out: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) this.#chunk(out, at, Math.min(CHUNK, n - at));
  }

  #chunk(out: readonly Float32Array[], at: number, n: number): void {
    const seconds = n / this.#rate;
    const is = this.#is;
    const to = this.#to;
    const slow = pole(0.5, 1 / seconds);
    const quick = pole(0.06, 1 / seconds);
    for (const key of ['road', 'wind', 'leaves', 'dry', 'crickets'] as const) is[key] += slow * (to[key] - is[key]);
    for (const key of ['open', 'bright', 'loud', 'gap'] as const) is[key] += quick * (to[key] - is[key]);

    const noise = this.#noise;
    this.#hush.fill(noise, n);
    const far = this.#far;
    const tree = this.#tree;
    const near = this.#near;
    far.fill(0, 0, n);
    tree.fill(0, 0, n);
    near.fill(0, 0, n);

    // Cars nobody sees come in waves, and now and then something heavy is among them.
    const wave = Math.max(0.12, 1 + 0.55 * this.#swell.next(seconds, 5));
    const lorry = Math.max(0, this.#lorry.next(seconds, 7) - 0.25);
    const road = 0.052 * is.road;
    this.#band(0, noise, far, n, 84 + 26 * lorry, 1.1, road * (0.9 + 1.6 * lorry));
    this.#band(1, noise, far, n, 310, 1.4, 0.55 * road * wave);
    this.#band(2, noise, far, n, 820 + 130 * wave, 1.1, 0.32 * road * wave ** 1.5);

    // Wind comes in gusts, and gusts have a grain of their own.
    const gust = is.wind * clamp(0.55 + 0.75 * this.#gust.next(seconds, 2.6) + 0.25 * this.#flaw.next(seconds, 0.5), 0.05, 1.6);
    const eddy = Math.max(0.2, 1 + 0.4 * this.#eddy.next(seconds, 0.12));
    this.#band(3, noise, tree, n, 240 + 260 * gust, 1.2, 0.02 * gust ** 1.6 * eddy);
    const rustle = is.leaves * step(0.08, 1, gust);
    this.#patter.run(this.#puffs, n, 60 + 1400 * rustle, 5 - 2.5 * is.dry);
    this.#band(4, this.#puffs, tree, n, 3300 + 2300 * is.dry, 1.3, 0.03 * rustle);
    this.#band(5, noise, tree, n, 1900 + 900 * gust, 1.4, 0.011 * rustle * eddy);

    // At the shutter it pushes, finds the gaps, and shakes what hangs loose.
    const shut = 1 - is.open;
    this.#band(6, noise, near, n, 95 + 60 * gust, 1, 0.035 * gust ** 1.8 * eddy * (0.5 + 0.5 * shut));
    const slit = step(0, 0.12, shut) * (0.35 + 0.65 * step(0.6, 1, shut));
    const whistle = 0.055 * slit * step(0.28, 1.1, gust) ** 2;
    const pitch = (390 + 420 * gust) * (1 + 0.05 * this.#sing.next(seconds, 0.35));
    this.#band(7, noise, near, n, pitch, 0.045, whistle * 2.2);
    this.#band(8, noise, near, n, pitch * 1.52, 0.05, whistle * 0.9 * step(0.6, 1.3, gust));
    this.#rattle(n, shut * step(0.35, 1.2, gust) * eddy, seconds);
    this.#sheet.run(this.#knocks, near, n);
    this.#knocks.copyWithin(0, n);
    this.#knocks.fill(0, this.#knocks.length - n);

    if (is.crickets > 0.002) this.#chirp(n, seconds, 0.0016 * is.crickets);

    const dull = this.#dull;
    dull.fill(0, 0, n);
    this.#band(9, far, dull, n, is.bright, 1.3, is.loud, 'low');
    const a = out[0]!;
    for (let i = 0; i < n; i++) a[at + i] = a[at + i]! + dull[i]!;
    dull.fill(0, 0, n);
    this.#band(10, tree, dull, n, is.bright, 1.3, is.loud, 'low');
    const b = out[1]!;
    for (let i = 0; i < n; i++) b[at + i] = b[at + i]! + dull[i]!;
    const c = out[2]!;
    for (let i = 0; i < n; i++) c[at + i] = c[at + i]! + soften(near[i]! * is.gap);
  }

  #band(k: number, from: Float64Array, to: Float64Array, n: number, hz: number, width: number, gain: number, pass: 'band' | 'low' = 'band'): void {
    this.#bands[k]!.run(from, to, n, hz, width, this.#g[k]!, gain, pass);
    this.#g[k] = gain;
  }

  /** Slats knock in their guides, in little runs. */
  #rattle(n: number, how: number, seconds: number): void {
    if (this.#chance.unit() > how * 9 * seconds) return;
    const knocks = this.#knocks;
    const width = Math.round(this.#rate * 0.0009);
    const from = Math.floor(this.#chance.unit() * n);
    const height = 0.05 * how * (0.3 + 0.7 * this.#chance.unit());
    for (let i = 0; i < width; i++) knocks[from + i] = knocks[from + i]! + height * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / width));
  }

  /** Three of them, each with its own idea of time. */
  #chirp(n: number, seconds: number, loud: number): void {
    const tree = this.#tree;
    for (let k = 0; k < 3; k++) {
      this.#song[k] = this.#song[k]! + seconds * (1.05 + 0.13 * k);
      if (this.#song[k]! >= 1) this.#song[k] = -0.35 * this.#chance.unit() ** 3;
      const at = this.#song[k]!;
      // Four strokes of the wing, then a rest.
      const wing = at > 0 && at < 0.24 ? Math.max(0, Math.sin((at / 0.06) * Math.PI)) ** 2 : 0;
      const from = this.#pulse[k]!;
      this.#pulse[k] = wing;
      if (from === 0 && wing === 0) continue;
      const turn = (2 * Math.PI * CRICKETS[k]!) / this.#rate;
      let tone = this.#tone[k]!;
      for (let i = 0; i < n; i++) {
        tone += turn;
        tree[i] = tree[i]! + Math.sin(tone) * (from + ((wing - from) * i) / n) * loud * (1 - 0.25 * k);
      }
      this.#tone[k] = tone % (2 * Math.PI);
    }
  }
}
