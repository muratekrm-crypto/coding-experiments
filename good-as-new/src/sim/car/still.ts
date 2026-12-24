/** A machine at rest: the numbers every car begins with. */
import type { Bounce, CarSpec, LiveState, Ride, Swing } from './types.ts';

export const flat = (): Ride => {
  const axle = (): Bounce => ({ body: 0, rises: 0, wheels: 0, jumps: 0, bump: 0 });
  return { front: axle(), rear: axle(), roll: 0, rolls: 0, sway: 0, surge: 0 };
};

export const hanging = (): Swing => ({ up: 0, rises: 0, along: 0, goes: 0, knock: 0 });

/** What only a car on the loop has any use for. A save from before there was a loop knows nothing of it. */
export function offTheRoad(): Pick<LiveState, 'road' | 'hold' | 'under' | 'ride' | 'pipe' | 'finger' | 'soap'> {
  return {
    road: null, hold: { gas: 0, brake: 0, steer: 0, clutch: 0, gear: null, engine: true }, under: 'asphalt',
    ride: flat(), pipe: hanging(), finger: null, soap: null,
  };
}

/** Iron with water round it. A save from before iron could bake knows nothing of it. */
export const cool = (): Pick<LiveState, 'bakes' | 'ticks' | 'stream'> => ({ bakes: 0, ticks: 0, stream: null });

export function still(spec: CarSpec, odo: number, dice: number): LiveState {
  return {
    awake: false,
    controls: { key: 'off', throttle: 0, clutch: 0, brake: 0, choke: 0, gear: 0, handbrake: true, lights: false, steer: 0 },
    wheel: { wish: 'nothing', aim: 0, time: 0, tries: 0, foot: 0 },
    world: { rain: 0, slope: 0, cargo: 0 },
    running: false, rpm: 0, crank: 0.27, surge: 0,
    cylinders: spec.engine.cylinders.map(() => ({ fill: 0, gas: 0, work: 0, push: 0, mean: 1, snap: 0, soaked: 0, dead: false, gone: 0 })),
    manifold: 1, film: 0, bowl: 1, unburnt: 0, pop: 0,
    volts: 12.4, amps: 0, polar: 0, magnet: 0, drops: false, clicks: 0, pull: 0,
    slip: 0, belt: 0,
    water: 0, vents: 0, boiling: false, oil: 0,
    speed: 0, rolled: 0,
    mean: { rpm: 0, fill: 0, fuel: 0, raw: 0, drips: 0, mixture: 0, uneven: 0 },
    smell: { rubber: 0, petrol: 0, sweet: 0, oil: 0, exhaust: 0, paint: 0 },
    ...cool(),
    due: 0, worn: odo, dice,
    ...offTheRoad(),
  };
}
