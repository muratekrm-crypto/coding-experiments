/**
 * Prints how long patches last: `node tools/sim/patches.ts [owner …]`. In each field first how well
 * the patch does its job (1 is like the real thing), then how long that lasts in kilometres, or in
 * days of this owner's ordinary driving, and what ends it. `>`: the car gave up before the patch did.
 */
import { cars } from '../../src/content/cars/index.ts';
import { DRY, RAIN } from './lab.ts';
import { lifeOf, LONGEST, MATERIALS, SPOTS, WORTH } from './lives.ts';
import type { Life } from './lives.ts';
import { table } from './print.ts';

function told({ works, km, days, why }: Life): string {
  if (works < WORTH) return '·';
  const long = days < 1 ? `${km.toFixed(0)} km` : `${days.toFixed(0)} d`;
  const end = why !== null ? `${long} ${why}` : days > 0.9 * LONGEST ? 'holds' : `> ${long}`;
  return `${works.toFixed(1)}  ${end}`;
}

const owners = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(cars.drivers);
const columns = [...SPOTS.map((spot) => ({ spot, weather: DRY, name: spot.name })),
  ...SPOTS.filter(({ name }) => name === 'lead').map((spot) => ({ spot, weather: RAIN, name: 'lead, wet 3rd day' }))];

for (const owner of owners) {
  console.log(`\n${table(
    [owner, ...columns.map(({ name }) => name)],
    MATERIALS.map((material) => [
      cars.materials[material]!.name, ...columns.map(({ spot, weather }) => told(lifeOf(spot, material, owner, weather))),
    ]),
  )}`);
}
