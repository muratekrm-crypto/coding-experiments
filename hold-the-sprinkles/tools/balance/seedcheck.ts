// Scratch tuning aid (not part of the pipeline): the steady bands on one seed.
//   node tools/balance/seedcheck.ts <seed> [minutes] [model]
import './override.ts';
import './unplan.ts';
import { steadyBands, paybacks, median, fmtClock } from './bands.ts';
import { runModel } from './sim-run.ts';
import type { PolicyId } from './models.ts';

const seed = Number(process.argv[2]);
const mins = Number(process.argv[3] ?? 122);
const model = (process.argv[4] ?? 'steady') as PolicyId;
const r = runModel(seed, model, mins * 60);
const bands = steadyBands(r);
const bad = bands.filter((b) => b.gate && !b.pass).map((b) => `${b.id}=${b.value}`);
const info = ['share.1:00', 'share.2:00', 'share.3:00', 'share.4:00', 'finish', 'catalog.last', 'player.share', 'cadence.30-180', 'cadence.180+', 'cadence.max', 'payback.min', 'payback.start', 'payback.rise.seed', 'payback.outliers', 'payback.time', 'tool.ahead', 'tool.ahead.play', 'novelty.max']
  .map((id) => bands.find((b) => b.id === id))
  .filter((b) => b)
  .map((b) => `${b!.id} ${b!.value}${b!.pass ? '' : ' (miss)'}`);
console.log(`seed ${seed} ${model}: ${bad.length ? 'FAIL ' + bad.join(' ') : 'gated ok'} | ${info.join(' | ')} | ${(r.ms / 1000).toFixed(1)} s`);
const pb = paybacks(r).filter((p) => Number.isFinite(p.s));
const halves: string[] = [];
const outl: string[] = [];
for (let h = 0; h * 30 < mins; h++) {
  const inHalf = pb.filter((p) => p.t >= h * 1800 && p.t < (h + 1) * 1800);
  const med = median(inHalf.map((p) => p.s));
  halves.push(`${h * 30}-${(h + 1) * 30}: ${inHalf.length ? fmtClock(med) : '-'} (${inHalf.length})`);
  for (const p of inHalf) if (p.s > 3 * med) outl.push(`${(p.t / 60).toFixed(0)}m ${p.item}${p.level} ${(p.s / 60).toFixed(0)}min`);
}
console.log(`  payback medians ${halves.join(', ')}`);
console.log(`  outliers ${outl.join('; ')}`);
