/**
 * Rubbed things: streams of tiny slips that shake what they happen on. One voice is one contact,
 * and lives from being told, frame by frame, how fast the hand moves and how hard it pulls.
 *
 * When nobody tells it any more it stops by itself, so nothing creaks on because a job was left.
 */
import { CHUNK, Modes, Rand, clamp, lowpass, pole, sane } from './core.ts';
import { Remains, soften } from './hit.ts';
import { RUBS, friction } from './rub-recipes.ts';
import type { Recipe, RubId } from './rub-recipes.ts';

export interface RubParams {
  kind: RubId;
  /** 0 to 1, 1 is a fast hand. Leave it out (or NaN) for `thread`: it then creaks while the load changes. */
  speed: number;
  /** 0 to 1.4. For a thread the torque, 1 is as tight as it should be. */
  load: number;
  /** Across the flats in millimetres, for `thread` and `spin`. */
  size: number;
  /** A bolt that spins by itself: so many turns in so many seconds. A new `id` starts it. */
  spin: { id: number; turns: number; seconds: number };
}

export const RUB_OUTPUTS = ['rub'] as const;

/** Seconds after the last word from outside until the hand counts as gone. */
const PATIENCE = 0.12;
const MOST_TONES = 12;
/** Room for slips that are still under way. A power of two. */
const AHEAD = 1024;
/** Torque per second that counts as a full pull. */
const PULL = 0.9;
/** How much each of them has to be turned up to sit at the same level. */
const LOUDNESS: Readonly<Record<RubId, number>> = {
  thread: 0.5, spin: 0.9, 'rag-paint': 0.055, 'rag-grease': 0.15, 'rag-glass': 0.23, 'rag-iron': 0.13, scrape: 0.7, belt: 0.45, tape: 0.2,
  cardboard: 0.2, hose: 0.5, drawer: 0.4, chalk: 0.3, paper: 0.2, wood: 0.5, hinge: 0.4,
};

export class Rub {
  readonly outputs = RUB_OUTPUTS;
  readonly #rate: number;
  readonly #chance = new Rand(0x2b1d);
  readonly #f = friction();
  readonly #modes: Modes;
  readonly #ahead = new Float64Array(AHEAD);
  readonly #input = new Float64Array(CHUNK);
  readonly #wet = new Float64Array(CHUNK);

  #kind: RubId = 'thread';
  #wanted: RubId = 'thread';
  #stretch = 0;

  readonly #to = { speed: 0, load: 0, size: 13 };
  /** Seconds since somebody last said something. */
  #silent = Infinity;
  #spinId = 0;
  #turns = 0;
  #seconds = 0;

  /** Glide: load in two steps, speed, how open the voice is, level. */
  #soft = 0;
  #load = 0;
  #speed = 0;
  #open = 0;
  #level = 0;

