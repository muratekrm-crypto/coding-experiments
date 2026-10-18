// TEMP scratch (deleted after use): exits, braking and runway use of the arrival templates
import { getAmbientRunways } from '../airfield.js';
import { createAirTraffic } from '../airTraffic.js';
import { STRIDE, F, FLAG, KT } from '../flightpaths.js';
const R = getAmbientRunways(null);
const tr = createAirTraffic({ runways: R, seed: 1 });
for (const rw of ['SFO-28R', 'SFO-28L', 'OAK-30']) for (const type of rw.startsWith('OAK') ? ['airliner', 'regional'] : ['airliner', 'heavy', 'regional']) {
  const t = tr.arrivalTpl(rw, type, 1);
  const r = R[rw];
  let tdAlong = 0, vtd = 0, peak = 0;
  for (let i = 1; i < t.count; i++) {
    const o = i * STRIDE, p = (i - 1) * STRIDE;
    const g = t.data[o + F.FLAGS] & FLAG.GROUND;
    const along = (t.data[o] - r.x) * r.dx + (t.data[o + 2] - r.z) * r.dz;
    if (g && !tdAlong) { tdAlong = along; vtd = t.data[o + F.SPEED]; }
    if (g) peak = Math.max(peak, (t.data[p + F.SPEED] - t.data[o + F.SPEED]) / 0.5);
  }
  const e = tr.exitFor(rw, type);
  console.log(rw.padEnd(8), type.padEnd(9), 'td', tdAlong.toFixed(0), `(${(tdAlong - r.displaced).toFixed(0)} past thr) at ${(vtd / 0.514444).toFixed(0)} kt`, 'exit turn at', (e.exitAt + r.displaced).toFixed(0), 'brake', t.marks.brake.toFixed(2), 'maxDecel', t.marks.maxDecel.toFixed(2), 'sampled peak', peak.toFixed(2), 'zoneEnd', t.zoneEnd.toFixed(0), 'crossings', JSON.stringify(t.crossings), 'marks', JSON.stringify({ thr: t.marks.threshold, td: t.marks.touchdown, exit: t.marks.exit, ga: t.marks.goAround }));
}
