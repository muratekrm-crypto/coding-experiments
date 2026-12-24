/** Something of the till, in the inks its pack brings along. */
import type { Matrix4 } from 'three';
import type { Solid, Solids } from '../../render/solids/solids';

const pieces = new Set<Solid>();
/** Metres from the middle of a counter within which things stand on it. */
const ON_IT = 1.5;

/** Small and flat things throw no shadow of their own. */
export function addPiece(solids: Solids, name: string, place: Matrix4, shadow = false): Solid {
  const solid = solids.add(name, place, { inks: solids.shapes.get(name).inks, shadow });
  const { remove } = solid;
  pieces.add(solid);
  return Object.assign(solid, {
    remove() {
      pieces.delete(solid);
      remove();
    },
  });
}

/** Whatever stands on a counter gets its outline together with it: one line around all of them, and none around each. */
export function markPieces({ x, z }: { x: number; z: number }, isOn: boolean): void {
  for (const piece of pieces) {
    const { elements: at } = piece.matrix;
    if (Math.hypot((at[12] as number) - x, (at[14] as number) - z) < ON_IT) piece.highlight(isOn);
  }
}
