/**
 * One car engine, heard at four places. Feed it what the simulation knows about the machine, at
 * any rate up to once per frame; it does the rest between two frames, combustion by combustion.
 */
import { CHUNK, clamp, mix, pole, sane } from './core.ts';
import type { Voice } from './core.ts';
import { CHARACTERS } from './engine-characters.ts';
import type { Character, CharacterId } from './engine-characters.ts';
import { Even } from './engine-even.ts';
import { EngineGas } from './engine-gas.ts';
import type { EngineNow } from './engine-gas.ts';
import { EngineMetal } from './engine-metal.ts';
import { EngineStarter } from './engine-starter.ts';

export { CHARACTERS } from './engine-characters.ts';
export type { Character, CharacterId } from './engine-characters.ts';
export { FIRES } from './engine-gas.ts';

/** All optional: what isn't given keeps its value. Everything runs from 0 to 1 unless noted. */
export interface EngineParams {
  character: CharacterId;
  /** Turns per minute, as the simulation has it. */
  rpm: number;
  /** Crank position in turns, 0 to 2, at this moment. 0 is cylinder 1 firing. NaN: run free. */
  crank: number;
  /** Per cylinder: 0 is dead, 1 healthy. */
  push: readonly number[];
  throttle: number;
  /** How full the cylinders are, whatever the pedal says. Whichever asks for more wins. */
  load: number;
  /** Degrees the spark comes too late. Negative is too early. */
  spark: number;
  /** 0 stone cold, 1 at working temperature. */
  heat: number;
  /** Exhaust gap at the manifold per cylinder, as wide as it is right now. */
  gap: readonly number[];
  /** Hole in the silencer. */
  hole: number;
  /** Oil pressure: 1 is healthy. */
  oil: number;
  /** What the starter gives. 0: not engaged. */
  starter: number;
  /** Excess valve clearance: intake and exhaust of cylinder 1, then 2, 3, 4. */
  lash: readonly number[];
  /** Bonnet: 0 open, 1 shut. */
  hood: number;
  /** Is the belt turning the fan? */
  fan: number;
  /** Readiness to pop on the overrun. NaN: as the character has it. */
  pops: number;
  /** How much of the real difference between idle and full throttle survives. 1 is all of it. */
  range: number;
}

export const ENGINE_OUTPUTS = ['exhaust', 'intake', 'block', 'starter'] as const;

/** Pa at one metre that become full scale before the levelling. */
const FULL = 3.8;
/** The silencers here are rustier than the calculated one, so the rear is this many times louder. */
const REAR = 1.75;
/** Mean square, in Pa², the levelling leaves alone: a healthy idle. */
const QUIET = 0.0007;
/** Pa no peak goes beyond, as heard at the open bonnet, from behind and from the engine itself. */
const TOP_REAR = 0.32;
const TOP_FRONT = 0.42;
/** Samples the sound waits for its gain, so that a peak finds it already turned down. */
const AHEAD = 32;

/** Smoothing times in seconds. */
const T_RPM = 0.022;
const T_PEDAL = 0.02;
const T_SLOW = 0.06;

export class Engine implements Voice<EngineParams> {
  readonly outputs = ENGINE_OUTPUTS;

  readonly #rate: number;
  readonly #gas: EngineGas;
  readonly #metal: EngineMetal;
  readonly #starter: EngineStarter;
  readonly #even = new Even();
  #id: CharacterId = 'saloon';
  #character: Character = CHARACTERS.saloon;
  /** 1, except for a moment while one engine is swapped for another. */
  #open = 1;

