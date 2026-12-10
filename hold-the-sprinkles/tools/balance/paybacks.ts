// Tuning aid: what the payback estimator says about every open item at a given
// minute of a reference run. Not part of the check pipeline.
//   node tools/balance/paybacks.ts [minute] [model] [seed]
import './override.ts';
import { CATALOG, levelCount, priceMc } from '../../src/content/catalog.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { PAYBACK_WINDOW, estimateGain, playWindow, requirementsMet, type Window } from '../../src/sim/index.ts';
import { incomeRate } from './policies.ts';
import { runModel } from './sim-run.ts';
import type { PolicyId } from './models.ts';

const at = Number(process.argv[2] ?? 45);
const model = (process.argv[3] ?? 'steady') as PolicyId;
const seed = process.argv[4] && /^\d+$/.test(process.argv[4]) ? Number(process.argv[4]) : HOUSE_SEED;
const w: Window = { secs: 0, c: new Float64Array(64) };
runModel(seed, model, at * 60, (sim) => {
  if (sim.s.tick !== at * 3600) return;
  playWindow(sim, PAYBACK_WINDOW, w);
  const perMin = (mcPerSec: number): number => (mcPerSec * 60) / 1e5;
  console.log(`minute ${at}: income $${perMin(incomeRate(w)).toFixed(2)}/min, bank $${(sim.s.money / 1e5).toFixed(2)}, window ${w.secs.toFixed(0)} s`);
  const rows: [number, string][] = [];
  for (let i = 0; i < CATALOG.length; i++) {
    const item = CATALOG[i];
    if (item.planned) continue;
    const lv = sim.s.levels[i];
    if (lv >= levelCount(item) || !requirementsMet(sim, item)) continue;
    const price = priceMc(item, lv + 1);
    const g = estimateGain(sim, i, w);
    const pb = g === null ? NaN : g > 0 ? price / g : Infinity;
    const gain = g === null ? '   n/a' : perMin(g).toFixed(2).padStart(7);
    const pbText = Number.isFinite(pb) ? (pb / 60).toFixed(1).padStart(6) + ' min' : String(pb);
    rows.push([Number.isNaN(pb) ? 1e9 : pb, `${(item.id + ' ' + (lv + 1)).padEnd(20)} $${(price / 1e5).toFixed(2).padStart(9)}  gain ${gain}/min  payback ${pbText}`]);
  }
  rows.sort((a, b) => a[0] - b[0]);
  for (const r of rows) console.log(r[1]);
});
