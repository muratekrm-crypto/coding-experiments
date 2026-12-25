/**
 * What a hand does to the car one sees, on top of what the car does by itself: a belt gives under a finger,
 * a pulley goes round, a clamp turns on its pole. The view puts everything back where it belongs in every
 * frame, so nothing in here can stay behind by mistake.
 */
import { Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { BufferAttribute, Object3D } from 'three';
import type { SlotId } from '../../../sim/index.ts';
import type { CarView } from '../../../world/car/view.ts';
import type { Verbs } from '../verbs.ts';

interface Round {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/** One free run of the belt, in its own space: where it leaves one pulley and meets the next, and which way is outward. */
interface Run {
  readonly from: Vector3;
  readonly to: Vector3;
  readonly out: Vector3;
}

interface Found {
  readonly view: CarView;
  readonly belt: { readonly part: Object3D; readonly mesh: Mesh; readonly runs: readonly Run[] } | null;
  readonly wheels: ReadonlyMap<SlotId, readonly Object3D[]>;
}

export interface OnBelt {
  /** The middle of the rubber there, in the world. */
  readonly at: Vector3;
  /** The way a finger pushes, and the way along the belt. */
  readonly push: Vector3;
  readonly along: Vector3;
  /** 0 at one pulley, 1 at the next. */
  readonly t: number;
  readonly run: number;
}

/** What goes round with which bearing. The fan sits on the nose of the pump. */
const WHEELS: Readonly<Record<SlotId, readonly string[]>> = { alternator: ['alternator_pulley'], water_pump: ['pump_pulley', 'slot:fan'] };
/** Nobody presses right beside a pulley, where even a slack belt stands firm. */
const MIDDLE = 0.24;
/** Metres beside a run where a corner of the rubber still belongs to it. */
const BESIDE = 0.05;

const Z = new Vector3(0, 0, 1);
const [p, turn, inside] = [new Vector3(), new Quaternion(), new Matrix4()];

export class OnTop {
  readonly #verbs: Verbs;
  /** Of the car that stands there. The next one is another thing altogether. */
  #found: Found | null = null;
  /** Radians that a hand has turned what sits on a bearing. */
  readonly turned = new Map<SlotId, number>();
  /** Parts a hand moves: metres, and a turn round a line through a point, all in the world. */
  readonly #moved = new Map<SlotId, { by: Vector3; round: { through: Vector3; axis: Vector3; angle: number } | null }>();
  /** Wheels that lean in their bearings: round which line in the world, and by how much. */
  readonly #tilted = new Map<SlotId, { axis: Vector3; angle: number }>();
  #dent: { on: OnBelt; deep: number } | null = null;

  constructor(verbs: Verbs) {
    this.#verbs = verbs;
  }

  get #car(): Found {
    const { view } = this.#verbs;
    if (this.#found?.view === view) return this.#found;
    const part = view.part('belt');
    const mesh = part?.getObjectByName('belt');
    return (this.#found = {
      view, belt: part === null || !(mesh instanceof Mesh) ? null : { part, mesh, runs: runsOf(part.userData['pulleys'] as readonly Round[]) },
      wheels: new Map(Object.entries(WHEELS).map(([slot, names]) => [slot, names.flatMap((name) => view.root.getObjectByName(name) ?? [])])),
    });
  }

  /** Nothing has a hand on it. */
  clear(): void {
    this.turned.clear();
    this.#moved.clear();
    this.#tilted.clear();
    this.#dent = null;
  }

  /** The place on a free run of the belt that is nearest to a point in the world. */
  onBelt(near: Vector3): OnBelt | null {
    const { belt } = this.#car;
    if (belt === null) return null;
    const { part, runs } = belt;
    part.updateWorldMatrix(true, false);
    const own = part.worldToLocal(near.clone()).setZ(0);
    let best: { away: number; run: number; t: number } | null = null;
    runs.forEach(({ from, to }, run) => {
      const way = to.clone().sub(from);
      const t = Math.min(1 - MIDDLE, Math.max(MIDDLE, own.clone().sub(from).dot(way) / way.lengthSq()));
      const away = from.clone().addScaledVector(way, t).distanceTo(own);
      if (best === null || away < best.away) best = { away, run, t };
    });
    if (best === null) return null;
    const { run, t } = best as { run: number; t: number };
    const { from, to, out } = runs[run]!;
    return {
      run, t, at: part.localToWorld(from.clone().lerp(to, t)),
      push: out.clone().negate().transformDirection(part.matrixWorld), along: to.clone().sub(from).transformDirection(part.matrixWorld),
    };
  }

  /** The belt gives there by so many metres. 0 lets it go. */
  dent(on: OnBelt | null, deep = 0): void {
    this.#dent = on === null || deep === 0 ? null : { on, deep };
  }

  /** Moves a part for this frame, and turns it round a line. */
  move(slot: SlotId, by: Vector3 | null, round: { through: Vector3; axis: Vector3; angle: number } | null = null): void {
    if (by === null && round === null) this.#moved.delete(slot);
    else this.#moved.set(slot, { by: (by ?? new Vector3()).clone(), round });
  }

  /** A wheel leans in its bearing as far as that lets it. */
  tilt(slot: SlotId, axis: Vector3 | null, angle = 0): void {
    if (axis === null || angle === 0) this.#tilted.delete(slot);
    else this.#tilted.set(slot, { axis: axis.clone(), angle });
  }

  /** The middle of a wheel, and its axis, in the world. */
  wheel(slot: SlotId): { at: Vector3; axis: Vector3 } | null {
    const [node] = this.#car.wheels.get(slot) ?? [];
    if (node === undefined) return null;
    node.updateWorldMatrix(true, false);
    return { at: new Vector3().setFromMatrixPosition(node.matrixWorld), axis: Z.clone().transformDirection(node.matrixWorld) };
  }

  /** Right after `view.update`. */
  show(): void {
    const { view, wheels } = this.#car;
    for (const [slot, angle] of this.turned) for (const node of wheels.get(slot) ?? []) {
      node.quaternion.multiply(turn.setFromAxisAngle(Z, angle));
      node.updateMatrixWorld(true);
    }
    for (const [slot, { axis, angle }] of this.#tilted) for (const node of wheels.get(slot) ?? []) {
      if (node.parent === null) continue;
      inside.copy(node.parent.matrixWorld).invert();
      node.quaternion.premultiply(turn.setFromAxisAngle(p.copy(axis).transformDirection(inside), angle));
      node.updateMatrixWorld(true);
    }
    for (const [slot, { by, round }] of this.#moved) {
      const node = view.part(slot);
      if (node?.parent == null) continue;
      const { parent } = node;
      inside.copy(parent.matrixWorld).invert();
      if (round !== null) {
        const [through, axis] = [round.through.clone().applyMatrix4(inside), round.axis.clone().transformDirection(inside)];
        turn.setFromAxisAngle(axis, round.angle);
        node.position.sub(through).applyQuaternion(turn).add(through);
        node.quaternion.premultiply(turn);
      }
      node.position.add(p.copy(by).applyQuaternion(turn.setFromRotationMatrix(inside)));
      node.updateMatrixWorld(true);
    }
    this.#press();
  }

  /** A finger makes a corner in the run: from it both halves go straight to their pulleys. */
  #press(): void {
    const { belt } = this.#car;
    if (this.#dent === null || belt === null) return;
    const { on: { run, t }, deep } = this.#dent;
    const { from, to, out } = belt.runs[run]!;
    const position = belt.mesh.geometry.getAttribute('position') as BufferAttribute;
    const array = position.array as Float32Array;
    const [long, way] = [from.distanceTo(to), to.clone().sub(from).normalize()];
    for (let i = 0; i < array.length; i += 3) {
      const [x, y] = [array[i]! - from.x, array[i + 1]! - from.y];
      const along = (x * way.x + y * way.y) / long;
      if (along <= 0 || along >= 1 || Math.abs(x * out.x + y * out.y) > BESIDE) continue;
      // Rubber has no sharp corners: the last millimetres before the finger are round.
      const corner = along < t ? along / t : (1 - along) / (1 - t);
      const share = corner - 0.12 * Math.max(0, 1 - Math.abs(along - t) / 0.09) ** 2;
      array[i]! -= out.x * deep * share;
      array[i + 1]! -= out.y * deep * share;
    }
    position.needsUpdate = true;
  }
}

/** The straight ways between the pulleys, in the order in which they go round. */
function runsOf(pulleys: readonly Round[]): Run[] {
  const middle = pulleys.reduce((sum, { x, y }) => sum.add(new Vector3(x, y, 0)), new Vector3()).divideScalar(pulleys.length);
  const round = [...pulleys].sort((a, b) => Math.atan2(a.y - middle.y, a.x - middle.x) - Math.atan2(b.y - middle.y, b.x - middle.x));
  return round.map((a, i) => {
    const b = round[(i + 1) % round.length]!;
    const way = new Vector3(b.x - a.x, b.y - a.y, 0);
    const d = way.length();
    way.divideScalar(d);
    const k = (a.r - b.r) / d;
    const out = way.clone().multiplyScalar(k).add(new Vector3(way.y, -way.x, 0).multiplyScalar(Math.sqrt(1 - k * k)));
    return { from: new Vector3(a.x, a.y, 0).addScaledVector(out, a.r), to: new Vector3(b.x, b.y, 0).addScaledVector(out, b.r), out };
  });
}
