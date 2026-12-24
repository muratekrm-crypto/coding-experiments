/**
 * Once round the loop in every car there is a cause for, told in words, place by place:
 * `node tools/sim/drive.ts`, or `node tools/sim/drive.ts hanger_broken 3` for one cause and one seed.
 * For somebody who knows cars and wants to read along.
 */
import { cars } from '../../src/content/cars/index.ts';
import { observe } from '../../src/sim/index.ts';
import type { CauseId, Observation } from '../../src/sim/index.ts';
import { CAUSES, HEALTHY, VARIANTS } from './fair.ts';
import { bring, hotIdle } from './lab.ts';

const PLACES = ['home', 'grating', 'cobbles', 'hill_up', 'hill_down', 'quince', 'straight', 'light', 'bends'];
const [which, seed] = process.argv.slice(2);

/** The part of a drive that one place has seen. */
const at = (seen: Extract<Observation, { test: 'drive' }>, place: string): string =>
  cars.describe({ ...seen, home: true, pulls: 0, places: { [place]: seen.places[place] ?? [] } }).replace(', at the wheel', '');

function tell(cause: CauseId): void {
  const variant = VARIANTS[seed === undefined ? (CAUSES.indexOf(cause) + 1) % VARIANTS.length : Number(seed) - 1]!;
  const run = bring(cause === HEALTHY ? null : cause, variant.seed, variant.driver, variant.days);
  const lies = run.car.strangers.map(({ what, where }) => `${cars.things[what]!.name} ${run.spec.regions[where]!.where}`);
  console.log(`\n${cause}${lies.length === 0 ? '' : ` (${lies.join(', ')})`}, car ${variant.seed}, after ${variant.driver} has driven it`);
  const seen = observe(hotIdle(run), { kind: 'drive' });
  console.log(`  ${cars.describe(seen)}`);
  if (seen.test !== 'drive' || !seen.mood.runs) return;
  for (const place of PLACES) {
    const told = at(seen, place);
    if (!told.endsWith('nothing stands out.')) console.log(`    ${told}`);
  }
}

console.log('Once round the loop, warm, with somebody at the wheel who drives as people here do.');
for (const cause of which === undefined ? [HEALTHY, ...CAUSES] : [which]) tell(cause);
