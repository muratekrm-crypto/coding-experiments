/**
 * Big things that nobody can look through: the bulkhead with the open bonnet over it, the wings, the
 * radiator, the engine itself. What is wholly behind one of them isn't drawn. Under an open bonnet
 * that is half the car.
 */
import { Matrix4, Vector3 } from 'three';
import type { Box3, Sphere } from 'three';
import type { CarSpec, SlotId } from '../../sim/index.ts';
import type { Model } from '../render/model.ts';
import type { Part, Rig } from './rig.ts';

type Axis = 'x' | 'y' | 'z';
const AXES: readonly Axis[] = ['x', 'y', 'z'];
/** Across and along a plane that is square to an axis, for each of the three: which numbers of a place those are. */
const ACROSS = new Uint8Array([2, 1, 0, 2, 0, 1]);
/** What each curtain comes to in numbers: axis, at, low, high, and whether it is drawn (2: only for boxes). */
const SIZE = 7;
const DRAWN = 6;

/** A piece of a plane in the space of the car, square to one of its axes, well inside something solid. */
interface Curtain {
  axis: Axis;
  at: number;
  /** Its two corners: across and up, for one that lies flat across and along. */
  low: [number, number];
  high: [number, number];
  drawn: boolean;
  /** Not quite inside: small things may hang on this side of it, so it only hides big ones. */
  rough?: boolean;
}

/** A curtain, and what has to be on the car for it to be there. */
interface Solid {
  curtain: Curtain;
  on: readonly Part[];
}
/** The front edge of the open bonnet, and how high the bulkhead goes without it. */
interface Lid {
  edge: Vector3;
  bulkhead: number;
}

/**
 * Metres a wing goes out beyond the bonnet, how far its lowest point is under the hinge, how thick it
 * is, and where it ends below. Whoever looks in from above can't see that end: the engine is before it.
 */
const WING = { wide: 0.1, under: 0.09, thick: 0.13, foot: 0.36 };

export class Curtains {
  readonly #solids: readonly Solid[];
  readonly #lid: Lid | null;
  readonly #all: readonly Curtain[];
  readonly #eye = new Vector3();
  readonly #back = new Matrix4();
  /** The same as plain numbers. Reading a vector by the name of an axis would put every number in a box of its own. */
  readonly #numbers: Float64Array;
  readonly #from = new Float64Array(3);
  readonly #at = new Float64Array(3);
  readonly #corners = new Float64Array(24);

  constructor(rig: Rig, models: readonly Model[], spec: CarSpec) {
    const { all, lid } = solid(rig, models, spec);
    this.#solids = all;
    this.#lid = lid;
    this.#all = all.map(({ curtain }) => curtain);
    this.#numbers = new Float64Array(all.length * SIZE);
  }

