/**
 * The shop around the listener: what walls and doors do to a sound from outside, the weather on
 * the roof, and everything that stands in the corner and hums by itself.
 *
 *   const room = new Surroundings(sound, { foley });
 *   room.set({ hour: 10.5, shutter: 1, rain: 0.4, wind: 0.2, tubes: 1, stove: 0.6 });
 *   room.set({ engine: 0.8, rod: true });     // all of it steps back for the car; for the rod the compressor waits and nothing drips
 *   room.tick(dt, eye);                       // every frame, before `street.tick`
 *
 * `room.arrive(spot)` tells anybody how something out there reaches the listener. `street.ts` uses it.
 */
import { SHOP, STREET } from '../content/places/shop.ts';
import { AIR_OUTPUTS } from './dsp/air.ts';
import { clamp, mix, step } from './dsp/core.ts';
import { MOTOR_OUTPUTS } from './dsp/air-motor.ts';
import { Rand } from './dsp/core.ts';
import type { Foley } from './foley.ts';
import type { AudioGraph, PlaceId, Spot, VoiceHandle } from './graph.ts';

/** The day out there, and the state of the shop. */
export interface Around {
  /** 0 to 24, with fractions. */
  hour: number;
  /** 0 is Monday. */
  day: number;
  /** 1 to 12. */
  month: number;
  celsius: number;
  /** 0 is dry, 1 a cloudburst. */
  rain: number;
  /** How deep it lies, 0 to 1. Snow swallows treble, echoes and half of the neighbours. */
  snow: number;
  /** 0 is still, 1 a storm. */
  wind: number;
  /** How far the big shutter, that of the dark bay and the back door are open, 0 to 1. */
  shutter: number;
  dark: number;
  back: number;
  /** Share of the tube lights that burn, and how old they are. */
  tubes: number;
  old: number;
  /** How the stove draws, 0 to 1. */
  stove: number;
  /** The shop has a compressor and it is plugged in. */
  compressor: boolean;
  /** Where the roof lets the rain in, 0 to 1. */
  leak: number;
  /** How loud a car runs near the listener, 0 to 1: about 0.5 for an idle at the open bonnet. */
  engine: number;
  /** Somebody listens with the rod: nothing starts by itself now. How dull the world gets is the business of `sound.cover`. */
  rod: boolean;
}

/** How a sound gets here. */
export interface Arrival {
  /** Where it seems to come from: the door, if that is the way it took. */
  spot: Spot;
  loud: number;
  /** Hz above which nothing arrives. */
  bright: number;
}

/** Where things stand. A shop that is furnished differently hands over its own. */
export const CORNERS = {
  stove: [-1.2, 0.7, -6.6], compressor: [-5.3, 0.4, -1.5], tubes: [0.6, 3.1, -1.4], leak: [2.2, 0.1, -3.1],
  roof_left: [-3.6, 4, -0.6], roof_right: [2.1, 4, -3.4], tarp: [-4.4, 1.3, 7], street: [-0.3, 0.05, 9.6], eaves: [-0.2, 0.05, 5.7],
  shutter: [-0.2, 2.6, 5], tree: [7.2, 4.6, 9.5], road: [-18, 6, 60],
} as const satisfies Record<string, Spot>;
export type CornerId = keyof typeof CORNERS;

const WALL = 5;

export function indoors([x, , z]: Spot): boolean {
  if (z >= WALL || x > SHOP.bay[1]) return false;
  return x >= SHOP.bay[0] ? z > SHOP.bay[2] : x > SHOP.dark[0] && z > SHOP.dark[2];
}

/** What to tell `AudioGraph.place`, unless the listener sits in a car. */
export function placeOf(ear: Spot): PlaceId {
  return indoors(ear) ? 'shop' : 'outside';
}

const apart = (a: Spot, b: Spot): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export type Openings = Pick<Around, 'shutter' | 'dark' | 'back' | 'snow'>;

