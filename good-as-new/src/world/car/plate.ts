/**
 * Number plates, set letter by letter from the pack `plates`. A press leaves the same gap between any
 * two letters, however wide they are, and so does this.
 *
 *     const parts = plateParts((name) => plates.geometry(name), '91 KL 407');    // as seen from `slot:plate_front`
 */
import { Matrix4 } from 'three';
import type { BufferGeometry } from 'three';
import type { StillPart } from '../render/merge.ts';

/** Metres between the ink of two letters, and of two groups of them. */
const GAP = 0.0085;
const SPACE = 0.024;
/** What there is between the heads of the two screws. */
const ROOM = 0.366;

/** The sheet and its letters. `shape` gives a node of the pack; `at` stands in front of all of it. */
export function plateParts(shape: (name: string) => BufferGeometry, words: string, at = new Matrix4()): StillPart[] {
  const letters: { geometry: BufferGeometry; x: number }[] = [];
  let [end, gap] = [0, 0];
  for (const letter of words) {
    if (letter === ' ') {
      gap = SPACE;
      continue;
    }
    const geometry = shape(`letter_${letter}`);
    if (geometry.boundingBox === null) geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    letters.push({ geometry, x: end + gap - min.x });
    end += gap + max.x - min.x;
    gap = GAP;
  }
  if (end > ROOM) throw new Error(`"${words}" is ${Math.round(end * 1000)} mm long, and there is room for ${ROOM * 1000}`);
  return [
    { geometry: shape('sheet'), matrix: at.clone() },
    ...letters.map(({ geometry, x }) => ({ geometry, matrix: at.clone().multiply(new Matrix4().makeTranslation(x - end / 2, 0, 0)) })),
  ];
}
