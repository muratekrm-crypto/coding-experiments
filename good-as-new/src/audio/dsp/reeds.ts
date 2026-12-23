/**
 * A clarinet, the long one in G that weddings are played on. Breath leans on a reed, the reed
 * lets through what the pressure in the tube allows, the tube sends half a wave back upside down.
 * That a clarinet lacks its even overtones, speaks late and gets brighter when blown harder all
 * comes out of this by itself. The rest is the player's lip: he slides, scoops and shakes.
 */
import { CHUNK, Modes, Rand, clamp, lowpass, pole } from './core.ts';

export interface Blow {
  hz: number;
  /** 0 to 1. */
  force: number;
  /** Seconds the lip takes from the last note to this one, if it still sounds. */
  slide: number;
  /** Cents below the note where a new one begins. */
  scoop: number;
  /** Cents to either side, once the note has settled. */
  shake: number;
  /** Where the breath goes while the note lasts: 1 swells, -1 fades, 0 stays. */
  swell: number;
}

const LOWEST = 90;
/** Shakes per second. */
const SHAKE = 5.4;

export class Clarinet {
  readonly #rate: number;
  readonly #rand: Rand;
  readonly #size: number;
  readonly #tube: Float64Array;
  #at = 0;
  /** Everything that moves, see `S`. */
  readonly #s = new Float64Array(21);
  readonly #bell: Modes;
  readonly #drive = new Float64Array(CHUNK);
  readonly #wet = new Float64Array(CHUNK);
  #on = false;

  constructor(sampleRate: number, seed = 313) {
    this.#rate = sampleRate;
    this.#rand = new Rand(seed);
    this.#size = 1 << Math.ceil(Math.log2(sampleRate / LOWEST / 2 + 8));
    this.#tube = new Float64Array(this.#size);
    // Open holes let treble out and keep the bass in; the wood adds a broad vowel.
    this.#bell = new Modes(sampleRate, 5);
    this.#bell.tune(0, 420, 0.9, 0.5);
    this.#bell.tune(1, 930, 0.6, 0.6);
    this.#bell.tune(2, 1500, 0.5, -1);
    this.#bell.tune(3, 2500, 0.5, 1);
    this.#bell.tune(4, 3900, 0.6, -0.7);
    const s = this.#s;
    s[S.log] = s[S.goal] = Math.log2(300);
  }

