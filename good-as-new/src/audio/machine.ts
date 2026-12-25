/**
 * One car as it sounds: its engine and everything that is wrong with it.
 *
 *   const machine = new Machine(sound, run, { character: 'saloon' });
 *   machine.stand([2, 0, -1], Math.PI / 2);          // where the car is and which way it looks
 *   machine.hear(signals(run), eye);                 // every frame
 *
 * It asks the simulation's `Signals` for numbers and the car's metal for ways. Nothing in here
 * knows what is broken: it knows that something ticks at half the speed of the crank, how hard,
 * how fuzzy, and in which piece of iron.
 */
import type { NodeId, Noise, Signals } from '../sim/index.ts';
import type { CarSpec } from '../sim/index.ts';
import { engineParams } from './dsp/engine-signals.ts';
import type { EngineState } from './dsp/engine-signals.ts';
import type { EngineParams } from './dsp/engine.ts';
import { NOISE_OUTPUTS } from './dsp/noise.ts';
import type { AirNote, Beat, Note } from './dsp/noise.ts';
import type { Piece } from './dsp/noise-bodies.ts';
import type { AudioGraph, Spot, VoiceHandle } from './graph.ts';
import { distanceGain } from './worklet/levels.ts';

/** What sound has to know about a model. A `CarRun` is one. */
export interface Metal {
  readonly spec: Pick<CarSpec, 'nodes' | 'slots' | 'engine' | 'exhaust' | 'electric'>;
  readonly plan: { readonly reach: ReadonlyMap<NodeId, ReadonlyMap<NodeId, number>> };
}

/** What each place in a car is made of. Every model uses the same names for the same things. */
const PIECES: Readonly<Record<NodeId, Piece>> = {
  rocker: { metal: 'tin', size: 0.46 },
  head: { metal: 'iron', size: 0.4 },
  block: { metal: 'iron', size: 0.5 },
  sump: { metal: 'pan', size: 0.44 },
  front: { metal: 'alloy', size: 0.3 },
  belt: { metal: 'rubber', size: 0.25 },
  // Water behind the wall and the fan on its nose make a pump deep; an alternator is a thin shell full of wire.
  pump: { metal: 'iron', size: 0.36 },
  alternator: { metal: 'alloy', size: 0.13 },
  dist: { metal: 'alloy', size: 0.11 },
  plugs: { metal: 'china', size: 0.1 },
  carb: { metal: 'alloy', size: 0.2 },
  manifold: { metal: 'iron', size: 0.32 },
  starter: { metal: 'iron', size: 0.24 },
  gearbox: { metal: 'alloy', size: 0.55 },
  radiator: { metal: 'fins', size: 0.5 },
  hoses: { metal: 'rubber', size: 0.3 },
  battery: { metal: 'sheet', size: 0.35 },
  bulkhead: { metal: 'sheet', size: 1.1 },
  floor: { metal: 'sheet', size: 1.5 },
  pipe: { metal: 'tube', size: 1 },
  tail: { metal: 'tube', size: 0.62 },
  diff: { metal: 'iron', size: 0.36 },
  boot: { metal: 'sheet', size: 0.9 },
};
/** A hub, and the wheel that sings along with it. */
const HUB: Piece = { metal: 'iron', size: 0.7 };

export function pieceAt(node: NodeId): Piece {
  return PIECES[node] ?? HUB;
}

/** Noises that are the same thing at several cylinders, or one alone. */
export interface Group {
  key: string;
  at: NodeId;
  loud: number;
  note: Note;
}

const wrap = (x: number): number => x - Math.floor(x);

/** Turns so far of whatever a noise keeps time with. NaN for what nobody can say. */
function turns({ sync }: Noise, signals: Signals): number {
  switch (sync) {
    case 'cam': return signals.crank / 2;
    case 'crank': return signals.crank;
    case 'belt': return signals.belt.turns;
    case 'wheel': return signals.wheels;
    default: return NaN;
  }
}

