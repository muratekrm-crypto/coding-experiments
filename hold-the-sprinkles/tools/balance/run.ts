// Balance simulator entry point. Milestone M0 placeholder: proves the tools can
// import the simulation core directly and step it. The policies arrive in M2.

import { HOUSE_SEED } from '../../src/content/zones.ts';
import { createSim, hashState, neutralInput, refreshDerived, step } from '../../src/sim/index.ts';

const t0 = performance.now();
const sim = createSim({ seed: HOUSE_SEED });
refreshDerived(sim);
const inp = neutralInput(sim.s.p.yaw);
for (let i = 0; i < 60 * 60; i++) step(sim, inp);
console.log(`balance: stepped ${sim.s.tick} ticks in ${(performance.now() - t0).toFixed(0)} ms, state ${hashState(sim.s)}`);
console.log('balance: no policies yet (milestone M2)');
