/** The opera glasses themselves: on the counter, or in both hands on their way to the eyes and back. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Ctx } from '../../app';
import type { Foot } from '../feet';
import type { Solid } from '../solids/solids';
import { whereTheyLie } from './lies';

export interface Held {
  /** The pair as it lies on the counter, for whoever points at it; null while it is in the hands, or if there is none. */
  readonly lying: Solid | null;
  /** In every picture, after the hands have moved. `isDark`: the lights in the house are going down or up. `isNear`: one looks through them. */
  frame(ctx: Ctx, isDark: boolean, isNear: boolean): void;
  /** Another shop: they lie on its counter. */
  reset(ctx: Ctx): void;
}

const SHAPE = 'opera_glasses';
/** From the foot of the model to the middle between its barrels. */
const MIDDLE = 0.0234;
/** Radians by which they are tilted at the chest. */
const TILTS = 0.7;

const [right, left] = [new Matrix4(), new Matrix4()];
const place = new Matrix4();
const [a, b, one] = [new Vector3(), new Vector3(), new Vector3(1, 1, 1)];
const [turn, tilt] = [new Quaternion(), new Quaternion()];
const ACROSS = new Vector3(1, 0, 0);
/** They look away from the eye, which looks along its −z. */
const AWAY = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);

export function createHeld(): Held {
  let solid: Solid | null = null;
  let foot: Foot | null = null;
  let isInHands = false;
  /** The furniture they were put down on. */
  let known: unknown = null;

  function lay({ sim: { state, derived }, view }: Ctx): void {
    if (!solid) return;
    known = derived.slots;
    isInHands = false;
    solid.highlight(false);
    const lying = whereTheyLie(state.shop);
    solid.show(lying !== null);
    foot?.remove();
    foot = null;
    if (!lying) return;
    solid.moveTo(lying);
    foot = view.feet.add();
    foot.set(lying.x, lying.z, 0.1, 0.05, lying.heading, 0.7, lying.y, 0.5);
  }

  return {
    get lying() {
      return isInHands || !known ? null : solid;
    },
    frame(ctx, isDark, isNear) {
      const { view } = ctx;
      solid ??= view.solids.has(SHAPE) ? view.solids.add(SHAPE, { x: 0, z: 0 }) : null;
      const { hands } = view;
      if (!solid) return;
      const doing = hands?.doing('right');
      const isHeld = hands !== undefined && (isDark || doing === 'lift' || doing === 'lower');
      if (!isHeld) {
        if (isInHands || known !== ctx.sim.derived.slots) lay(ctx);
        return;
      }
      // In the dark house what is marked keeps its colours, and nothing has an outline there.
      solid.highlight(isDark);
      if (!isInHands) {
        foot?.remove();
        foot = null;
        isInHands = true;
      }
      hands.placeOf('right', 'pinch', right);
      hands.placeOf('left', 'pinch', left);
      a.setFromMatrixPosition(right).add(b.setFromMatrixPosition(left)).multiplyScalar(0.5);
      view.eye.matrixWorld.decompose(b, turn, one);
      // As far below the eye as they still are, they are tilted.
      b.copy(a).applyMatrix4(left.copy(view.eye.matrixWorld).invert());
      solid.show(!isNear && b.z < 0.04 && b.y > -0.4);
      turn.multiply(AWAY).multiply(tilt.setFromAxisAngle(ACROSS, TILTS * Math.min(1, Math.max(0, (-b.y - 0.04) / 0.25))));
      place.compose(a, turn, one);
      solid.moveTo(place.multiply(right.makeTranslation(0, -MIDDLE, 0)));
    },
    reset(ctx) {
      known = null;
      if (solid) lay(ctx);
    },
  };
}
