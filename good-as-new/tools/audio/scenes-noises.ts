/** Cars to listen to: one for every kind of noise, and the ten causes of the simulation. */
import { cruise } from '../../src/sim/car/machine/index.ts';
import { fork } from '../../src/sim/index.ts';
import type { CarRun, NodeId, Noise, NoiseKind, Signals } from '../../src/sim/index.ts';
import { bring, coldIdle, hotIdle } from '../sim/lab.ts';
import type { PlayOptions } from './machine.ts';

/** The engine speed somebody's foot asks for. */
function foot(run: CarRun, rpm: number): void {
  Object.assign(run.live.wheel, rpm > 0 ? { wish: 'rev', aim: rpm } : { wish: 'idle' });
}
/** Idle, a rise and back. */
const rise = (t: number, run: CarRun): void => foot(run, t < 1.5 ? 0 : t < 3.5 ? 2600 : 0);

const cars = new Map<string, CarRun>();
/** The same car every time, and only made once. */
function kept(key: string, make: () => CarRun): CarRun {
  let car = cars.get(key);
  if (car === undefined) cars.set(key, (car = make()));
  return fork(car);
}
const healthy = (): CarRun => brokenCar(null, 'cold').run;

/** Adds a noise the simulation has no system for yet, in the words it would use. */
const with_ = (make: (signals: Signals, t: number) => Omit<Noise, 'hz'>) => (signals: Signals, t: number): Signals => {
  const noise = make(signals, t);
  const perSecond = { crank: signals.rpm / 60, cam: signals.rpm / 120, belt: signals.rpm / 60, wheel: signals.speed / 7.2, prop: signals.speed / 1.8, free: 1, event: 0 };
  return { ...signals, noises: [...signals.noises, { ...noise, hz: noise.rate * perSecond[noise.sync] }] };
};
/** Something that happens at these moments and dies away. */
const once = (t: number, ...times: number[]): number => Math.max(0, ...times.map((when) => (t >= when ? Math.exp((when - t) / 0.12) : 0)));

interface KindScene extends PlayOptions {
  car: () => CarRun;
  /** Where the rod stands. */
  at: NodeId;
  seconds?: number;
}

export const KINDS: Record<NoiseKind, KindScene> = {
  tick: { car: () => brokenCar('tappet_loose', 'cold').run, at: 'rocker', cue: rise },
  knock: { car: healthy, at: 'sump', cue: rise, bend: with_(({ load }) => ({ id: 'rod', kind: 'knock', at: 'sump', sync: 'crank', phase: 0.04, rate: 1, loud: 0.45 + 0.3 * load, bright: 0.2, rough: 0.3 })) },
  squeal: { car: () => brokenCar('belt_slack', 'cold').run, at: 'belt', cue: rise },
  growl: { car: () => brokenCar('alt_bearing', 'cold').run, at: 'alternator', cue: rise },
  hiss: { car: () => brokenCar('hose_split', 'warm').run, at: 'hoses' },
  hum: { car: healthy, at: 'hub_fl', seconds: 8, cue: (_, run) => foot(run, 2200), bend: (signals, t) => {
    const speed = 20 + 9 * t;
    const rolls = 2.5;
    return with_(() => ({ id: 'hub', kind: 'hum', at: 'hub_fl', sync: 'wheel', phase: 0, rate: 5, loud: 0.6 * Math.min(1, speed / 90), bright: 0.2, rough: 0.6 }))(
      { ...signals, speed, wheels: rolls * t + 0.625 * t * t }, t);
  } },
  whine: { car: healthy, at: 'belt', cue: rise, bend: with_((_, t) => ({ id: 'tight', kind: 'whine', at: 'belt', sync: 'belt', phase: 0, rate: 8, loud: t > 0 ? 0.5 : 0, bright: 0.7, rough: 0.05 })) },
  clunk: { car: healthy, at: 'gearbox', bend: with_((_, t) => ({ id: 'mount', kind: 'clunk', at: 'gearbox', sync: 'event', phase: 0, rate: 0, loud: 0.7 * once(t, 1, 2.2, 3.4), bright: 0.3, rough: 0.4 })) },
  rattle: { car: healthy, at: 'pipe', cue: rise, bend: with_(({ rpm }) => ({ id: 'shield', kind: 'rattle', at: 'pipe', sync: 'crank', phase: 0, rate: 1, loud: 0.6 * Math.exp(-(((rpm - 1900) / 420) ** 2)), bright: 0.65, rough: 0.7 })) },
  scrape: { car: healthy, at: 'radiator', cue: rise, bend: with_(() => ({ id: 'fan', kind: 'scrape', at: 'radiator', sync: 'belt', phase: 0.3, rate: 1.14, loud: 0.5, bright: 0.6, rough: 0.5 })) },
  pop: { car: healthy, at: 'tail', bend: with_((_, t) => ({ id: 'pop', kind: 'pop', at: 'tail', sync: 'event', phase: 0, rate: 0, loud: 0.8 * once(t, 1, 1.35, 3), bright: 0.4, rough: 0.6 })) },
  miss: { car: () => brokenCar('plug_fouled', 'cold').run, at: 'tail' },
};