/**
 * The way from `source` to `ear`. In the open it is a straight line. Between inside and outside,
 * sound comes through whatever stands open, the duller the more it has to bend; the rest has to
 * shake tin and masonry, and only its lowest part gets that far.
 */
export function arrive(ear: Spot, source: Spot, { shutter, dark, back, snow }: Openings): Arrival {
  const within = indoors(ear);
  const direct = apart(ear, source);
  if (within === indoors(source)) {
    const muffled = within ? 0 : snow;
    return { spot: source, ...far(direct, muffled) };
  }
  const [inside, outside] = within ? [ear, source] : [source, ear];
  let energy = 0;
  let octaves = 0;
  let best = 0;
  let spot: Spot = source;
  const way = (loud: number, bright: number, through: Spot): void => {
    const power = loud * loud;
    energy += power;
    octaves += power * Math.log2(bright);
    if (power <= best) return;
    best = power;
    // It seems to come from the opening, but from as far as it really is.
    const near = apart(ear, through);
    const bend = step(0.15, 0.9, near);
    const toward: Spot = [mix(source[0], through[0], bend), mix(source[1], through[1], bend), mix(source[2], through[2], bend)];
    const stretch = (near + apart(through, source)) / Math.max(0.05, apart(ear, toward));
    spot = [ear[0] + (toward[0] - ear[0]) * stretch, ear[1] + (toward[1] - ear[1]) * stretch, ear[2] + (toward[2] - ear[2]) * stretch];
  };
  const front = clamp((WALL - inside[2]) / Math.max(0.01, outside[2] - inside[2]), 0, 1);
  const doorway = ({ from, to, high }: { from: number; to: number; high: number }, open: number): void => {
    const top = high * Math.max(0.04, open);
    const at: Spot = [
      clamp(mix(inside[0], outside[0], front), from + 0.15, to - 0.15), clamp(mix(inside[1], outside[1], front), Math.min(0.1, top), top), WALL,
    ];
    const detour = apart(inside, at) + apart(at, outside) - direct;
    if (open > 0.005) way(Math.sqrt(open) * (0.35 + 0.65 / (1 + 0.45 * detour)), 50000 / (1 + 8 * detour + 5 * (1 - open)), at);
    // Rolled down it is a drum skin, three metres wide.
    way(0.24 * Math.sqrt(1 - open), 950, [at[0], high / 2, WALL]);
  };
  doorway(SHOP.door, shutter);
  doorway(SHOP.darkDoor, dark);
  if (back > 0.005) {
    const at: Spot = [0.6, 1.4, SHOP.bay[2]];
    way(0.5 * Math.sqrt(back) / (1 + 0.15 * (apart(inside, at) + apart(at, outside) - direct)), 1800, at);
  }
  way(0.07, 380, [clamp(mix(inside[0], outside[0], front), SHOP.dark[0], SHOP.bay[1]), 2, WALL]);
  const outdoors = far(direct, snow);
  return { spot, loud: Math.min(1, Math.sqrt(energy)) * outdoors.loud, bright: 1 / (1 / 2 ** (octaves / energy) + 1 / outdoors.bright) };
}

/** What air takes away over so many metres, and what snow takes. */
function far(metres: number, snow: number): { loud: number; bright: number } {
  return {
    loud: 1 - 0.5 * snow * step(2, 22, metres),
    bright: 18000 / (1 + metres / 38 + snow * (1.1 + metres / 9)),
  };
}

/** Bar in the tank: where the compressor starts, where it stops, and where it can't wait any longer. */
const LOW = 5.6;
const FULL = 8;
const EMPTY = 3;
/** Millimetres of a tuning step that nobody hears. */
const STILL = 0.02;

export interface SurroundingsOptions {
  /** For drops that fall through the roof. */
  foley?: Foley;
  corners?: Partial<Record<CornerId, Spot>>;
  seed?: number;
}

