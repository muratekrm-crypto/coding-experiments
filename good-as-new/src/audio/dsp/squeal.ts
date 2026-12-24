/**
 * A belt that slips. Rubber on a pulley sticks, stretches, lets go and sticks again, a few
 * thousand times a second. The model is exactly that: three springy ways for the belt's flank to
 * move, dragged along by a friction that gets weaker the faster it slides. Pitch, harmonics and
 * the way it starts and breaks off aren't set anywhere, they come out of it.
 */
import { CHUNK, Modes, Rand, lowpass, mix, pole, sane, step } from './core.ts';
import type { Voice } from './core.ts';

export interface SquealParams {
  /** Turns per minute of the crank. */
  rpm: number;
  /** Crank position in turns, 0 to 2, to keep time with the engine. NaN: run free. */
  crank: number;
  /** 0 grips, about 0.2 chirps once per round of the belt, 1 slides all the time. */
  slip: number;
  /** What hangs on the pulley: lamps on, a stiff bearing. */
  load: number;
  /** 0 dry, up to 0.6 in bursts, each with a yelp, 1 swimming and nearly silent. */
  wet: number;
  /** Damage to the belt's face: 0 even, 1 glazed and torn. */
  rough: number;
}

/** Turns of the belt per turn of the crank. */
const LAP = 0.43;
/**
 * Where water stays on the belt: the middle of each stretch in laps, and half its length on a belt that
 * is properly wet. A long one and a short one, so it stutters unevenly, in time with the belt.
 */
const PUDDLES = [[0.2, 0.19], [0.68, 0.085]] as const;
/** How far the edge of a stretch reaches, and the yelp behind it, in laps. */
const EDGE = 0.035;
const YELP = 0.1;
/** Smallest speed difference the friction can tell from standing still, in m/s. */
const CREEP = 0.012;
const WAYS = 3;

export const SQUEAL_OUTPUTS = ['belt'] as const;

/** How much of the belt that runs onto the pulley just now swims on water, 0 to 1. */
function puddle(lap: number, soaked: number): number {
  let most = 0;
  for (const [middle, half] of PUDDLES) {
    const inside = 0.5 + (half * soaked - Math.abs(lap - middle)) / EDGE;
    most = Math.max(most, inside > 1 ? 1 : inside);
  }
  return most;
}

/** 1 where a wet stretch has just ended, and less and less behind it. */
function yelp(lap: number, soaked: number): number {
  let most = 0;
  for (const [middle, half] of PUDDLES) {
    const since = lap - middle - half * soaked;
    if (since > 0) most = Math.max(most, Math.exp(-since / YELP));
  }
  return most;
}

export class Squeal implements Voice<SquealParams> {
  readonly outputs = SQUEAL_OUTPUTS;

  readonly #rate: number;
  readonly #rand = new Rand(8086);
  /** Goals and smoothed values: rpm, slip, load, wet, rough. */
  readonly #goal = new Float64Array([0, 0, 0.4, 0, 0.3]);
  readonly #now = new Float64Array([0, 0, 0.4, 0, 0.3]);
  /** Lap, crank, crank goal, slow noise, fast noise, scrape, last rubbing speed, quiet, tear. */
  readonly #s = new Float64Array(10);
  #locked = false;

