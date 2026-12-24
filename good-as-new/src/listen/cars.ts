/**
 * Every tape with a car on it. There are always two of them, the one that is ill and the same one in
 * good health. Both run all the time and get the same foot, the same road and the same weather, so
 * whoever changes over hears only what the trouble adds.
 */
import type { PlaceId, Spot } from '../audio/graph.ts';
import { Machine } from '../audio/machine.ts';
import { Rod } from '../audio/rod.ts';
import type { EarId } from '../content/listen.ts';
import { lineOf } from '../sim/car/lane.ts';
import { gearFor } from '../sim/car/machine/road.ts';
import { drivePace } from '../sim/drive/pace.ts';
import { setOut } from '../sim/drive/trip.ts';
import { drive, fork, signals, stepCar } from '../sim/index.ts';
import type { CarRun, NodeId, Signals } from '../sim/index.ts';
import { BROKEN, KINDS } from '../../tools/audio/scenes-noises.ts';
import { bring, coldIdle, hotIdle } from '../../tools/sim/lab.ts';
import type { Playing, Setting, Source } from './play.ts';

const STEP = 1 / 120;
/** Seconds between two looks at the road. */
const THINKS = 0.1;

type StandId = Exclude<EarId, 'shop' | 'street'>;
const STANDS: Readonly<Record<StandId, { at: Spot; ahead: Spot; place: PlaceId }>> = {
  front: { at: [0.15, 1.62, -2.2], ahead: [0, 0, 1], place: 'shop' },
  behind: { at: [0.9, 1.62, 3.75], ahead: [0, 0, -1], place: 'outside' },
  seat: { at: [-0.35, 1.15, 0.4], ahead: [0, 0, -1], place: 'cabin' },
  rod: { at: [0.15, 1.62, -2.2], ahead: [0, 0, 1], place: 'shop' },
};

type State = 'cold' | 'warm' | 'off';
/** What somebody does with the car at second `t` of a round. Leaves the revs alone when it returns nothing. */
type Cue = (run: CarRun, t: number) => number | undefined;

export interface Story {
  /** The trouble as the simulation breaks it. */
  cause?: string;
  state?: State;
  /** Changes the ill one so that it is as bad as chosen. */
  worsen?: (run: CarRun, choice: string) => void;
  /** Done to both. */
  prepare?: (run: CarRun) => void;
  /** Kept as it is, however long somebody listens. Done to both, all the time. */
  keep?: (run: CarRun) => void;
  /** Seconds after which it all happens again. `once`: it doesn't. */
  round?: number;
  once?: boolean;
  /** Gives the revs the foot asks for, 0 for none. */
  cue?: Cue;
  /** What the dial means. The foot, if it isn't said. */
  turn?: (run: CarRun, dial: number) => void;
  /** Where on the loop it drives, how many metres before that it begins, and where it can no longer be heard. */
  road?: { place: string; before: number };
  /** Adds what no car of the simulation does yet. */
  bend?: (now: Signals, t: number) => Signals;
  /** Where the rod stands. */
  rod?: NodeId | ((choice: string) => NodeId);
}

const cars = new Map<string, CarRun>();
function kept(key: string, make: () => CarRun): CarRun {
  let car = cars.get(key);
  if (car === undefined) cars.set(key, (car = make()));
  return fork(car);
}

/** The same car every time. It takes a while to live through its twelve days, but only once. */
function broughtIn(cause: string | null, state: State): CarRun {
  return kept(`${cause}/${state}`, () => {
    const car = bring(cause, 3);
    if (state === 'off') return car;
    return (state === 'cold' ? coldIdle : hotIdle)(car);
  });
}

function both({ cause, state = 'cold', prepare, worsen }: Story, choice: string): [CarRun, CarRun] {
  const [ill, well] = [cause ?? null, null].map((name) => {
    const run = broughtIn(name, state);
    prepare?.(run);
    return run;
  }) as [CarRun, CarRun];
  worsen?.(ill, choice);
  return [ill, well];
}

function foot(run: CarRun, rpm: number): void {
  if (!run.live.running || run.live.wheel.wish === 'stop') return;
  Object.assign(run.live.wheel, rpm < 900 ? { wish: 'idle' } : { wish: 'rev', aim: rpm });
}

export function turnKey(run: CarRun): void {
  run.live.controls.key = 'off';
  Object.assign(run.live.wheel, { wish: 'start', time: 0, tries: 0, foot: 0 });
}

