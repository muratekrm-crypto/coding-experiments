/** Liquids, air, machines and everything big in the shop, each in three sizes, one after the other. */
import type { AirParams } from '../../src/audio/dsp/air.ts';
import type { MotorParams } from '../../src/audio/dsp/air-motor.ts';
import { Rand } from '../../src/audio/dsp/core.ts';
import { composeShop } from '../../src/audio/dsp/hit-shop.ts';
import type { ShopArgs, ShopEvent } from '../../src/audio/dsp/hit-shop.ts';
import type { Phrase } from '../../src/audio/dsp/hit.ts';
import type { Drop, LiquidParams } from '../../src/audio/dsp/liquid.ts';
import type { RainParams } from '../../src/audio/dsp/liquid-rain.ts';
import type { BedParams } from '../../src/audio/dsp/air-bed.ts';
import type { RubParams } from '../../src/audio/dsp/rub.ts';
import type { Scene } from './scenes.ts';

const ramp = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (t - from) / (to - from)));

/** Three takes, each `long` seconds with a pause behind it. `t` runs from 0 in each of them. */
function takes<P>(voice: 'liquid' | 'air', name: string, about: string, long: number, take: (t: number, which: number) => P | null, pause = 0.7): Scene {
  return {
    name,
    about,
    seconds: 3 * (long + pause),
    start: () => (t) => {
      const which = Math.min(2, Math.floor(t / (long + pause)));
      const within = t - which * (long + pause);
      const params = within < long ? take(within, which) : null;
      return params ? { [voice]: params } : {};
    },
  };
}

const liquid = (name: string, about: string, long: number, take: (t: number, which: number) => Partial<LiquidParams> | null) => takes('liquid', name, about, long, take);
const air = (name: string, about: string, long: number, take: (t: number, which: number) => Partial<AirParams> | null) => takes('air', name, about, long, take);

/** Drops and splashes at their times. */
function falling(name: string, about: string, seconds: number, drops: readonly Omit<Drop, 'id'>[]): Scene {
  return { name, about, seconds, start: () => () => ({ liquid: { drops: drops.map((drop, i) => ({ ...drop, id: i + 1 })) } }) };
}

/** The same event in three settings, `apart` seconds from each other. */
export function three<E extends ShopEvent>(event: E, about: string, apart: number, ...settings: [ShopArgs<E>, ShopArgs<E>, ShopArgs<E>]): Scene {
  return {
    name: event,
    about,
    seconds: 3 * apart,
    start() {
      const chance = new Rand(4711);
      const phrases: Phrase[] = [];
      return (t) => {
        while (phrases.length < 3 && phrases.length * apart <= t + 1e-6) {
          phrases.push({ id: phrases.length + 1, ...composeShop(event, chance, ...settings[phrases.length]!) });
        }
        return { hit: { phrases: [...phrases] } };
      };
    },
  };
}

function machine(name: string, about: string, seconds: number, run: (t: number) => Partial<MotorParams>): Scene {
  return { name, about, seconds, start: () => (t) => ({ motor: run(t) }) };
}

function weather(name: string, about: string, seconds: number, rain: (t: number) => Partial<RainParams>): Scene {
  return { name, about, seconds, lead: 4, start: () => (t) => ({ rain: rain(t) }) };
}

function outside(name: string, about: string, seconds: number, bed: (t: number) => Partial<BedParams>): Scene {
  return { name, about, seconds, lead: 3, start: () => (t) => ({ bed: bed(t) }) };
}

function rubbed(name: string, about: string, kind: RubParams['kind'], load = 0.6): Scene {
  return {
    name,
    about,
    seconds: 6,
    start: () => (t) => {
      const speed = [0.2, 0.55, 1][Math.floor(t / 2)] ?? 0;
      return t % 2 < 1.5 ? { rub: { kind, load, speed: speed * Math.abs(Math.sin((Math.PI * (t % 2)) / 0.75)) ** 0.6 } } : {};
    },
  };
}

