/**
 * Reads off the state what every part looks like, and has it painted when that has changed. What a
 * number may show is said by `kinds[…].shows`, and nothing else is: a dry bearing or a crack in a
 * lead can't be seen, so whoever looks for it here won't find it.
 */
import { Quaternion, Vector3 } from 'three';
import type { Matrix4 } from 'three';
import { kinds } from '../../content/cars/kinds.ts';
import type { CarState, Grime, KindId, PartState, RegionId, Sign, SlotId } from '../../sim/index.ts';
import type { Batch, Piece } from './batch.ts';
import { Coat, plain, spotless } from './coat.ts';
import type { Ground, Look, Spot, Stains } from './coat.ts';
import { faceOf, facesOf } from './faces.ts';
import type { Kind } from './faces.ts';
import { indoors } from './fittings.ts';
import type { Rig } from './rig.ts';
import type { Course } from './spans.ts';
import type { Steps } from './steps.ts';
import { tearsAt } from './marks.ts';
import { ramp, smooth } from './sums.ts';

/** Steps between two looks that somebody could tell apart. */
const STEPS = 28;
/** Painted is what is compared, or the same state would look different depending on what came before. */
function inSteps({ all }: { readonly all: Float64Array }): void {
  for (let i = 0; i < all.length; i++) all[i] = Math.round((all[i] as number) * STEPS) / STEPS;
}
/** Parts looked at in a frame, and how many of them may be painted in it. */
const PER_FRAME = { read: 10, painted: 2 };

/** Hoses with water in them, and the region it gets out into. */
export const HOSES: Readonly<Record<string, RegionId>> = { hose_top: 'hose_top', hose_bottom: 'hose_bottom', hose_heater: 'bulkhead' };
/** A hose leaks where it is split. If it isn't, what is wet around it comes from its end. */
export const splitShare = (car: CarState, slot: SlotId): number => ramp(0.05, 0.3, car.parts[slot]?.damage ?? 0);

/** Long smooth things, which grow scale of their own where water dries. */
const SCALED: ReadonlySet<string> = new Set([...Object.keys(HOSES), 'radiator', 'water_pump']);

/** Regions whose dirt has one place it comes from. The rest of the region gets less of it. */
const SOURCED: ReadonlySet<RegionId> = new Set(['filler', 'hose_top', 'hose_bottom', 'pump', 'belt', 'alternator', 'manifold']);
/** Nodes of a model that are no slot, and hang on nothing that says where they are. */
const REGIONS: Readonly<Record<string, RegionId>> = {
  crank_pulley: 'belt', timing_cover: 'belt', alternator_bracket: 'alternator', alternator_arm: 'alternator', pump_pulley: 'pump',
  bay: 'bulkhead', bay_fittings: 'bulkhead', loom: 'bulkhead', heater_pipe: 'bulkhead', wiper_motor: 'bulkhead', brake_pipes: 'bulkhead',
  steering_box: 'left', battery_tray: 'battery', battery_strap: 'battery', washer_bracket: 'body', type_plate: 'body',
  shell: 'body', trims: 'body', bumper_front: 'body', bumper_rear: 'body', cabin: 'cabin', floor: 'prop', stay: 'bulkhead',
};
const CLEAN: Grime = { oil: 0, dust: 0, soot: 0, crust: 0, wet: 0 };

/** What each sign does to a look. Signs that aren't here change the shape of a part instead. */
const SHOWS: Partial<Record<Sign, (look: Look, much: number) => void>> = {
  glazed: (look, much) => { look.glazed = smooth(0.25, 0.65, much); },
  perished: (look, much) => { look.perished = 0.85 * smooth(0.35, 1.05, much); },
  furred: (look, much) => { look.fur = ramp(0.12, 1, much); },
  sooty: (look, much) => { look.black = ramp(0.25, 0.85, much); },
  corroded: (look, much) => { look.fur = 0.6 * ramp(0.2, 1, much); },
  worn: (look, much) => { look.worn = ramp(0.2, 1, much); },
  frayed: (look, much) => { look.worn = ramp(0.1, 1, much); look.rust += 0.3 * ramp(0.3, 1, much); },
  burnt: (look, much) => { look.black = 0.8 * ramp(0.3, 1, much); },
  clogged: (look, much) => { look.dust += ramp(0.15, 1, much); look.soot += 0.55 * ramp(0.3, 1, much); },
  greasy: (look, much) => { look.oil += 0.8 * ramp(0.15, 1, much); },
  rusty: (look, much) => { look.rust += 0.75 * ramp(0.2, 1, much); },
};

/** What a model shows with a face of its own, at the place where it happens, is hardly painted all over the part as well. */
const FACED: typeof SHOWS = {
  corroded: (look, much) => { look.fur = 0.15 * ramp(0.2, 1, much); },
  burnt: () => {},
  clogged: (look, much) => { look.dust += ramp(0.15, 1, much); },
};

