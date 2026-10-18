// TEMP scratch probe (deleted after use): run the day case for N frames (for --trace-opt/--trace-deopt)
import { makeProbeCtx, probePlayer } from './allocLib.mjs';
import { init } from '../index.js';
import { loadWaterQuery } from './planRoutes.mjs';
const N = Number(process.argv[2] ?? 20000);
const time = Number(process.argv[3] ?? 14);
const { terrain } = await loadWaterQuery();
const ctx = makeProbeCtx({ time, terrain });
ctx.aircraft = probePlayer();
const sys = await init(ctx);
for (let i = 0; i < 6000 && !ctx.ambient.roads?.state.built; i++) sys.update(0, ctx);
console.log('#start');
for (let i = 0; i < N; i++) {
  sys.update(1 / 60, ctx);
  if (i % 1200 === 0) console.log(`#frame ${i} T=${ctx.ambient.clock.toFixed(1)} spawned=${ctx.ambient.traffic.stats.spawned}`);
}
ctx.ambient.dispose();
