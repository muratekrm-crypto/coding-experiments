/**
 * The monkey with everything there is. One run is a seed in one of these shops.
 *
 * More of it by hand: `SEEDS=40 FIRST=200 npx vitest run tests/sim/shop-random`. With `FINE=1` it looks for mistakes
 * after every command: for a seed that is broken, to find the guilty one. `ALL=1` if it has passed already.
 */
import { expect, it } from 'vitest';
import { describeOnce, SIM } from '../lib/once.mjs';
import { letGoOff } from './shop-helpers';
import { letLoose, tribes } from './monkey';
import { sellLoose, setOdds } from './till-helpers';

declare const process: { env: Record<string, string | undefined> };
const { SEEDS = '3', FIRST = '1', FINE } = process.env;

const SHOPS = [{ preset: 'day1', bot: false }, { preset: 'slice', bot: true }, { preset: 'week2', bot: false }, { preset: 'slice', bot: false }] as const;
const COMMANDS = 6_000;
/** Milliseconds. A run takes some seconds, and a minute on a machine that is busy with something else. */
const PATIENCE = FINE ? 600_000 : 240_000;

letGoOff('vob_garden_peas', 3);
letGoOff('dunkerby_butter_biscuits', 5);
letGoOff('bramble_end_plum_jam', 9);
letGoOff('millrace_sugar', 6);
sellLoose('millrace_sugar', 'bramble_end_plum_jam');
setOdds({ torn: 0.05, secondThoughts: 0.05, tips: 0.6, easesChange: 0.25 });

const runs = Array.from({ length: Number(SEEDS) }, (_, i) => ({ seed: Number(FIRST) + i, ...SHOPS[i % SHOPS.length]! }));

describeOnce(`${COMMANDS.toLocaleString('en')} commands without sense, ${SEEDS} seeds from ${FIRST}${FINE ? ', looked at after each one' : ''}`, [...SIM, 'tests/sim'], () => {
  const total = new Map<string, number>();

  it.each(runs)('leave everything in order: $preset, seed $seed', (run) => {
    for (const [name, count] of letLoose({ ...run, commands: COMMANDS, isFine: FINE !== undefined })) total.set(name, (total.get(name) ?? 0) + count);
  }, PATIENCE);

  it('and get as far as they should', () => {
    const missing = tribes.flatMap(({ name, proof, refused }) => Object.keys({ ...proof, ...refused }).filter((what) => !total.has(what)).map((what) => `${name}: ${what}`));
    expect(missing, [...total].map(([what, count]) => `${count} × ${what}`).join(', ')).toEqual([]);
  });
});