/** What a part answers to, the same on every car. */
export interface Skin {
  slot: SlotId | null;
  /** The numbers its model has faces for. */
  faced: ReadonlySet<Kind>;
  region: RegionId | null;
  /** Black is only what lies under this. */
  below: number;
  /** Whether its corners lie close enough together for cracks and crust. */
  close: boolean;
}

/** `name` is that of a node in the models, or of something that grows on one. */
export function skinOf(name: string, rig: Rig): Skin {
  const node = rig.node(name);
  const part = rig.above(node);
  return {
    slot: node === part?.home.node || name.endsWith('_stain') ? part?.id ?? null : null,
    faced: facesOf((part?.home.node.children ?? []).map((child) => faceOf(child.name))),
    region: REGIONS[name] ?? (indoors(node) ? 'cabin' : part?.spec.region) ?? null,
    // Only the end that has been in the fire is black.
    below: part?.spec.kind === 'plug' ? -0.001 : Infinity,
    close: !SCALED.has(part?.id ?? name.slice(name.indexOf(':') + 1)), // a split is called after the hose it is in
  };
}

/** A part of this car, and what it was painted as last. */
interface Worn {
  piece: Piece;
  coat: Coat;
  skin: Skin;
  /** Spots that reach it. */
  near: readonly number[];
  key: number;
}

export class Dress {
  readonly #worn: Worn[] = [];
  readonly #sources: readonly Source[];
  /** How much comes from each of them just now. */
  readonly #stains: readonly Stains[];
  #next = 0;
  readonly #look = plain();
  /** Somebody else paints what a rag can wipe off: then only what belongs to the parts themselves shows here. */
  soils = true;

  constructor(sources: readonly Source[]) {
    this.#sources = sources;
    this.#stains = sources.map(spotless);
  }

  /** `skins`: one for each piece of the batch, or null for what is never seen on this car. */
  add(batch: Batch, ground: Ground, skins: readonly (Skin | null)[]): void {
    const coat = new Coat(batch, ground, this.#stains);
    batch.pieces.forEach((piece, i) => {
      const skin = skins[i] ?? null;
      if (skin !== null) this.#worn.push({ piece, coat, skin, near: ground.reaches[i] ?? [], key: NaN });
    });
  }

  /** Everything, one part after the other. */
  *all(car: CarState): Steps<void> {
    this.#read(car);
    for (const one of this.#worn) if (this.#paint(one, car)) yield;
  }

  /** A few parts, so that nobody notices the work. */
  some(car: CarState): void {
    this.#read(car);
    let painted = 0;
    for (let i = 0; i < PER_FRAME.read && painted < PER_FRAME.painted; i++) {
      this.#next = (this.#next + 1) % this.#worn.length;
      if (this.#paint(this.#worn[this.#next] as Worn, car)) painted++;
    }
  }

  #read(car: CarState): void {
    this.#sources.forEach(({ read }, i) => {
      const much = this.#stains[i] as Stains;
      much.all.fill(0);
      if (this.soils) read(car, much);
      inSteps(much);
    });
  }

  #paint(one: Worn, car: CarState): boolean {
    const { skin } = one;
    const look = this.#look;
    look.all.fill(0);
    const grime = (skin.region === null ? undefined : car.grime[skin.region]) ?? CLEAN;
    if (this.soils) {
      const sourced = skin.region !== null && SOURCED.has(skin.region);
      look.oil = 0.6 * grime.oil;
      look.dust = 0.85 * grime.dust;
      look.soot = (sourced ? 0.22 : 0.6) * grime.soot;
      look.wet = (sourced ? 0.4 : 0.85) * grime.wet;
      look.crust = (sourced ? 0.14 : 0.5) * grime.crust;
    }
    const part = skin.slot === null ? undefined : car.parts[skin.slot];
    if (part !== undefined) signs(look, part, part.kind, skin.faced);
    let key = 17;
    inSteps(look);
    for (let k = 0; k < look.all.length; k++) key = Math.imul(key, 31) + Math.round((look.all[k] as number) * STEPS) | 0;
    for (const i of one.near) {
      const { all } = this.#stains[i] as Stains;
      for (let k = 0; k < all.length; k++) key = Math.imul(key, 31) + Math.round((all[k] as number) * STEPS) | 0;
    }
    if (key === one.key) return false;
    one.key = key;
    one.coat.paint(one.piece, look, skin.below, skin.close);
    return true;
  }
}

