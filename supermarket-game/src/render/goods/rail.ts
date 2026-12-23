/** The rail along the front edge of a board, where tags hang. */
import { Matrix4, Vector3 } from 'three';
import { headingOfTurn } from '../../shared/heading';
import type { SlotPlace } from '../../sim/state/displays';
import type { Furniture } from '../furniture';

const [right, point, step] = [new Vector3(), new Vector3(), new Matrix4()];

/** The middle of a slot on it: so many metres above the middle of the rail and before its face. */
export function onRail(furniture: Furniture, { piece, level, front }: Readonly<SlotPlace>, up: number, before: number, target: Matrix4): Matrix4 {
  if (furniture.get(piece)?.socket(`rail_${level}`, target)) {
    right.setFromMatrixColumn(target, 0);
    point.setFromMatrixPosition(target);
    const along = (front.x - point.x) * right.x + (front.z - point.z) * right.z;
    return target.setPosition(point.addScaledVector(right, along)).multiply(step.makeTranslation(0, up, before));
  }
  // Furniture without a rail: right on the edge of the board.
  const heading = headingOfTurn(front.rot);
  return target.makeRotationY(heading).setPosition(front.x + Math.sin(heading) * 0.002, front.y - 0.021, front.z + Math.cos(heading) * 0.002);
}
