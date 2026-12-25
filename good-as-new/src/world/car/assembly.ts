/**
 * One car made from its pattern: few batches instead of hundreds of meshes, and for every part what
 * it needs to look worn, split, furred or gone. What the pattern knows it only borrows. Here is
 * what this car has of its own: where its parts are, which of them are seen, and how far each has gone.
 */
import { Matrix4 } from 'three';
import type { Object3D, Vector3 } from 'three';
import type { CarState, RegionId, SlotId } from '../../sim/index.ts';
import type { Materials, SceneMaterial } from '../render/materials.ts';
import type { Model } from '../render/model.ts';
import { Batch } from './batch.ts';
import type { Hung, Piece, Placed } from './batch.ts';
import type { Forced } from './faces.ts';
import type { Hangs, Lot, Pattern } from './pattern.ts';
import type { Bolt, Part, Rig } from './rig.ts';
import type { Contacts, Growth, Hose, Rubber, Shape } from './shape.ts';
import type { Span, Spans } from './spans.ts';
import type { Spinner } from './spin.ts';
import type { Steps } from './steps.ts';

/** Nodes that are no slot but can only be seen once a part is off. */
const BEHIND: Readonly<Record<string, SlotId>> = { rocker_shaft: 'rocker_cover', gasket_eyes: 'head' };

/** Something drawn, and what decides whether it can be seen. */
export interface Drawn {
  piece: Piece;
  batch: Batch;
  node: Object3D;
  part: Part | null;
  /** Only seen with this one off. */
  behind: Part | null;
  bolt: Bolt | null;
  /** The hole or stud of this one. */
  seat: Bolt | null;
  /** Only seen when the car is in this state. */
  when: NonNullable<Lot['when']> | null;
  /** Whether it is, as far as the car was looked at last. */
  fits: boolean;
}

/** What turns: by the crank, by the camshaft at half its speed, or by the belt. */
export interface Turning {
  spinner: Spinner;
  part: Part | null;
  by: 'crank' | 'cam' | 'belt';
  ratio: number;
  /** Whose bearing lets it wobble. */
  bearing: SlotId | null;
  /** Metres from the shaft to the rim of the widest thing on it, where a hand rocks it. */
  rim: number;
}

/** A place where something tears, and which way it opens. */
export interface Tear {
  on: Placed;
  at: Vector3;
  way: Vector3;
}

/** Scale where water has dried, by the grime of a region, and how much of that comes from here. */
export interface Dried {
  growth: Growth;
  shape: Shape;
  region: RegionId;
  now: number;
  share: (car: CarState) => number;
}

export interface Assembly {
  readonly rig: Rig;
  readonly materials: Materials;
  readonly batches: Batch[];
  /** The few that are still drawn when the car is far away. */
  readonly outside: ReadonlySet<Batch>;
  /** Solid things. All others let the light through or glow. */
  readonly solid: ReadonlySet<Batch>;
  readonly drawn: Drawn[];
  readonly turning: Turning[];
  readonly hoses: { hose: Hose; shape: Shape; slot: SlotId; look: Rubber }[];
  /** The contact points, if a model has them. */
  points: { contacts: Contacts; shape: Shape; part: Part } | null;
  /** Things that change their shape with the state. */
  readonly shapes: ((car: CarState) => void)[];
  readonly tears: Map<SlotId, Tear>;
  readonly dried: Map<string, Dried>;
  /** Faces a page wants to see whatever the numbers say. */
  readonly forced: Forced;
}

interface Kit {
  materials: Materials;
  rig: Rig;
  spans: Spans;
  models: readonly Model[];
  /** Nodes that this car doesn't wear. */
  off: ReadonlySet<string>;
}

export function* assemble({ materials, rig, spans, models, off }: Kit, { plans, tears }: Pattern): Steps<Assembly> {
  const [outside, solid] = [new Set<Batch>(), new Set<Batch>()];
  const made: Assembly = {
    rig, materials, outside, solid, batches: [], drawn: [], turning: [], hoses: [], points: null, shapes: [], tears: new Map(), dried: new Map(), forced: new Map(),
  };
  for (const model of models) {
    for (const { name } of model.mould.pack.nodes) {
      const mesh = model.meshOf(name);
      if (mesh === null) continue;
      // The mesh of the model stays where it is, for the ray of the hand. The batch draws it.
      mesh.visible = false;
      // Its shadow, too. What glows is lit up later, and throws its own.
      if (!name.startsWith('glow:')) mesh.clear();
    }
  }
  const node = (name: string) => rig.node(name) as Object3D;
  const hung = (hangs: Hangs): Hung => {
    if ('along' in hangs) return { at: spans.ride(hangs.along, hangs.share, hangs.node === null ? null : node(hangs.node)) };
    if ('on' in hangs) return { at: new Fixed(node(hangs.on), hangs.at) };
    if ('node' in hangs) return { at: node(hangs.node) };
    const [near, far] = (spans.all.get(hangs.between) as Span).ends;
    return { at: near.bone, other: far.bone };
  };
  for (const { sheet, lots, model: which, like, paint } of plans) {
    const batch = new Batch(sheet, lots.map(({ hangs }) => hung(hangs)), ((models[which] as Model).meshOf(like) as { material: SceneMaterial }).material);
    made.batches.push(batch);
    if (which === 0) outside.add(batch);
    if (paint !== null) solid.add(batch);
    lots.forEach(({ node: name, bolt: own, seat, when = null, equip }, i) => {
      const piece = batch.pieces[i] as Piece;
      if (off.has(name)) return batch.show(piece, false, false);
      const object = node(name);
      const bolt = own === undefined ? null : rig.bolts.get(own.id) as Bolt;
      if (bolt !== null && own !== undefined) Object.assign(bolt, { piece, travel: own.travel });
      const behind = rig.parts.get(BEHIND[piece.name] ?? '') ?? null;
      made.drawn.push({ piece, batch, node: object, part: rig.above(object), behind, bolt, seat: rig.bolts.get(seat ?? '') ?? null, when, fits: when === null });
      equip?.(made, batch, piece);
    });
    yield;
  }
  for (const one of made.turning) one.rim = Math.max(...made.turning.filter(({ bearing }) => bearing === one.bearing).map(({ rim }) => rim));
  for (const [slot, { hangs, at, way }] of tears) if (!off.has(`slot:${slot}`)) made.tears.set(slot, { on: hung(hangs).at, at, way });
  return made;
}

/** A spot on a part. It is wherever the part is. */
class Fixed implements Placed {
  readonly #on: Object3D;
  readonly #at: Matrix4;
  readonly #now = new Matrix4();

  constructor(on: Object3D, at: Matrix4) {
    this.#on = on;
    this.#at = at;
  }

  get matrixWorld(): Matrix4 {
    return this.#now.multiplyMatrices(this.#on.matrixWorld, this.#at);
  }
}
