/** Runs one of the machines in `air-machines.ts` from being switched on until it stands still. */
import { Band, Drift, Hush } from './air-band.ts';
import { MACHINES, works } from './air-machines.ts';
import type { MachineId, MachineRecipe } from './air-machines.ts';
import { CHUNK, Modes, Rand, clamp, lowpass, pole, sane } from './core.ts';
import { soften } from './hit.ts';

export interface MotorParams {
  kind: MachineId;
  on: boolean;
  /** 0 to 1; what they mean is written beside each machine. */
  speed: number;
  load: number;
}

export const MOTOR_OUTPUTS = ['motor'] as const;

const MOST_TONES = 10;
const HUMS = 7;
const LOUDNESS: Readonly<Record<MachineId, number>> = { compressor: 0.075, lathe: 0.05, moped: 0.075, car: 0.05, minibus: 0.11, impact: 0.06, tube: 0.012 };

export class Motor {
  readonly outputs = MOTOR_OUTPUTS;
  readonly #rate: number;
  readonly #chance = new Rand(0x2f3b);
  readonly #w = works();
  readonly #modes: Modes;
  readonly #hush: Hush;
  readonly #gasp: Band;
  readonly #rub: Band;
  readonly #sigh: Band;
  readonly #sighLow: Band;
  readonly #drift = new Drift(0x41);
  readonly #breath = new Drift(0x42);
  readonly #noise = new Float64Array(CHUNK);
  readonly #puffs = new Float64Array(CHUNK);
  readonly #input = new Float64Array(CHUNK);
  readonly #wet = new Float64Array(CHUNK);
  /** Gains at the end of the last chunk: strokes, gasp, hum, whine, rub, sigh, low sigh. */
  readonly #g = new Float64Array(7);
  readonly #hums = new Float64Array(HUMS);

