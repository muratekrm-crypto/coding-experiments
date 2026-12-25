/**
 * Two of the same part at once: the new one that came out of a box, and the old one it is for. The rules only
 * know the part that belongs to the car, so the other one is a copy that looks like it and lies on the cloth.
 */
import type { Mesh, Object3D } from 'three';
import type { Grade, PartState, SlotId } from '../../sim/index.ts';
import type { CarView } from '../../world/car/view.ts';
import type { CarRules } from './rules.ts';
import { Thing } from './thing.ts';

export interface Copy extends Thing {
  /** What it is to the rules once it is on, or null for one that has had its day. */
  readonly grade: Grade | null;
}
type Looks = Partial<Pick<PartState, 'wear' | 'damage' | 'dirt' | 'adjust' | 'patch'>>;
const NEW: Looks = { wear: 0, damage: 0, dirt: 0, patch: null };

/** How one looks before anybody has had it in a car. */
export const newOf = (grade: Grade): Looks => (grade === 'used' ? { ...NEW, wear: 0.35, dirt: 0.4 } : NEW);

const keyOf = (slot: SlotId, grade: Grade | null): string => `${grade === null ? 'old' : 'new'}:${slot}`;

export class Copies {
  readonly #all = new Map<string, Copy>();
  /** The car they belong to, which changes. */
  readonly #of: { readonly view: CarView; readonly rules: CarRules; readonly scene: Object3D };
  readonly #part: (slot: SlotId) => Thing | null;

  constructor(of: { readonly view: CarView; readonly rules: CarRules; readonly scene: Object3D }, part: (slot: SlotId) => Thing | null) {
    [this.#of, this.#part] = [of, part];
  }

  get(key: string): Copy | null {
    return this.#all.get(key) ?? null;
  }

  fresh(slot: SlotId): Copy | null {
    return this.get(`new:${slot}`);
  }

  old(slot: SlotId): Copy | null {
    return this.get(`old:${slot}`);
  }

  is(thing: Thing): thing is Copy {
    return this.#all.get(thing.key) === thing;
  }

  /** One out of a box, as it looks before anybody has had it in a car. */
  bring(slot: SlotId, grade: Grade): Copy | null {
    return this.#make(slot, grade, newOf(grade));
  }

  /** The one that has come off, as it looks now. `bad` for one that nobody has here any more but in the books. */
  keep(slot: SlotId, bad: number | null = null): Copy | null {
    return this.#make(slot, null, bad === null ? null : { wear: bad, damage: bad, dirt: bad });
  }

  /** What such a one looks like, for whoever shows it. `looks` null: as the one on the car does. */
  look(slot: SlotId, looks: Looks | null): Mesh {
    const { view, rules: { car } } = this.#of;
    if (looks !== null) view.sync({ ...car, parts: { ...car.parts, [slot]: { ...car.parts[slot]!, ...looks } } });
    const mesh = view.twin(slot);
    if (looks !== null) view.sync(car);
    return mesh;
  }

  #make(slot: SlotId, grade: Grade | null, looks: Looks | null): Copy | null {
    const part = this.#part(slot);
    if (part === null) return null;
    const object = this.look(slot, looks);
    const key = keyOf(slot, grade);
    this.drop(key);
    const { view, scene } = this.#of;
    scene.add(object);
    const copy = Object.assign(new Thing(part.shape, view, scene.matrixWorld, part.soft, { key, object }), { grade });
    this.#all.set(key, copy);
    return copy;
  }

  drop(key: string): void {
    const copy = this.#all.get(key);
    if (copy === undefined) return;
    this.#all.delete(key);
    copy.object?.removeFromParent();
    (copy.object as Mesh).geometry.dispose();
  }

  clear(): void {
    for (const key of [...this.#all.keys()]) this.drop(key);
  }
}
