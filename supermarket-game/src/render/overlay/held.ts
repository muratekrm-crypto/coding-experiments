/** The opera glasses themselves: on the counter, or in both hands on their way to the eyes and back. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Ctx } from '../../app';
import type { FurnitureKind } from '../../data/types';
import { headingOfTurn } from '../../shared/heading';
import { toWorld } from '../../shared/grid';
import type { Foot } from '../feet';
import type { Solid } from '../solids/solids';

export interface Held {
  /** In every picture, after the hands have moved. `isDark`: the lights in the house are going down or up. `isNear`: one looks through them. */
  frame(ctx: Ctx, isDark: boolean, isNear: boolean): void;
  /** Another shop: they lie on its counter. */
  reset(ctx: Ctx): void;
}

const SHAPE = 'opera_glasses';
/** Where they lie, in the measures of the piece: between the bags and the till, at the left hand of whoever serves, just in front of the open drawer. */
const LIES: Partial<Record<FurnitureKind, { x: number; y: number; z: number; heading: number }>> = {
  dots_counter: { x: 0.78, y: 0.9205, z: -0.3, heading: -0.45 },
};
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
    const piece = Object.values(state.shop.furniture).find(({ kind }) => LIES[kind]);
    const lies = piece && LIES[piece.kind];
    solid.show(lies !== undefined);
    foot?.remove();
    foot = null;
    if (!piece || !lies) return;
    const { x, z } = toWorld(lies, piece);
    const heading = headingOfTurn(piece.rot) + lies.heading;
    solid.moveTo({ x, y: lies.y, z, heading });
    foot = view.feet.add();
    foot.set(x, z, 0.1, 0.05, heading, 0.7, lies.y, 0.5);
  }

  return {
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