  /** Where the eye is, before anybody asks. `open`: the bonnet stands on its stay. */
  look(eye: Vector3, car: Matrix4, open: boolean): void {
    this.#back.copy(car).invert();
    this.#eye.copy(eye).applyMatrix4(this.#back);
    // Over the engine and not under it.
    const above = this.#eye.y > 0.95;
    for (const { curtain, on } of this.#solids) {
      curtain.drawn = on.every(isOn);
      if (curtain.rough === true) curtain.low[1] = above ? -0.1 : WING.foot;
    }
    const first = this.#all[0];
    if (this.#lid !== null && first !== undefined) {
      const { edge, bulkhead } = this.#lid;
      first.high[1] = open ? Math.max(bulkhead, this.#reach(first, edge)) : bulkhead;
    }
    this.#from[0] = this.#eye.x;
    this.#from[1] = this.#eye.y;
    this.#from[2] = this.#eye.z;
    for (let i = 0; i < this.#all.length; i++) {
      const { axis, at, low, high, drawn, rough } = this.#all[i] as Curtain;
      const o = i * SIZE;
      this.#numbers[o] = AXES.indexOf(axis);
      this.#numbers[o + 1] = at;
      this.#numbers[o + 2] = low[0];
      this.#numbers[o + 3] = low[1];
      this.#numbers[o + 4] = high[0];
      this.#numbers[o + 5] = high[1];
      this.#numbers[o + DRAWN] = !drawn ? 0 : rough === true ? 2 : 1;
    }
  }

  /** `ball` is in the world. Asked for every part in every frame, so it makes no objects. */
  hides({ center, radius }: Sphere): boolean {
    p.copy(center).applyMatrix4(this.#back);
    const [eye, all, at] = [this.#from, this.#numbers, this.#at];
    at[0] = p.x;
    at[1] = p.y;
    at[2] = p.z;
    const away = p.distanceTo(this.#eye);
    for (let i = 0; i < all.length; i += SIZE) {
      if (all[i + DRAWN] !== 1) continue;
      const axis = all[i] as number;
      const near = (all[i + 1] as number) - (eye[axis] as number);
      const far = (at[axis] as number) - (eye[axis] as number);
      // It has to be beyond the curtain with all of it, and the eye clearly on this side.
      if (Math.abs(near) < 0.05 || near * far <= 0 || Math.abs(far) - radius < Math.abs(near)) continue;
      const t = near / far;
      const [across, along] = [ACROSS[axis * 2] as number, ACROSS[axis * 2 + 1] as number];
      const u = (eye[across] as number) + ((at[across] as number) - (eye[across] as number)) * t;
      const v = (eye[along] as number) + ((at[along] as number) - (eye[along] as number)) * t;
      // Seen at a slant a ball throws a longer shadow.
      const r = (radius * t * away * 1.1) / Math.abs(far);
      if (u - r > (all[i + 2] as number) && u + r < (all[i + 4] as number) && v - r > (all[i + 3] as number) && v + r < (all[i + 5] as number)) return true;
    }
    return false;
  }

  /** The same for a box in the space of a part. Dearer, and true for a door, whose ball is as wide as it is long. */
  hidesBox({ min, max }: Box3, place: Matrix4): boolean {
    const [eye, all, corners] = [this.#from, this.#numbers, this.#corners];
    for (let c = 0; c < 8; c++) {
      p.set((c & 1) === 0 ? min.x : max.x, (c & 2) === 0 ? min.y : max.y, (c & 4) === 0 ? min.z : max.z).applyMatrix4(place).applyMatrix4(this.#back);
      corners[c * 3] = p.x;
      corners[c * 3 + 1] = p.y;
      corners[c * 3 + 2] = p.z;
    }
    for (let i = 0; i < all.length; i += SIZE) {
      const axis = all[i] as number;
      const near = (all[i + 1] as number) - (eye[axis] as number);
      if (all[i + DRAWN] === 0 || Math.abs(near) < 0.05) continue;
      const [across, along] = [ACROSS[axis * 2] as number, ACROSS[axis * 2 + 1] as number];
      let hidden = true;
      for (let c = 0; hidden && c < 24; c += 3) {
        const t = near / ((corners[c + axis] as number) - (eye[axis] as number));
        const u = (eye[across] as number) + ((corners[c + across] as number) - (eye[across] as number)) * t;
        const v = (eye[along] as number) + ((corners[c + along] as number) - (eye[along] as number)) * t;
        hidden = t > 0 && t <= 1 && u > (all[i + 2] as number) && u < (all[i + 4] as number) && v > (all[i + 3] as number) && v < (all[i + 5] as number);
      }
      if (hidden) return true;
    }
    return false;
  }

  /** How high a curtain reaches when something in front of it goes on upward to `edge`, seen from the eye. */
  #reach({ axis, at, low }: Curtain, edge: Vector3): number {
    const from = this.#eye[axis];
    const [near, far] = [edge[axis] - from, at - from];
    // From behind, the edge is further away than the curtain, and hides less than its own height.
    return near * far <= 0 ? low[1] : this.#eye.y + ((edge.y - this.#eye.y) * far) / near;
  }
}
const p = new Vector3();
const isOn = ({ fitted, home }: Part): boolean => fitted && !home.left;

/** Where nobody can look through: just inside of what the models have there. The bulkhead comes first, if there is one. */
function solid(rig: Rig, models: readonly Model[], { engine: { block, head }, cooling }: CarSpec): { all: Solid[]; lid: Lid | null } {
  let edge: Lid | null = null;
  const at = new Vector3();
  const box = (slot: SlotId) => {
    const part = rig.parts.get(slot);
    const mesh = models.find((model) => model.has(`slot:${slot}`))?.meshOf(`slot:${slot}`);
    if (part === undefined || mesh === undefined || mesh === null) return null;
    mesh.geometry.computeBoundingBox();
    return { part, box: (mesh.geometry.boundingBox as Box3).clone().applyMatrix4(rig.rest(part.home.node)) };
  };
  const across = (axis: 'x' | 'z', { min, max }: Box3, low: number, high: number): Curtain => {
    const other = axis === 'x' ? 'z' : 'x';
    const inset = 0.06 * (max[other] - min[other]);
    return { axis, at: (min[axis] + max[axis]) / 2, low: [min[other] + inset, low], high: [max[other] - inset, high], drawn: true };
  };
  const [lid, radiator, below, above] = [box('bonnet'), box(cooling.radiator), box(block), box(head)];
  const hinge = rig.node('door:bonnet');
  const all: Solid[] = [];
  if (lid !== null && hinge !== null) {
    // The bulkhead, and above it the bonnet when it stands open.
    at.setFromMatrixPosition(rig.rest(hinge));
    edge = { edge: new Vector3(0, lid.box.max.y - 0.05, lid.box.min.z + 0.05), bulkhead: at.y - 0.04 };
    const { min: { x: left, z: front }, max: { x: right } } = lid.box;
    const [hingeY, hingeZ, side] = [at.y, at.z, right + WING.wide];
    all.push({ on: [lid.part], curtain: { axis: 'z', at: hingeZ, low: [left + 0.07, 0.4], high: [right - 0.07, hingeY - 0.04], drawn: true } });
    // The wings are boxes: closed on top, towards the engine and towards the doors.
    all.push({ on: [], curtain: { axis: 'z', at: hingeZ - 0.03, low: [-side, 0.4], high: [side, hingeY - WING.under], drawn: true } });
    for (const [low, high] of [[-side, left + 0.09], [right - 0.09, side]] as const) {
      all.push({ on: [], curtain: { axis: 'y', at: hingeY - WING.under - 0.03, low: [low, front + 0.22], high: [high, hingeZ], drawn: true } });
    }
    for (const x of [left + WING.thick, right - WING.thick]) {
      all.push({ on: [], curtain: { axis: 'x', at: x, low: [front + 0.16, WING.foot], high: [hingeZ - 0.1, hingeY - WING.under], drawn: true, rough: true } });
    }
  }
  if (radiator !== null) all.push({ on: [radiator.part], curtain: across('z', radiator.box, radiator.box.min.y + 0.05, radiator.box.max.y - 0.1) });
  if (below !== null && above !== null) {
    const on = [below.part, above.part];
    for (const axis of ['x', 'z'] as const) all.push({ on, curtain: across(axis, below.box, below.box.min.y + 0.02, above.box.max.y - 0.06) });
  }
  return { all, lid: edge };
}