export class Surroundings {
  readonly now: Around = {
    hour: 10, day: 2, month: 9, celsius: 22, rain: 0, snow: 0, wind: 0.15, shutter: 1, dark: 0, back: 0, tubes: 0, old: 0.4, stove: 0,
    compressor: false, leak: 0, engine: 0, rod: false,
  };
  readonly #corners: Record<CornerId, Spot>;
  readonly #foley: Foley | undefined;
  readonly #chance: Rand;
  readonly #rain: VoiceHandle<'rain'>;
  readonly #bed: VoiceHandle<'bed'>;
  readonly #tube: VoiceHandle<'motor'>;
  readonly #compressor: VoiceHandle<'motor'>;
  readonly #fire: VoiceHandle<'air'>;
  #ear: Spot = [0, 1.6, 0];
  #calm = 1;
  #bar = 7.4;
  #pumps = false;
  /** How wet it is out there, 0 to 1, and seconds until the roof lets go of the next drop. */
  #wet = 0;
  #drip = 1;
  #told = 0;
  #last = '';

  constructor(graph: AudioGraph, { foley, corners = {}, seed = 14 }: SurroundingsOptions = {}) {
    this.#corners = { ...CORNERS, ...corners };
    this.#foley = foley;
    this.#chance = new Rand(seed * 6151);
    const at = this.#corners;
    this.#rain = graph.voice('rain', { wide: true, spots: { roof_left: at.roof_left, roof_right: at.roof_right, tarp: at.tarp, street: at.street, eaves: at.eaves } });
    this.#bed = graph.voice('bed', { wide: true, spots: { road: at.road, tree: at.tree, gap: at.shutter } });
    this.#tube = graph.voice('motor', { wide: true, spots: { [MOTOR_OUTPUTS[0]]: at.tubes } });
    this.#compressor = graph.voice('motor', { spots: { [MOTOR_OUTPUTS[0]]: at.compressor } });
    this.#fire = graph.voice('air', { spots: { [AIR_OUTPUTS[0]]: at.stove } });
  }

