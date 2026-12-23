/** The words on the boards over the aisles: the department most of the goods around them belong to. */
import { Matrix4 } from 'three';
import { departments, lines as supply, products } from '../data/index';
import type { DepartmentId } from '../data/types';
import type { Piece, ShopState } from '../sim/state/shop';
import type { Furniture } from './furniture';
import type { Solid } from './solids/solids';
import type { Lines, Written } from './writing/lines';

export interface Signs {
  /** Once per picture, after the furniture. `layout` is that of the simulation. */
  follow(shop: ShopState, layout: number, dt: number): void;
  /** Another world: its numbers may be those of the old one. */
  reset(): void;
}

/** As far as this shelves count, and half of it away they count half. */
const REACH = 3.5;
/** Goods change all the time; nobody minds if a sign takes a moment. Seconds. */
const EVERY = 0.8;
/** Middle of the panel on the board, and how far its face lies from the middle of the wood. */
const PANEL = { y: 0.146, z: 0.0166, wide: 0.72, letters: 0.088 };

/** null as long as there is nothing for sale near it. */
export function departmentAround({ x, z }: { x: number; z: number }, pieces: readonly Piece[]): DepartmentId | null {
  const weights = new Map<DepartmentId, number>();
  for (const piece of pieces) {
    const away = Math.hypot(piece.x - x, piece.z - z);
    if (away > REACH) continue;
    for (const slot of piece.slots.flat()) {
      if (!slot?.product || slot.count === 0) continue;
      const { department } = supply.get(products.get(slot.product).line);
      weights.set(department, (weights.get(department) ?? 0) + 1 / (1 + (2 * away) / REACH));
    }
  }
  return [...weights].reduce<[DepartmentId | null, number]>((best, one) => (one[1] > best[1] ? one : best), [null, 0])[0];
}

export function createSigns(lines: Lines, furniture: Furniture): Signs {
  const shown = new Map<number, { solid: Solid; word: string; written: Written[] }>();
  const sides = [new Matrix4().makeTranslation(0, PANEL.y - PANEL.letters / 2, PANEL.z), new Matrix4().makeRotationY(Math.PI).setPosition(0, PANEL.y - PANEL.letters / 2, -PANEL.z)];
  let known = -1;
  let since = 0;

  return {
    follow({ furniture: pieces }, layout, dt) {
      since += dt;
      if (layout === known && since < EVERY) return;
      known = layout;
      since = 0;
      const all = Object.values(pieces);
      for (const [id, one] of shown) if (furniture.get(id) !== one.solid) shown.delete(id);
      for (const piece of all) {
        const solid = piece.kind === 'department_sign' ? furniture.get(piece.id) : null;
        if (!solid) continue;
        const old = shown.get(piece.id);
        const department = departmentAround(piece, all);
        // Empty shelves keep the word they had.
        const word = department ? departments.get(department).sign : (old?.word ?? 'Provisions');
        if (word === old?.word) continue;
        for (const line of old?.written ?? []) line.remove();
        const line = { text: word, face: 'caprasimo', height: PANEL.letters, most: PANEL.wide, track: 0.02 } as const;
        shown.set(piece.id, { solid, word, written: sides.map((side) => lines.writeOn(solid, line, 'ink', side)) });
      }
    },
    reset() {
      known = -1;
      shown.clear();
    },
  };
}
