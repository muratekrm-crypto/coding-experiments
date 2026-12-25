/**
 * Soap on metal: it sits there, and shines, and goes away in its own time. Where air is drawn in it is drawn in
 * as well, and where something blows it stands in bubbles that grow and burst.
 */
import { IcosahedronGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import { Many } from '../../../world/render/instances.ts';
import type { Stage } from '../../../world/render/stage.ts';
import type { SlotId } from '../../../sim/index.ts';
import { clamp, soft } from '../../ease.ts';
import { dressed } from '../../things.ts';

const ROOM = 90;
const NOWHERE: ReadonlySet<SlotId> = new Set();
const ZERO = new Matrix4().makeScale(0, 0, 0);
/** Seconds until the last of it has gone. */
const STAYS = [14, 34] as const;
/** Metres round a hole within which it goes there, how fast, and where it is in. */
const DRAWN = { from: 0.055, pace: 0.045, hole: 0.004 } as const;
/** Metres of a bubble that bursts, and seconds until it does. */
const BLOWN = { size: 0.0085, takes: 0.32 } as const;

interface Blob {
  readonly at: Vector3;
  on: ReadonlySet<SlotId>;
  size: number;
  age: number;
  lasts: number;
  /** Seconds it has been blown up, or null for foam that only sits there. */
  blown: number | null;
}

export interface Hole {
  readonly at: Vector3;
  /** Air goes in there, or comes out: 0 to 1. */
  readonly draws: number;
  readonly blows: number;
}

export class Foam {
  readonly #many: Many;
  readonly #blobs: Blob[] = [];
  #next = 0;
  #chance = 5;
  #due = 0;
  /** Something has just burst there, or been swallowed. */
  readonly pops: Vector3[] = [];
  readonly gulps: Vector3[] = [];

  constructor(stage: Stage) {
    const blob = dressed(new IcosahedronGeometry(1, 2), { craft: 'lens', colour: 'cream', shine: 235, grain: [0.01, 0.01] });
    this.#many = new Many(blob, stage.materials.set(), ROOM, stage.book);
    this.#many.frustumCulled = false;
    this.#many.raycast = () => {};
    for (let i = 0; i < ROOM; i++) {
      this.#many.put(ZERO);
      this.#blobs.push({ at: new Vector3(), on: NOWHERE, size: 0, age: 1, lasts: 0, blown: null });
    }
    stage.join(this.#many, { casts: false });
  }

  #roll(): number {
    this.#chance = (this.#chance * 16807) % 2147483647;
    return this.#chance / 2147483647;
  }

  #put(at: Vector3, on: ReadonlySet<SlotId>, size: number, lasts: number, blown: number | null): void {
    Object.assign(this.#blobs[this.#next++ % ROOM]!, { on, size, age: 0, lasts, blown }).at.copy(at);
  }

  /** A handful lands there. */
  add(at: Vector3, on: ReadonlySet<SlotId>): void {
    const off = new Vector3(this.#roll() - 0.5, (this.#roll() - 0.3) * 0.25, this.#roll() - 0.5).multiplyScalar(0.017);
    this.#put(off.add(at), on, 0.0016 + 0.0032 * this.#roll() ** 2, STAYS[0] + (STAYS[1] - STAYS[0]) * this.#roll(), null);
  }

  /** `hole`: what there is on a part, if there is one. */
  step(dt: number, hole: (slot: SlotId) => Hole | null): void {
    this.pops.length = this.gulps.length = 0;
    this.#due -= dt;
    const holes = new Map<SlotId, Hole | null>();
    for (const blob of this.#blobs) {
      if (blob.age >= blob.lasts) continue;
      blob.age += dt;
      if (blob.blown !== null) {
        blob.blown += dt;
        if (blob.blown < BLOWN.takes) continue;
        blob.lasts = 0;
        this.pops.push(blob.at.clone());
        continue;
      }
      // It creeps down whatever it is on.
      blob.at.y -= 0.0004 * dt;
      const there = [...blob.on].map((slot) => {
        if (!holes.has(slot)) holes.set(slot, hole(slot));
        return holes.get(slot)!;
      }).find((one) => one !== null && one.at.distanceTo(blob.at) < DRAWN.from);
      if (there === undefined || there === null) continue;
      const way = there.at.clone().sub(blob.at);
      const far = way.length();
      if (there.draws > 0.02) {
        blob.at.addScaledVector(way.normalize(), Math.min(far, DRAWN.pace * dt * (0.4 + there.draws) * (1.4 - far / DRAWN.from)));
        if (far < DRAWN.hole + blob.size * 0.4) {
          blob.lasts = 0;
          this.gulps.push(blob.at.clone());
        }
      } else if (there.blows > 0.02 && this.#due <= 0) {
        // Always out of the same hole, one after the other, and never two of the same size.
        this.#due = 0.05 + 0.12 * this.#roll();
        const off = new Vector3(this.#roll() - 0.5, this.#roll(), this.#roll() - 0.5).multiplyScalar(0.008);
        this.#put(off.add(there.at), blob.on, BLOWN.size * (0.5 + 0.7 * this.#roll()) * (0.6 + 0.4 * there.blows), BLOWN.takes + 1, 0);
      }
    }
  }

  clear(): void {
    for (const blob of this.#blobs) blob.lasts = 0;
    this.show();
  }

  show(): void {
    const [turned, scale] = [new Quaternion(), new Vector3()];
    this.#blobs.forEach(({ at, size, age, lasts, blown }, i) => {
      if (age >= lasts) return void this.#many.move(i, ZERO);
      const much = blown === null ? soft(clamp(age / 0.12, 0, 1)) * soft(clamp((lasts - age) / 3, 0, 1)) : 0.25 + 0.75 * soft(blown / BLOWN.takes);
      const r = size * much;
      this.#many.move(i, new Matrix4().compose(at, turned, scale.set(r, r * (blown === null ? 0.72 : 1), r)));
    });
  }
}
