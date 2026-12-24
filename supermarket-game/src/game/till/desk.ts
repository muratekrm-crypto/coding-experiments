/** A counter as its model has it: from its own metres into the room, and its named points and moving parts. */
import { Matrix4, Vector3 } from 'three';
import type { Ctx } from '../../app';
import type { TillSpec } from '../../data/types';
import type { Place } from '../../render/hands/types';
import type { Solid } from '../../render/solids/solids';
import { headingOfTurn } from '../../shared/heading';
import type { Piece } from '../../sim/state/shop';
import { tillSpecOf } from '../../sim/state/tills';

export interface Desk {
  readonly id: number;
  readonly piece: Piece;
  readonly spec: TillSpec;
  readonly solid: Solid;
  /** Radians: where the front looks that customers see. */
  readonly heading: number;
  /** A place on it, turned by so much against it: 0 looks at the customers. */
  lay(x: number, y: number, z: number, turn: number, into: Matrix4): Matrix4;
  /** A named point of the model. That of the drawer or the lever goes with it. */
  socket(name: string, into: Matrix4): Matrix4;
  /** The same as hands want it, and any other place on it. */
  spot(name: string): Place;
  spotAt(x: number, y: number, z: number): Place;
}

const named = new Matrix4();
const at = new Vector3();

/** For the hands: where something is, and where its front looks. */
export function spotOf(place: Matrix4, up = 0): Place {
  const { elements: e } = place;
  at.setFromMatrixPosition(place);
  return { x: at.x, y: at.y + up, z: at.z, heading: Math.atan2(e[8] as number, e[10] as number) };
}

/** null while there is no such counter, or no model of it. */
export function deskOf(ctx: Ctx, id: number): Desk | null {
  const piece = ctx.sim.state.shop.furniture[id];
  const spec = piece && tillSpecOf(piece);
  const solid = ctx.view.furniture.get(id);
  if (!piece || !spec || !solid) return null;
  const heading = headingOfTurn(piece.rot);
  const whole = new Matrix4().makeRotationY(heading).setPosition(piece.x, 0, piece.z);
  const desk: Desk = {
    id, piece, spec, solid, heading,
    lay: (x, y, z, turn, into) => into.makeRotationY(turn).setPosition(x, y, z).premultiply(whole),
    socket(name, into) {
      if (!solid.socket(name, into)) throw new Error(`"${solid.shape.name}" has no point "${name}"`);
      return into;
    },
    spot: (name) => spotOf(desk.socket(name, named)),
    spotAt: (x, y, z) => spotOf(desk.lay(x, y, z, 0, named)),
  };
  return desk;
}
