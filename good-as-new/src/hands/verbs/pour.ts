/**
 * Bottles that are tipped: water, coolant, oil, petrol. The stuff goes where it falls. Into an open filler it
 * goes for good, on a hot pipe it hisses, on a belt that runs it flies, and anywhere else it only makes a mess.
 */
import { Vector3 } from 'three';
import type { Fluid, SlotId } from '../../sim/index.ts';
import type { Verbs } from './verbs.ts';
import type { Ask } from './feel/ask.ts';
import type { Landing } from './feel/jet.ts';
import type { Kit } from './feel/kit.ts';
import { BOTTLES } from './feel/poses.ts';
import { Soaks } from './feel/soaks.ts';
import { VesselVerb } from './feel/vessel.ts';
import type { Vessel, VesselSpec } from './feel/vessel.ts';

/** From so many degrees on water sings on it, and from there on it doesn't even stay. */
const SINGS = 95;
/** Metres round the middle of an open filler that go in. */
const NECK = 0.03;
/** Litres in a full bottle. */
const LITRES = { water_bottle: 0.5, coolant: 1, oil_can: 0.25, petrol: 0.33 } as const;
/** Seconds that a leak draws petrol instead of air after the last drop. */
const DRAWS = 2;

type Name = keyof typeof LITRES;

export const POURED: Readonly<Record<Name, VesselSpec>> = {
  water_bottle: {
    name: 'water_bottle', hold: BOTTLES['water_bottle']!, tall: 0.198, wide: 0.036, sounds: 'plastic',
    homes: { bay_front: [-0.366, -1.415, 0], bay_left: [-0.75, -1.44, 0, 0.004] },
    mouth: [0.003, 0.198, 0.002], out: [0, 1, 0], faces: [0, 0, 1],
    inside: [[0, 0.0055], [0.031, 0.0055], [0.0342, 0.01], [0.0342, 0.048], [0.0317, 0.053], [0.0342, 0.058], [0.0335, 0.112], [0.0312, 0.117], [0.033, 0.123], [0.032, 0.146], [0.0245, 0.166], [0.0135, 0.18], [0.0125, 0.192], [0, 0.1925]],
    dent: { at: [0.034, 0.09, -0.012], wide: 0.034, deep: 0.011 },
    lasts: 9, speed: 0.55, thick: 0, colour: 'blue_pale', murk: 0.4,
  },
  coolant: {
    name: 'coolant', hold: BOTTLES['coolant']!, tall: 0.189, wide: 0.037, sounds: 'plastic',
    homes: { bay_front: [-0.366, -1.13, 0] },
    mouth: [0, 0.182, 0], out: [0, 1, 0], faces: [1, 0, 0],
    inside: [[0, 0.005], [0.03, 0.0035], [0.0352, 0.006], [0.0355, 0.013], [0.0355, 0.062], [0.033, 0.067], [0.0355, 0.072], [0.035, 0.112], [0.0275, 0.142], [0.013, 0.163], [0.012, 0.18], [0, 0.1805]],
    lasts: 7, speed: 0.6, thick: 0.1, colour: 'coolant', murk: 1.6, dye: 1,
  },
  oil_can: {
    name: 'oil_can', hold: BOTTLES['oil_can']!, tall: 0.11, wide: 0.05, sounds: 'sheet',
    homes: { bay_front: [0.35, -1.42, 0] },
    mouth: [0.1394, 0.212, -0.0003], out: [0.986, 0.165, 0], faces: [1, 0, 0],
    inside: [[0, 0.006], [0.043, 0.006], [0.0465, 0.012], [0.0465, 0.026], [0.0415, 0.043], [0.0275, 0.06], [0.016, 0.071], [0.014, 0.077], [0, 0.0775]],
    lasts: 9, speed: 0.75, thick: 0.9, squeezed: true, clicks: 2.1, points: 2.35, from: 0.05, colour: 'oil_fresh', murk: 3,
  },
  petrol: {
    name: 'petrol', hold: BOTTLES['petrol']!, tall: 0.23, wide: 0.028, sounds: 'glass',
    homes: { bay_front: [0.366, -1.302, 0] },
    mouth: [0, 0.2045, 0], out: [0, 1, 0], faces: [1, 0, 0],
    inside: [[0, 0.009], [0.021, 0.006], [0.0255, 0.007], [0.0262, 0.013], [0.0262, 0.108], [0.0248, 0.12], [0.0155, 0.146], [0.0112, 0.164], [0.0106, 0.2], [0, 0.2005]],
    lasts: 8, speed: 0.5, thick: 0, colour: 'petrol', murk: 0.5,
  },
};

