/**
 * A rolling shutter on its chain: thirty-nine slats that bend one by one around the drum, links
 * that fall over a sprocket, guides worn wide, and springs that carry what would be too heavy for
 * a person. It is told where it hangs, and everything else follows from how it gets there.
 */
import { Band, Patter } from './air-band.ts';
import { CHUNK, Modes, Rand, clamp, pole, sane } from './core.ts';
import { soften } from './hit.ts';

export interface ShutterParams {
  /** How far it is open: 0 stands on the ground, 1 is rolled up. Tell it every frame while it moves. */
  open: number;
  /** 0 is well greased, 1 has seen its best years. */
  worn: number;
}

export const SHUTTER_OUTPUTS = ['shutter'] as const;

/** Metres it travels. */
const HIGH = 3;
const SLAT = 0.077;
/** Metres of curtain for every link: the chain runs six times as fast as the sheet it lifts. */
const LINK = 0.0062;
const TICK = 1 / 3;
/** Room for pushes that are still to come. */
const AHEAD = CHUNK * 10;

/** Corrugated sheet, wide and loosely hung. */
const CURTAIN = [
  [127, 0.05, 0.6], [217, 0.045, 0.8], [349, 0.04, 1], [523, 0.036, 1], [771, 0.033, 1], [1110, 0.03, 1], [1610, 0.03, 0.95], [2310, 0.03, 0.8],
  [3280, 0.032, 0.65], [4700, 0.036, 0.45],
] as const;
/** No two slats are bent alike, so there are three such rows, and each slat rings in one of them. */
const BENT = [0.83, 1, 1.19] as const;
/** A tin barrel with a shaft through it. */
const DRUM = [[54, 0.16, 1], [91, 0.13, 1], [146, 0.11, 0.8], [228, 0.1, 0.6], [391, 0.09, 0.4]] as const;
const CHAIN = [[2350, 0.05, 0.8], [3420, 0.045, 1], [4980, 0.045, 0.9], [6900, 0.05, 0.7], [8800, 0.06, 0.5]] as const;

export class Shutter {
  readonly outputs = SHUTTER_OUTPUTS;
  readonly #rate: number;
  readonly #chance = new Rand(0x7e15);
  readonly #curtains: readonly Modes[];
  readonly #drum: Modes;
  readonly #chain: Modes;
  readonly #clatter: Patter;
  readonly #tin: Band;
  readonly #guides: Band;
  readonly #puffs = new Float64Array(CHUNK);
  /** Of clatter and guides, at the end of the last chunk. */
  readonly #g = new Float64Array(2);
  /** What pushes on each of them. */
  readonly #sheets = BENT.map(() => new Float64Array(AHEAD));
  readonly #barrel = new Float64Array(AHEAD);
  readonly #links = new Float64Array(AHEAD);
  readonly #wet = new Float64Array(CHUNK);

