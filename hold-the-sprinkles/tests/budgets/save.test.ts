// Layer 8, budgets (docs/SPEC.md, "Budgets"): an autosave blocks the main thread
// for at most 8 ms. The record is made by the same code the browser runs; here
// its stretches of main-thread work are timed on a plain Node core, which the
// brief reads as the target for a laptop-class core. Each figure is the median
// of five runs after one warm-up (Node loads its stream modules on first use).
// The browser side is measured in tests/e2e/saves.spec.ts, and how large a save
// comes in save-size.test.ts.

import { describe, expect, it } from 'vitest';
import { RunLog } from '../../src/app/runlog.ts';
import { RecordMaker, SAVE_SLICE_MS, pristineParts, type SaveInput } from '../../src/app/save.ts';
import { REGIONS } from '../../src/sim/serialize.ts';
import { neutralInput, step, type Sim } from '../../src/sim/index.ts';
import { BUDGETS, machine, median, record, shown } from '../../tools/budgets.ts';
import { aimAtNearest, newSim } from '../rules/helpers.ts';

/** On a machine clearly slower than a laptop-class core the brief's Node figures are scaled (tools/budgets.ts). */
const { factor } = machine();
const BUDGET_MS = BUDGETS.autosaveNode.most * factor;
const RUNS = 5;

function input(sim: Sim): () => SaveInput {
  const log = new RunLog();
  return () => ({ sim, extras: { yaw: 0, pitch: 0 }, log: log.toJSON() });
}

function work(sim: Sim, ticks: number): void {
  for (let i = 0; i < ticks; i++) {
    const inp = aimAtNearest(sim) ?? neutralInput(sim.s.p.yaw);
    if (i % 200 < 30) inp.mf = 1;
    step(sim, inp);
    sim.ev.length = 0;
  }
}

/** The longest stretch of one save, `RUNS` times after a warm-up; `prepare` sets up each run. */
async function stretches(sim: Sim, prepare: (m: RecordMaker) => Promise<void> | void): Promise<number[]> {
  const out: number[] = [];
  for (let i = 0; i <= RUNS; i++) {
    const m = new RecordMaker();
    await prepare(m);
    await m.make(input(sim), 1);
    if (i > 0) out.push(m.lastBlockMs);
  }
  return out;
}

/**
 * The longest stretch between two turns of the event loop while `job` runs:
 * a timer that re-arms itself every turn notes the gaps it sees.
 */
async function longestStretchOf(job: () => Promise<unknown>): Promise<number> {
  let longest = 0;
  let last = performance.now();
  let running = true;
  const tick = (): void => {
    const now = performance.now();
    longest = Math.max(longest, now - last);
    last = now;
    if (running) setImmediate(tick);
  };
  setImmediate(tick);
  await job();
  running = false;
  tick();
  return longest;
}

const show = (what: string, xs: readonly number[]): string => `${what}: median ${median(xs).toFixed(2)} ms (runs ${xs.map((x) => x.toFixed(2)).join(', ')})`;

describe('budget: an autosave blocks the main thread for at most 8 ms', () => {
  it('the first save of a new shift (every region encoded, read from the world itself)', async () => {
    const sim = newSim();
    const xs = await stretches(sim, () => undefined);
    console.log(show('first save of a new shift', xs));
    expect(median(xs)).toBeLessThanOrEqual(BUDGET_MS);
  });

  it("the first save of a new shift once the untouched world's parts are made (the title screen makes them)", async () => {
    const sim = newSim();
    const pristine = await pristineParts(sim.world);
    const xs = await stretches(sim, (m) => {
      m.pristine = pristine;
    });
    console.log(show('first save of a new shift, parts made beforehand', xs));
    expect(median(xs)).toBeLessThanOrEqual(BUDGET_MS);
  });

  it('making those parts on the title screen keeps the page responsive too', async () => {
    const sim = newSim();
    const xs: number[] = [];
    for (let i = 0; i <= RUNS; i++) {
      const longest = await longestStretchOf(() => pristineParts(sim.world));
      if (i > 0) xs.push(longest);
    }
    console.log(show('making the parts', xs));
    expect(median(xs)).toBeLessThanOrEqual(BUDGET_MS);
  });

  it('a save with every region changed (every region copied, then encoded a slice at a time)', async () => {
    const sim = newSim();
    work(sim, 600);
    const xs = await stretches(sim, () => {
      for (let r = 0; r < REGIONS; r++) sim.saveDirty[r] = 1;
    });
    console.log(shown(record('autosaveNode', xs, { factor })));
    expect(median(xs)).toBeLessThanOrEqual(BUDGET_MS);
  });

  it('an ordinary autosave after half a minute of play (only the regions that changed)', async () => {
    const sim = newSim();
    work(sim, 600);
    const xs = await stretches(sim, async (m) => {
      await m.make(input(sim), 0);
      work(sim, 1800);
    });
    console.log(show('autosave after 30 s of play', xs));
    expect(median(xs)).toBeLessThanOrEqual(BUDGET_MS);
    // the slice length leaves room under the budget for a region's encoding and the sums
    expect(SAVE_SLICE_MS).toBeLessThanOrEqual(BUDGETS.autosaveNode.most / 2);
  });
});
