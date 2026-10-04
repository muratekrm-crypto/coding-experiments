// Hot-loop allocation probe (flight model): steady-state JS heap growth per 60 Hz frame.
//
//   node --expose-gc --min-semi-space-size=64 --max-semi-space-size=64 \
//        src/flight/testing/alloc-probe.mjs b737 cruise
//
// The large semi-space keeps the minor GC from running during a measurement window, so the growth
// of heapUsed is exactly what the frames allocated. Prints one JSON line:
//   { id, kind, perFrame: [B/frame per window…], median }
// kind: 'cruise' (hands-off level flight in a gusty wind) | 'taxi' (rolling on the runway).
import { makeSim, runwaySpawn, neutralControls, KT } from './harness.js';

const [id = 'b737', kind = 'cruise', warmArg = '3000', windowsArg = '5'] = process.argv.slice(2);
const gc = globalThis.gc;
if (typeof gc !== 'function') throw new Error('run with --expose-gc');

const h = makeSim(id, { wind: { speedKt: 12, fromDeg: 300 } });
let controls;
if (kind === 'taxi') {
  h.sim.reset(runwaySpawn(h.world));
  controls = neutralControls({ throttle: 0.3, flapsDetent: h.state.flapsDetent });
} else {
  h.sim.reset({ x: 0, z: -5000, alt: 900, heading: 0, onGround: false, speed: h.cfg.vSpeeds.stallClean * 1.6 * KT });
  controls = neutralControls({ throttle: h.state.throttle, gearDown: h.state.gearDown });
}

const dt = 1 / 60;
function frames(n) {
  for (let i = 0; i < n; i++) h.sim.update(dt, controls);
}
frames(Number(warmArg)); // JIT warm-up
const perFrame = [];
const N = 300;
for (let w = 0; w < Number(windowsArg); w++) {
  gc();
  const m0 = process.memoryUsage().heapUsed;
  frames(N);
  perFrame.push(Math.round((process.memoryUsage().heapUsed - m0) / N));
}
const sorted = [...perFrame].sort((a, b) => a - b);
console.log(
  JSON.stringify({ id, kind, perFrame, median: sorted[sorted.length >> 1], crashed: h.state.crashed, onGround: h.state.onGround }),
);
