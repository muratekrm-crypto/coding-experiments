// Static aero analysis: lift slope, static margin, trim elevator / AoA vs speed & flaps.
//   node tools/fdm/analyze.mjs [c172|a320|f18]
import * as THREE from 'three';
import { AIRCRAFT_DEFS } from '../../src/aircraft/defs/index.js';
import { FlightModel } from '../../src/aircraft/fdm/model.js';
import { interp } from '../../src/aircraft/fdm/util.js';
const KT = 0.514444, DEG = Math.PI / 180;
const type = process.argv[2] || 'c172';
const def = AIRCRAFT_DEFS[type];
const fdm = new FlightModel(def);
const trimKey = fdm.cfg.controls.trimType === 'stab' ? 'stab' : 'elevator';
const S = def.perf.wingArea, cbar = fdm.aero.ref.cbar;
function setFlaps(pos) {
  fdm.ctl.flapPos = pos; fdm.ctl.flapDeg = interp(def.flaps.detents, def.flaps.anglesDeg, pos);
  fdm.ctl.slatDeg = def.flaps.slatsDeg ? interp(def.flaps.detents, def.flaps.slatsDeg, pos) : 0;
}
function coeffs(alphaDeg, V, alt = 300) {
  fdm.pos.set(0, alt, 0); fdm.setAttitude(0, alphaDeg, 0); fdm.vel.set(0, 0, -V);
  fdm.omega.set(0, 0, 0); fdm.engine.reset(false, 0, V, fdm.atm, 0); fdm.engine.thrust = 0; fdm.engine.slipDv = 0; fdm.engine.swirl = 0; fdm.engine.torque = 0;
  fdm.groundH = -1e6;
  for (let k = 0; k < 4; k++) { fdm.computeForces(1, { wind: { x: 0, y: 0, z: 0 }, weather: { turbulence: 0 } }, false); fdm.eps = fdm.kEps * fdm.ao.clWing * fdm.ao.phi; }
  const q = 0.5 * fdm.atm.rho * V * V;
  const a = alphaDeg * DEG;
  // wind axes: lift = up component perpendicular to velocity (velocity along world -Z, body pitched by alpha)
  const R = fdm.R, F = fdm.Fb;
  const fy = R[3] * F[0] + R[4] * F[1] + R[5] * F[2], fz = R[6] * F[0] + R[7] * F[1] + R[8] * F[2];
  return { CL: fy / (q * S), CD: fz / (q * S), Cm: fdm.Mb[0] / (q * S * cbar) };
}
console.log(`${type}: S ${S} cbar ${cbar.toFixed(2)} mass ${fdm.mass}`);
for (const fp of def.flaps.detents) {
  setFlaps(fp); fdm.ctl.elevator = 0; fdm.ctl.stab = 0; fdm.ctl.gearPos = fp > 0.5 ? 1 : 0;
  const V = 80;
  const c0 = coeffs(0, V), c1 = coeffs(4, V);
  const CLa = (c1.CL - c0.CL) / (4 * DEG), Cma = (c1.Cm - c0.Cm) / (4 * DEG);
  let clmax = 0, amax = 0;
  for (let a = 0; a <= 40; a += 0.5) { const c = coeffs(a, V); if (c.CL > clmax) { clmax = c.CL; amax = a; } }
  const Vs = Math.sqrt((2 * fdm.mass * 9.81) / (1.225 * S * clmax)) / KT;
  // elevator power
  fdm.ctl.elevator = 5 * DEG; const ce = coeffs(4, V); fdm.ctl.elevator = 0;
  console.log(`flaps ${fp}: CL0 ${c0.CL.toFixed(3)} CLa ${CLa.toFixed(2)}/rad Cm0 ${c0.Cm.toFixed(3)} Cma ${Cma.toFixed(2)} SM ${(-Cma / CLa * 100).toFixed(1)}%MAC  CLmax ${clmax.toFixed(2)} @ ${amax} deg (Vs1g ${Vs.toFixed(0)} kt)  Cm_de ${((ce.Cm - c1.Cm) / (5 * DEG)).toFixed(2)}/rad  CD0 ${c0.CD.toFixed(4)}`);
}
for (const fp of [def.flaps.detents[0], def.flaps.detents[def.flaps.detents.length - 1]]) {
  setFlaps(fp); fdm.ctl.gearPos = fp > 0.5 ? 1 : 0;
  const sp = fdm.cfg.speeds;
  const list = fp > 0 ? [sp.vs0 * 1.3, sp.approach, sp.approach * 1.15] : [sp.vs1 * 1.3, sp.minClean, sp.cruise, sp.cruise * 1.3];
  for (const v of list) {
    const r = fdm.trimAirborne(new THREE.Vector3(0, 300, 0), 0, v, 0, trimKey);
    console.log(`  trim flaps ${fp} @ ${(v / KT).toFixed(0)} kt: alpha ${(r.alpha / DEG).toFixed(1)} ${trimKey} ${(r.trim / DEG).toFixed(1)} deg thr ${r.rawThrottle.toFixed(2)} ${r.ok ? '' : '(not converged)'}`);
  }
}
