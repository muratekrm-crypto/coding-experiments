#!/usr/bin/env node
// Per-frame allocation probe for the ambient system (Node, no WebGL):
//   node node_modules/vite-node/vite-node.mjs src/ambient/tools/allocProbe.mjs [frames] [warm-up frames]
//   (add --no-turbo-inlining after `node` to attribute allocations to the exact callee)
// Prints bytes of garbage per frame (day and night) and the top allocation sites. See allocLib.mjs.
import { makeProbeCtx, profileAllocations, probePlayer } from './allocLib.mjs';
import { init } from '../index.js';
import { loadWaterQuery } from './planRoutes.mjs';

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number);
const FRAMES = nums[0] || 6000;
const WARM = nums[1] || 20000;
const { terrain } = await loadWaterQuery();
for (const time of [14, 21.5]) {
  const ctx = makeProbeCtx({ time, terrain });
  ctx.aircraft = probePlayer();
  const sys = await init(ctx);
  for (let i = 0; i < 6000 && !ctx.ambient.roads?.state.built; i++) sys.update(0, ctx);
  const dt = 1 / 60;
  const step = () => sys.update(dt, ctx);
  for (let i = 0; i < WARM; i++) step(); // warm-up: let the JIT optimize the hot paths
  const A = ctx.ambient;
  const r = await profileAllocations(step, FRAMES);
  console.log(`--- time ${time}: ${r.perFrame.toFixed(1)} B/frame  (aircraft ${A.aircraft.length}, boats ${A.boats.length}, cars ${A.roads?.count ?? 0}, lights ${A.stats().lights})`);
  for (const [k, v] of r.sites.slice(0, 12)) console.log(`${v.toFixed(1).padStart(9)} B/f  ${k}`);
  A.dispose();
}