  set(p: Partial<Around>): void {
    // It may have rained for hours when somebody opens the door.
    if (p.rain !== undefined && this.#told === 0) this.#wet = Math.min(1, p.rain * 1.8);
    Object.assign(this.now, p);
  }

  /** How far everything steps back, 0 to 1. The street listens to this too. */
  get calm(): number {
    return this.#calm;
  }

  /** 0 to 1: how wet the road is. It dries within some minutes. */
  get wet(): number {
    return this.#wet;
  }

  /** While it runs, people have to raise their voices. */
  get pumping(): boolean {
    return this.#pumps;
  }

  get ear(): Spot {
    return this.#ear;
  }

  /** Air is taken out of the tank: seconds of the air gun, for instance. */
  use(seconds: number): void {
    this.#bar = Math.max(0, this.#bar - 0.09 * seconds);
  }

  arrive(source: Spot): Arrival {
    return arrive(this.#ear, source, this.now);
  }

  tick(dt: number, ear: Spot): void {
    const now = this.now;
    this.#ear = ear;
    // An engine is made room for.
    const calm = 1 / (1 + 1.3 * clamp(now.engine, 0, 1));
    this.#calm += (calm - this.#calm) * Math.min(1, dt / (calm < this.#calm ? 0.12 : 0.9));
    this.#wet += (Math.min(1, now.rain * 1.8) - this.#wet) * Math.min(1, dt / (now.rain * 1.8 > this.#wet ? 18 : 240));
    this.#pump(dt);
    this.#leaks(dt);
    // The fire dies if nobody tells it that it burns, so that is said every frame.
    if (now.stove > 0) this.#fire.set({ kind: 'fire', force: now.stove });
    this.#told -= dt;
    if (this.#told > 0) return;
    this.#told = 0.05;
    this.#tell();
  }

  /** Ends all of it for good. */
  stop(): void {
    for (const voice of [this.#rain, this.#bed, this.#tube, this.#compressor, this.#fire]) voice.stop();
  }

  #tell(): void {
    const now = this.now;
    const calm = this.#calm;
    const inside = indoors(this.#ear);
    const at = this.#corners;
    const street = this.arrive(at.street);
    const tree = this.arrive(at.tree);
    const road = this.arrive(at.road);
    const key = [this.#ear.map((v) => Math.round(v / STILL)), Math.round(calm * 200), Object.values(now)].join();
    // Nothing has changed: the audio thread need not hear about it.
    if (key === this.#last) return;
    this.#last = key;

    this.#rain.move('street', street.spot);
    this.#bed.move('tree', tree.spot);
    this.#bed.move('road', road.spot);
    this.#rain.set({
      rain: now.rain, wet: this.#wet, street: street.loud, bright: Math.min(9000, street.bright),
      // Under the tin it is everywhere, from the street one hears only its edge.
      roof: inside ? 0.72 : 0.22, tarp: this.arrive(at.tarp).loud * 0.8,
    });
    this.#rain.level(calm);
    this.#bed.set({
      road: traffic(now) * (1 - 0.45 * now.snow), wind: now.wind, leaves: foliage(now), dry: step(9, 11, now.month),
      crickets: now.rain > 0.02 ? 0 : step(18.4, 19.6, now.hour) * step(15, 22, now.celsius),
      open: now.shutter, bright: Math.min(9000, tree.bright), loud: road.loud, gap: inside ? 1 : 0.6,
    });
    this.#bed.level(calm);
    this.#tube.set({ kind: 'tube', on: now.tubes > 0, load: now.old });
    this.#tube.level(calm * Math.sqrt(clamp(now.tubes, 0, 1)) * (inside ? 1 : 0.3));
    this.#fire.level(calm);
    const machine = this.arrive(at.compressor);
    this.#compressor.level((0.5 + 0.5 * calm) * machine.loud);
  }

  /** It starts by itself when somebody has used air, or when enough of it has crept out. It never starts while somebody listens. */
  #pump(dt: number): void {
    const { compressor, engine, rod } = this.now;
    if (!compressor) {
      if (this.#pumps) this.#compressor.set({ on: false });
      this.#pumps = false;
      return;
    }
    this.#bar += dt * (this.#pumps ? 0.052 : -0.0036);
    const listening = rod || engine > 0.05;
    const was = this.#pumps;
    if (was) this.#pumps = this.#bar < FULL && !rod;
    else if (this.#bar < (listening ? EMPTY : LOW)) this.#pumps = !rod;
    if (this.#pumps || was) this.#compressor.set({ kind: 'compressor', on: this.#pumps, load: clamp((this.#bar - LOW) / (FULL - LOW), 0, 1) });
  }

  #leaks(dt: number): void {
    const { leak, rod } = this.now;
    if (!this.#foley || leak <= 0 || this.#wet < 0.08 || rod) return;
    this.#drip -= dt * (0.25 + this.#wet);
    if (this.#drip > 0) return;
    this.#drip = (2.6 - 1.7 * leak) * (0.8 + 0.4 * this.#chance.unit());
    // Every now and then two hold hands.
    this.#foley.liquid.drip(4.5 + 1.2 * this.#chance.white(), this.#chance.unit() < 0.85 ? 'water' : 'tin', this.#corners.leak);
  }
}

/** The road beyond the houses, 0 to 1: people drive to work and home again, and lorries before that. */
export function traffic({ hour, day }: Pick<Around, 'hour' | 'day'>): number {
  const morning = Math.exp(-(((hour - 8.3) / 1.3) ** 2));
  const evening = Math.exp(-(((hour - 18.2) / 1.5) ** 2));
  const through = step(5.5, 8, hour) * (1 - step(19, 23, hour));
  return (0.16 + 0.46 * through + 0.36 * Math.max(morning, evening)) * (day === 6 ? 0.55 : 1);
}

/** What the mulberry tree still wears. */
function foliage({ month }: Pick<Around, 'month'>): number {
  return month >= 4 && month <= 9 ? 1 : month === 10 ? 0.75 : month === 11 ? 0.3 : 0.06;
}

/** Metres along the street from which something can still be heard to come. */
export const REACH = [STREET.arch - 8, STREET.end + 10] as const;