/** Frames something may be missing without having happened anew. */
const GAP = 6;

/**
 * Turns the list of a frame into notes. Holds on to what it has seen, because a note keeps its
 * number for as long as it sounds, and because something that happens once has to be noticed.
 */
export class Listener {
  readonly #ids = new Map<string, number>();
  /** Loudness and pace when last seen, how often it has struck, and when it was last there. */
  readonly #seen = new Map<string, { loud: number; hz: number; strikes: number; frame: number }>();
  #frame = 0;

  /** `ahead`: seconds until this is heard. */
  gather(signals: Signals, ahead: number): Group[] {
    this.#frame++;
    const groups = new Map<string, Group>();
    for (const noise of signals.noises) {
      // A tick that keeps time with nothing is a count of blows, and jumps with every one of them.
      const once = noise.sync === 'event' || (noise.kind === 'tick' && noise.sync === 'free');
      const round = !once && noise.rate > 0;
      // Four ports that blow are one voice that blows four times a round.
      const key = round && (noise.sync === 'cam' || noise.sync === 'crank')
        ? `${noise.id.replace(/\d+/g, '')}/${noise.at}/${noise.sync}/${noise.rate}` : noise.id;
      const beat: Beat = { late: round ? wrap(noise.phase * noise.rate) : 0, loud: noise.loud };
      const known = groups.get(key);
      if (known !== undefined) {
        (known.note.beats as Beat[]).push(beat);
        if (noise.loud > known.loud) {
          known.loud = noise.loud;
          known.note.bright = noise.bright;
          known.note.rough = noise.rough;
        }
        continue;
      }
      const at = round ? wrap((turns(noise, signals) + (noise.hz / noise.rate) * ahead) * noise.rate) : NaN;
      groups.set(key, {
        key,
        at: noise.at,
        loud: noise.loud,
        note: {
          id: this.#id(key), kind: noise.kind, piece: pieceAt(noise.at), at, hz: round ? noise.hz : 0, beats: [beat],
          bright: noise.bright, rough: noise.rough, strike: this.#strike(key, noise, once),
          ...(noise.kind === 'squeal' && noise.sync === 'belt' && {
            belt: {
              rpm: signals.rpm, crank: (signals.crank + (signals.rpm / 60) * ahead) % 2,
              load: signals.belt.load, wet: signals.belt.wet,
            },
          }),
        },
      });
    }
    return [...groups.values()];
  }

  #id(key: string): number {
    let id = this.#ids.get(key);
    if (id === undefined) this.#ids.set(key, (id = this.#ids.size + 1));
    return id;
  }

  /** A thing that happens once is there for a moment and fades. If it swells again, it has happened again. */
  #strike(key: string, { loud, hz }: Noise, once: boolean): number {
    const last = this.#seen.get(key);
    const again = last === undefined || last.frame < this.#frame - GAP || loud > last.loud + 0.08 || hz > last.hz + 0.3;
    const strikes = (last?.strikes ?? 0) + (once && again ? 1 : 0);
    this.#seen.set(key, { loud, hz, strikes, frame: this.#frame });
    return once ? strikes : 0;
  }
}

/** Frames a seat stays empty after its last noise, until that has rung out and may be moved. */
const EMPTY = 12;

/** Gives out a fixed number of seats. Whoever has one keeps it until somebody much louder comes. */
export class Seats {
  readonly #keys: (string | null)[];
  readonly #since: number[];

  constructor(count: number) {
    this.#keys = Array.from({ length: count }, () => null);
    this.#since = this.#keys.map(() => EMPTY);
  }