/** Already rolling, in the gear one would be in, so many metres before a place. */
function setOff(run: CarRun, { place, before }: { place: string; before: number }): void {
  const { live, kit: { loop }, spec: { road: spec } } = run;
  setOut(run);
  const lane = loop.lanes[0];
  const line = lineOf(loop, lane);
  live.road!.along = (lane.places[place]!.from - before + line.long) % line.long;
  live.speed = Math.sqrt(line.easy[Math.floor(live.road!.along / lane.step)]!);
  const { gear, rpm } = gearFor(run, live.speed, 0, 0.3);
  Object.assign(live.controls, { gear, clutch: 0 });
  live.rpm = Math.min(rpm, 60 * (live.speed / (spec.wheel * 2 * Math.PI)) * spec.gears[gear - 1]!);
}

/** Two and a half seconds of idle, then a foot, then idle again. */
export const press: Cue = (_, t) => (t < 2.5 ? 0 : t < 4.4 ? 2500 : 0);

/** One pair of cars on the road or in the shop, without a sound yet. Also what the levels are measured with. */
export class Pair {
  readonly runs: [CarRun, CarRun];
  readonly #story: Story;
  readonly #choice: string;
  #left = 0;
  #t = 0;
  #think = 0;
  #aim = 0;
  /** How warm and how full they were when somebody began to listen. */
  readonly #was: { engine: number; exhaust: number; level: number }[];

  constructor(story: Story, choice: string) {
    this.#story = story;
    this.#choice = choice;
    this.runs = both(story, choice);
    if (story.road) for (const run of this.runs) setOff(run, story.road);
    this.#was = this.runs.map(({ car }) => ({ engine: car.heat.engine, exhaust: car.heat.exhaust, level: car.fluids.coolant.level }));
  }

