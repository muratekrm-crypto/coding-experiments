/**
 * three.js works out the place of every single thing anew in every picture, whether it has moved or not. A street with
 * a shop, a car of a thousand parts and three people in it is mostly things that stand still, and that was the greater
 * half of all the work between two pictures. From now on a thing remembers what its place was made from, and
 * `scene.updateMatrixWorld(false)` passes over whatever stands where it stood. The stage says that in every picture.
 *
 * For everybody else nothing changes: `updateMatrixWorld()` without a word works out the thing itself and all that is on
 * it, `updateWorldMatrix` finds out by itself who has moved, and whatever somebody places by hand (`matrixAutoUpdate`
 * or `matrixWorldAutoUpdate` is off) counts as moved every time. Only one habit is gone: what somebody writes into the
 * `matrix` of a thing that looks after itself stays there until it moves.
 *
 * To be imported once, by whoever draws a scene.
 */
import { Object3D } from 'three';

/** Position, turn and scale that the `matrix` was made from. */
const FROM = Symbol('from');

interface Thing extends Object3D {
  [FROM]?: number[];
}

const { add, remove, updateMatrix, updateWorldMatrix } = Object3D.prototype;

/** Nobody knows whether it has moved. The scene itself is where it is. */
const byHand = (thing: Object3D): boolean => !thing.matrixAutoUpdate || (!thing.matrixWorldAutoUpdate && thing.parent !== null);

Object3D.prototype.updateMatrix = function (this: Thing): void {
  const { position: p, quaternion: q, scale: s } = this;
  const from = this[FROM] ??= [NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN];
  if (from[0] === p.x && from[1] === p.y && from[2] === p.z
    && from[3] === q.x && from[4] === q.y && from[5] === q.z && from[6] === q.w
    && from[7] === s.x && from[8] === s.y && from[9] === s.z && this.pivot === null) return;
  from[0] = p.x;
  from[1] = p.y;
  from[2] = p.z;
  from[3] = q.x;
  from[4] = q.y;
  from[5] = q.z;
  from[6] = q.w;
  from[7] = s.x;
  from[8] = s.y;
  from[9] = s.z;
  updateMatrix.call(this);
};

Object3D.prototype.updateMatrixWorld = function (force?: boolean): void {
  const { parent, children } = this;
  if (this.matrixAutoUpdate) this.updateMatrix();
  // Asked for by itself it is worked out: what it hangs on may have moved without a word.
  const moved = this.matrixWorldNeedsUpdate || force !== false || byHand(this);
  if (moved) {
    if (this.matrixWorldAutoUpdate) {
      if (parent === null) this.matrixWorld.copy(this.matrix);
      else this.matrixWorld.multiplyMatrices(parent.matrixWorld, this.matrix);
    }
    this.matrixWorldNeedsUpdate = false;
  }
  for (let i = 0; i < children.length; i++) (children[i] as Object3D).updateMatrixWorld(moved);
};

Object3D.prototype.updateWorldMatrix = function (parents?: boolean, below?: boolean, force?: boolean): boolean {
  if (byHand(this) || (parents !== true && force === undefined)) this.matrixWorldNeedsUpdate = true;
  const moved = updateWorldMatrix.call(this, parents, below, force);
  // Whatever else hangs on it hasn't heard of it yet.
  if (moved && below !== true) this.matrixWorldNeedsUpdate = true;
  return moved;
};

Object3D.prototype.add = function (...things: Object3D[]) {
  for (const thing of things) thing.matrixWorldNeedsUpdate = true;
  return add.apply(this, things);
};

Object3D.prototype.remove = function (...things: Object3D[]) {
  for (const thing of things) thing.matrixWorldNeedsUpdate = true;
  return remove.apply(this, things);
};