  readonly #x = new Float64Array(WAYS);
  readonly #u = new Float64Array(WAYS);
  readonly #housing: Modes;
  readonly #drive = new Float64Array(CHUNK);
  readonly #out = new Float64Array(CHUNK);

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    // Pulley, bracket and generator housing, which is what actually shouts.
    this.#housing = new Modes(sampleRate, 6);
    this.#housing.tune(0, 1050, 0.3, 0.5);
    this.#housing.tune(1, 1750, 0.25, 0.8);
    this.#housing.tune(2, 2900, 0.22, 1);
    this.#housing.tune(3, 4300, 0.2, 0.75);
    this.#housing.tune(4, 6200, 0.2, 0.5);
    this.#housing.tune(5, 9100, 0.2, 0.3);
  }

  set(params: Partial<SquealParams>): void {
    const goal = this.#goal;
    goal[0] = sane(params.rpm, 0, 9000, goal[0]!);
    goal[1] = sane(params.slip, 0, 1, goal[1]!);
    goal[2] = sane(params.load, 0, 1, goal[2]!);
    goal[3] = sane(params.wet, 0, 1, goal[3]!);
    goal[4] = sane(params.rough, 0, 1, goal[4]!);
    if (params.crank !== undefined) {
      this.#locked = Number.isFinite(params.crank);
      if (this.#locked) this.#s[2] = params.crank - 2 * Math.floor(params.crank / 2);
    }
  }

  render(out: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) this.#chunk(out[0]!, at, Math.min(CHUNK, n - at));
  }

  #chunk(out: Float32Array, at: number, n: number): void {
    const now = this.#now;
    const goal = this.#goal;
    const s = this.#s;
    const rate = this.#rate;
    const ease = pole(0.03, rate / n);
    for (let k = 0; k < now.length; k++) now[k] = now[k]! + ease * (goal[k]! - now[k]!);
    const [rpm, slip, load, wet, rough] = now as unknown as readonly [number, number, number, number, number];
    const turns = rpm / 60;
    if (turns < 0.4 || slip < 0.004) {
      if (s[7]! < 1e-9) return;
    }

    const rand = this.#rand;
    const x = this.#x;
    const u = this.#u;
    const drive = this.#drive;

    // Two steps per sample: the friction curve has a sharp corner.
    const dt = 0.5 / rate;
    // A tighter, harder pulled belt sings higher; a wet one lower.
    // The pulley is never quite round, and rubber never quite the same twice.
    const soaked = step(0.01, 0.4, wet);
    const pitch = 1650 * (1 + 0.3 * load + 0.16 * slip) * (1 - 0.2 * wet) * (1 + 0.16 * soaked * yelp(s[0]!, soaked))
      * (1 + (0.1 + 0.25 * rough) * s[3]! + 0.007 * Math.sin(2 * Math.PI * 2.1 * s[1]!));
    const w0 = 2 * Math.PI * pitch * dt;
    const w1 = 2 * Math.PI * pitch * 2.57 * dt;
    const w2 = 2 * Math.PI * pitch * 0.41 * dt;
    const k0 = w0 * w0;
    const k1 = w1 * w1;
    const k2 = w2 * w2;
    const d0 = 1 - 2 * 0.012 * w0;
    const d1 = 1 - 2 * 0.02 * w1;
    const d2 = 1 - 2 * 0.09 * w2;

    // On wet stretches the belt swims, and where it is dry again it grabs all the harder. Much water carries all of it.
    const film = step(0.62, 0.98, wet);
    const grab = 1 + 0.7 * step(0, 0.45, wet) - 0.7 * film;
    const press = mix(5000, 17000, load) * mix(0.6, 1, slip) * grab * dt;
    const sticks = 0.62 * (1 - 0.8 * film);
    const slides = 0.42 * (1 - 0.6 * film);
    const speed = Math.min(1.9, 0.25 + turns * 0.034) * (0.5 + 0.5 * slip);
    const ragged = 0.1 + 0.55 * rough + 0.7 * step(0.05, 0.5, wet) * (1 - film);
    const slowPole = pole(0.018, rate);
    const fastPole = lowpass(420, rate);
    const scrapePole = lowpass(6000, rate);

    let lap = s[0]!;
    let crank = s[1]!;
    const pull = this.#locked ? 0.1 : 0;
    let error = s[2]! - crank;
    if (error > 1) error -= 2;
    if (error < -1) error += 2;
    crank += error * pull;
    if (crank < 0) crank += 2;
    let slow = s[3]!;
    let fast = s[4]!;
    let scrape = s[5]!;
    let rubbing = s[6]!;
    let tear = s[8]!;
    let loud = 0;

    for (let i = 0; i < n; i++) {
      crank += turns / rate;
      if (crank >= 2) crank -= 2;
      lap += (turns * LAP) / rate;
      if (lap >= 1) {
        lap -= 1;
        // The bad spot is never met quite the same way twice.
        tear = 0.12 * rand.bell();
      }
      slow += slowPole * (rand.white() - slow);
      fast += fastPole * (rand.white() - fast);
      const white = rand.white();
      scrape += scrapePole * (white - scrape);

      // The belt slips where its joint runs over the pulley, and with every shove of the engine.
      const from = lap - 0.5;
      const joint = Math.exp(-from * from * 45);
      const shove = Math.cos(2 * Math.PI * 2 * crank);
      const want = slip * 1.55 - 0.52 + (0.42 + tear) * joint + 0.13 * shove * (1 - 0.6 * slip)
        + ragged * slow * 2.2;
      const sliding = want <= 0 ? 0 : want >= 1 ? 1 : want;
      const swims = soaked > 0 ? puddle(lap, soaked) : 0;
      // Whatever hangs on the pulley has slowed down while the belt swam, so the two are further apart when it grabs.
      const grabs = soaked > 0 ? soaked * (1 - swims) * yelp(lap, soaked) : 0;
      const v = speed * sliding * (1 + ragged * 0.6 * fast) * (1 + 1.1 * grabs);
      const force = press * (1 + ragged * (0.9 * fast + 0.7 * slow)) * (sliding > 0.12 ? 1 : 0.2 + sliding * 6.67)
        * (1 - 0.96 * swims) * (1 + 0.9 * grabs);

      let moving = 0;
      for (let half = 0; half < 2; half++) {
        const a = d0 * u[0]! - k0 * x[0]!;
        const b = d1 * u[1]! - k1 * x[1]!;
        const c = d2 * u[2]! - k2 * x[2]!;
        // How fast the faces rub follows from the friction, and the friction from how fast they rub.
        const w = v - (a + b + c);
        const size = w < 0 ? -w : w;
        const weaker = rubbing * 3.2;
        const grip = force * 1.5 * (slides + (sticks - slides) / (1 + weaker * weaker) + sticks * 0.5 / (1 + rubbing * 9));
        const h = CREEP + grip - size;
        const slide = (Math.sqrt(h * h + 4 * size * CREEP) - h) / 2;
        rubbing = slide;
        const kick = (size - slide) * (w < 0 ? -1 : 1);
        u[0] = a + kick * 0.62;
        u[1] = b + kick * 0.2;
        u[2] = c + kick * 0.18;
        x[0] = x[0]! + u[0]!;
        x[1] = x[1]! + u[1]!;
        x[2] = x[2]! + u[2]!;
        moving += u[0]! + 1.5 * u[1]! + 0.4 * u[2]!;
      }
      const rasp = scrape * rubbing * (0.03 + 0.06 * rough + 0.16 * wet) * (1 + 1.5 * swims);
      drive[i] = moving * 0.5 + rasp;
      loud += moving * moving;
    }
    s[0] = lap;
    s[1] = crank;
    s[2] = (s[2]! + (turns * n) / rate) % 2;
    s[3] = slow;
    s[4] = fast;
    s[5] = scrape;
    s[6] = rubbing;
    s[7] = loud + slip * 1e-6;
    s[8] = tear;

    const result = this.#out;
    for (let i = 0; i < n; i++) result[i] = drive[i]! * 0.25;
    this.#housing.run(drive, result, n);
    for (let i = 0; i < n; i++) {
      const y = result[i]! * 0.11;
      out[at + i] = out[at + i]! + y / Math.sqrt(1 + 2 * y * y);
    }
  }
}
