/** Nobody looks at an empty shop for long, on no day of the first two weeks, whoever keeps it; and as many come as before. */
import { beforeAll, expect, it } from 'vitest';
import { playAll } from '../../tools/bots/pool.mjs';
import { bundleGame } from '../../tools/lib/sim.mjs';
import { describeOnce, SIM } from '../lib/once.mjs';

const SEEDS = 12;
const DAYS = 14;
/**
 * What twelve weeks and twelve more brought when people had learnt to look to the end of a shelf, and the average keeper to
 * read the day sheet (B28): people who came, people who bought, cents. Whoever changes on purpose how many come or what
 * they buy writes the new numbers down here: tools/bots.mjs --days 14 --seeds 12 --json <file>.
 */
const BEFORE = {
  careless: { customers: 3116, buyers: 2495, takings: 707_760 },
  average: { customers: 3634, buyers: 3515, takings: 1_854_970 },
  expert: { customers: 4091, buyers: 4013, takings: 2_423_750 },
};
/**
 * Part by which they may differ. What the careless one takes hangs on where things happen to be put down: twelve seeds tell
 * it to a seventh and no better. How many find something there scatters by 2.5 % (one standard deviation of twelve seeds).
 */
const CARELESS = { customers: 0.03, buyers: 0.05, takings: 0.15 };
const mayDiffer = (who, key) => (who === 'careless' ? CARELESS[key] : 0.03);

describeOnce('quiet hours', [...SIM, 'tools/bots', 'src/game/move', 'src/render/goods/pace.ts', 'tests/tools/quiet.test.mjs'], () => {
  let runs;
  let tooQuiet;
  beforeAll(async () => {
    const bundle = await bundleGame('tools/bots/week.ts', 'tools/bots/layout.ts', 'tools/bots/verdicts.ts', 'tools/bots/characters.ts');
    ({ tooQuiet } = await import(bundle));
    const jobs = Object.keys(BEFORE).toReversed().flatMap((who) => Array.from({ length: SEEDS }, (_, i) => ({ trial: { who, seed: i + 1, days: DAYS, preset: 'day1' } })));
    runs = (await playAll(bundle, jobs, 2)).map(({ run }) => run);
  }, 1_200_000);

  it.each(Object.keys(BEFORE))('%s: the bell rings at once, no pause is long, and once a day there is a crowd', (who) => {
    const days = runs.filter((run) => run.who === who).flatMap((run) => run.days.map((day) => ({ seed: run.seed, day })));
    expect(days).toHaveLength(SEEDS * DAYS);
    expect(days.flatMap(({ seed, day }) => tooQuiet(day).map((fault) => `seed ${seed}, day ${day.day}: ${fault}`))).toEqual([]);
  });

  it.each(Object.keys(BEFORE))('%s: as many people, and as much in the till', (who) => {
    const days = runs.filter((run) => run.who === who).flatMap((run) => run.days);
    for (const [key, before] of Object.entries(BEFORE[who])) {
      const now = days.reduce((sum, day) => sum + day[key], 0);
      expect(Math.abs(now / before - 1), `${key}: ${before} before, ${now} now`).toBeLessThan(mayDiffer(who, key));
    }
  });
});
