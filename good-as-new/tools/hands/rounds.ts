/**
 * node tools/hands/rounds.ts [name…]
 *
 * Closes the hand of the pack round everything it holds in the game and writes the poses to
 * `src/hands/rounds.ts`. Run it after a change to the hand, to a grip or to one of these things.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { BoxGeometry, CylinderGeometry, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { FIST, HANDLE, palmAt } from '../../src/hands/arm.ts';
import { Around, closeRound } from '../../src/hands/closing.ts';
import type { Closed } from '../../src/hands/closing.ts';
import { CAPPING, GRIPS } from '../../src/hands/grips.ts';
import type { Grip } from '../../src/hands/grips.ts';
import { HOLLOW, ROLLS } from '../../src/hands/holds.ts';
import { goal } from '../../src/hands/job.ts';
import { LivingHand } from '../../src/hands/living.ts';
import { Model } from '../../src/hands/model.ts';
import { BODY, GRIP, PALM } from '../../src/hands/part.ts';
import { ROUNDS } from '../../src/hands/rounds.ts';
import { OVERS, PINCHES, TUBE, TUBES } from '../../src/hands/verbs/hold.ts';
import { CAP, Spanner, THICK, ringOf } from '../../src/hands/spanner.ts';
import { Book } from '../../src/world/render/book.ts';
import { mergeStill } from '../../src/world/render/merge.ts';
import { parsePack } from '../../src/world/render/pack.ts';

/** Metres a palm lies over the middle of what is under it. */
const HIGH = 0.032;

const root = new URL('../../', import.meta.url);
const load = async (name: string) => new Model(await parsePack(new Uint8Array(readFileSync(new URL(`public/assets/packs/${name}.wasm`, root)))));

/** Every thing by its name: what it looks like, how it is held, and what takes a point of the hand into it. */
export async function things(): Promise<Map<string, () => Closed>> {
  const [hands, first, bay] = await Promise.all([load('hands'), load('hand_first'), load('keklik_bay')]);
  const hand = new LivingHand(hands, 'r', new MeshBasicMaterial() as never);
  const all = new Map<string, () => Closed>();
  const add = (name: string, geometry: () => BufferGeometry, grip: Grip, into: Matrix4) => {
    let around: Around | undefined;
    all.set(name, () => closeRound(hand.fingers, hand.pads, (around ??= new Around([{ geometry: geometry() }])), into, grip));
  };

  const spanner = new Spanner(13, first.geometry('spanner'), new MeshBasicMaterial() as never);
  const { grip } = ringOf(13);
  for (let i = 0; i < ROLLS; i++) {
    const into = new Matrix4().makeTranslation(grip.x, grip.y, grip.z).multiply(new Matrix4().makeRotationAxis(HANDLE, (i / ROLLS) * Math.PI * 2)).multiply(new Matrix4().makeTranslation(-FIST.x, -FIST.y, -FIST.z));
    add(`fist ${i}`, () => spanner.shape, GRIPS.spanner, into);
  }
  // The belt runs from one side of the pinch to the other: ten millimetres wide and eight thick.
  add('strap', () => new BoxGeometry(0.0095, 0.2, 0.008, 2, 20, 2), GRIPS.nut, hand.seat(GRIPS.nut).invert());

  const alternator = bay.node('slot:alternator');
  const whole = () => mergeStill(bay.parts(bay.below('slot:alternator', (name) => name.startsWith('bolt:')), alternator), new Book());
  const at = goal();
  palmAt(GRIP.at, PALM, GRIP.back, GRIP.fore, at);
  add('alternator', whole, GRIPS.heavy, new Matrix4().makeBasis(at.along, at.out, at.along.clone().cross(at.out)).setPosition(at.at.clone().add(BODY)));

  add('bottle', () => new CylinderGeometry(0.0245, 0.0245, 0.13, 28, 6).rotateZ(Math.PI / 2), GRIPS.bottle, new Matrix4().makeTranslation(HOLLOW.clone().negate()));
  add('driver', () => new CylinderGeometry(0.0144, 0.0144, 0.13, 24, 8).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), HANDLE)), GRIPS.lamp, new Matrix4().makeTranslation(FIST.clone().add(THICK).negate()));
  add('cap', () => new CylinderGeometry(0.023, 0.024, 0.022, 28, 4).translate(0, -0.011, 0), CAPPING, new Matrix4().makeTranslation(CAP.clone().negate()));
  // Whatever comes off a car, by how thick it is where a hand has it: between two fingers, under a palm, or in a fist.
  for (const mm of PINCHES) add(`pinch ${mm}`, () => new BoxGeometry(0.022, 0.05, mm / 1000, 4, 8, 2), GRIPS.nut, hand.seat(GRIPS.nut).invert());
  for (const mm of OVERS) {
    const r = mm / 2000;
    add(`over ${mm}`, () => new CylinderGeometry(1, 1, 0.13, 32, 6).rotateZ(Math.PI / 2).scale(1, HIGH, r).translate(0, -HIGH, 0), GRIPS.heavy, new Matrix4().makeTranslation(PALM.clone().negate()));
  }
  for (const mm of TUBES) {
    const middle = TUBE.at.clone().addScaledVector(TUBE.out, mm / 2000);
    add(`tube ${mm}`, () => new CylinderGeometry(mm / 2000, mm / 2000, 0.13, 24, 8).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), HANDLE)), GRIPS.hose, new Matrix4().makeTranslation(middle.negate()));
  }
  return all;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const wanted = process.argv.slice(2);
  const rows: Record<string, readonly number[]> = { ...ROUNDS };
  for (const [name, close] of await things()) {
    if (wanted.length > 0 && !wanted.some((one) => name.startsWith(one))) continue;
    const { open, joints, gaps } = close();
    rows[name] = [...open, ...joints].map((v) => Math.round(v * 1000) / 1000);
    console.log(name.padEnd(12), Object.entries(gaps).map(([where, gap]) => `${where} ${(gap * 1000).toFixed(1)}`).join('  '));
  }
  const lines = Object.entries(rows).map(([name, row]) => `  '${name}': [${row.join(', ')}],`);
  writeFileSync(new URL('src/hands/rounds.ts', root), `/** Written by \`tools/hands/rounds.ts\`: how a hand lies round each thing, open and closed, in the numbers of \`pose.ts\`. */
export const ROUNDS: Readonly<Record<string, readonly number[]>> = {
${lines.join('\n')}
};
`);
}