const SIZES = [0.15, 0.5, 1] as const;

export const AMBIENCE_SCENES: Scene[] = [
  falling('drop-water', 'Drops into a puddle: 2, 4 and 6 mm, four of each', 7.5, SIZES.flatMap((_, k) => [0, 0.5, 1.1, 1.6].map((at) => ({ at: 2.5 * k + at, size: 2 + 2 * k })))),
  falling('splash', 'A handful, a jug, a bucketful', 4.5, SIZES.map((much, k) => ({ at: 1.5 * k, size: 5, much }))),
  liquid('pour-tea', 'Tea into a small glass, slow, normal, in a hurry: the note climbs as it fills', 3.2, (t, k) => ({ kind: 'pour', into: 'glass', thick: 0, flow: [0.1, 0.22, 0.4][k]!, fill: 0.88 * ramp(t, 0, 3.2) })),
  liquid('pour-oil', 'Cold oil into an engine: a thread, a stream, the tin upside down', 3.5, (t, k) => ({ kind: 'pour', into: 'engine', thick: 1, flow: SIZES[k]!, fill: 0.3 * ramp(t, 0, 3.5) })),
  liquid('pour-water', 'Water into a radiator from a can', 3.5, (t, k) => ({ kind: 'pour', into: 'radiator', thick: 0, flow: SIZES[k]!, fill: ramp(t, 0, 3.5) })),
  liquid('gurgle', 'A radiator runs out: at the end, in the middle, with the plug just out', 3, (_, k) => ({ kind: 'gurgle', into: 'bucket', thick: 0, flow: SIZES[k]!, fill: 0.2 })),
  liquid('gurgle-oil', 'Old oil into the drain tin', 3, (_, k) => ({ kind: 'gurgle', into: 'tin', thick: 0.8, flow: SIZES[k]!, fill: 0.3 })),
  liquid('gush', 'A hose lets go, with little, half and full pressure behind it', 3, (t, k) => ({ kind: 'gush', into: 'floor', flow: [0.35, 0.65, 1][k]! * (1 - 0.85 * ramp(t, 0.35, 2.8)) })),
  liquid('boil', 'It sings, it goes quiet, it rolls', 4, (_, k) => ({ kind: 'boil', into: 'kettle', flow: [0.35, 0.6, 1][k]!, fill: 0.6 })),
  liquid('tap', 'A tap into the sink: thin, half, fully open', 2.5, (_, k) => ({ kind: 'tap', into: 'sink', flow: SIZES[k]!, fill: 0.05 })),
  liquid('tap-bucket', 'A tap fills a bucket', 5, (t, k) => ({ kind: 'tap', into: 'bucket', flow: SIZES[k]!, fill: ramp(t, 0, 5) })),
  liquid('stir', 'Tea goes round', 2.5, (_, k) => ({ kind: 'stir', into: 'glass', flow: SIZES[k]!, fill: 0.85 })),

  air('hiss-hole', 'The same pressure through 0.5, 2 and 10 mm', 1.6, (_, k) => ({ kind: 'hiss', force: 0.33, size: [0.5, 2, 10][k]! })),
  air('hiss-pressure', 'The same hole at 0.2, 1 and 6 bar', 1.6, (_, k) => ({ kind: 'hiss', force: [0.033, 0.17, 1][k]!, size: 2 })),
  air('hiss-tyre', 'A tyre goes down', 4, (t, k) => ({ kind: 'hiss', force: 0.35 * (1 - ramp(t, 0, 4)) ** 1.4, size: [1, 3, 8][k]! })),
  air('steam', 'A radiator cap: a wisp, a gasp, a geyser', 2.6, (t, k) => ({ kind: 'steam', force: [0.25, 0.6, 1.1][k]! * (1 - 0.75 * ramp(t, 0.3, 2.5)) })),
  air('gun', 'The air gun: a touch, two puffs, held close', 1.6, (t, k) => (k === 1 && t > 0.35 && t < 0.6 ? null : { kind: 'gun', force: [0.4, 0.8, 1][k]!, size: [80, 40, 4][k]! })),
  air('breath', 'In and out: calm, after the stairs, after the gearbox', 2.8, (t, k) => {
    const within = t % 1.4;
    return within < 0.55 ? { kind: 'breath', force: SIZES[k]!, size: 0 } : within > 0.65 && within < 1.3 ? { kind: 'breath', force: SIZES[k]!, size: 10 } : null;
  }),
  air('fire', 'The stove: just lit, drawing, roaring', 6, (_, k) => ({ kind: 'fire', force: SIZES[k]! })),

  machine('compressor', 'It starts, fills its tank, cuts out and sighs', 11, (t) => ({ kind: 'compressor', on: t > 0.3 && t < 9, load: ramp(t, 1, 9) })),
  machine('lathe', 'Spindle on, three passes at three speeds, off', 20, (t) => ({ kind: 'lathe', on: t > 0.3 && t < 17.5, speed: SIZES[Math.min(2, Math.floor(t / 6))]!, load: t % 6 > 2 && t % 6 < 5 ? 0.6 : 0 })),
  machine('moped', 'Idle, pulling away, gone', 9, (t) => ({ kind: 'moped', on: t < 8, speed: 0.06 + 0.8 * ramp(t, 2, 6), load: t < 2 ? 0.1 : 0.9 - 0.7 * ramp(t, 5, 6) })),
  machine('car', 'Slow, faster, on a wet road', 9, (t) => ({ kind: 'car', on: t < 8.5, speed: t < 3 ? 0.25 : 0.6, load: t < 6 ? 0 : 1 })),
  machine('minibus', 'Idle, slow, faster', 9, (t) => ({ kind: 'minibus', on: t < 8.5, speed: [0, 0.3, 0.8][Math.min(2, Math.floor(t / 3))]!, load: 0 })),
  machine('impact', 'A loose nut, a normal one, a stubborn one', 5, (t) => ({ kind: 'impact', on: (t > 0.1 && t < 0.6) || (t > 1.4 && t < 2.2) || (t > 3 && t < 4.4), load: t < 1 ? 0.25 : t < 2.5 ? 0.6 : 1 })),
  machine('tube', 'Tube light, old', 3, (t) => ({ kind: 'tube', on: t > 0.2 && t < 2.6, load: 0.6 })),

  { name: 'shutter-up', about: 'Three pulls at the chain, 3 metres of shutter', seconds: 8, start: () => (t) => ({ shutter: { open: 0.33 * (ramp(t, 0.3, 1.9) + ramp(t, 2.4, 4)) + 0.34 * ramp(t, 4.5, 6.2), worn: 0.8 } }) },
  { name: 'shutter-down', about: 'Let down at three speeds', seconds: 13, start: () => (t) => ({ shutter: { open: 1 - 0.33 * (ramp(t, 0.3, 4) + ramp(t, 5, 7)) - 0.34 * ramp(t, 8.5, 9.5), worn: 0.8 } }) },
  three('shutter.land', 'Set down, let down, let go', 1.8, [0.1], [0.5], [1]),
  three('shutter.stop', 'The bar meets the stops', 1.4, [0.1], [0.5], [1]),
  three('bonnet.latch', 'Three times', 0.9, [], [], []),
  three('bonnet.stay', 'Three times', 1.2, [], [], []),
  three('bonnet.drop', 'Lowered, dropped by a hand, let go from the top', 1.6, [0.04], [0.4], [1]),
  three('car.open', 'Good, tired, hanging', 0.9, [1], [0.5], [0.1]),
  three('car.shut', 'A good door: pressed, shut, thrown', 1.2, [0.1, 1], [0.5, 1], [1, 1]),
  { ...three('car.shut', 'A bad door: pressed, shut, thrown', 1.2, [0.1, 0.1], [0.5, 0.1], [1, 0.1]), name: 'car.shut-bad' },
  three('door.open', 'Three times', 0.8, [], [], []),
  three('door.shut', 'The back door: pulled to, shut, slammed', 1.6, [0.1], [0.5], [1]),
  three('drawer.shut', 'Nearly empty, half full, full', 1.1, [0.5, 0.05], [0.5, 0.5], [0.8, 1]),
  three('stove.door', 'Gently, normally, in a hurry', 1, [0], [0.5], [1]),
  three('stove.log', 'Three logs', 1.2, [], [], []),
  three('tube.start', 'A new tube, an older one, an old one', 3.4, [0], [0.4], [1]),
  three('switch', 'Three times', 0.6, [], [], []),
  three('jack.pump', 'Nothing on it, one wheel, half a car', 1.1, [0], [0.5], [1]),
  three('paper.snap', 'Three times', 0.6, [], [], []),
  three('chalk.tap', 'Three times', 0.5, [], [], []),
  three('drip', 'Oil and water on hard things: 2 mm on tin, 4 on concrete, 6 on the engine', 0.9, [2, 'tin'], [4, 'concrete'], [6, 'engine']),
  ...(['concrete', 'grit', 'metal', 'wood', 'wet', 'snow'] as const).map((on) => ({ ...three('step', `Three steps on ${on}: creeping, walking, in a hurry`, 0.6, [on, 0.1], [on, 0.5], [on, 1]), name: `step-${on}` })),
  three('panel', 'Three goes at three dents', 2.6, [4, 0.34, 1, 0.8], [5, 0.33, 2, 0.4], [6, 0.31, 3, 0.2]),
  three('tray', 'A nearly empty tray, half full, full', 2.8, [4, 0.1], [4, 0.5], [4, 1]),
  three('dice', 'Three throws', 4, [1], [2], [3]),
  three('broom', 'Three strokes each', 2.6, [3], [3], [3]),
  three('lid', 'A moped, a car, a minibus over the drain', 1.4, [0.2, 0.1], [0.45, 0.5], [0.6, 1]),
  three('clatter', 'A bar, a sheet, a rim', 2.2, [0], [1], [2]),
  rubbed('drawer-slide', 'A full drawer: slowly, normally, in one go', 'drawer', 0.8),
  rubbed('chalk', 'An arrow on concrete: slowly, normally, in a hurry', 'chalk'),
  rubbed('paper-tear', 'Paper from the roll: fibre by fibre, normally, in one go', 'paper'),
  rubbed('chair', 'Somebody sits down on it: child, Zeyno, Sabri', 'wood', 0.9),
  rubbed('hinge', 'A dry hinge', 'hinge', 0.7),

  weather('rain-drizzle', 'The first drops, countable', 12, () => ({ rain: 0.05, wet: 0.1 })),
  weather('rain-steady', 'A proper rain', 12, () => ({ rain: 0.4, wet: 0.7 })),
  weather('rain-cloudburst', 'All of it at once', 12, () => ({ rain: 1, wet: 1 })),
  weather('rain-over', 'It stops at second 3, and the eaves go on', 30, (t) => ({ rain: t < 3 ? 0.4 : 0, wet: t < 0.1 ? 1 : undefined })),
  outside('road', 'The road beyond the houses', 20, () => ({ road: 1, wind: 0 })),
  outside('wind-calm', 'A breath in the mulberry tree', 20, () => ({ road: 0, wind: 0.25, open: 1 })),
  outside('wind-fresh', 'A fresh wind, the shutter nearly down', 20, () => ({ road: 0, wind: 0.6, open: 0.08 })),
  outside('wind-storm', 'A storm at the shut shutter', 20, () => ({ road: 0, wind: 1, open: 0 })),
  outside('crickets', 'A warm evening in September', 10, () => ({ road: 0.2, wind: 0.05, crickets: 1 })),
];
