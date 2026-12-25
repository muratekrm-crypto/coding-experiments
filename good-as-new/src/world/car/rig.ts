/**
 * Which node of which model stands for what in the simulation, and where it belongs. Everything here
 * goes by names: `slot:` a part, `bolt:` a bolt, `node:` where a noise comes from. What a model
 * doesn't have is simply not there, and `missing` says so once.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { BoltId, BoltSpec, CarSpec, SlotId, SlotSpec } from '../../sim/index.ts';
import type { Model } from '../render/model.ts';
import type { Piece } from './batch.ts';

/** Where something belongs on the car. */
export class Home {
  readonly node: Object3D;
  parent: Object3D;
  readonly at: Vector3;
  readonly turn: Quaternion;

  constructor(node: Object3D) {
    if (node.parent === null) throw new Error(`${node.name} belongs nowhere`);
    this.node = node;
    this.parent = node.parent;
    this.at = node.position.clone();
    this.turn = node.quaternion.clone();
  }

  /** In the hand, on the cloth, in the tray. */
  get left(): boolean {
    return this.node.parent !== this.parent;
  }

  back(): void {
    if (this.left) this.parent.add(this.node);
    this.node.position.copy(this.at);
    this.node.quaternion.copy(this.turn);
    this.node.scale.setScalar(1);
  }
}

export interface Part {
  readonly id: SlotId;
  readonly spec: SlotSpec;
  readonly home: Home;
  readonly bolts: Bolt[];
  /** Where it sits when it is on, loose bolts and all. The engine's shaking comes on top. */
  readonly seat: { at: Vector3; turn: Quaternion };
  fitted: boolean;
  /** The numbers it was last seated and shaped by, in one. NaN for never. */
  read: number;
}

export interface Bolt {
  readonly id: BoltId;
  readonly spec: BoltSpec;
  readonly home: Home;
  /** The part whose node it hangs on. */
  readonly part: Part;
  /** Metres it comes out before the thread lets go. */
  travel: number;
  /** 0 out, 1 in, as the picture shows it. */
  turn: number;
  goal: number;
  stripped: boolean;
  missing: boolean;
  /** Its own mesh. Null for something that is its own bolt. */
  piece: Piece | null;
}

export class Rig {
  readonly parts = new Map<SlotId, Part>();
  readonly bolts = new Map<BoltId, Bolt>();
  /** The same as lists, for what is done in every frame. */
  readonly allParts: readonly Part[];
  readonly allBolts: readonly Bolt[];
  /** Slots and bolts of the car that no model has. */
  readonly missing: readonly string[];
  readonly #models: readonly Model[];
  readonly #rests: Rests;

  constructor(spec: CarSpec, models: readonly Model[], rests: Rests) {
    this.#models = models;
    this.#rests = rests;
    const missing: string[] = [];
    for (const [id, slot] of Object.entries(spec.slots)) {
      const node = this.node(`slot:${id}`);
      if (node === null) {
        missing.push(id);
        continue;
      }
      const home = new Home(node);
      this.parts.set(id, { id, spec: slot, home, bolts: [], seat: { at: home.at.clone(), turn: home.turn.clone() }, fitted: true, read: NaN });
    }
    for (const [id, bolt] of Object.entries(spec.bolts)) {
      const node = this.node(`bolt:${id}`);
      const part = node === null ? null : this.above(node);
      if (node === null || part === null) {
        missing.push(id);
        continue;
      }
      const one: Bolt = {
        id, spec: bolt, home: new Home(node), part, travel: 0.008, turn: 1, goal: 1, stripped: false, missing: false, piece: null,
      };
      this.bolts.set(id, one);
      part.bolts.push(one);
    }
    this.missing = missing;
    this.allParts = [...this.parts.values()];
    this.allBolts = [...this.bolts.values()];
  }

  node(name: string): Object3D | null {
    for (const model of this.#models) if (model.has(name)) return model.find(name);
    return null;
  }

  /** The nearest part that a node belongs to. */
  above(node: Object3D | null): Part | null {
    for (let one = node; one !== null; one = one.parent) {
      const part = one.name.startsWith('slot:') ? this.parts.get(one.name.slice('slot:'.length)) : undefined;
      if (part !== undefined) return part;
    }
    return null;
  }

  /** Where a node stands on the finished car, in the space of the car. */
  rest(node: Object3D): Matrix4 {
    const found = this.#rests.get(node.name);
    if (found === undefined) throw new Error(`${node.name} is no part of this car`);
    return found;
  }
}

/** Where every node stands on a finished car, by its name. All cars of a model have the same ones. */
export type Rests = ReadonlyMap<string, Matrix4>;

/** `root` has the models under it, in their first pose. */
export function restsOf(root: Object3D, models: readonly Model[]): Rests {
  root.updateWorldMatrix(true, true);
  const back = root.matrixWorld.clone().invert();
  const rests = new Map<string, Matrix4>();
  for (const model of models) model.traverse(({ name, matrixWorld }) => { if (name !== '') rests.set(name, new Matrix4().multiplyMatrices(back, matrixWorld)); });
  return rests;
}

/** Whether nothing that it hangs on is hidden. */
export function shownUnder(node: Object3D): boolean {
  for (let one: Object3D | null = node; one !== null; one = one.parent) if (!one.visible) return false;
  return true;
}
