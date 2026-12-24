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
/** Between two digits of the small number under the bonnet, and how crooked somebody with a hammer and ten punches sets them. */
const PUNCHED = { gap: 0.0005, turn: 0.055, slip: 0.00022 } as const;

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

/** The number on the tin plate under the bonnet, from its point `type_plate_number` to the right. No two digits stand quite straight, and none twice alike. */
export function numberParts(shape: (name: string) => BufferGeometry, digits: string, at = new Matrix4()): StillPart[] {
  let end = 0;
  return [...digits].map((digit, i) => {
    const geometry = shape(`digit_${digit}`);
    if (geometry.boundingBox === null) geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    const off = (k: number): number => Math.sin((Number(digit) + 1) * 12.9898 * k + i * 78.233);
    const matrix = new Matrix4().makeRotationY(off(1) * PUNCHED.turn).setPosition(end - min.x, 0, off(2) * PUNCHED.slip);
    end += max.x - min.x + PUNCHED.gap;
    return { geometry, matrix: at.clone().multiply(matrix) };
  });
}