  /** `all`: what wants to be heard and how loud it arrives. Returns who sits where. */
  seat(all: readonly { key: string; heard: number }[]): readonly (string | null)[] {
    const keys = this.#keys;
    const rank = new Map(all.map(({ key, heard }) => [key, heard * (keys.includes(key) ? 1.5 : 1)]));
    const chosen = [...rank].sort((a, b) => b[1] - a[1]).slice(0, keys.length).map(([key]) => key);
    keys.forEach((key, i) => {
      this.#since[i]!++;
      if (key === null || chosen.includes(key)) return;
      keys[i] = null;
      this.#since[i] = 0;
    });
    for (const key of chosen) {
      if (keys.includes(key)) continue;
      const free = keys.findIndex((one, i) => one === null && this.#since[i]! >= EMPTY);
      if (free >= 0) keys[free] = key;
    }
    return keys;
  }
}

/** Below this share of the loudest noise, or below this alone, nobody would hear it past the rest. */
const DROWNED = 0.05;
const FAINT = 0.015;

/** The voice of the engine gives these to the air already, from the same numbers. */
function inEngine({ kind, sync, rate }: Noise): boolean {
  return kind === 'miss' || (kind === 'tick' && sync === 'cam' && rate > 1) || (kind === 'whine' && sync === 'crank');
}

export interface Placed {
  note: AirNote | null;
  /** In the car's own space. */
  spot: Spot;
}

/** Which noises reach the air, how loud, and from where. Without a browser, so that tools use it too. */
export class InAir {
  readonly #metal: Metal;
  readonly #listener = new Listener();
  readonly #seats = new Seats(NOISE_OUTPUTS.length);
  /** Per node: the loudest way out, and the middle of all places where it comes out. */
  readonly #out = new Map<NodeId, { share: number; spot: Spot }>();
  readonly #spots: Spot[] = NOISE_OUTPUTS.map(() => [0, 0, 0]);

  constructor(metal: Metal) {
    this.#metal = metal;
  }

  /** `ear` in the car's own space. */
  hear(signals: Signals, ear: Spot, ahead = 0): Placed[] {
    const groups = this.#listener.gather({ ...signals, noises: signals.noises.filter((one) => !inEngine(one)) }, ahead);
    const all = groups.map((group) => {
      const { share, spot } = this.#radiates(group.at);
      const away = Math.hypot(spot[0] - ear[0], spot[1] - ear[1], spot[2] - ear[2]);
      return { key: group.key, group, share, spot, heard: group.loud * share * distanceGain(away) };
    });
    const floor = Math.max(FAINT, DROWNED * Math.max(0, ...all.map(({ heard }) => heard)));
    const by = new Map(all.map((one) => [one.key, one]));
    return this.#seats.seat(all.filter(({ heard }) => heard > floor)).map((key, i) => {
      const one = key === null ? undefined : by.get(key);
      if (one === undefined) return { note: null, spot: this.#spots[i]! };
      this.#spots[i] = one.spot;
      return { note: { ...one.group.note, share: one.share }, spot: one.spot };
    });
  }

  #radiates(node: NodeId): { share: number; spot: Spot } {
    let out = this.#out.get(node);
    if (out === undefined) {
      const { spec: { nodes }, plan: { reach } } = this.#metal;
      let share = 0;
      let sum = 0;
      const spot: [number, number, number] = [0, 0, 0];
      for (const [to, arrives] of reach.get(node) ?? []) {
        const { at, air } = nodes[to]!;
        const gives = arrives * air;
        share = Math.max(share, gives);
        // Loudness squared: the ear puts a sound where most of its power comes from.
        sum += gives * gives;
        for (const k of [0, 1, 2] as const) spot[k] += gives * gives * at[k];
      }
      out = { share, spot: sum > 0 ? [spot[0] / sum, spot[1] / sum, spot[2] / sum] : [...nodes[node]!.at] };
      this.#out.set(node, out);
    }
    return out;
  }
}

