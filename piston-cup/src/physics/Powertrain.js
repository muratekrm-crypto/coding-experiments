// Powertrain helpers: engine torque table (full-throttle net brake torque incl. tapered-spacer restriction),
// engine friction/pumping torque, and gear/shift-point maths shared by Vehicle and the analytic estimator.
import { clamp, smoothstep, RPM } from './math.js';

const STEP = 25; // rpm resolution of the lookup table

export class EngineCurve {
  // e: spec.engine
  constructor(e) {
    this.e = e;
    const maxRpm = e.maxRpm + 500;
    const n = Math.ceil(maxRpm / STEP) + 2;
    this.table = new Float64Array(n);
    const pts = e.curve;
    for (let i = 0; i < n; i++) {
      const rpm = i * STEP;
      // monotone-ish piecewise cubic (Catmull-Rom) through the published points, flat extrapolation at the ends
      let T;
      if (rpm <= pts[0][0]) T = pts[0][1] * clamp(rpm / pts[0][0], 0.35, 1);
      else if (rpm >= pts[pts.length - 1][0]) {
        const [r1, t1] = pts[pts.length - 1];
        T = Math.max(0, t1 - (rpm - r1) * 0.25); // falls off past the last point (over-rev)
      } else {
        let k = 0; while (pts[k + 1][0] < rpm) k++;
        const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(pts.length - 1, k + 2)];
        const t = (rpm - p1[0]) / (p2[0] - p1[0]);
        const m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * (p2[0] - p1[0]);
        const m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * (p2[0] - p1[0]);
        const t2 = t * t, t3 = t2 * t;
        T = (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
      }
      // tapered spacer: airflow-limited above restrictorStart
      const r = 1 - (1 - e.restrictor) * smoothstep(e.restrictorStart, e.restrictorFull, rpm);
      this.table[i] = T * r * e.powerMul;
    }
    // peak numbers (for UI / ratings)
    let pk = 0, pkRpm = 0, tq = 0, tqRpm = 0;
    for (let rpm = 1000; rpm <= e.limitRpm; rpm += STEP) {
      const T = this.torque(rpm), P = T * rpm / RPM;
      if (P > pk) { pk = P; pkRpm = rpm; }
      if (T > tq) { tq = T; tqRpm = rpm; }
    }
    this.peakPower = pk; this.peakPowerRpm = pkRpm; this.peakTorque = tq; this.peakTorqueRpm = tqRpm;
  }

  // full-throttle net torque (Nm) at rpm
  torque(rpm) {
    if (rpm <= 0) return this.table[0];
    const f = rpm / STEP; const i = f | 0;
    if (i >= this.table.length - 1) return this.table[this.table.length - 1];
    const t = f - i;
    return this.table[i] + (this.table[i + 1] - this.table[i]) * t;
  }

  // closed-throttle friction + pumping torque (Nm, positive number that opposes rotation)
  friction(rpm) {
    const f = this.e.friction, k = rpm * 0.001;
    return f[0] + f[1] * k + f[2] * k * k;
  }
}

// Overall ratio for gear g (1..n), reverse = -1. 0 for neutral.
export function overallRatio(gb, g) {
  if (g === 0) return 0;
  if (g < 0) return gb.reverse * gb.final;
  return gb.ratios[g - 1] * gb.final;
}

// Optimal upshift rpm per gear: the engine speed at which the wheel force in gear g+1 overtakes gear g.
export function computeShiftPoints(gb, curve, limitRpm) {
  const up = [0], down = [0];
  const n = gb.ratios.length;
  for (let g = 1; g <= n; g++) {
    if (g === n) { up.push(limitRpm + 1000); continue; }
    const G1 = gb.ratios[g - 1], G2 = gb.ratios[g];
    let best = limitRpm - 150;
    for (let rpm = 5000; rpm <= limitRpm - 100; rpm += 25) {
      const f1 = curve.torque(rpm) * G1, f2 = curve.torque(rpm * G2 / G1) * G2;
      if (f2 > f1) { best = rpm; break; }
    }
    up.push(clamp(best, 6500, limitRpm - 120));
  }
  for (let g = 1; g <= n; g++) {
    if (g === 1) { down.push(0); continue; }
    // downshift when, in the lower gear, the engine would land comfortably below that gear's upshift point
    down.push(up[g - 1] * gb.ratios[g - 1] / gb.ratios[g - 2] - 900);
  }
  return { up, down };
}
