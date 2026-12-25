/**
 * What all cars of a model have in common, worked out once: their vertices and triangles with every
 * simpler copy, hoses rounder than the model's, the line in the middle of each, all the marks that
 * may show some day, where dirt would come from and how far it would reach.
 *
 * Nothing in here knows a car, nobody writes into it, and no function in here may hold on to an
 * object of the car it was measured from: things are called by their names. What one car looks like
 * is in its `Assembly`.
 */
import { Object3D } from 'three';
import type { Matrix4, Vector3 } from 'three';
import type { BoltId, CarSpec, CarState, SlotId } from '../../sim/index.ts';
import type { SceneMaterial } from '../render/materials.ts';
import type { Model, Mould } from '../render/model.ts';
import type { Pack } from '../render/pack.ts';
import type { Assembly } from './assembly.ts';
import { sheetOf } from './batch.ts';
import type { Batch, Piece, Sheet } from './batch.ts';
import { groundOf } from './coat.ts';
import type { Ground } from './coat.ts';
import { draftsOf } from './drafts.ts';
import type { Draft, Kit } from './drafts.ts';
import { skinOf, sourcesOf } from './dress.ts';
import type { Skin, Source } from './dress.ts';
import { hang } from './fittings.ts';
import { Hinges } from './hinges.ts';
import { restsOf, Rig } from './rig.ts';
import type { Rests } from './rig.ts';
import { coursesOf } from './spans.ts';
import type { Course } from './spans.ts';
import type { Steps } from './steps.ts';

/** The models one car is put together from. Only the first two have to be there. */
export interface CarModels {
  body: Mould;
  bay: Mould;
  cabin?: Mould;
}

/** What something moves with. */
export type Hangs =
  | { readonly node: string }
  /** Bends between both ends of a hose. */
  | { readonly between: string }
  /** Goes with a hose, by so much of its far end. `node` hangs on the hose, and without it the thing is in the space of the hose. */
  | { readonly along: string; readonly share: number; readonly node: string | null }
  /** Stays at a spot of a node. */
  | { readonly on: string; readonly at: Matrix4 };

/** What a car has to know about one part of a sheet. */
export interface Lot {
  /** Whose it is: with that node it comes and goes. */
  readonly node: string;
  readonly hangs: Hangs;
  /** Which bolt it is, and how many metres it comes out before the thread lets go. */
  readonly bolt?: { readonly id: BoltId; readonly travel: number };
  /** The hole or stud of this one. */
  readonly seat?: BoltId;
  /** Only seen when a car is in this state. */
  readonly when?: (car: CarState, on: Assembly) => boolean;
  /** What it can do besides being there. */
  readonly equip?: ((on: Assembly, batch: Batch, piece: Piece) => void) | undefined;
}

/** A batch before there is a car. */
export interface Plan {
  readonly sheet: Sheet;
  readonly lots: readonly Lot[];
  /** Which of the models it is from, and one of the nodes there that have its material. */
  readonly model: number;
  readonly like: string;
  /** For whoever paints. Null for what is never dirty: glass, and what glows. */
  readonly paint: { readonly ground: Ground; readonly skins: readonly Skin[] } | null;
}

/** A place where something tears, and which way it opens. */
export interface Torn {
  readonly hangs: Hangs;
  readonly at: Vector3;
  readonly way: Vector3;
}

export interface Pattern {
  readonly rests: Rests;
  readonly courses: ReadonlyMap<string, Course>;
  readonly plans: readonly Plan[];
  readonly tears: ReadonlyMap<SlotId, Torn>;
  readonly sources: readonly Source[];
}

/** The models of one car, hung together as they belong, with everything shut. */
export interface Frame {
  readonly root: Object3D;
  /** Everything above the springs. */
  readonly sprung: Object3D;
  /** What one still sees from the other end of the street comes first. */
  readonly models: readonly Model[];
  readonly hinges: Hinges;
}

export function* frameOf({ body, bay, cabin }: CarModels): Steps<Frame> {
  const [root, sprung, models] = [new Object3D(), new Object3D(), [] as Model[]];
  root.name = 'car';
  sprung.name = 'sprung';
  root.add(sprung);
  for (const mould of [body, bay, ...(cabin === undefined ? [] : [cabin])]) {
    models.push(mould.make({ slots: { paint_a: 'cream', paint_b: 'cream' } }));
    yield;
  }
  sprung.add(...models);
  const hinges = new Hinges(models);
  hang(root);
  yield;
  return { root, sprung, models, hinges };
}

/** The patterns there are, by the body they belong to. */
const known = new WeakMap<Pack, { spec: CarSpec; packs: readonly Pack[]; pattern: Pattern }[]>();

/** The pattern of a car made from these models. Only the first one takes time. */
export function* patternOf(spec: CarSpec, { body, bay, cabin }: CarModels): Steps<Pattern> {
  const packs = [body, bay, ...(cabin === undefined ? [] : [cabin])].map(({ pack }) => pack);
  const all = known.get(body.pack) ?? [];
  known.set(body.pack, all);
  const found = all.find((one) => one.spec === spec && one.packs.length === packs.length && one.packs.every((pack, i) => pack === packs[i]));
  if (found !== undefined) return found.pattern;
  const pattern = yield* draw(spec, yield* frameOf({ body, bay, ...(cabin !== undefined && { cabin }) }));
  all.push({ spec, packs, pattern });
  return pattern;
}

/** Measures a car that nobody will ever see. */
function* draw(spec: CarSpec, { root, models }: Frame): Steps<Pattern> {
  const rests = restsOf(root, models);
  const rig = new Rig(spec, models, rests);
  yield;
  const courses = yield* coursesOf(rig, (name) => models.find((model) => model.has(name))?.meshOf(name)?.geometry ?? null);
  const kit: Kit = { spec, rig, courses, tears: new Map(), cases: new Map() };
  const sources = sourcesOf(rig, courses);
  yield;
  const plans: Plan[] = [];
  for (const [i, model] of models.entries()) {
    const groups = new Map<SceneMaterial, { like: string; drafts: Draft[] }>();
    for (const node of model.mould.pack.nodes) {
      const { name } = node;
      const mesh = model.meshOf(name);
      // What glows and the belt are drawn by themselves.
      if (mesh === null || name.startsWith('glow:') || name === `slot:${spec.belt.slot}`) continue;
      const group = groups.get(mesh.material) ?? { like: name, drafts: [] };
      groups.set(mesh.material, group);
      group.drafts.push(...yield* draftsOf(kit, model.find(name), mesh, model.mould.levels(node)));
      yield;
    }
    for (const [material, { like, drafts }] of groups) {
      for (const soft of [false, true]) {
        const own = drafts.filter((one) => (one.soft === true) === soft);
        if (own.length === 0) continue;
        const sheet = yield* sheetOf(`${model.name} ${material.kind}${soft ? ' soft' : ''}`, own.map(({ form, lot }) => ({ ...form, rides: 'along' in lot.hangs })), soft);
        const paint = material.kind !== 'set' ? null : {
          ground: yield* groundOf(sheet, own.map(({ place }) => place), sources.map(({ spot }) => spot)),
          skins: own.map(({ form }) => skinOf(form.name, rig)),
        };
        plans.push({ sheet, lots: own.map(({ lot }) => lot), model: i, like, paint });
      }
    }
  }
  for (const model of models) model.dispose();
  return { rests, courses, plans, tears: kit.tears, sources };
}
