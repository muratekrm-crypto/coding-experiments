// find the rollout preset's clock the same way the sandbox does
import { getAmbientRunways } from '/home/user/coding-experiments/sf-flight-sim/src/ambient/airfield.js';
import { createAirTraffic } from '/home/user/coding-experiments/sf-flight-sim/src/ambient/airTraffic.js';
import { SEED, activityAt } from '/home/user/coding-experiments/sf-flight-sim/src/ambient/index.js';
const tr = createAirTraffic({ runways: getAmbientRunways(null), seed: SEED });
tr.setActivity(activityAt(13.2));
for (let T = 3900; T < 3900 + 14400; T += 1) {
  tr.update(T);
  const s = tr.slots.find((x) => x.active && x.kind === 'arr' && x.type === 'heavy' && x.runway.startsWith('SFO') && x.goAround < 0 && x.local - x.tpl.marks.threshold >= 14);
  if (s) { console.log('clock', T - (s.local - s.tpl.marks.threshold - 14), s.callsign, s.runway); break; }
}
