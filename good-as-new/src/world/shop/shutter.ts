/**
 * The shutter: a curtain of slats that runs up its guides and round its drum, one bone for each slat.
 * The numbers are properties of `door:shutter` in the pack, and `assets-src/shop/building_roll.py`
 * does the same for the stills.
 *
 *     const shutter = new Shutter(building);
 *     shutter.open = 0.4;                     // 0 shut, 1 as far up as it goes
 *     place.opening.top = shutter.gap;        // daylight comes in below it
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { Model } from '../render/model.ts';

/** Metres. */
export interface Curtain {
  /** How high a slat is and how many there are. */
  readonly slat: number;
  readonly count: number;
  /** Where the lowest begins when it is shut. */
  readonly foot: number;
  /** Up to here the guides hold it, in this plane. */
  readonly guide: number;
  readonly plane: number;
  /** Height, depth and radius of the empty drum, and how much one more turn adds. */
  readonly drum: readonly [y: number, z: number, radius: number];
  readonly wound: number;
  /** How far up it goes. */
  readonly open: number;
}

/** Height and depth of a place on the curtain, `s` metres from its lower edge, when that edge has been pulled up by `up`. */
export function along(c: Curtain, s: number, up: number): [y: number, z: number] {
  const [y, z, radius] = c.drum;
  const wound = Math.max(c.foot + c.slat * c.count + up - y, 0);
  const outer = Math.sqrt(radius * radius + wound * c.wound / Math.PI);
  const height = c.foot + s + up;
  if (height <= c.guide) return [height, c.plane];
  if (height <= y) {
    // Out of the guides it leans over to the roll.
    const k = (height - c.guide) / (y - c.guide);
    return [height, c.plane + (z + outer - c.plane) * k * k * (3 - 2 * k)];
  }
  // What has gone past the front of the roll lies in it, each turn a little further in.
  const here = Math.sqrt(Math.max(outer * outer - (height - y) * c.wound / Math.PI, 1e-6));
  const turn = (outer - here) * 2 * Math.PI / c.wound;
  return [y + Math.sin(turn) * here, z + Math.cos(turn) * here];
}

export class Shutter {
  readonly curtain: Curtain;
  readonly #slats: readonly Object3D[];
  #open = 0;

  constructor(building: Model) {
    this.curtain = building.props('door:shutter') as unknown as Curtain;
    this.#slats = Array.from({ length: this.curtain.count }, (_, i) => building.find(`bone:slat_${String(i).padStart(2, '0')}`));
  }

  get open(): number {
    return this.#open;
  }

  set open(share: number) {
    if (share === this.#open) return;
    this.#open = share;
    const { curtain } = this;
    const [across, up, back, at] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    const world = new Matrix4();
    const inside = new Matrix4();
    this.#slats[0]?.parent?.updateWorldMatrix(true, false);
    this.#slats.forEach((bone, i) => {
      const [low, high] = [along(curtain, i * curtain.slat, share * curtain.open), along(curtain, (i + 1) * curtain.slat, share * curtain.open)];
      up.set(0, high[0] - low[0], high[1] - low[1]).normalize();
      back.set(0, -up.z, up.y);
      bone.updateMatrixWorld();
      at.setFromMatrixPosition(bone.matrixWorld).setY(low[0]).setZ(low[1]);
      world.makeBasis(across.crossVectors(up, back), up, back).setPosition(at);
      inside.copy((bone.parent as Object3D).matrixWorld).invert().multiply(world).decompose(bone.position, bone.quaternion as Quaternion, bone.scale);
      bone.updateMatrixWorld(true);
    });
  }

  /** Metres between the floor and its lower edge. */
  get gap(): number {
    return this.#open * this.curtain.open;
  }
}
