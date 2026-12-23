/** What the tests of stocking do again and again: stand before a place, fill it, take a carton. */
import { frontOf, findSlot, slotId } from '../../src/sim/state/shop';
import type { ProductId } from '../../src/data/types';
import { headingOfTurn } from '../../src/shared/heading';
import { createStocking } from '../../src/game/stock/module';
import { startLab, type Lab } from '../game/lab';

export const PEAS: ProductId = 'vob_garden_peas';
export const TEA: ProductId = 'fennimore_breakfast_tea';

export const startStocking = (preset?: string): Promise<Lab> => startLab(preset, [createStocking()]);

export const piecesOf = (lab: Lab, kind: string) => Object.values(lab.state.shop.furniture).filter((each) => each.kind === kind);

export function slotOf(lab: Lab, id: string) {
  const found = findSlot(lab.state.shop, id);
  if (!found) throw new Error(`No slot ${id}`);
  return found;
}

/** The two wall shelves of the slice stand side by side: their slots of one level from left to right, for whoever stands before them. */
export function rowOf(lab: Lab, level: number): string[] {
  const ids = piecesOf(lab, 'wall_shelf').flatMap((piece) => (piece.slots[level] ?? []).map((_, i) => slotId(piece.id, level, i)));
  return ids.toSorted((a, b) => place(lab, a).x - place(lab, b).x);
}

export function place(lab: Lab, id: string) {
  const { piece, level, index } = slotOf(lab, id);
  return frontOf(piece, level, index);
}

export function put(lab: Lab, id: string, product: ProductId | null, count: number, pulled = 0): void {
  Object.assign(slotOf(lab, id).slot, { product, count, pulled, batches: [] });
}

/** Stands `far` metres before a slot and looks at what is in it, so many metres beside its middle. */
export function before(lab: Lab, id: string, far = 1, beside = 0): void {
  const { x, y, z, rot } = place(lab, id);
  const heading = headingOfTurn(rot);
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  lab.place(x + sin * far, z + cos * far, { x: x + cos * beside, y: y + 0.12, z: z - sin * beside });
}

export function lookInto(lab: Lab, id: string, beside = 0): void {
  const { x, y, z, rot } = place(lab, id);
  const heading = headingOfTurn(rot);
  lab.lookAt(x + Math.cos(heading) * beside, y + 0.12, z - Math.sin(heading) * beside);
}

/** An open carton of this in the hands, however it came there. */
export function hold(lab: Lab, product: ProductId, count: number): number {
  const carton = Object.values(lab.state.shop.cartons).find((each) => each.product === product && each.kind === 'carton');
  if (!carton) throw new Error(`No carton of ${product}`);
  Object.assign(carton, { count, open: true, batches: [], at: { where: 'floor', x: 4, y: 0, z: -2.2, heading: 0 } });
  lab.place(4, -1.4);
  const result = lab.app.ctx.do({ type: 'carton.take', carton: carton.id });
  if (!result.ok) throw new Error(result.reason);
  lab.run(0.5);
  return carton.id;
}