/** What the voice of the engine gets. Blowing ports, loose tappets and bangs are noises, and would sound twice. */
export function engineOf(signals: Signals, state: EngineState, ahead: number): Partial<EngineParams> {
  const { spark, heat, hole, oil, starter, fan } = signals.engine;
  return engineParams(signals, { spark, heat, hole, oil, starter, fan, pops: 0, ...state }, ahead);
}

/** Where the four outputs of the engine are, in the car's own space. */
export function engineSpots({ spec: { nodes, slots, engine, exhaust, electric } }: Metal): Record<'block' | 'intake' | 'starter' | 'exhaust', Spot> {
  const of = (slot: string): Spot => nodes[slots[slot]!.node]!.at;
  const top = of(engine.cover);
  return { block: [top[0], top[1] - 0.05, top[2]], intake: of(engine.carb), starter: of(electric.starter), exhaust: nodes[exhaust.tail]!.at };
}

/** Seconds a message waits on average until the audio thread begins its next piece of sound. */
export const QUEUE = 0.0013;

export class Machine {
  readonly #graph: AudioGraph;
  readonly #engine: VoiceHandle<'engine'>;
  readonly #noise: VoiceHandle<'noise'>;
  readonly #air: InAir;
  readonly #spots: Record<string, Spot>;
  readonly #state: EngineState;
  #at: Spot = [0, 0, 0];
  #turn: readonly [cos: number, sin: number] = [1, 0];
  /** Where each noise sits, in the car's own space. */
  readonly #sits: (Spot | null)[] = NOISE_OUTPUTS.map(() => null);
  /** It stands there without a sound, and has said so. */
  #silent = false;

  constructor(graph: AudioGraph, metal: Metal, state: EngineState = {}) {
    this.#graph = graph;
    this.#air = new InAir(metal);
    this.#spots = engineSpots(metal);
    this.#state = state;
    this.#engine = graph.voice('engine', { spots: this.#spots });
    this.#noise = graph.voice('noise', { spots: Object.fromEntries(NOISE_OUTPUTS.map((name) => [name, this.#spots['block']!])) });
  }

  /** Where the car is: its middle on the ground, and how far it is turned round, as three.js turns things. */
  stand(at: Spot, turn = 0): void {
    this.#at = at;
    this.#turn = [Math.cos(turn), Math.sin(turn)];
    for (const [name, spot] of Object.entries(this.#spots)) this.#engine.move(name, this.#world(spot));
    this.#sits.forEach((spot, i) => { if (spot) this.#noise.move(NOISE_OUTPUTS[i]!, this.#world(spot)); });
  }

  /** Once per frame. `ear` is where the player's head is, `state` what no signal says: the bonnet. */
  hear(signals: Signals, ear: Spot, state: EngineState = {}): void {
    const ahead = this.#graph.latency + QUEUE;
    const placed = this.#air.hear(signals, this.#home(ear), ahead);
    const silent = signals.rpm === 0 && !signals.engine.starter && placed.every(({ note }) => note === null);
    if (silent && this.#silent) return;
    this.#silent = silent;
    this.#engine.set(engineOf(signals, { ...this.#state, ...state }, ahead));
    placed.forEach(({ note, spot }, i) => {
      if (note === null || this.#sits[i] === spot) return;
      this.#sits[i] = spot;
      // The seat was empty until now, so nobody hears it jump.
      this.#noise.move(NOISE_OUTPUTS[i]!, this.#world(spot), 0);
    });
    this.#noise.set({ notes: placed.map(({ note }) => note) });
  }

  stop(): void {
    this.#engine.stop();
    this.#noise.stop();
  }

  #world([x, y, z]: Spot): Spot {
    const [c, s] = this.#turn;
    const [a, b, d] = this.#at;
    return [a + x * c + z * s, b + y, d - x * s + z * c];
  }

  #home([x, y, z]: Spot): Spot {
    const [c, s] = this.#turn;
    const [a, b, d] = this.#at;
    return [(x - a) * c - (z - d) * s, y - b, (x - a) * s + (z - d) * c];
  }
}