  readonly #now: EngineNow = {
    rpm: 0, throttle: 0, load: 0, spark: 0, heat: 1, hole: 0, oil: 1, starter: 0, hood: 0, fan: 1,
    pops: 0.3,
    push: new Float64Array(4).fill(1),
    gap: new Float64Array(4),
    lash: new Float64Array(8),
  };
  readonly #goal: EngineNow = {
    rpm: 0, throttle: 0, load: 0, spark: 0, heat: 1, hole: 0, oil: 1, starter: 0, hood: 0, fan: 1,
    pops: NaN,
    push: new Float64Array(4).fill(1),
    gap: new Float64Array(4),
    lash: new Float64Array(8),
  };
  #locked = false;
  #range = 0.6;
  /** Loudness the ear has got used to, and the rumble it doesn't count. */
  readonly #ear = new Float64Array([QUIET, 0]);
  /** Hold on peaks and gain now, for the rear and for the front. */
  readonly #hold = new Float64Array([1, 1]);
  readonly #gain = new Float64Array([1, 1]);
  /** The four outputs, waiting. */
  readonly #late = new Float64Array(AHEAD * 4);
  #at = 0;
  /** Silent chunks in a row. An engine that has come to rest costs nothing. */
  #rest = 1000;

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    this.#gas = new EngineGas(sampleRate, this.#character);
    this.#metal = new EngineMetal(sampleRate, this.#character);
    this.#starter = new EngineStarter(sampleRate, this.#character);
  }

  set(params: Partial<EngineParams>): void {
    const goal = this.#goal;
    if (params.character !== undefined && params.character in CHARACTERS) this.#id = params.character;
    goal.rpm = sane(params.rpm, 0, 9000, goal.rpm);
    goal.throttle = sane(params.throttle, 0, 1, goal.throttle);
    goal.load = sane(params.load, 0, 1, goal.load);
    goal.spark = sane(params.spark, -25, 45, goal.spark);
    goal.heat = sane(params.heat, 0, 1, goal.heat);
    goal.hole = sane(params.hole, 0, 1, goal.hole);
    goal.oil = sane(params.oil, 0, 1, goal.oil);
    goal.starter = sane(params.starter, 0, 1, goal.starter);
    goal.hood = sane(params.hood, 0, 1, goal.hood);
    goal.fan = sane(params.fan, 0, 1, goal.fan);
    if (params.pops !== undefined) goal.pops = clamp(params.pops, 0, 1);
    this.#range = sane(params.range, 0, 1, this.#range);
    for (let k = 0; k < 4; k++) {
      goal.push[k] = sane(params.push?.[k], 0, 1.3, goal.push[k]!);
      goal.gap[k] = sane(params.gap?.[k], 0, 1, goal.gap[k]!);
    }
    for (let k = 0; k < 8; k++) goal.lash[k] = sane(params.lash?.[k], 0, 1, goal.lash[k]!);
    if (params.crank !== undefined) {
      this.#locked = Number.isFinite(params.crank);
      if (this.#locked) {
        const before = this.#gas.crank;
        const turn = params.crank - 2 * Math.floor(params.crank / 2);
        this.#gas.follow(turn);
        if (this.#gas.crank !== before) this.#metal.align(this.#gas.crank);
      }
    }
    if (goal.rpm > 0 || goal.starter > 0) this.#rest = 0;
  }

  /** Crank position in turns, 0 to 2, as it is heard. */
  get crank(): number {
    return this.#gas.crank;
  }

  render(out: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) this.#chunk(out, at, Math.min(CHUNK, n - at));
  }

  /** Becomes another engine as soon as nobody hears the seam. */
  #swap(): void {
    if (this.#open > 0.001 && this.#rest === 0) return;
    this.#character = CHARACTERS[this.#id];
    this.#gas.build(this.#character);
    this.#metal.build(this.#character);
    this.#starter.build(this.#character);
  }

  #chunk(out: readonly Float32Array[], at: number, n: number): void {
    if (this.#character !== CHARACTERS[this.#id]) this.#swap();
    if (this.#rest > 400) return;
    const now = this.#now;
    const goal = this.#goal;
    const per = this.#rate / n;
    const fast = pole(T_PEDAL, per);
    const slow = pole(T_SLOW, per);
    now.rpm += pole(T_RPM, per) * (this.#even.next(goal.rpm, this.#gas.crank, n / this.#rate) - now.rpm);
    if (goal.rpm === 0 && now.rpm < 1) now.rpm = 0;
    now.throttle += fast * (goal.throttle - now.throttle);
    now.load += fast * (goal.load - now.load);
    now.spark += slow * (goal.spark - now.spark);
    now.heat += slow * (goal.heat - now.heat);
    now.hole += slow * (goal.hole - now.hole);
    now.oil += slow * (goal.oil - now.oil);
    now.hood += slow * (goal.hood - now.hood);
    now.fan += slow * (goal.fan - now.fan);
    now.starter = goal.starter;
    now.pops = Number.isNaN(goal.pops) ? this.#character.pops : goal.pops;
    for (let k = 0; k < 4; k++) {
      // A push is decided once per cycle, when the valve shuts, so it needs no smoothing.
      now.push[k] = goal.push[k]!;
      now.gap[k] = now.gap[k]! + slow * (goal.gap[k]! - now.gap[k]!);
    }
    for (let k = 0; k < 8; k++) now.lash[k] = now.lash[k]! + slow * (goal.lash[k]! - now.lash[k]!);

    const gas = this.#gas;
    const metal = this.#metal;
    const starter = this.#starter;
    gas.run(now, n, this.#locked);
    metal.run(gas, now, n);
    starter.run(now.starter, gas.speed, n);

    // --- levelling: the ear gets used to a loud engine, a loudspeaker has to be told to
    const level = this.#character.level;
    const ear = this.#ear;
    const rear = gas.exhaust;
    const air = gas.intake;
    const block = metal.out;
    const whine = starter.out;
    let sum = 0;
    let topRear = 0;
    let topFront = 0;
    let past = ear[1]!;
    for (let i = 0; i < n; i++) {
      // As it adds up for somebody standing at the open bonnet.
      const behind = rear[i]! * 0.3 * REAR * level.exhaust;
      const ahead = (air[i]! + block[i]! + whine[i]!) * 0.72;
      // Ears care little for the lowest rumble, so the levelling mustn't either.
      past += 0.03 * (behind + ahead - past);
      const d = behind + ahead - past;
      sum += d * d;
      topRear = Math.max(topRear, behind, -behind);
      topFront = Math.max(topFront, ahead, -ahead);
    }
    ear[1] = past;
    const power = sum / n;
    // One bang mustn't make the engine quiet afterwards, so a moment counts four times at most.
    const heard = Math.min(power, ear[0]! * 4);
    ear[0] = Math.max(QUIET, ear[0]! + pole(heard > ear[0]! ? 0.35 : 0.5, per) * (heard - ear[0]!));
    const used = (ear[0]! / QUIET) ** (-(1 - this.#range) / 2);
    const rearFrom = this.#gain[0]!;
    const frontFrom = this.#gain[1]!;
    // Nobody gets used to a fault: what is broken stays louder than what is whole.
    const rearTo = this.#ride(0, used * (1 + 0.6 * now.hole), topRear, TOP_REAR, per);
    let torn = 0;
    for (let k = 0; k < 8; k++) torn = Math.max(torn, now.lash[k]!, now.gap[k & 3]!);
    const frontTo = this.#ride(1, used * (1 + 0.35 * torn), topFront, TOP_FRONT * (1 + 0.35 * torn), per);

    const outE = out[0]!;
    const outI = out[1]!;
    const outB = out[2]!;
    const outS = out[3]!;
    const openFrom = this.#open;
    const way = this.#character === CHARACTERS[this.#id] ? 1 : -1;
    this.#open = clamp(openFrom + (way * n) / (0.012 * this.#rate), 0, 1);
    const late = this.#late;
    let w = this.#at;
    for (let i = 0; i < n; i++) {
      const f = i < AHEAD ? (i + 1) / AHEAD : 1;
      const open = mix(openFrom, this.#open, (i + 1) / n) / FULL;
      const r = mix(rearFrom, rearTo, f) * open * REAR * level.exhaust;
      const g = mix(frontFrom, frontTo, f) * open;
      outE[at + i] = outE[at + i]! + round(late[w]! * r);
      outI[at + i] = outI[at + i]! + round(late[w + 1]! * g * level.intake);
      outB[at + i] = outB[at + i]! + round(late[w + 2]! * g * level.block);
      outS[at + i] = outS[at + i]! + round(late[w + 3]! * g * level.starter);
      late[w] = rear[i]!;
      late[w + 1] = air[i]!;
      late[w + 2] = block[i]!;
      late[w + 3] = whine[i]!;
      w = (w + 4) % (AHEAD * 4);
    }
    this.#at = w;

    if (goal.rpm === 0 && goal.starter === 0 && power < 1e-10) this.#rest++;
    else this.#rest = 0;
  }

  /**
   * Gain for one end of the car. Single peaks are held down at once and let go gently; a bang in
   * the exhaust leaves the engine in front alone.
   */
  #ride(end: number, used: number, top: number, most: number, per: number): number {
    const hold = this.#hold[end]!;
    this.#hold[end] = Math.min(hold + pole(0.09, per) * (1 - hold), most / Math.max(most, top * used));
    const target = used * this.#hold[end]!;
    const from = this.#gain[end]!;
    this.#gain[end] = target < from ? target : from + pole(0.03, per) * (target - from);
    return this.#gain[end]!;
  }
}

/** Air itself rounds off the highest peaks. Leaves everything below a third of full scale alone. */
function round(x: number): number {
  return x / Math.sqrt(1 + 1.1 * x * x);
}