  #kind: MachineId = 'compressor';
  #wanted: MachineId = 'compressor';
  readonly #to = { on: false, speed: 0.5, load: 0 };
  #turn = 0;
  #speed = 0.5;
  #load = 0;
  #tuned = false;
  /** Of the beat, the hum, the whine and the round, in turns. */
  readonly #phase = new Float64Array(4);
  #next = 1;
  #stroke = 0;
  /** Of the stroke that pushes now: seconds since it began, and how strong it is. */
  #since = 1;
  #strong = 0;
  #puff = 0;
  #smooth = 0;
  /** What is left of the air that is let off, 1 at first. */
  #letOff = 0;
  #quiet = 1;

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    this.#modes = new Modes(sampleRate, MOST_TONES);
    this.#hush = new Hush(sampleRate, 0x2f3c, 4500);
    this.#gasp = new Band(sampleRate);
    this.#rub = new Band(sampleRate);
    this.#sigh = new Band(sampleRate);
    this.#sighLow = new Band(sampleRate);
  }

  set(p: Partial<MotorParams>): void {
    if (p.kind !== undefined && p.kind in MACHINES) this.#wanted = p.kind;
    const to = this.#to;
    to.speed = sane(p.speed, 0, 1, to.speed);
    to.load = sane(p.load, 0, 1, to.load);
    if (p.on === undefined) return;
    const recipe: MachineRecipe = MACHINES[this.#kind];
    if (to.on && !p.on && recipe.sigh && this.#turn > 0.3) this.#letOff = 1;
    to.on = p.on;
  }

  render(out: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) this.#chunk(out[0]!, at, Math.min(CHUNK, n - at));
  }

  #chunk(out: Float32Array, at: number, n: number): void {
    const to = this.#to;
    if (!to.on && this.#turn < 1e-3 && this.#letOff === 0 && this.#quiet > 0.05) return;
    const seconds = n / this.#rate;
    const perSecond = this.#rate / n;
    const other = this.#wanted !== this.#kind;
    if (other || !this.#tuned) {
      if (this.#turn < 0.01 && this.#letOff === 0) {
        this.#kind = this.#wanted;
        this.#speed = to.speed;
        this.#load = to.load;
        const { tones }: MachineRecipe = MACHINES[this.#kind];
        for (let k = 0; k < MOST_TONES; k++) this.#modes.tune(k, tones[k]?.[0] ?? 100, tones[k]?.[1] ?? 1, tones[k]?.[2] ?? 0);
        this.#tuned = true;
      }
    }
    const recipe: MachineRecipe = MACHINES[this.#kind];
    const runs = to.on && this.#wanted === this.#kind;
    this.#turn += ((runs ? 1 : 0) - this.#turn) * pole(runs ? recipe.up : recipe.down, perSecond);
    if (!runs && this.#turn < 1e-3) this.#turn = 0;
    this.#speed += (to.speed - this.#speed) * pole(0.12, perSecond);
    this.#load += (to.load - this.#load) * pole(0.08, perSecond);
    const w = this.#w;
    recipe.set(w, this.#turn, this.#speed, this.#load);
    const loud = LOUDNESS[this.#kind];
    // Nothing that turns keeps perfect time.
    const pace = 1 + 0.012 * this.#drift.next(seconds, 0.6);

    const wet = this.#wet;
    const input = this.#input;
    const noise = this.#noise;
    const puffs = this.#puffs;
    wet.fill(0, 0, n);
    this.#strokes(n, pace, loud);
    this.#modes.run(input, wet, n);
    this.#hush.fill(noise, n);
    for (let i = 0; i < n; i++) puffs[i] = puffs[i]! * noise[i]!;
    this.#band(1, this.#gasp, puffs, n, w.gaspHz, w.gaspWidth, w.gasp * loud);
    this.#sing(n, pace, loud);

    this.#phase[3] = (this.#phase[3]! + (w.round * pace * n) / this.#rate) % 1;
    const round = w.round > 60 ? 1 : 1 - w.roundDepth * (0.5 + 0.5 * Math.sin(2 * Math.PI * this.#phase[3]!));
    const breath = 1 + 0.2 * this.#breath.next(seconds, 0.14);
    this.#band(4, this.#rub, noise, n, w.rubHz, w.rubWidth, w.rub * loud * round * breath);

    if (this.#letOff > 0) {
      // First a slap of air, then it thins out and falls.
      const left = this.#letOff;
      this.#letOff = left < 0.003 ? 0 : left * Math.exp(-seconds / (recipe.sigh! * 0.42));
      this.#band(5, this.#sigh, noise, n, 1500 + 4300 * left ** 0.5, 1.4, 1.5 * loud * left ** 0.7 * breath);
      this.#band(6, this.#sighLow, noise, n, 420 + 500 * left, 1.2, 0.9 * loud * left ** 1.4 * breath);
    }
    let high = 0;
    for (let i = 0; i < n; i++) {
      const y = wet[i]!;
      high = Math.max(high, Math.abs(y));
      out[at + i] = out[at + i]! + soften(y);
    }
    this.#quiet = high < 2e-5 ? this.#quiet + seconds : 0;
  }

  #band(k: number, band: Band, from: Float64Array, n: number, hz: number, width: number, gain: number): void {
    band.run(from, this.#wet, n, hz, width, this.#g[k]!, gain);
    this.#g[k] = gain;
  }

  /** Pushes on the housing, and the puff of air that goes with each. */
  #strokes(n: number, pace: number, loud: number): void {
    const w = this.#w;
    const input = this.#input;
    const puffs = this.#puffs;
    const { pattern }: MachineRecipe = MACHINES[this.#kind];
    const step = (w.beat * pace) / this.#rate;
    const tick = 1 / this.#rate;
    const push = w.push / 1000;
    const keep = Math.exp(-1000 / (w.gaspMillis * this.#rate));
    const soft = lowpass(2500, this.#rate);
    const from = this.#g[0]!;
    // The shorter a push, the less it moves; this keeps the loudness about the same.
    const aim = w.strokes * loud * 7;
    const slope = (aim - from) / n;
    for (let i = 0; i < n; i++) {
      this.#phase[0]! += step;
      if (this.#phase[0]! >= this.#next && step > 0) {
        this.#phase[0] = 0;
        this.#next = 1 + w.uneven * this.#chance.bell();
        this.#strong = (pattern ? pattern[this.#stroke++ % pattern.length]! : 1) * (1 + 1.5 * w.uneven * this.#chance.white());
        this.#since = 0;
        this.#puff += this.#strong;
      }
      let x = 0;
      if (this.#since < push) {
        x = this.#strong * (0.5 - 0.5 * Math.cos((2 * Math.PI * this.#since) / push));
        this.#since += tick;
      }
      input[i] = x * (from + slope * i);
      this.#puff *= keep;
      this.#smooth += soft * (this.#puff - this.#smooth);
      puffs[i] = this.#smooth;
    }
    this.#g[0] = aim;
  }

  /** The hum with its multiples, and the whine. */
  #sing(n: number, pace: number, loud: number): void {
    const w = this.#w;
    const wet = this.#wet;
    const humFrom = this.#g[2]!;
    const humTo = w.hum * loud;
    const whineFrom = this.#g[3]!;
    const whineTo = w.whine * loud;
    if (humFrom > 0 || humTo > 0) {
      const hums = this.#hums;
      for (let k = 0; k < HUMS; k++) hums[k] = (k % 2 === 0 ? 1 : 0.55) * w.edge ** k;
      const turn = (2 * Math.PI * w.humHz) / this.#rate;
      // One pointer that is turned by the same bit every sample: far cheaper than asking for its sine.
      const [ts, tc] = [Math.sin(turn), Math.cos(turn)];
      let s = Math.sin(this.#phase[1]!);
      let c0 = Math.cos(this.#phase[1]!);
      for (let i = 0; i < n; i++) {
        const next = s * tc + c0 * ts;
        c0 = c0 * tc - s * ts;
        s = next;
        // Multiples of one angle, each from the two before it.
        const twice = 2 * c0;
        let a = 0;
        let b = s;
        let y = 0;
        for (let k = 0; k < HUMS; k++) {
          y += hums[k]! * b;
          const c = twice * b - a;
          a = b;
          b = c;
        }
        wet[i] = wet[i]! + y * (humFrom + ((humTo - humFrom) * i) / n);
      }
      this.#phase[1] = (this.#phase[1]! + turn * n) % (2 * Math.PI);
    }
    if (whineFrom > 0 || whineTo > 0) {
      const turn = (2 * Math.PI * clamp(w.whineHz, 1, 9000) * pace) / this.#rate;
      const [ts, tc] = [Math.sin(turn), Math.cos(turn)];
      let s = Math.sin(this.#phase[2]!);
      let c = Math.cos(this.#phase[2]!);
      for (let i = 0; i < n; i++) {
        const next = s * tc + c * ts;
        c = c * tc - s * ts;
        s = next;
        // A tone and some of its octave.
        wet[i] = wet[i]! + s * (0.91 + 0.48 * c) * (whineFrom + ((whineTo - whineFrom) * i) / n);
      }
      this.#phase[2] = (this.#phase[2]! + turn * n) % (2 * Math.PI);
    }
    this.#g[2] = humTo;
    this.#g[3] = whineTo;
  }
}
