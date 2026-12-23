/**
 * A car of the simulation, played in Node exactly as the game would play it: sixty frames a second
 * of real `Signals`, through `machine.ts` and `rod.ts`, into the voices. Keeps a record of what the
 * crank really did, so that every beat in the sound can be held against it.
 */
import { InAir, QUEUE, engineOf, engineSpots } from '../../src/audio/machine.ts';
import { InIron } from '../../src/audio/rod.ts';
import type { EngineState } from '../../src/audio/dsp/engine-signals.ts';
import { Engine } from '../../src/audio/dsp/engine.ts';
import { NOISE_OUTPUTS, Noise } from '../../src/audio/dsp/noise.ts';
import type { Note } from '../../src/audio/dsp/noise.ts';
import { Rod } from '../../src/audio/dsp/noise-rod.ts';
import { VOICES } from '../../src/audio/worklet/voices.ts';
import { drive, signals, stepCar } from '../../src/sim/index.ts';
import type { CarRun, NodeId, Signals } from '../../src/sim/index.ts';
import { LEFT } from '../../src/audio/rod.ts';
import { BUS_GAIN, COVERED } from '../../src/audio/worklet/levels.ts';
import { dulled, mixdown } from './mix.ts';
import type { Stem } from './mix.ts';

const QUANTUM = 128;
const FRAME = 1 / 60;
const DT = 1 / 120;
type Spot = readonly [number, number, number];

/** The mixing tool has the engine at 0 and the car going on along z, the car has its nose at -Z. */
const SHIFT = 1.15;
const EAR: Spot = [0.15, 1.62, -1.05 - SHIFT];

export interface Take {
  /** The engine and what is wrong with it, each from its place. */
  air: Stem[];
  /** What the rod says, if it stood on something. */
  rod: Float32Array;
  /** Signals of every simulated step and when it was. */
  log: { t: number; s: Signals }[];
}

export interface PlayOptions {
  rate?: number;
  /** Which node the rod stands on, at each moment. */
  rod?: (t: number) => NodeId | null;
  /** Changes what the car does, called every frame. */
  cue?: (t: number, run: CarRun) => void;
  /** Changes what it gives off, for noises that the simulation doesn't make yet. */
  bend?: (signals: Signals, t: number) => Signals;
  state?: EngineState;
  /** Leave the engine out. */
  alone?: boolean;
  /** Leave out all noises but these. */
  keep?: (note: Note) => boolean;
}

/** Plays `seconds` of a running (or standing) car. The car lives on, so give it a fork. */
export function play(run: CarRun, seconds: number, options: PlayOptions = {}): Take {
  const { rate = 48000, rod = () => null, cue, bend = (s) => s, state = { character: 'saloon' }, alone = false, keep = () => true } = options;
  // Everything starts silent and needs a moment to get into its stride.
  const lead = Math.round(rate / QUANTUM) * QUANTUM;
  const length = Math.round((seconds * rate) / QUANTUM) * QUANTUM + lead;
  const engine = new Engine(rate);
  const noise = new Noise(rate);
  const iron = new Rod(rate);
  const inAir = new InAir(run);
  const inIron = new InIron(run);
  const buffers = VOICES.engine.outputs.map(() => new Float32Array(length));
  const noises = NOISE_OUTPUTS.map(() => new Float32Array(length));
  const metal = new Float32Array(length);
  const spots: Spot[] = NOISE_OUTPUTS.map(() => [0, 0.7, 0]);
  const log: Take['log'] = [];
  let next = 0;
  let touch = 0;
  let node: NodeId | null = null;
  for (let at = 0; at < length; at += QUANTUM) {
    const t = at / rate;
    while (t >= next) {
      const now = next - lead / rate;
      cue?.(now, run);
      let out: Signals | null = null;
      for (let k = 1; k <= 2; k++) {
        drive(run, DT);
        stepCar(run, DT);
        out = bend(signals(run), now + k * DT);
        // The frame shows the car as it is at its beginning.
        log.push({ t: now + (k - 2) * DT, s: out });
      }
      if (!alone) engine.set(engineOf(out!, state, QUEUE));
      noise.set({ notes: inAir.hear(out!, EAR, QUEUE).map(({ note, spot }, i) => {
        spots[i] = [spot[0], spot[1], spot[2] + SHIFT];
        return note && keep(note) ? note : null;
      }) });
      const wanted = rod(now);
      if (wanted !== null) {
        if (wanted !== node) touch++;
        const { piece, notes } = inIron.hear(out!, wanted, QUEUE);
        iron.set({ touch, piece, notes: notes.map((note) => (note && keep(note) ? note : null)) });
      } else iron.set({ touch: 0, notes: [] });
      node = wanted;
      next += FRAME;
    }
    const part = (x: Float32Array): Float32Array => x.subarray(at, at + QUANTUM);
    if (!alone) engine.render(buffers.map(part), QUANTUM);
    noise.render(noises.map(part), QUANTUM);
    iron.render([part(metal)], QUANTUM);
  }
  const places = engineSpots(run);
  const air: Stem[] = VOICES.engine.outputs.map((name, i) => {
    const [x, y, z] = places[name as keyof typeof places];
    return { name, bus: 'engine', sound: buffers[i]!.subarray(lead), at: [x, y, z + SHIFT] };
  });
  NOISE_OUTPUTS.forEach((name, i) => air.push({ name, bus: 'engine', sound: noises[i]!.subarray(lead), at: spots[i]! }));
  return { air, rod: metal.subarray(lead), log };
}

/** What somebody at the open bonnet hears, with or without the rod at one ear. */
export function heard({ air, rod }: Take, rate: number, withRod = false): [Float32Array, Float32Array] {
  const world = mixdown(air, rate, { limit: false });
  if (!withRod) return world;
  return world.map((side) => {
    const dull = dulled(side, rate, COVERED);
    return rod.map((v, i) => v * BUS_GAIN.rod + dull[i]! * LEFT.engine!);
  }) as [Float32Array, Float32Array];
}

/** When, by the crank of the simulation, a beat should have fallen. `turn`: turns so far of what it keeps time with. */
export function beats(log: Take['log'], turn: (s: Signals) => number, phase: number, rate = 1): number[] {
  const times: number[] = [];
  let last = NaN;
  let place = 0;
  for (const { t, s } of log) {
    const now = turn(s);
    if (Number.isNaN(last)) place = (now - phase) * rate;
    else {
      // Counters of turns start again at some point. Nothing turns half round within a step.
      const step = (now - last - Math.round(now - last)) * rate;
      for (let k = Math.floor(place) + 1; k <= place + step; k++) times.push(t - DT + (DT * (k - place)) / step);
      place += step;
    }
    last = now;
  }
  return times.filter((time) => time > 0);
}
