#!/usr/bin/env node
// Per-frame allocation probe for the ambient system (Node, no WebGL):
//   node node_modules/vite-node/vite-node.mjs src/ambient/tools/allocProbe.mjs [frames] [warm-up frames] [--case=name] [--hostile]
//   (add --no-turbo-inlining after `node` to attribute allocations to the exact callee)
// Prints bytes of garbage per frame and the top allocation sites for day, night and the twilight
// band (env.nightFactor between 0 and 1: dawn 6.9 h — the first N-key preset — and dusk), where
// sailboats fade and nav lights come on. See allocLib.mjs.
import { makeProbeCtx, profileAllocations, probePlayer, poisonSharedShapes, cameraFlight, ALLOC_CASES } from './allocLib.mjs';
import { init } from '../index.js';
import { loadWaterQuery } from './planRoutes.mjs';

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number);
const only = process.argv.find((a) => a.startsWith('--case='))?.slice(7);
const FRAMES = nums[0] || 6000;
const WARM = nums[1] || 20000;
const { terrain } = await loadWaterQuery();
// --hostile: the unbranded shapes of the per-frame objects exist with string fields (see allocLib)
const poison = process.argv.includes('--hostile') ? poisonSharedShapes() : [];
for (const c of ALLOC_CASES) {
  if (only && c.name !== only) continue;
  const ctx = makeProbeCtx({ time: c.time, terrain });
  ctx.env = c.env ? { ...c.env } : null;
  ctx.aircraft = probePlayer();
  const sys = await init(ctx);
  for (let i = 0; i < 6000 && !ctx.ambient.roads?.state.built; i++) sys.update(0, ctx);
  const dt = 1 / 60;
  const move = cameraFlight(ctx); // the road allocator re-runs every ~6 s, as in the app
  const step = () => {
    move();
    sys.update(dt, ctx);
  };
  for (let i = 0; i < WARM; i++) step(); // warm-up: let the JIT optimize the hot paths
  const A = ctx.ambient;
  const r = await profileAllocations(step, FRAMES);
  console.log(`--- ${c.name} (time ${c.time}, nightFactor ${c.env?.nightFactor ?? 'clock'}): ${r.perFrame.toFixed(1)} B/frame  (aircraft ${A.aircraft.length}, boats ${A.boats.length}, cars ${A.roads?.count ?? 0}, lights ${A.stats().lights})`);
  for (const [k, v] of r.sites.slice(0, 12)) console.log(`${v.toFixed(1).padStart(9)} B/f  ${k}`);
  A.dispose();
}
if (poison.length) console.log(`(hostile shapes: ${poison.length})`);