  #at = 0;
  #phase = 0;
  #next = 1;
  #slips = 0;
  #sway = 0;
  #swell = 0;
  #dust = 0;
  /** Seconds since anything was heard of it. */
  #quiet = 1;
  /** The last two samples, for what is left when something else begins. */
  readonly #last = new Float64Array(2);
  readonly #rest: Remains;
  /** Set when a movement begins: its first slip comes at once. */
  #start = false;

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    this.#rest = new Remains(sampleRate);
    this.#modes = new Modes(sampleRate, MOST_TONES);
  }

  set(p: Partial<RubParams>): void {
    if (p.kind !== undefined && p.kind in RUBS) this.#wanted = p.kind;
    const to = this.#to;
    const load = sane(p.load, 0, 1.6, to.load);
    // Only a thread has something to say when no speed is given.
    if (p.speed !== undefined || p.kind !== undefined) to.speed = sane(p.speed, 0, 1.5, this.#wanted === 'thread' ? NaN : 0);
    to.size = sane(p.size, 4, 60, to.size);
    const moves = Number.isNaN(to.speed) ? load > to.load : to.speed > 0;
    if (this.#silent > PATIENCE) {
      // Not a pull from where the last bolt was left, but a new hand on a new one.
      this.#soft = load;
      this.#load = load;
    }
    if (moves && this.#open < 0.01) this.#start = true;
    to.load = load;
    this.#silent = 0;
    if (p.spin && p.spin.id > this.#spinId) {
      this.#spinId = p.spin.id;
      this.#turns = sane(p.spin.turns, 0.2, 60, 5);
      this.#seconds = sane(p.spin.seconds, 0.05, 10, 0.5);
      this.#swell = 0;
      this.#slips = 0;
      this.#start = true;
    }
  }

  render(out: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) this.#chunk(out[0]!, at, Math.min(CHUNK, n - at));
  }

  #chunk(out: Float32Array, at: number, n: number): void {
    const seconds = n / this.#rate;
    const perSecond = this.#rate / n;
    this.#silent += seconds;
    const spinning = this.#wanted === 'spin';
    // Over when the hand has stopped and the iron too.
    if (this.#open < 1e-4 && !this.#start && this.#quiet > 0.02) return;

    // Another kind of contact only once the last one is over.
    if (this.#wanted !== this.#kind || this.#stretch === 0) {
      if (this.#open < 0.02 || this.#start) {
        this.#hush();
        this.#kind = this.#wanted;
      }
    }
    const recipe: Recipe = RUBS[this.#kind];

    const to = this.#to;
    const before = this.#load;
    this.#soft += (to.load - this.#soft) * pole(0.018, perSecond);
    this.#load += (this.#soft - this.#load) * pole(0.018, perSecond);
    let speed = to.speed;
    if (spinning) {
      // It loses more than half of its speed on the way.
      const done = clamp(this.#swell / this.#seconds, 0, 1);
      speed = done >= 1 ? 0 : (this.#turns / this.#seconds / 0.725) * (1 - 0.55 * done);
      this.#swell += seconds;
    } else if (Number.isNaN(speed)) {
      // A thread that is let go creaks too, but much less than one that is forced.
      const change = (this.#load - before) / seconds;
      speed = clamp((change > 0 ? change : change * -0.12) / PULL, 0, 1);
    }
    const present = spinning ? speed > 0 : this.#silent < PATIENCE && this.#kind === this.#wanted;
    if (this.#start) {
      this.#speed = Math.max(this.#speed, spinning ? speed : Math.max(0.3, Number.isNaN(to.speed) ? 0 : to.speed));
      this.#open = 1;
      this.#phase = 1;
      this.#next = 0;
      this.#start = false;
    }
    this.#speed += (speed - this.#speed) * pole(speed > this.#speed ? 0.012 : 0.035, perSecond);
    const f = this.#f;
    recipe.set(f, Math.max(0, this.#speed), this.#load, to.size);
    const moving = present && this.#speed > 0.004;
    this.#open += ((moving ? 1 : 0) - this.#open) * pole(moving ? 0.004 : 0.022, perSecond);

    if (Math.abs(f.stretch / this.#stretch - 1) > 0.003) this.#tune(recipe, f.stretch);
    this.#excite(recipe, n);

    // The hand moves the level of what rubs. What has been rubbed rings on by itself.
    const input = this.#input;
    const aim = f.level * this.#open * LOUDNESS[this.#kind];
    // The very first slip shall not have to wait for a fade.
    if (this.#level === 0) this.#level = aim;
    const glide = pole(0.004, this.#rate);
    for (let i = 0; i < n; i++) {
      this.#level += (aim - this.#level) * glide;
      input[i] = input[i]! * this.#level;
    }
    const wet = this.#wet;
    wet.fill(0);
    this.#modes.run(input, wet, n);
    let high = 0;
    for (let i = 0; i < n; i++) {
      const y = wet[i]! + this.#rest.next();
      high = Math.max(high, Math.abs(y));
      out[at + i] = out[at + i]! + soften(y);
    }
    this.#last[1] = n > 1 ? wet[n - 2]! : this.#last[0]!;
    this.#last[0] = wet[n - 1]!;
    this.#quiet = high < 2e-5 ? this.#quiet + seconds : 0;
  }

  /** Forgets everything. If something else begins in the middle of a sound, what's left of it glides away. */
  #hush(): void {
    this.#rest.add(this.#last[0]!, this.#last[1]!);
    this.#last.fill(0);
    this.#modes.clear();
    this.#ahead.fill(0);
    this.#level = 0;
    this.#dust = 0;
    this.#stretch = 0;
  }

  #tune({ tones }: Recipe, stretch: number): void {
    this.#stretch = stretch;
    for (let k = 0; k < MOST_TONES; k++) {
      const tone = tones[k];
      if (tone) this.#modes.tune(k, tone[0] * stretch, tone[1], tone[2]);
      else this.#modes.tune(k, 100, 1, 0);
    }
  }

  /** Slips, tears and dust of this chunk. */
  #excite(recipe: Recipe, n: number): void {
    const f = this.#f;
    const rand = this.#chance;
    const ahead = this.#ahead;
    const input = this.#input;
    // The sway wanders in speed, or it would sound like a motor.
    this.#sway += ((2 * Math.PI * f.flutter * n) / this.#rate) * (1 + 0.5 * rand.white());
    if (this.#sway > 2 * Math.PI) this.#sway -= 2 * Math.PI;
    const sway = Math.sin(this.#sway);
    const strength = 1 - f.depth * (0.5 + 0.5 * sway);
    const perSample = (f.rate * (1 + f.wobble * sway)) / this.#rate;
    const tears = f.tears / this.#rate;
    const smooth = lowpass(9000, this.#rate);
    for (let i = 0; i < n; i++) {
      this.#phase += perSample;
      if (this.#phase >= this.#next) {
        this.#phase = 0;
        // Between clockwork and rain.
        this.#next = f.jitter >= 1 ? -Math.log(Math.max(1e-4, rand.unit())) : Math.max(0.15, 1 + f.jitter * rand.white());
        const { pattern } = recipe;
        const usual = pattern ? pattern[this.#slips % pattern.length]! : 1 - f.limp * (this.#slips & 1);
        this.#slips++;
        this.#slip(i, usual * strength * Math.max(0.08, 1 + f.scatter * 0.6 * rand.bell()), f.width);
      }
      if (tears > 0 && rand.unit() < tears) this.#slip(i, 2.4 * (0.4 + 0.6 * rand.unit()), 0.07);
      this.#dust += smooth * (rand.white() - this.#dust);
      const k = (this.#at + i) & (AHEAD - 1);
      input[i] = ahead[k]! + this.#dust * f.dust * strength;
      ahead[k] = 0;
    }
    this.#at = (this.#at + n) & (AHEAD - 1);
  }

  /** One slip: let go quickly, caught again more slowly. */
  #slip(from: number, strength: number, millis: number): void {
    const width = clamp((millis / 1000) * this.#rate, 2.5, AHEAD / 2);
    const rise = 0.3 * width;
    for (let i = 1; i < width; i++) {
      const t = i < rise ? (0.5 * i) / rise : 0.5 + (0.5 * (i - rise)) / (width - rise);
      const k = (this.#at + from + i) & (AHEAD - 1);
      this.#ahead[k] = this.#ahead[k]! + strength * (0.5 - 0.5 * Math.cos(2 * Math.PI * t));
    }
  }
}
