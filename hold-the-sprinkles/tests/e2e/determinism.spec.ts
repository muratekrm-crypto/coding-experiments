// Verification layer 2: the same seed and the same inputs give the same state
// hash in Node and in the browser. The inputs are recorded while Node plays,
// then replayed tick by tick in the page with the display clock frozen.

import { BTN_POUR, createSim, hashState, neutralInput, refreshDerived, step, type InputFrame } from '../../src/sim/index.ts';
import { aimAtNearest } from '../rules/helpers.ts';
import { expect, test } from './fixtures.ts';

test('the same seed and inputs give the same state hash in Node and in the browser @check', async ({ page }) => {
  const seed = 0x5eed1234;
  const sim = createSim({ seed });
  refreshDerived(sim);
  const frames: InputFrame[] = [];
  for (let i = 0; i < 1500; i++) {
    const inp = aimAtNearest(sim) ?? neutralInput(sim.s.p.yaw);
    // wander: walk in bursts, turning slowly, with the pour button held throughout
    inp.mf = i % 160 < 45 ? 1 : 0;
    inp.ms = i % 300 < 20 ? -1 : 0;
    if (inp.mf > 0) inp.yaw = Math.sin(i * 0.013) * 3;
    inp.buttons |= BTN_POUR;
    frames.push({ ...inp });
    step(sim, inp);
    sim.ev.length = 0;
  }
  expect(31_415_926 - sim.s.remaining).toBeGreaterThan(10);
  const nodeHash = hashState(sim.s);

  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const browserHash = await page.evaluate(
    ({ seed, frames }) => {
      const h = window.__hts!;
      h.freeze(true);
      h.newGame(seed);
      for (const f of frames) h.stepTicks(1, f);
      return h.hash();
    },
    { seed, frames },
  );
  expect(browserHash).toBe(nodeHash);
});
