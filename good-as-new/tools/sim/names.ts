/**
 * What the simulation of a car knows and its models don't have yet, and the other way round:
 *
 *     node tools/sim/names.ts keklik keklik_body keklik_bay
 *
 * Without packs it takes every pack whose name begins like the car's.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { cars } from '../../src/content/cars/index.ts';
import { parsePack } from '../../src/world/render/pack.ts';

const packs = new URL('../../public/assets/packs/', import.meta.url);
const [car = 'keklik', ...named] = process.argv.slice(2);
const spec = cars.cars[car];
if (spec === undefined) throw new Error(`no car '${car}'. There are: ${Object.keys(cars.cars).join(', ')}`);
const files = named.length > 0 ? named : readdirSync(packs).filter((f) => f.startsWith(`${car}_`)).map((f) => f.replace('.wasm', ''));

const modelled = new Map<string, string>();
for (const file of files) {
  const pack = await parsePack(new Uint8Array(readFileSync(new URL(`${file}.wasm`, packs))));
  for (const { name } of pack.nodes) {
    if (!/^(slot|bolt):/.test(name)) continue;
    const other = modelled.get(name);
    if (other !== undefined && other !== file) console.log(`TWICE: ${name} is in ${other} and in ${file}`);
    modelled.set(name, file);
  }
}

/** `wheel_fl_nut_1 wheel_fl_nut_2 …` in one word. */
function shorter(names: readonly string[]): string {
  const rows = new Map<string, number>();
  for (const name of names) rows.set(name.replace(/_\d+$/, ''), (rows.get(name.replace(/_\d+$/, '')) ?? 0) + 1);
  return [...rows].map(([name, count]) => (count > 1 ? `${name} (${count})` : name)).join(', ') || 'none';
}

for (const [kind, known] of [['slot', Object.keys(spec.slots)], ['bolt', Object.keys(spec.bolts)]] as const) {
  const here = [...modelled.keys()].filter((name) => name.startsWith(`${kind}:`)).map((name) => name.slice(5));
  console.log(`\n${kind}s: ${known.length} in the simulation, ${here.length} in ${files.join(', ')}`);
  console.log(`  not modelled: ${shorter(known.filter((name) => !here.includes(name)))}`);
  console.log(`  unknown to the simulation: ${shorter(here.filter((name) => !known.includes(name)))}`);
}