interface Broken {
  /** Three places for the rod: its own, a neighbour, and one far away. */
  nodes: readonly [NodeId, NodeId, NodeId];
  /** Where its loudest noise starts, for those that make one all the time. */
  from?: NodeId;
  /** Cold or warm, whichever it is louder in. */
  when?: 'cold' | 'warm';
  seconds?: number;
  prepare?: (run: CarRun) => void;
  options?: PlayOptions;
}

export const BROKEN: Record<string, Broken> = {
  belt_slack: { nodes: ['belt', 'alternator', 'rocker'], from: 'belt', options: { cue: (t, run) => { run.live.controls.lights = t > 1; foot(run, t > 3 && t < 4 ? 2400 : 0); } } },
  alt_bearing: { nodes: ['alternator', 'pump', 'rocker'], from: 'alternator', options: { cue: rise } },
  pump_bearing: { nodes: ['pump', 'alternator', 'rocker'], from: 'pump', options: { cue: rise } },
  clamp_dirty: { nodes: ['starter', 'gearbox', 'battery'], prepare: (run) => {
    // Never the same way twice in life, but here it shall be one of the bad mornings.
    for (const clamp of ['clamp_pos', 'clamp_neg']) Object.assign(run.car.parts[clamp]!, { dirt: 0.97, adjust: 0.2 });
    Object.assign(run.live.wheel, { wish: 'nothing' });
    Object.assign(run.live.controls, { key: 'off' });
    Object.assign(run.live, { running: false, rpm: 0 });
  }, options: { cue: (t, run) => { if (Math.abs(t - 0.5) < 0.009) Object.assign(run.live.wheel, { wish: 'start', time: 0, tries: 0, foot: 0 }); } } },
  plug_fouled: { nodes: ['tail', 'block', 'plugs'] },
  lead_cracked: { nodes: ['plugs', 'rocker', 'manifold'], from: 'plugs', prepare: (run) => { run.car.grime['plugs']!.wet = 1; } },
  hose_split: { nodes: ['hoses', 'radiator', 'rocker'], from: 'hoses', when: 'warm' },
  cap_weak: { nodes: ['radiator', 'hoses', 'rocker'], prepare: (run) => {
    // Uphill in summer with four people and their luggage.
    if (run.car.heat.engine < 60) return;
    run.car.heat.ambient = 28;
    run.live.world.cargo = 460;
    for (let i = 0; i < 60 && !run.live.boiling; i++) cruise(run, 15, 10.5, 0.075, 0.6);
    run.live.speed = 0;
    run.live.controls.gear = 0;
    run.live.world.slope = 0;
    foot(run, 0);
  } },
  manifold_leak: { nodes: ['manifold', 'rocker', 'sump'], from: 'manifold', options: { cue: (t, run) => foot(run, t > 3 && t < 4 ? 2200 : 0) } },
  tappet_loose: { nodes: ['rocker', 'manifold', 'sump'], from: 'rocker', options: { cue: (t, run) => foot(run, t > 3 && t < 4 ? 2200 : 0) } },
};

/** Null: nothing is wrong with it. */
export function brokenCar(cause: string | null, state: 'cold' | 'warm'): { run: CarRun; options: PlayOptions } {
  const { prepare, options = {} }: Partial<Broken> = cause === null ? {} : BROKEN[cause]!;
  const run = kept(`${cause}/${state}`, () => {
    const car = (state === 'cold' ? coldIdle : hotIdle)(bring(cause, 3));
    prepare?.(car);
    return car;
  });
  return { run, options };
}