const FILLS: Readonly<Partial<Record<Name, Fluid>>> = { water_bottle: 'coolant', coolant: 'coolant', oil_can: 'oil' };

export class Pouring extends VesselVerb {
  readonly id: string;
  readonly #ask: Ask;
  readonly #name: Name;
  readonly #soaks: Soaks;
  /** Where petrol is on something that may draw it in, and for how many more seconds. */
  #draws: { readonly on: ReadonlySet<SlotId>; left: number } | null = null;
  /** Seconds since the last drop has landed: the first one of a jet is heard. */
  #dry = 1;

  constructor(verbs: Verbs, kit: Kit, vessel: Vessel, ask: Ask) {
    super(verbs, kit, vessel);
    [this.#ask, this.#name, this.#soaks] = [ask, vessel.spec.name as Name, new Soaks(ask)];
    this.id = `pour ${this.#name}`;
  }

  /** The filler this belongs into, if it is open and that is where it goes. */
  #filler(at: Vector3): { fluid: Fluid; litres: number } | null {
    const fluid = FILLS[this.#name];
    if (fluid === undefined) return null;
    const { spec, car, kit } = this.#ask.run;
    const { filler, litres } = spec.fluids[fluid];
    if (car.parts[filler]!.fitted && kit.kinds[car.parts[filler]!.kind]!.lid === true) return null;
    const neck = this.verbs.view.at(filler, new Vector3());
    return Math.hypot(at.x - neck.x, at.z - neck.z) < NECK && Math.abs(at.y - neck.y) < 0.12 ? { fluid, litres } : null;
  }

  protected lands({ at, hard, much }: Landing, on: ReadonlySet<SlotId>, dt: number): void {
    const { work: { foley }, vessel: { spec, jet } } = this;
    const spot = at.toArray();
    const filler = this.#filler(at);
    const poured = (much * dt * LITRES[this.#name]) / spec.lasts;
    if (filler !== null) {
      this.#soaks.pour(filler.fluid, poured / filler.litres);
      this.#dry = 0;
      const { level } = this.#ask.run.car.fluids[filler.fluid];
      foley.liquid.pour(0.5 * much, clamp01(level), filler.fluid === 'oil' ? 'engine' : 'radiator', spec.thick, spot);
      return;
    }
    if (this.#dry > 0.25) foley.liquid.splash(0.05 + 0.05 * hard, spot);
    this.#dry = 0;
    if (this.#name === 'oil_can') return;
    if (this.#name === 'petrol') {
      this.#draws = { on, left: DRAWS };
      return;
    }
    let [hot, runs] = [false, false];
    for (const slot of on) {
      this.#soaks.splash(slot, much * dt);
      const { kind } = this.#ask.run.spec.slots[slot]!;
      hot ||= this.#ask.heat(slot).degrees > SINGS;
      runs ||= this.#ask.turns && (kind === 'belt' || kind === 'fan');
    }
    if (hot) {
      foley.air.hiss(0.3 + 0.3 * much, 1.6, spot);
      jet.spatter(at, 0.55, 0.0006);
    }
    // What runs takes it along and throws it off again.
    if (runs) for (let i = 0; i < 2; i++) jet.spatter(at, 1.5, 0.0007);
  }

  protected override begins(): void {
    this.#soaks.begins();
  }

  protected override after(dt: number): void {
    this.#dry += dt;
    this.#soaks.step(dt);
    if (this.#draws === null) return;
    this.#draws.left -= dt;
    this.#ask.drinks(this.#draws.left > 0 ? this.#draws.on : null);
    if (this.#draws.left <= 0) this.#draws = null;
  }

  override recall(): void {
    super.recall();
    this.#soaks.clear();
    this.#draws = null;
  }
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
