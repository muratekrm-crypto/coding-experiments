/** Parameter scripts: short performances for each voice, the same ones every time. */
import type { CharacterId, EngineParams } from '../../src/audio/dsp/engine.ts';
import { CHARACTERS } from '../../src/audio/dsp/engine.ts';
import type { SquealParams } from '../../src/audio/dsp/squeal.ts';
import type { VoiceKind, VoiceParams } from '../../src/audio/worklet/voices.ts';
import { Drive, parked } from './drive.ts';
import type { Controls } from './drive.ts';
import type { EarId } from './mix.ts';
import { AMBIENCE_SCENES } from './scenes-ambience.ts';
import { FOLEY_SCENES } from './scenes-foley.ts';
import { MUSIC_SCENES } from './scenes-music.ts';
import { VOICE_SCENES } from './scenes-voices.ts';

export interface Scene {
  name: string;
  about: string;
  seconds: number;
  /** Seconds the first frame is held before the sound counts, for scenes that open in full swing. */
  lead?: number;
  /** Where the listener stands. At the open bonnet unless said otherwise. */
  ear?: EarId;
  /** Turns per minute, where they stay the same throughout. */
  rpm?: number;
  /** Parameters per voice for one frame. Called in order, sixty times a second. */
  start(): (t: number, dt: number) => { [K in VoiceKind]?: Partial<VoiceParams[K]> };
}

type Cue = (t: number, car: Controls) => Partial<EngineParams> | void;

/** Somebody sits in a car and does something with it. */
function driven(name: string, about: string, seconds: number, cue: Cue, setup: Partial<Controls> = {}, ear: EarId = 'bonnet'): Scene {
  return {
    name,
    ear,
    about,
    seconds,
    lead: setup.on ? 1.5 : 0,
    start() {
      const car: Controls = { ...parked(), ...setup };
      const drive = new Drive();
      // Already idling when the scene opens, unless it is about starting.
      if (car.on) {
        car.key = true;
        for (let t = 0; t < 1.6; t += 1 / 60) drive.tick(1 / 60, car);
        car.key = false;
        for (let t = 0; t < 4; t += 1 / 60) drive.tick(1 / 60, car);
      }
      return (t, dt) => {
        const extra = cue(t, car) ?? {};
        return { engine: { ...drive.tick(dt, car), ...extra } };
      };
    },
  };
}

/** The engine held at one speed, as on a test bench. */
export function steady(name: string, about: string, rpm: number, params: Partial<EngineParams> = {}, seconds = 8, ear: EarId = 'bonnet'): Scene {
  return { name, about, seconds, lead: 1.5, rpm, ear, start: () => () => ({ engine: { rpm, crank: NaN, heat: 1, ...params } }) };
}

const ramp = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (t - from) / (to - from)));
const pressed = (t: number, from: number, to: number, attack = 0.08, release = 0.1) =>
  Math.min(ramp(t, from, from + attack), 1 - ramp(t, to, to + release));

const start: Cue = (t, car) => {
  car.on = t > 0.3;
  car.key = t > 0.4 && t < 3.4;
};

/** The belt alone, or over an idling engine. */
function belt(name: string, about: string, seconds: number, cue: (t: number) => Partial<SquealParams>, over = false): Scene {
  return {
    name,
    about,
    seconds,
    lead: over ? 1.5 : 0,
    start: () => {
      let crank = 0;
      return (t, dt) => {
        const params = { rpm: 850, load: 0.4, rough: 0.3, ...cue(t) };
        crank = (crank + (params.rpm / 60) * dt) % 2;
        const squeal = { ...params, crank };
        return over ? { squeal, engine: { rpm: params.rpm, crank, heat: 1 } } : { squeal };
      };
    },
  };
}