  /** What the foot asks for. */
  get aim(): number { return Math.max(800, this.#aim); }

  /** False once a story that is told only once is over. */
  step(dt: number, dial: number | null): boolean {
    const { round = 7, once = false, cue, road, keep, turn } = this.#story;
    this.#left = Math.min(this.#left + dt, 0.1);
    for (; this.#left >= STEP; this.#left -= STEP) {
      if (this.#t >= round) {
        if (once) return false;
        this.#t = 0;
        // The same bend again, for whoever wants to hear it once more.
        if (road) for (const run of this.runs) setOff(run, road);
        if (this.#story.state === 'off') both(this.#story, this.#choice).forEach((run, i) => { this.runs[i] = run; });
      }
      const thinks = this.#think <= 0;
      this.#think = thinks ? THINKS : this.#think - STEP;
      this.runs.forEach((run, i) => {
        if (road) {
          if (thinks) drivePace(run, THINKS);
        } else {
          const asked = cue?.(run, this.#t);
          if (dial !== null && turn) turn(run, dial);
          const aim = dial !== null && !turn ? dial : asked;
          if (aim !== undefined) {
            this.#aim = aim;
            foot(run, aim);
          }
          // Nobody who takes their time should find that it has healed or run dry meanwhile.
          const { engine, exhaust, level } = this.#was[i]!;
          if (!turn && !once && this.#story.state !== 'off') Object.assign(run.car.heat, { engine, exhaust });
          run.car.fluids.coolant.level = level;
        }
        keep?.(run);
        drive(run, STEP);
        stepCar(run, STEP);
      });
      this.#t += STEP;
    }
    return true;
  }

  signals(side: 0 | 1): Signals {
    const now = signals(this.runs[side]);
    const { bend } = this.#story;
    return side === 0 && bend ? bend(now, this.#t) : now;
  }
}

/** Makes the car ahead of time, for a finger that is already above the button. */
export function warmUp(story: Story): void {
  for (const cause of [story.cause ?? null, null]) broughtIn(cause, story.state ?? 'cold');
}

export const car = (story: Story): Source => (graph, setting) => {
  const pair = new Pair(story, setting.choice);
  const machine = new Machine(graph, pair.runs[0], { character: 'saloon' });
  const rod = new Rod(graph, pair.runs[0]);
  machine.stand([0, 0, 0]);
  let ear: EarId | null = null;
  const stand = (id: EarId): (typeof STANDS)[StandId] => {
    const where = STANDS[id as StandId];
    if (id === ear) return where;
    ear = id;
    graph.listen(where.at, where.ahead);
    graph.place(where.place);
    if (id === 'rod') rod.touch(typeof story.rod === 'function' ? story.rod(setting.choice) : story.rod ?? 'rocker');
    else rod.lift();
    return where;
  };
  return {
    get dial() { return pair.aim; },
    tick(dt: number, now: Setting) {
      const goes = pair.step(dt, now.touched ? now.dial : null);
      const { at } = stand(now.ear);
      const heard = pair.signals(now.side);
      machine.hear(heard, at);
      rod.hear(heard);
      return goes;
    },
    stop() {
      rod.lift();
      machine.stop();
      rod.stop();
    },
  } satisfies Playing;
};

// ---------------------------------------------------------------------------------------------
// The stories
// ---------------------------------------------------------------------------------------------

/** One of three numbers, by how bad it shall be. */
const by = (choice: string, hardly: number, clear: number, bad: number): number => (choice === 'hardly' ? hardly : choice === 'bad' ? bad : clear);
const each = (run: CarRun, slot: string, act: (part: CarRun['car']['parts'][string]) => void): void => {
  for (const [name, part] of Object.entries(run.car.parts)) if (name.replace(/_\w+$/, '') === slot || name === slot) act(part);
};
/** The one of several that the cause has picked. */
const worst = (run: CarRun, slot: string, what: 'dirt' | 'damage' | 'adjust', value: number, also?: number): void => {
  const sorted = Object.entries(run.car.parts).filter(([name]) => name.startsWith(slot)).sort(([, a], [, b]) => b[what] - a[what]);
  sorted[0]![1][what] = value;
  if (also !== undefined) sorted[1]![1][what] = also;
};
const lights = (run: CarRun): void => { run.live.controls.lights = true; };
const wet = (run: CarRun): void => { run.car.grime['plugs']!.wet = 1; };
/** Something lies in the car that doesn't belong there. */
const lay = (run: CarRun, what: string, where: string): void => {
  run.car.strangers = [{ what, where, whose: null, at: [0, 0, 0], goes: [0, 0, 0], knock: 0 }];
};
const startAt = (when: number): Cue => (run, t) => {
  if (Math.abs(t - when) < STEP * 0.51) turnKey(run);
  return undefined;
};
/** Slowly up through all the revs and down again: a loose sheet of tin answers to only a few of them. */
const sweep: Cue = (_, t) => 1500 + 1600 * Math.sin((Math.PI * t) / 7) ** 2;

const shield = (run: CarRun, turn: number): void => {
  for (const n of [1, 2, 3]) run.car.bolts[`shield_screw_${n}`]!.turn = turn;
};

export const TROUBLES = {
  belt_slack: { cause: 'belt_slack', prepare: lights, cue: press, rod: 'belt', worsen: (run, how) => { run.car.parts['belt']!.wear = by(how, 0.43, 0.5, 0.58); } },
  alt_bearing: { cause: 'alt_bearing', cue: press, rod: 'alternator', worsen: (run, how) => { run.car.parts['alternator']!.damage = by(how, 0.3, 0.65, 1); } },
  pump_bearing: { cause: 'pump_bearing', cue: press, rod: 'pump', worsen: (run, how) => { run.car.parts['water_pump']!.damage = by(how, 0.35, 0.7, 1); } },
  tappet_loose: { cause: 'tappet_loose', cue: press, rod: 'rocker', worsen: (run, how) => worst(run, 'tappet', 'adjust', by(how, 0.4, 0.62, 0.95)) },
  manifold_leak: { cause: 'manifold_leak', cue: press, rod: 'manifold', worsen: (run, how) => { run.car.parts['manifold_gasket']!.damage = by(how, 0.08, 0.32, 0.95); } },
  plug_fouled: {
    // A plug that is only a little sooty burns itself clean after a few seconds. Then it gets dirty again.
    cause: 'plug_fouled', rod: 'tail', cue: (run, t) => {
      const dirt = Object.values(run.car.parts).filter(({ kind }) => kind === 'plug').map((plug) => plug.dirt);
      if (t < STEP && Math.max(...dirt) > 0.3 && Math.max(...dirt) < 0.55) worst(run, 'plug', 'dirt', 0.48);
      return 0;
    }, worsen: (run, how) => worst(run, 'plug', 'dirt', by(how, 0.48, 0.92, 0.95), how === 'bad' ? 0.94 : undefined),
  },
  lead_cracked: { cause: 'lead_cracked', prepare: wet, keep: wet, cue: () => 0, rod: 'plugs', worsen: (run, how) => worst(run, 'lead', 'damage', by(how, 0.46, 0.78, 0.84), how === 'bad' ? 0.8 : undefined) },
  points_worn: {
    cause: 'points_worn', state: 'off', round: 12, rod: 'dist',
    cue: (run, t) => { startAt(0.1)(run, t); return t > 7 ? (t < 8.6 ? 3600 : 0) : undefined; },
    worsen: (run, how) => { const wear = by(how, 0.6, 0.74, 0.82); Object.assign(run.car.parts['points']!, { wear, adjust: 0.36 - 0.13 * wear }); },
  },
  clamp_dirty: {
    cause: 'clamp_dirty', state: 'off', round: 4.5, cue: startAt(0.1), rod: 'starter',
    worsen: (run, how) => { for (const clamp of ['clamp_pos', 'clamp_neg']) Object.assign(run.car.parts[clamp]!, { dirt: by(how, 0.6, 0.72, 0.99), adjust: by(how, 0.5, 0.42, 0.14) }); },
  },
  hose_split: { cause: 'hose_split', state: 'warm', cue: press, rod: 'hoses', worsen: (run, how) => worst(run, 'hose_', 'damage', by(how, 0.28, 0.4, 0.7)) },
  vacuum_leak: { cause: 'vacuum_leak', state: 'warm', cue: press, rod: 'carb', worsen: (run, how) => { run.car.parts['vac_pipe']!.damage = by(how, 0.12, 0.3, 0.44); } },
  cap_weak: { cause: 'cap_weak', state: 'warm', prepare: (run) => BROKEN['cap_weak']!.prepare!(run), cue: () => 0, rod: 'radiator' },
  hanger_broken: { cause: 'hanger_broken', road: { place: 'grating', before: 8 }, round: 8, worsen: (run, how) => {
    worst(run, 'hanger_', 'damage', by(how, 0.2, 1, 1));
    if (how === 'bad') each(run, 'hanger', (hanger) => { hanger.damage = Math.max(0.6, hanger.damage); });
  } },
  boot_roller: { road: { place: 'quince', before: 25 }, round: 8.5, worsen: (run, how) => lay(run, how === 'hardly' ? 'marble' : how === 'bad' ? 'tin_can' : 'bottle', 'boot') },
  loose_tin: { cue: sweep, rod: 'pipe', worsen: (run, how) => shield(run, by(how, 0.56, 0.3, 0.1)) },
  tool_left: { road: { place: 'quince', before: 25 }, round: 8.5, worsen: (run, how) => {
    lay(run, how === 'hardly' ? 'bolt' : 'spanner', how === 'hardly' ? 'battery' : 'bulkhead');
    if (how === 'bad') run.car.strangers.push({ what: 'screwdriver', where: 'bulkhead', whose: null, at: [0.2, 0, 0], goes: [0, 0, 0], knock: 0 });
  } },
} satisfies Record<string, Story>;

/** The twelve kinds, each from a car that really does it, except the knock. */
export const NOISES = {
  noise_tick: TROUBLES.tappet_loose,
  noise_knock: { cue: press, rod: 'sump', bend: (now, t) => KINDS.knock.bend!(now, t) },
  noise_squeal: TROUBLES.belt_slack,
  noise_growl: TROUBLES.alt_bearing,
  noise_hiss: TROUBLES.vacuum_leak,
  noise_hum: { road: { place: 'straight', before: 40 }, round: 9, worsen: (run) => { run.car.parts[run.plan.bearings[0]!]!.damage = 0.95; } },
  noise_whine: { cue: press, rod: 'belt', worsen: (run) => { run.car.parts['alternator']!.adjust = 2.6; } },
  noise_clunk: { ...TROUBLES.boot_roller, worsen: (run) => lay(run, 'melon', 'boot') },
  noise_rattle: TROUBLES.loose_tin,
  noise_scrape: { ...TROUBLES.tool_left, worsen: (run) => lay(run, 'spanner', 'bulkhead') },
  noise_pop: { cause: 'points_worn', state: 'warm', round: 6, rod: 'tail', cue: (_, t) => (t < 1.2 ? 0 : t < 2.9 ? 3900 : 0) },
  noise_miss: TROUBLES.plug_fouled,
} satisfies Record<string, Story>;

const heat = (run: CarRun, degrees: number): void => { run.car.heat.engine = degrees; };
/** Slowly up, a moment at the top, and quickly down. */
const climb: Cue = (_, t) => (t < 1.5 ? 0 : t < 6 ? 900 + (2900 * (t - 1.5)) / 4.5 : 0);
export const ENGINES = {
  start_cold: { state: 'off', once: true, round: 7, cue: startAt(0.1) },
  idle: { cue: () => 0, turn: heat },
  idle_warm: { state: 'warm', cue: () => 0 },
  revs: { round: 8.5, cue: climb },
  blip: { round: 2.6, cue: (_, t) => (t > 0.9 && t < 1.5 ? 3300 : 0) },
  switch_off: { once: true, round: 4.5, cue: (run, t) => { if (t >= 1.8 && t < 1.8 + STEP) Object.assign(run.live.wheel, { wish: 'stop' }); return undefined; } },
  seat: { round: 8.5, cue: climb },
  behind: { round: 8.5, cue: climb },
  rod: { round: 8.5, cue: climb, rod: (choice) => choice as NodeId },
  driving: { road: { place: 'cobbles', before: 60 }, round: 60 },
} satisfies Record<string, Story>;