  play({ hz, force, slide, scoop, shake, swell }: Blow): void {
    const s = this.#s;
    const goal = Math.log2(clamp(hz, LOWEST, 2400));
    s[S.goal] = goal;
    s[S.pace] = pole(Math.max(0.004, slide) / 2.2, this.#rate);
    if (!this.#on) {
      s[S.log] = goal - scoop / 1200;
      s[S.length] = 0;
      s[S.pace] = pole(scoop > 0 ? 0.045 : 0.004, this.#rate);
    }
    s[S.want] = 0.65 + 0.3 * clamp(force, 0, 1);
    s[S.power] = 0.27 * Math.exp(1.75 * clamp(force, 0, 1));
    s[S.swell] = clamp(swell, -1, 1);
    // Fingers move while the breath goes on, and for a moment some hole is half open.
    s[S.dip] = this.#on ? 0.45 : 0;
    s[S.depth] = shake / 1200;
    s[S.age] = 0;
    this.#on = true;
  }

  stop(): void {
    this.#on = false;
    this.#s[S.want] = 0;
  }

  /** Adds `n` samples, at most `CHUNK`. */
  render(out: Float32Array, at: number, n: number): void {
    const s = this.#s;
    const rate = this.#rate;
    if (!this.#on && s[S.breath]! < 1e-4 && s[S.loud]! < 1e-6) return;
    const tube = this.#tube;
    const mask = this.#size - 1;
    const rand = this.#rand;
    const drive = this.#drive;
    const wet = this.#wet;
    wet.fill(0, 0, n);
    // The tongue lets go quickly, the lungs give up slowly.
    const lungs = pole(this.#on ? 0.016 : 0.035, rate);
    const airPole = lowpass(3200, rate);
    const steady = lowpass(90, rate);
    const seconds = 1 / rate;
    let [log, breath, air, wall, still] = [s[S.log]!, s[S.breath]!, s[S.air]!, s[S.wall]!, s[S.still]!];
    let loud = 0;
    s[S.age] = s[S.age]! + n * seconds;
    // It settles for a quarter of a second, then the lip begins to shake, wider and wider.
    const width = s[S.depth]! * clamp((s[S.age]! - 0.24) / 0.5, 0, 1);
    s[S.drift] = s[S.drift]! + 0.02 * (rand.white() - s[S.drift]!);
    const turn = 2 * Math.PI * (s[S.phase]! + SHAKE * (1 + 0.9 * s[S.drift]!) * n * seconds);
    s[S.phase] = (turn / (2 * Math.PI)) % 1;
    const swing = Math.sin(turn);
    // A note is struck, sinks back a little, and swells again if it has the time.
    const age = s[S.age]!;
    const aim = s[S.swell]! * clamp((age - 0.05) / 0.7, 0, 1);
    const shape = (0.84 + 0.3 * Math.exp(-age / 0.1)) * 1.75 ** aim * (1 - s[S.dip]!);
    s[S.dip] = s[S.dip]! * Math.exp((-n * seconds) / 0.011);
    const shaken = Math.min(1, width * 60);
    const grows = pole(0.009, rate);
    const power = s[S.power]! * shape * (1 + 0.14 * swing * shaken + 0.35 * s[S.drift]!);
    let gain = s[S.gain]!;
    // Out of breath the pitch sags.
    s[S.sag] = this.#on ? 0 : s[S.sag]! + (0.04 - s[S.sag]!) * pole(0.07, rate / n);
    const bend = width * swing + 0.008 * s[S.drift]! - s[S.sag]!;
    const lean = 1 + 0.05 * swing * shaken;
    // The wall keeps treble, more of it the more holes are closed. Without that a low note would
    // jump up to its twelfth whenever it felt like it.
    const goalHz = 2 ** s[S.goal]!;
    const kept = Math.exp((-2 * Math.PI * (WALL + 2.3 * goalHz)) / rate);
    const turned = (2 * Math.PI * goalHz) / rate;
    const late = Math.atan2(kept * Math.sin(turned), 1 - kept * Math.cos(turned)) / turned;
    // Half a wave long, less what the loop itself and the wall take.
    const half = () => rate / 2 ** (log + bend + 1) - LOOP - late;
    let length = s[S.length]! || half();
    log += (1 - (1 - s[S.pace]!) ** n) * (s[S.goal]! - log);
    const change = (half() - length) / n;
    for (let i = 0; i < n; i++) {
      breath += lungs * (s[S.want]! * lean - breath);
      air += airPole * (rand.white() - air);
      const push = breath * (1 + 0.05 * air);
      length += change;
      const whole = length | 0;
      const part = length - whole;
      const here = this.#at;
      const back = tube[(here - whole) & mask]! * (1 - part) + tube[(here - whole - 1) & mask]! * part;
      wall += (1 - kept) * (back - wall);
      const mean = (wall + s[S.before]!) / 2;
      s[S.before] = wall;
      const gap = -0.95 * mean - push;
      const reed = clamp(0.7 - 0.3 * gap, -1, 1);
      const x = push + gap * reed;
      tube[here] = x;
      this.#at = (here + 1) & mask;
      still += steady * (x - still);
      const heard = x - still;
      // What leaves is mostly what does not come back, and the tube is never perfectly even.
      drive[i] = 0.16 * heard + 3.2 * (back - mean) + 0.3 * heard * heard + 0.06 * air * breath;
      wet[i] = 0.08 * heard + 0.5 * (back - mean);
      loud += heard * heard;
    }
    s[S.log] = log;
    s[S.length] = length;
    s[S.breath] = breath < 1e-9 ? 0 : breath;
    [s[S.air], s[S.wall], s[S.still], s[S.loud]] = [air, wall, still, loud];
    this.#bell.run(drive, wet, n);
    // Blown softly it is round, blown hard it has edges.
    const open = lowpass(800 + 4200 * gain * gain, rate);
    let round = s[S.round]!;
    for (let i = 0; i < n; i++) {
      gain += grows * (power - gain);
      round += open * (wet[i]! - round);
      out[at + i] = out[at + i]! + round * 0.2 * gain;
    }
    s[S.round] = round;
    s[S.gain] = gain;
  }
}

/** Above this many Hz the warm wall of the tube keeps more than it gives back. */
const WALL = 1150;
/** Samples a round takes besides the tube: half of one for the mean, the rest by measurement. */
const LOOP = 0.49;

/** Places in the row of running numbers. */
const S = {
  log: 0, goal: 1, pace: 2, breath: 3, want: 4, depth: 5, age: 6, phase: 7,
  drift: 8, air: 9, wall: 10, before: 11, still: 12, loud: 13, length: 14, power: 15, gain: 16,
  swell: 17, dip: 18, sag: 19, round: 20,
} as const;