export const SCENES: Scene[] = [
  belt('squeal', 'Belt alone: grips, chirps once a round, sings, screams, grips again', 14, (t) => ({
    slip: t < 11 ? ramp(t, 0.5, 9.5) : 1 - ramp(t, 11, 13),
    load: 0.35 + 0.4 * ramp(t, 5, 9),
  })),
  belt('squeal-chirp', 'One chirp per round of the belt', 5, () => ({ slip: 0.2 })),
  belt('squeal-scream', 'Slipping all the time under full load', 5, () => ({ slip: 1, load: 0.8 })),
  belt('squeal-wet', 'Water on a slipping belt: louder and ragged, then swimming, then dry again', 10, (t) => ({
    slip: 0.6,
    wet: t < 5 ? ramp(t, 2, 4.5) : 1 - ramp(t, 5.5, 9),
  })),
  belt('squeal-lamps', 'Over a running engine: lamps on at second 2, blip at second 5', 8, (t) => ({
    slip: 0.16 + 0.3 * ramp(t, 2, 2.2) + 0.5 * pressed(t, 5, 5.5, 0.15, 0.8),
    load: 0.25 + 0.4 * ramp(t, 2, 2.2),
    rpm: 850 + 1500 * pressed(t, 5, 5.3, 0.25, 1.4),
  }), true),
  driven('cold-start', 'Stone cold, choke out: long cranking, uneven catch, fast rough idle', 9, start, { heat: 0 }),
  driven('warm-start', 'Warm: two turns and it runs', 6, (t, car) => {
    car.on = t > 0.3;
    car.key = t > 0.4 && t < 1.6;
  }),
  driven('idle', 'Warm idle', 10, () => {}, { on: true }),
  driven('blip', 'Three quick stabs at the pedal', 8, (t, car) => {
    car.pedal = 0.8 * Math.max(pressed(t, 1, 1.18), pressed(t, 3, 3.22), 0.7 * pressed(t, 5.2, 5.6));
  }, { on: true }),
  driven('rev', 'Slowly up to 4,500 and down again', 12, (t, car) => {
    car.pedal = 0.36 * ramp(t, 1, 7) ** 1.3 * (1 - ramp(t, 8, 8.4));
  }, { on: true }),
  driven('load', 'Uphill with the pedal well down', 9, (t, car) => {
    car.hill = 0.85 * ramp(t, 0.8, 2);
    car.pedal = 0.9 * ramp(t, 0.8, 1.6);
  }, { on: true }),
  driven('overrun', 'Lifting off at speed: popping and burbling', 9, (t, car) => {
    car.hill = 0.45 * ramp(t, 0.5, 1.5) * (1 - ramp(t, 3.9, 4));
    car.pedal = 0.75 * pressed(t, 0.5, 4, 0.5, 0.08);
    return t > 4 ? { rpm: 800 + 2600 * (1 - ramp(t, 4, 8.5)) ** 1.2, crank: NaN, pops: 0.8 } : { pops: 0.8 };
  }, { on: true }, 'behind'),
  driven('dead-cylinder', 'Third cylinder dead from second 4 on', 10, (t, car) => {
    car.push = [1, 1, t > 4 ? 0 : 1, 1];
  }, { on: true }),
  driven('late-spark', 'Spark 22 degrees late from second 4 on, then a blip', 11, (t, car) => {
    car.spark = t > 4 ? 22 : 0;
    car.pedal = 0.7 * pressed(t, 8, 8.4);
  }, { on: true }),
  driven('manifold', 'Exhaust blowing at the third port from second 4 on, then a blip', 11, (t, car) => {
    car.pedal = 0.7 * pressed(t, 8, 8.3);
    return { gap: [0, 0, t > 4 ? 0.8 : 0, 0] };
  }, { on: true }),
  driven('silencer-hole', 'Hole in the silencer from second 4 on, then a blip', 11, (t, car) => {
    car.pedal = 0.7 * pressed(t, 8, 8.4);
    return { hole: t > 4 ? 0.8 : 0 };
  }, { on: true }),
  driven('silencer-behind', 'The same hole, heard from behind the car', 11, (t, car) => {
    car.pedal = 0.7 * pressed(t, 8, 8.4);
    return { hole: t > 4 ? 0.8 : 0 };
  }, { on: true }, 'behind'),
  driven('seat', 'Warm idle and a rise, heard from the driver\'s seat', 9, (t, car) => {
    car.pedal = 0.32 * ramp(t, 2, 6) * (1 - ramp(t, 7, 7.3));
  }, { on: true }, 'seat'),
  driven('tappet', 'Exhaust valve of cylinder 2 far too loose from second 4 on', 9, (t) => {
    return { lash: [0, 0, 0, t > 4 ? 0.8 : 0, 0, 0, 0, 0] };
  }, { on: true }),
  driven('stop', 'Key off: the last turns and the half turn back', 5, (t, car) => {
    car.on = t < 1.5;
  }, { on: true }),
  driven('flat-battery', 'Cranks slowly and never starts', 5, (t, car) => {
    car.key = t > 0.4 && t < 4.4;
  }, { battery: 0.45, heat: 0.2 }),
  steady('idle-800', 'Held at 800 per minute', 800),
  steady('dead-800', 'Held at 800, cylinder 3 dead', 800, { push: [1, 1, 0, 1] }),
  steady('dead-800-behind', 'The same from behind the car', 800, { push: [1, 1, 0, 1] }, 8, 'behind'),
  steady('dead-800-seat', 'The same from the driver\'s seat', 800, { push: [1, 1, 0, 1] }, 8, 'seat'),
  steady('dead-1500', 'Held at 1,500, cylinder 3 dead', 1500, { load: 0.3, push: [1, 1, 0, 1] }),
  steady('port-850', 'Held at 850, exhaust blowing at the second port', 850, { gap: [0, 0.7, 0, 0] }),
  steady('tappet-850', 'Held at 850, exhaust valve of cylinder 2 far too loose', 850, { lash: [0, 0, 0, 0.8, 0, 0, 0, 0] }),
  steady('steady-3000', 'Held at 3,000, light load', 3000, { load: 0.4 }),
  steady('dead-3000', 'Held at 3,000, cylinder 3 dead', 3000, { load: 0.4, push: [1, 1, 0, 1] }),
  steady('full-3000', 'Held at 3,000, floored', 3000, { load: 1, throttle: 1 }),
  steady('full-5000', 'Held at 5,000, floored', 5000, { load: 1, throttle: 1 }),
  ...(Object.keys(CHARACTERS) as CharacterId[]).map((id) => driven(`character-${id}`,
    `${CHARACTERS[id].label}: idle, blip, idle, rise, lift`, 12, (t, car) => {
      car.pedal = Math.max(0.75 * pressed(t, 3, 3.25), 0.34 * ramp(t, 5.5, 8.5) * (1 - ramp(t, 9, 9.2)));
    }, { on: true, character: id })),
  ...FOLEY_SCENES,
  ...MUSIC_SCENES,
  ...AMBIENCE_SCENES,
  ...VOICE_SCENES,
];
