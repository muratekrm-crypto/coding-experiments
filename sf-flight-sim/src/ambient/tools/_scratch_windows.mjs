// TEMP scratch probe (deleted after use): per-window allocation profile for the day case
import { makeProbeCtx, profileAllocations, probePlayer } from './allocLib.mjs';
import { init } from '../index.js';
import { loadWaterQuery } from './planRoutes.mjs';
const { terrain } = await loadWaterQuery();
const ctx = makeProbeCtx({ time: 14, terrain });
ctx.aircraft = probePlayer();
const sys = await init(ctx);
for (let i = 0; i < 6000 && !ctx.ambient.roads?.state.built; i++) sys.update(0, ctx);
const step = () => sys.update(1 / 60, ctx);
for (let i = 0; i < 15000; i++) step();
const tr = ctx.ambient.traffic;
for (let w = 0; w < 40; w++) {
  const before = { ...tr.stats };
  const T0 = ctx.ambient.clock;
  const r = await profileAllocations(step, 100);
  const d = Object.fromEntries(Object.entries(tr.stats).map(([k, v]) => [k, v - before[k]]).filter(([, v]) => v));
  if (r.perFrame > 10) console.log(`T ${T0.toFixed(1)} ${r.perFrame.toFixed(0)} B/f`, JSON.stringify(d), r.sites.slice(0, 3).map(([k, v]) => `${v.toFixed(0)} ${k}`).join(' | '));
}
ctx.ambient.dispose();
