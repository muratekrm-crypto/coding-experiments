/**
 * node tools/hands/rounds-feel.ts [name…]
 *
 * The same as `rounds.ts`, for what the hands feel, listen and pour with: closes the hand of the pack round
 * each thing and writes the poses to `src/hands/verbs/feel/rounds.ts`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { CylinderGeometry, Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { Around, closeRound } from '../../src/hands/closing.ts';
import { GRIPS } from '../../src/hands/grips.ts';
import type { Grip } from '../../src/hands/grips.ts';
import { LivingHand } from '../../src/hands/living.ts';
import { Model } from '../../src/hands/model.ts';
import { HEATER, HEATER_HOLLOW } from '../../src/hands/verbs/feel/poses.ts';
import { ROUNDS } from '../../src/hands/verbs/feel/rounds.ts';
import { parsePack } from '../../src/world/render/pack.ts';

const root = new URL('../../', import.meta.url);
const load = async (name: string) => new Model(await parsePack(new Uint8Array(readFileSync(new URL(`public/assets/packs/${name}.wasm`, root)))));
const [hands, tools] = await Promise.all([load('hands'), load('tools')]);
const hand = new LivingHand(hands, 'r', new MeshBasicMaterial() as never);

interface Thing {
  readonly geometry: () => BufferGeometry[];
  readonly grip: Grip;
  /** What takes a point of the hand into it. */
  readonly into: Matrix4;
}

/** A thing of the tools pack, held at its `grip:`. `of`: everything on it that a hand can touch. */
function tool(name: string, grip: Grip, of: readonly string[] = [`take:${name}`]): Thing {
  const node = tools.node(`grip:${name}`);
  const seat = new Matrix4().compose(node.position, node.quaternion, node.scale);
  return { geometry: () => of.map((one) => tools.geometry(one)), grip, into: seat.multiply(hand.seat(grip).invert()) };
}

/** One of `feel/made.ts`, which a hand takes from its −x side. */
const made = (r: number): Thing => {
  const like = tools.node('grip:soapy_water');
  const seat = new Matrix4().compose(new Vector3(-r, 0, 0), like.quaternion, like.scale);
  return { geometry: () => [new CylinderGeometry(r, r, 0.2, 30, 10)], grip: GRIPS.bottle, into: seat.multiply(hand.seat(GRIPS.bottle).invert()) };
};

const THINGS: Readonly<Record<string, () => Thing>> = {
  rod: () => tool('rod', GRIPS.rod),
  water_bottle: () => tool('water_bottle', GRIPS.bottle, ['take:water_bottle', 'water_bottle.glass']),
  soapy_water: () => tool('soapy_water', GRIPS.bottle),
  oil_can: () => tool('oil_can', GRIPS.bottle),
  coolant: () => made(0.037), petrol: () => made(0.028), cleaner: () => made(0.0262),
  heater: () => ({ geometry: () => [new CylinderGeometry(HEATER, HEATER, 0.13, 24, 6).rotateZ(Math.PI / 2)], grip: GRIPS.hose, into: new Matrix4().makeTranslation(HEATER_HOLLOW.clone().negate()) }),
  pipe: () => ({ geometry: () => [new CylinderGeometry(0.0043, 0.0043, 0.12, 14, 8)], grip: GRIPS.nut, into: hand.seat(GRIPS.nut).invert() }),
};

const wanted = process.argv.slice(2);
const rows: Record<string, readonly number[]> = { ...ROUNDS };
for (const [name, make] of Object.entries(THINGS)) {
  if (wanted.length > 0 && !wanted.includes(name)) continue;
  const { geometry, grip, into } = make();
  const { open, joints, gaps } = closeRound(hand.fingers, hand.pads, new Around(geometry().map((one) => ({ geometry: one }))), into, grip);
  rows[name] = [...open, ...joints].map((v) => Math.round(v * 1000) / 1000);
  console.log(name.padEnd(14), Object.entries(gaps).map(([where, gap]) => `${where} ${(gap * 1000).toFixed(1)}`).join('  '));
}
const lines = Object.entries(rows).map(([name, row]) => `  ${name}: [${row.join(', ')}],`);
writeFileSync(new URL('src/hands/verbs/feel/rounds.ts', root), `/** Written by \`tools/hands/rounds-feel.ts\`: how a hand lies round each thing, open and closed, in the numbers of \`pose.ts\`. */
export const ROUNDS: Readonly<Record<string, readonly number[]>> = {
${lines.join('\n')}
};
`);
