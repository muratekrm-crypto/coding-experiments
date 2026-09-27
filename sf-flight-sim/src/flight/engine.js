// Powerplants. One model instance drives all engines of the aircraft (identical, symmetric).
//
// Piston + fixed-pitch propeller: power lags the throttle, falls with density (Gagg-Ferrar);
//   thrust is a smooth minimum of the static thrust (scaled by power) and η·P/V —
//   minus windmilling drag at low power. Also reports the propeller torque (roll) and the
//   P-factor/slipstream yaw, and the propwash dynamic pressure used by the tail controls.
// Jet (turbofan / turbojet with afterburner): spool state s (0 = idle … 1 = max dry) chases the
//   throttle with a first-order lag that is slower at low spool; thrust ∝ s² between the idle and
//   maximum dry thrust with density/Mach lapse. Afterburner (thrustAB) above abThreshold throttle
//   once the spool is near maximum, after a short light-off delay.
import { RHO0 } from './atmosphere.js';

/**
 * @param {object} P config.propulsion
 * @param {number} count engine count
 */
export function createEngine(P, count) {
  const piston = P.type === 'piston';
  const diskArea = piston ? Math.PI * 0.25 * P.propDiameter * P.propDiameter : 0;
  const eng = {
    piston,
    count,
    /** normalised rpm (piston) / N1-N2 (jet), 0..1 */
    rpm: piston ? P.rpmIdle : P.idleN,
    /** total thrust (N, all engines, positive forward) */
    thrust: 0,
    /** afterburner 0..1 */
    afterburner: 0,
    /** piston: shaft power (W) and power fraction */
    power: 0,
    pf: piston ? P.idlePower : 0,
    /** jet spool state 0..1 */
    s: 0,
    abDelay: 0,
    /** roll moment (N·m, aero convention: + = right wing down) and yaw moment (+ = nose right) */
    rollMoment: 0,
    yawMoment: 0,
    /** extra dynamic pressure on the tail from propwash (Pa) */
    washQ: 0,

    reset() {
      this.rpm = piston ? P.rpmIdle : P.idleN;
      this.pf = piston ? P.idlePower : 0;
      this.s = 0;
      this.afterburner = 0;
      this.abDelay = 0;
      this.thrust = 0;
      this.power = 0;
    },

    /**
     * Advances the engine by h seconds. Reads S.throttle (0..1), S.V (TAS m/s), S.rho, S.mach and
     * S.alpha (P-factor) from the simulator core (a struct, so no doubles are boxed per call).
     * @param {object} S simulator core
     * @param {number} [h] timestep (s), defaults to S.h; 0 = settle instantly (trim)
     */
    update(S, h = S.h) {
      const throttle = S.throttle;
      const V = S.V;
      const rho = S.rho;
      const mach = S.mach;
      const alpha = S.alpha;
      const k = h > 0 ? h : 1e9;
      if (piston) {
        const pfT = P.idlePower + (1 - P.idlePower) * throttle;
        this.pf += (pfT - this.pf) * Math.min(1, k / P.spoolTime);
        const sig = rho / RHO0;
        const dens = Math.max(0, (sig - 0.117) / 0.883);
        const Pw = P.powerW * this.pf * dens;
        this.power = Pw;
        // smooth minimum (p-norm, n = 3) of the static-thrust plateau and the η·P/V power curve
        const Va = V > 0 ? V : 0;
        const Ts = P.staticThrust * (Pw / P.powerW);
        let T = Ts;
        if (Va > 0.1 && Pw > 0) {
          const Tp = (P.propEfficiency * Pw) / Va;
          const r = Ts / Tp;
          T = Ts / Math.cbrt(1 + r * r * r);
        }
        T -= P.windmillDrag * (1 - this.pf) * 0.5 * rho * Va * Va * diskArea;
        this.thrust = T * count;
        const f = (this.pf - P.idlePower) / (1 - P.idlePower);
        const vf = Math.min(1, Va / P.cruiseSpeed);
        const rpmT = P.rpmIdle + (P.rpmStatic - P.rpmIdle) * Math.sqrt(f > 0 ? f : 0) + (1 - P.rpmStatic) * vf * (0.35 + 0.65 * f);
        this.rpm += (rpmT - this.rpm) * Math.min(1, k / (P.spoolTime * 1.3));
        const omega = (this.rpm * P.rpmMax * 2 * Math.PI) / 60;
        const excess = Pw - P.torqueRig * P.powerW * dens;
        // clockwise prop (seen from the cockpit): reaction torque rolls the aircraft left
        this.rollMoment = excess > 0 && omega > 1 ? (-excess / omega) * count : 0;
        const aF = alpha > 0.3 ? 1 : alpha < -0.3 ? -1 : alpha / 0.3;
        const lowSpeed = 1 - 0.6 * Math.min(1, Va / 60);
        const Tp = this.thrust > 0 ? this.thrust : 0;
        this.yawMoment = -Tp * (P.pFactor * aF + P.swirl) * lowSpeed;
        this.washQ = (P.slipstreamTail * Tp) / diskArea;
        this.afterburner = 0;
      } else {
        const abT = P.thrustAB ? P.abThreshold : 1;
        const thrDry = throttle >= abT ? 1 : throttle / abT;
        const sT = Math.sqrt(thrDry > 0 ? thrDry : 0);
        if (h > 0) {
          const tau = ((sT > this.s ? P.spoolUp : P.spoolDown) / 3) * (1.3 - 0.6 * this.s);
          this.s += (sT - this.s) * Math.min(1, h / tau);
        } else this.s = sT;
        let abCmd = 0;
        if (P.thrustAB && throttle > abT && this.s > 0.9) abCmd = 0.3 + (0.7 * (throttle - abT)) / (1 - abT);
        if (h > 0) {
          if (abCmd > 0) {
            this.abDelay += h;
            if (this.abDelay > 0.3) {
              const d = abCmd - this.afterburner;
              this.afterburner += Math.max(-3 * h, Math.min(1.5 * h, d));
            }
          } else {
            this.abDelay = 0;
            this.afterburner = Math.max(0, this.afterburner - 3 * h);
          }
        } else this.afterburner = abCmd;
        const sig = Math.pow(rho / RHO0, 0.75);
        const lapse = sig * (1 - P.lapseM * mach + P.lapseM2 * mach * mach);
        const s2 = this.s * this.s;
        let T = P.thrustMax * (P.idleThrust + (1 - P.idleThrust) * s2) * lapse;
        if (P.thrustAB) T += this.afterburner * (P.thrustAB - P.thrustMax) * sig * (1 + 0.6 * mach);
        this.thrust = T * count;
        this.rpm = P.idleN + (1 - P.idleN) * this.s;
        this.rollMoment = 0;
        this.yawMoment = 0;
        this.washQ = 0;
      }
      // (no return value: a returned double would be boxed on every non-inlined call)
    },
  };
  return eng;
}