/** What the numbers of a part show by themselves. */
function signs(look: Look, part: PartState, kind: KindId, faced: ReadonlySet<Kind>): void {
  const shows = kinds[kind]?.shows;
  if (shows === undefined) return;
  for (const which of ['wear', 'damage', 'dirt'] as const satisfies readonly Kind[]) {
    const sign = shows[which];
    if (sign !== undefined) ((faced.has(which) ? FACED[sign] : undefined) ?? SHOWS[sign])?.(look, part[which]);
  }
}

/** Where dirt comes from, and what of a car says how much of it there is. */
export interface Source {
  readonly spot: Spot;
  read(car: CarState, much: Stains): void;
}

export function sourcesOf(rig: Rig, courses: ReadonlyMap<string, Course>): Source[] {
  const all: Source[] = [];
  const add = (id: string, where: Vector3 | null, reach: number, more: Partial<Spot>, read: Source['read']) => {
    if (where !== null) all.push({ spot: { id, at: where, reach, ...more }, read });
  };
  // Where it comes from, the first drop that dries already leaves its hem.
  const hem = Math.sqrt;
  const grime = (car: CarState, region: RegionId): Grime => car.grime[region] ?? CLEAN;

  // Water that got past the cap runs down the front of the radiator and dries.
  add('filler', placeIn(rig, 'slot:rad_cap', 0, -0.012), 0.13, { runs: true }, (car, much) => {
    much.crust = 1.1 * hem(grime(car, 'filler').crust);
    much.wet = grime(car, 'filler').wet;
  });
  for (const [slot, region] of Object.entries(HOSES)) {
    const course = courses.get(`slot:${slot}`);
    if (course === undefined) continue;
    const up = new Vector3(0, 1, 0).applyQuaternion(turnOf(course.rest).invert());
    const split = (car: CarState) => splitShare(car, slot);
    add(`${slot} split`, tearsAt(course.tube, up).at.applyMatrix4(course.rest), 0.085, { runs: true }, (car, much) => {
      much.crust = 1.15 * hem(grime(car, region).crust) * split(car);
      much.wet = grime(car, region).wet * split(car);
    });
    add(`${slot} end`, new Vector3().applyMatrix4(course.rest), 0.06, { runs: true }, (car, much) => {
      much.crust = hem(grime(car, region).crust) * (1 - split(car));
      much.wet = grime(car, region).wet * (1 - split(car));
    });
  }
  // The hole under the pump: when its seal goes, that is where it cries.
  add('pump', placeIn(rig, 'slot:water_pump', 0, -0.05, -0.03), 0.1, { runs: true }, (car, much) => {
    much.crust = 1.15 * hem(grime(car, 'pump').crust);
    much.wet = grime(car, 'pump').wet;
    much.oil = 0.6 * grime(car, 'pump').oil;
  });
  // Grease that a bearing has thrown out lies in a ring round it.
  add('alternator', placeIn(rig, 'alternator_pulley', 0, 0, 0.034), 0.085, { flat: 1.4 }, (car, much) => {
    much.oil = 1.3 * (car.parts.alternator?.dirt ?? 0);
  });
  // What a belt loses flies out in the plane it runs in.
  add('belt', placeIn(rig, 'slot:belt', -0.08, 0.1), 0.26, { flat: 4.5 }, (car, much) => {
    much.soot = 1.25 * Math.max(grime(car, 'belt').soot, grime(car, 'alternator').soot);
  });
  // A port that blows paints a black fan on the iron round it.
  for (const port of [1, 2, 3, 4]) {
    const [plug, head] = [placeIn(rig, `slot:plug_${port}`), placeIn(rig, 'slot:manifold_gasket')];
    if (plug === null || head === null) continue;
    add(`port ${port}`, head.setZ(plug.z).add(new Vector3(0.012, 0.02, 0)), 0.115, {}, (car, much) => {
      const gasket = car.parts.manifold_gasket;
      much.soot = gasket !== undefined && gasket.damage > 0.05 && Math.round(gasket.adjust) === port ? 1.5 * grime(car, 'manifold').soot : 0;
    });
  }
  // The fur on a clamp crumbles onto the battery.
  for (const slot of ['clamp_pos', 'clamp_neg']) {
    add(slot, placeIn(rig, `slot:${slot}`), 0.052, { on: (piece) => piece === 'slot:battery' }, (car, much) => {
      much.crust = 0.75 * ramp(0.35, 1, car.parts[slot]?.dirt ?? 0);
    });
  }
  return all;
}

/** Where a spot of a node is on the finished car. Null if no model has it. */
function placeIn(rig: Rig, name: string, x = 0, y = 0, z = 0): Vector3 | null {
  const node = rig.node(name);
  return node === null ? null : new Vector3(x, y, z).applyMatrix4(rig.rest(node));
}

const turnOf = (matrix: Matrix4): Quaternion => {
  const turn = new Quaternion();
  matrix.decompose(new Vector3(), turn, new Vector3());
  return turn;
};
