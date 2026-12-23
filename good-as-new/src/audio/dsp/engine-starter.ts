/**
 * The starter: a small, strong, short-winded motor that drags the engine round by its toothed
 * ring. Its pitch is the speed of the crank, so every compression it climbs can be heard as a
 * groan, and an engine with one weak cylinder starts with a limp before it ever fires.
 */
import { CHUNK, Modes, Rand, clamp, lowpass, pole } from './core.ts';
import type { Character } from './engine-characters.ts';

/** Teeth on the flywheel's ring and on the starter's pinion. */
const RING = 130;
const PINION = 9;
const BARS = 23;

export class EngineStarter {
  readonly out = new Float64Array(CHUNK);

  readonly #rate: number;
  readonly #rand = new Rand(5150);
  readonly #shell: Modes;
  readonly #force = new Float64Array(CHUNK);
  #engaged = false;
  /** Armature speed in turns per second, mesh phase, bar phase, turn phase, average crank speed. */
  readonly #s = new Float64Array(12);
  #second = 0;

  constructor(rate: number, character: Character) {
    this.#rate = rate;
    this.#shell = new Modes(rate, 6);
    this.build(character);
  }

  build(c: Character): void {
    const pitch = 0.5 + 0.5 * c.pitch;
    this.#shell.tune(0, 310 * pitch, 0.14, 0.6);
    this.#shell.tune(1, 520 * pitch, 0.12, 0.8);
    this.#shell.tune(2, 940 * pitch, 0.09, 1);
    this.#shell.tune(3, 1480 * pitch, 0.07, 0.8);
    this.#shell.tune(4, 2350 * pitch, 0.05, 0.6);
    this.#shell.tune(5, 3700 * pitch, 0.05, 0.4);
  }

  /** `torque` 0 to 1 from the simulation, `speed` of the crank in turns per second. */
  run(torque: number, speed: number, n: number): void {
    const s = this.#s;
    const out = this.out;
    const rate = this.#rate;
    const rand = this.#rand;
    out.fill(0, 0, n);
    const on = torque > 0.02;
    if (!on && !this.#engaged && s[0]! < 0.5) return;

    const force = this.#force;
    force.fill(0, 0, n);
    if (on && !this.#engaged) {
      // The magnet throws the pinion in: first its own plunger, then teeth finding teeth.
      force[0] = 9;
      this.#second = Math.round(rate * 0.028);
      this.#engaged = true;
      s[4] = 2;
    } else if (!on && this.#engaged) {
      force[0] = 6;
      this.#second = Math.round(rate * 0.04);
      this.#engaged = false;
    }
    if (this.#second > 0) {
      if (this.#second < n) force[this.#second] = force[this.#second]! + (on ? 11 : 6);
      this.#second = Math.max(0, this.#second - n);
    }

    const crank = Math.max(0, speed);
    s[4] = s[4]! + pole(0.6, rate / n) * (crank - s[4]!);
    const goal = on ? (crank * RING) / PINION : 0;
    // Thrown out, the armature runs down by itself with a falling whirr.
    const chase = on ? pole(0.004, rate / n) : pole(0.16, rate / n);
    const before = s[0]!;
    const armature = before + chase * (goal - before);
    s[0] = armature;

    const mean = Math.max(0.8, s[4]!);
    // The slower it is forced to turn, the harder it pulls.
    const strain = on ? clamp(1.75 - crank / mean, 0.35, 1.7) * (0.45 + 0.55 * torque) : 0.12;
    const stall = on ? clamp(1 - crank / 0.6, 0, 1) : 0;
    const tone = strain * Math.min(1, armature / 25);
    const soft = lowpass(3600, rate);
    let mesh = s[1]!;
    let bars = s[2]!;
    let turn = s[3]!;
    let grit = s[5]!;
    let load = s[6]!;
    const ease = pole(0.004, rate);
    for (let i = 0; i < n; i++) {
      const a = before + ((armature - before) * (i + 1)) / n;
      mesh += (a * PINION) / rate;
      if (mesh >= 1) mesh -= 1;
      bars += (a * BARS) / rate;
      if (bars >= 1) bars -= 1;
      turn += a / rate;
      if (turn >= 1) turn -= 1;
      load += ease * (tone - load);
      grit += soft * (rand.white() - grit);
      // Straight-cut teeth: a push that builds and lets go, not a smooth hum.
      const bite = mesh < 0.62 ? mesh / 0.62 : (1 - mesh) / 0.38;
      const lean = 1 + 0.22 * Math.sin(2 * Math.PI * turn);
      const brush = Math.sin(2 * Math.PI * bars) * 0.22;
      const drive = load * lean * ((bite - 0.5) * 1.5 + brush + grit * (0.5 + 1.1 * bite))
        + stall * strain * 0.5 * grit;
      force[i] = force[i]! + drive;
      out[i] = drive * 0.035;
    }
    s[1] = mesh;
    s[2] = bars;
    s[3] = turn;
    s[5] = grit;
    s[6] = load;
    this.#shell.run(force, out, n);
    for (let i = 0; i < n; i++) out[i] = out[i]! * 0.8;
  }
}
