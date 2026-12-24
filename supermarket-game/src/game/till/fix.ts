/** Something small that lies on something else and goes wherever that goes: a print on a slip, a mark on a card. */
import { Matrix4 } from 'three';
import type { Solid } from '../../render/solids/solids';

const matrix = new Matrix4();

/** `lies` is its place on the other one, which takes it along and away. */
export function fix(thing: Solid, onto: Solid, lies: Matrix4): Solid {
  const place = lies.clone();
  onto.carry({
    moveTo: (whole) => thing.moveTo(matrix.multiplyMatrices(whole, place)),
    highlight: (isOn) => thing.highlight(isOn),
    show: (isShown) => thing.show(isShown),
    remove: () => thing.remove(),
  });
  return thing;
}
