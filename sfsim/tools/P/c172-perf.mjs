// C172P performance check / tuning sweep (agent P). Sea level ISA, flat world, no wind.
//   node tools/P/c172-perf.mjs                        current C172_TUNE
//   node tools/P/c172-perf.mjs cpScale=1.3 ctScale=1.1 jScale=1.1   (override tune values for a trial)
// Targets (POH, 2,300-2,400 lb): static ~2,300 rpm; climb 700-730 fpm at 74 KIAS full throttle (~2,450-2,500 rpm);
// 2,400 rpm cruise 110-115 KTAS; full-throttle level <= ~2,700 rpm; stall ~48 KIAS clean / ~42 flaps 30.
import { C172_TUNE, aircraftFiles, minifyXml } from './fdm-sources.mjs';
import { makeWorld, loadModule, runwaySpawn, airSpawn, TestPilot, KT, FT, clamp, fmt } from './harness.mjs';
import { FlightModel } from '../../src/aircraft/fdm/flightmodel.js';

for (const a of process.argv.slice(2)) { const [k, v] = a.split('='); if (k in C172_TUNE) C172_TUNE[k] = Number(v); }
const files = {}; for (const [k, v] of Object.entries(aircraftFiles('c172p'))) files[k] = minifyXml(v);
const bundle = { model: 'c172p', files };
const mod = await loadModule();
const world = makeWorld({ elev: 0 });
const fm = new FlightModel(mod, 'c172p', bundle, world);
const S = fm.state, f = fm.fdm, pilot = new TestPilot(fm), dt = 1 / 120;
const rpm = () => S.rpm[0], R = {};
R.weight = f.get('inertia/weight-lbs');
// static rpm
fm.spawn(runwaySpawn(world)); fm.cmd.parkingBrake = true; fm.cmd.throttle[0] = 1;
for (let i = 0; i < 120 * 6; i++) fm.step();
R.staticRpm = rpm(); R.staticThrustLb = S.thrustN[0] / 4.448;
// climb at Vy 74 KIAS, full throttle
fm.spawn(airSpawn({ altFt: 500, hdg: 0, kt: 74, throttle: 0.8 }));
fm.cmd.throttle[0] = 1;
let thI = S.pitch, h0 = 0, t = 0;
for (let i = 0; i < 120 * 70; i++) {
  const ev = S.ias / KT - 74; thI = clamp(thI + ev * 0.25 * dt, -5, 20);
  pilot.pitchTo(clamp(thI + ev * 0.6, -5, 20), dt); pilot.bankTo(0, dt); pilot.coordinate();
  fm.step(); t += dt;
  if (Math.abs(t - 40) < dt / 2) h0 = S.altitudeMSL;
}
R.climbFpm = (S.altitudeMSL - h0) / 30 / 0.00508; R.climbRpm = rpm(); R.climbKias = S.ias / KT;
if (process.env.DBG) console.log('climb thrust', fmt(f.get('propulsion/engine/thrust-lbs')), 'drag', fmt(f.get('forces/fwx-aero-lbs')), 'alpha', fmt(S.alpha, 2), 'hp', fmt(f.get('propulsion/engine/power-hp')), 'J', fmt(f.get('propulsion/engine/advance-ratio'), 3), 'CL', fmt(-f.get('forces/fwz-aero-lbs') / (f.get('aero/qbar-psf') * 174), 3), 'CD', fmt(f.get('forces/fwx-aero-lbs') / (f.get('aero/qbar-psf') * 174), 4), 'flaps', fmt(f.get('fcs/flap-pos-deg')));
// level cruise at 2,400 rpm and at full throttle (1,000 ft)
for (const mode of ['2400', 'full']) {
  fm.spawn(airSpawn({ altFt: 1000, hdg: 0, kt: 105, throttle: 0.75 }));
  const alt0 = S.altitudeMSL; let thr = fm.cmd.throttle[0];
  for (let i = 0; i < 120 * 150; i++) {
    pilot.altTo(alt0, dt); pilot.bankTo(0, dt); pilot.coordinate();
    thr = mode === 'full' ? 1 : clamp(thr + (2400 - rpm()) * 0.00002, 0.1, 1); fm.cmd.throttle[0] = thr;
    fm.step();
  }
  R[`ktas${mode}`] = S.tas / KT; R[`rpm${mode}`] = rpm(); R[`hp${mode}`] = f.get('propulsion/engine/power-hp'); R[`drag${mode}`] = -f.get('forces/fwx-aero-lbs');
  if (mode === '2400') R.CD = -f.get('forces/fwx-aero-lbs') / (f.get('aero/qbar-psf') * 174);
}
// 1-g stall speed (KCAS) from the patched aero tables: CLmax of CLwbh (+ CLDf at 30 deg flaps)
const xml = files['aircraft/c172p/c172p.xml'];
const clmax = Math.max(...[...xml.matchAll(/^\s*0\.(2[4-9]|3[0-4])\d*\s+([\d.]+)\s+[\d.]+\s*$/gm)].map((m) => Number(m[2])));
const dfl = Number((/30\.0000\s+([\d.]+)\s*\n\s*<\/tableData>/.exec(xml.slice(xml.indexOf('CLDf'))) || [0, 0])[1]);
const vs = (cl) => Math.sqrt((2 * R.weight) / (0.0023769 * 174 * cl)) / 1.68781;
R.VsClean = vs(clmax); R.VsFlaps30 = vs(clmax + dfl);
console.log(JSON.stringify(C172_TUNE));
console.log(Object.entries(R).map(([k, v]) => `${k} ${fmt(v, k === 'CD' ? 4 : 0)}`).join(' | '));
