#!/usr/bin/env node
// Runway-protection campaign (CLI entry; the simulator itself is the side-effect-free library
// runwaySim.mjs, so importing that never starts a campaign):
//   node node_modules/vite-node/vite-node.mjs src/ambient/tools/runwayCampaign.mjs [runs per scenario] [--only=text]
// Prints, per scenario (take-offs and landings on the SFO runways, 737 and C172), contacts with AI
// traffic and AI fade-outs near the player (and whether each was a genuine conflict), then the
// respawn check and AI-vs-AI proximity over 4 h.
import { getAmbientRunways } from '../airfield.js';
import { createAirTraffic } from '../airTraffic.js';
import { SEED } from '../index.js';
import { mulberry32 } from '../rng.js';
import { SCENARIOS, scenarioCampaign, takeoffCampaign, simulateRespawn, simulateAiPairs } from './runwaySim.mjs';

const runs = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a))) || 40;
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
const t0 = Date.now();
const scenarios = only ? SCENARIOS.filter((s) => s.name.includes(only)) : SCENARIOS;
const res = scenarioCampaign(runs, { scenarios });
for (const [name, r] of Object.entries(res)) {
  console.log(`${name.padEnd(20)} runs ${r.runs}  contacts ${r.contacts} (min ${r.minD.toFixed(0)} m)  vanishings ${r.vanishings} (unjustified ${r.unjustified})  go-arounds ${r.goArounds}  holds ${r.holds}  guarded ${r.guarded}  retired ${r.retired}  AI-AI min ${r.aiMinD.toFixed(0)} m`);
  if (r.aiMinD < 20) console.log('     closest AI pair:', r.aiWorst);
  for (const e of r.examples) console.log('    ', JSON.stringify(e));
}
if (!only) {
  console.log('take-offs (737)', JSON.stringify(takeoffCampaign(Math.ceil(runs / 2))));
  const R = getAmbientRunways(null);
  const rnd = mulberry32(5);
  for (const key of ['SFO-01R', 'SFO-28R', 'SFO-28L']) {
    let bad = 0;
    let worst = Infinity;
    let ex = null;
    for (let i = 0; i < Math.ceil(runs / 2); i++) {
      const tr = createAirTraffic({ runways: R, seed: SEED });
      const r = simulateRespawn(tr, key, 3600 + rnd() * 14400, { stay: 60 });
      if (!r.ok) bad++;
      if (r.minD < worst) {
        worst = r.minD;
        ex = r.worst;
      }
    }
    console.log(`respawn ${key}: ${bad} with an AI within 45 m; closest ${worst.toFixed(0)} m (${ex})`);
  }
  const tr = createAirTraffic({ runways: R, seed: SEED });
  console.log('AI pairs over 4 h:', JSON.stringify(simulateAiPairs(tr, 3600, 14400)));
}
console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
