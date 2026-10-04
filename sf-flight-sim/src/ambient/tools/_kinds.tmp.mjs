import v8 from 'node:v8';
import routesData from '../data/routes.json';
import { createBoatTraffic } from '../boatTraffic.js';
const tr = createBoatTraffic(routesData, { seed: 20260927 });
const used = () => v8.getHeapSpaceStatistics().find((s) => s.space_name === 'new_space').space_used_size;
const o = { t: 0.5, x: 0.5, y: 0.5, z: 0.5, hdg: 0.5, pitch: 0.5, roll: 0.5, speed: 0.5, alpha: 0.5, wake: 0.5, sail: 0.5, s: 1.5, moving: false, backing: false };
const env = { night: 0.5, windFromDeg: 280.5 };
const clk = { T: 1000.5 };
function run(b, n) {
  for (let i = 0; i < n; i++) {
    clk.T += 0.016;
    o.t = clk.T;
    tr.sampleAt(b, o, env);
  }
}
const all = tr.boats;
for (let i = 0; i < 200000; i++) { clk.T += 0.016; o.t = clk.T; tr.sampleAt(all[i % all.length], o, env); }
for (const kind of ['anchored', 'sail', 'ferry', 'ship', 'tug', 'tour']) {
  const b = all.find((x) => x.kind === kind);
  run(b, 20000);
  const a = used();
  run(b, 10000);
  const c = used();
  console.log(kind.padEnd(9), ((c - a) / 10000).toFixed(1), 'B/call');
}
const status = new Function('f', 'return %GetOptimizationStatus(f)');
const fn = tr.sampleAt;
const st = status(fn);
console.log('sampleAt status', st.toString(2), 'optimized(TurboFan)=', !!(st & 32), 'maglev=', !!(st & 512), 'interpreted=', !!(st & 256));
const anch = tr.routes.find((r) => r.kind === 'anchored');
console.log('anchored route', JSON.stringify({ x: anch.x, z: anch.z, hdg: anch.hdg, speed: anch.speed }));
const hasFast = new Function('o', 'return %HasFastProperties(o)');
console.log('fast props route/boat', hasFast(anch), hasFast(all[0]));