  #to = NaN;
  #worn = 0.6;
  /** Metres, and metres per second, as the curtain really hangs. */
  #at = 0;
  #pace = 0;
  #before = 0;
  #groan = 0;
  #quiet = 1;

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    const bank = (list: readonly (readonly [number, number, number])[], bent = 1): Modes => {
      const modes = new Modes(sampleRate, list.length);
      list.forEach(([hz, loss, gain], k) => modes.tune(k, hz * bent * (1 + 0.03 * this.#chance.white()), loss, gain));
      return modes;
    };
    this.#curtains = BENT.map((bent) => bank(CURTAIN, bent));
    this.#clatter = new Patter(sampleRate, 0x7e16);
    this.#tin = new Band(sampleRate);
    this.#guides = new Band(sampleRate);
    this.#drum = bank(DRUM);
    this.#chain = bank(CHAIN);
  }

  set({ open, worn }: Partial<ShutterParams>): void {
    this.#worn = sane(worn, 0, 1, this.#worn);
    if (open === undefined) return;
    const to = sane(open, 0, 1, 0) * HIGH;
    // Where it hangs when it is first seen isn't a movement, and no shutter jumps half a metre.
    if (Number.isNaN(this.#to) || Math.abs(to - this.#to) > 0.5) this.#at = to;
    this.#to = to;
  }

  render(out: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) this.#chunk(out[0]!, at, Math.min(CHUNK, n - at));
  }

  #chunk(out: Float32Array, at: number, n: number): void {
    if (Number.isNaN(this.#to)) return;
    const way = this.#to - this.#at;
    if (Math.abs(way) < 1e-5 && Math.abs(this.#pace) < 1e-4 && this.#quiet > 0.05) return;
    const seconds = n / this.#rate;
    const perSecond = this.#rate / n;
    // It hangs on a chain with some play, so it follows the hand with a little delay and a jerk.
    this.#pace += (clamp(way / 0.05, -4, 4) - this.#pace) * pole(0.03, perSecond);
    const from = this.#at;
    this.#at = clamp(from + this.#pace * seconds, 0, HIGH);
    const speed = Math.abs(this.#at - from) / seconds;

    const rand = this.#chance;
    const worn = 0.55 + 0.75 * this.#worn;
    const hung = 1 - this.#at / HIGH;
    this.#cross(from, this.#at, SLAT, n, (i, which) => {
      // Every slat has its own dent, and it is the same one on the way down.
      const own = 0.45 + 0.55 * Math.abs(Math.sin(which * 12.9898 + 4.1));
      const hit = own * (0.35 + 0.65 * Math.min(1, speed / 0.6)) * worn;
      const sheet = this.#sheets[which % 3]!;
      push(sheet, i, this.#rate * 0.0007, 0.5 * hit);
      push(this.#barrel, i, this.#rate * 0.0034, 0.75 * hit * (0.6 + 0.4 * hung));
      push(sheet, i + this.#rate * (0.004 + 0.005 * rand.unit()), this.#rate * 0.0005, 0.3 * hit * rand.unit());
    });
    this.#cross(from, this.#at, LINK, n, (i, which) => {
      const hit = (which % 2 ? 1 : 0.7) * (0.55 + 0.45 * rand.unit()) * (0.3 + 0.7 * Math.min(1, speed / 0.5));
      push(this.#links, i, this.#rate * 0.00016, 0.34 * hit);
      push(this.#barrel, i, this.#rate * 0.0012, 0.045 * hit);
    });
    // What hangs loose shakes in its guides: more the more of it hangs, and most when it jerks.
    const jerk = Math.abs(this.#pace - this.#before) / seconds;
    this.#before = this.#pace;
    const loose = (0.4 + 0.6 * hung) * worn * Math.min(1.5, speed * 1.1 + jerk * 0.05);
    const shakes = loose * 95 * seconds;
    for (let k = shakes; k > 0 && (k >= 1 || rand.unit() < k); k--) {
      push(this.#sheets[Math.floor(rand.unit() * 3) % 3]!, rand.unit() * n, this.#rate * (0.0003 + 0.0007 * rand.unit()), 0.36 * loose * rand.unit() ** 2);
    }
    // The springs groan, turn by turn.
    this.#groan += speed * (34 + 9 * Math.sin(this.#at * 9)) * seconds;
    if (this.#groan > 1) {
      this.#groan = 0;
      push(this.#barrel, 0, this.#rate * 0.0022, 0.2 * worn * Math.min(1, speed * 2));
    }

    const wet = this.#wet;
    wet.fill(0, 0, n);
    // Far more edges touch than anybody could count: most of the noise is just that.
    const moving = Math.min(1.3, speed * 1.5);
    this.#clatter.run(this.#puffs, n, 40 + 520 * moving, 2.6);
    this.#band(0, this.#tin, n, 1500 + 900 * moving, 1.7, 0.034 * worn * moving * (0.55 + 0.45 * hung));
    this.#band(1, this.#guides, n, 5200, 0.9, 0.012 * worn * moving);
    this.#curtains.forEach((curtain, k) => curtain.run(this.#sheets[k]!, wet, n));
    this.#drum.run(this.#barrel, wet, n);
    this.#chain.run(this.#links, wet, n);
    let high = 0;
    for (let i = 0; i < n; i++) {
      const y = wet[i]! * 1.6;
      high = Math.max(high, Math.abs(y));
      out[at + i] = out[at + i]! + soften(y);
    }
    this.#quiet = high < 2e-5 ? this.#quiet + seconds : 0;
    for (const sheet of this.#sheets) onward(sheet, n);
    onward(this.#barrel, n);
    onward(this.#links, n);
  }

  #band(k: number, band: Band, n: number, hz: number, width: number, gain: number): void {
    band.run(this.#puffs, this.#wet, n, hz, width, this.#g[k]!, gain);
    this.#g[k] = gain;
  }

  /** Calls for every mark that was passed on the way from `a` to `b`, with the sample at which it was. */
  #cross(a: number, b: number, apart: number, n: number, passed: (sample: number, which: number) => void): void {
    if (a === b) return;
    const first = Math.floor(Math.min(a, b) / apart) + 1;
    const last = Math.floor(Math.max(a, b) / apart);
    for (let k = first; k <= last; k++) passed(clamp(((k * apart - a) / (b - a)) * n, 0, n - 1), k);
  }
}

/** What was to come in `n` samples comes now. */
function onward(list: Float64Array, n: number): void {
  list.copyWithin(0, n);
  list.fill(0, list.length - n);
}

/** Adds one short push, quicker to come than to go. */
function push(into: Float64Array, at: number, width: number, height: number): void {
  const w = Math.max(3, width);
  const from = Math.ceil(at);
  const end = Math.min(into.length, at + w);
  for (let i = from; i < end; i++) {
    const t = (i - at) / w;
    const half = t < TICK ? (0.5 * t) / TICK : 0.5 + (0.5 * (t - TICK)) / (1 - TICK);
    into[i] = into[i]! + height * (0.5 - 0.5 * Math.cos(2 * Math.PI * half));
  }
}
