// Control laws: turn pilot inputs into surface / nosewheel commands.
//
// - Direct (assist off, conventional aircraft): elevator = trim + pitch, aileron = roll, rudder = yaw.
// - Augmented (settings.flightAssist, or always for fly-by-wire aircraft):
//   pitch  rate command (stick → pitch rate) with g and AoA protection; released → attitude hold,
//          the integrator IS the pitch trim (auto-trim). The AoA limiter lowers the nose — it never
//          holds the nose into a stall. On the take-off roll: rotation-rate command, tail-strike guard.
//   roll   rate command; released → bank hold (snaps to wings level below 7°, capped bank with assist).
//   yaw    yaw damper + turn coordination (β → 0, r → g·sinφ·cosθ/V).
//   ground (assist only) wings level + runway line hold when the pedals are neutral: holds the
//          centreline through the spawn point / touchdown point with rudder + nosewheel steering.
// Gains are model-based: commanded bandwidth ÷ current control power (∝ q̄), so the same laws work
// for a Cessna and a 737 at any speed.
import { G0 } from './atmosphere.js';
import { KT } from '../core/geo.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const TWO_PI = Math.PI * 2;
const wrap = (a) => a - TWO_PI * Math.round(a / TWO_PI);
const DEG = Math.PI / 180;

export function createLaws(cfg) {
  const L = cfg.laws;
  const CT = cfg.controls;
  const A = cfg.aero;
  const vr = cfg.vSpeeds.vr * KT;
  const Sw = cfg.wingArea;
  const b = cfg.wingspan;
  const cbar = cfg.chord;
  const Ixx = cfg.inertia.Ixx;
  const Iyy = cfg.inertia.Iyy;
  const Izz = cfg.inertia.Izz;
  // q̄ floor for gain computation (caps the gains at very low airspeed)
  const qFloor = 0.5 * 1.225 * (0.45 * vr) * (0.45 * vr);

  const st = {
    holdPitch: false,
    thetaHold: 0,
    holdRoll: false,
    phiHold: 0,
    holdLine: false,
    lineX: 0,
    lineZ: 0,
    linePsi: 0,
    aTrim: 0,
    rI: 0,
    wasGround: true,
  };

  function captureLine(S) {
    st.holdLine = true;
    st.lineX = S.pos.x;
    st.lineZ = S.pos.z;
    st.linePsi = S.gs > 5 ? S.track : S.psi;
    st.rI = 0;
  }

  return {
    st,

    /** After sim reset: hold the current attitude; on the ground hold the spawn line. */
    reset(S, onGround, x, z, psi) {
      st.holdPitch = true;
      st.thetaHold = S.theta;
      st.holdRoll = true;
      st.phiHold = 0;
      st.aTrim = 0;
      st.rI = 0;
      st.wasGround = onGround;
      st.holdLine = onGround;
      st.lineX = x;
      st.lineZ = z;
      st.linePsi = psi;
    },

    /**
     * @param {object} S simulator core
     * @param {object} c controls
     * @param {boolean} assist settings.flightAssist
     * @param {number} [h] substep (s); defaults to S.h
     */
    run(S, c, assist, h = S.h) {
      const up = clamp(c.pitch || 0, -1, 1);
      const ur = clamp(c.roll || 0, -1, 1);
      const uy = clamp(c.yaw || 0, -1, 1);
      const law = assist || L.fbw;
      const onGround = S.wowAny;
      if (onGround !== st.wasGround) {
        if (onGround) st.holdLine = false; // re-capture along the touchdown track
        else {
          st.holdRoll = false;
          st.holdPitch = false;
          st.aTrim = 0;
        }
        st.wasGround = onGround;
      }
      const qb = S.qbar > qFloor ? S.qbar : qFloor;
      const qbT = qb + S.engine.washQ;
      const Mde = (qbT * Sw * cbar * A.Cmde * CT.elevatorMax) / Iyy; // rad/s² per unit elevator
      const Lda = (qb * Sw * b * A.Clda * CT.aileronMax) / Ixx;
      const Ndr = (qbT * Sw * b * A.Cndr * CT.rudderMax) / Izz;
      const sphi = Math.sin(S.phi);
      const cphi = Math.cos(S.phi);

      // ---------------- pitch ----------------
      let cmdE;
      if (!law) {
        cmdE = S.trim + up;
      } else {
        const Kq = L.bwPitch / Mde;
        const groundRoll = onGround && (S.wowNose || S.ias < 0.6 * vr);
        if (groundRoll) {
          st.holdPitch = false;
          // taxiing slowly: the (auto-)trim relaxes back to take-off trim, ready for the next departure
          if (assist && S.gs < 15) S.trim += (cfg.takeoffTrim - S.trim) * Math.min(1, 0.3 * h);
          let qc = up * L.qRot;
          if (assist) qc = Math.min(qc, 2 * (S.tailTheta - 0.03 - S.theta));
          cmdE = S.trim + Kq * (qc - S.qA);
        } else {
          let qc;
          if (up > 0.01 || up < -0.01) {
            // full pitch-rate authority blends in over 3 s after lift-off (no over-rotation)
            const at = S.airTime / 3;
            const blend = onGround ? 0 : at >= 1 ? 1 : at * at * (3 - 2 * at);
            qc = up * (L.qRot + (L.qMax - L.qRot) * blend);
            st.holdPitch = false;
          } else {
            const thetaDot = S.qA * cphi - S.rA * sphi;
            if (!st.holdPitch) {
              st.holdPitch = true;
              st.thetaHold = clamp(S.theta + 0.15 * thetaDot, -0.35, 0.45);
            }
            if (cphi > 0.27) {
              // Same flight path in a bank: γ ≈ θ − α·cosφ with α = α0L + CL1g/(CLα·cosφ), so the
              // pitch attitude must change by α0L·(cosφ − 1) (α0L = zero-lift AoA of the configuration).
              const a0L = -(A.CL0 + S.dCL0) / A.CLa;
              const dTheta = a0L * ((cphi > 0.5 ? cphi : 0.5) - 1);
              const td = clamp(L.kTheta * (st.thetaHold + dTheta - S.theta), -0.5 * L.qMax, 0.5 * L.qMax);
              qc = (td + S.rA * sphi) / cphi;
            } else {
              qc = 0;
              st.thetaHold = S.theta;
            }
          }
          const V = S.V > 20 ? S.V : 20;
          const cc = Math.cos(S.theta) * cphi;
          qc = clamp(qc, ((L.nMin - cc) * G0) / V, ((L.nMax - cc) * G0) / V);
          // angle-of-attack protection: lowers the nose, never holds it into the stall
          let aLim = S.aPk - L.alphaMargin;
          if (L.alphaMax != null && aLim > L.alphaMax) aLim = L.alphaMax;
          const aLimN = S.aNk + L.alphaMargin;
          const qa = 1.5 * (aLim - S.alpha);
          if (qc > qa) {
            qc = qa;
            if (st.holdPitch && st.thetaHold > S.theta) st.thetaHold = S.theta;
          }
          const qn = 1.5 * (aLimN - S.alpha);
          if (qc < qn) qc = qn;
          // pitch-attitude protection (assist, conventional aircraft): no zoom climbs into a stall
          if (assist && L.maxPitchUp != null) {
            const qt = (L.maxPitchUp - S.theta) * 1.2;
            if (qc > qt) {
              qc = qt;
              if (st.holdPitch && st.thetaHold > L.maxPitchUp) st.thetaHold = L.maxPitchUp;
            }
            const qd = (L.maxPitchDown - S.theta) * 1.2;
            if (qc < qd) qc = qd;
          }
          if (onGround && assist) qc = Math.min(qc, 2 * (S.tailTheta - 0.03 - S.theta));
          // feed-forward: elevator for a steady pitch rate (damping + the extra AoA of the pull)
          const tq = qbT / qb;
          const eUnit = A.Cmde * CT.elevatorMax * tq;
          const ff = (-A.Cmq * (cbar / (2 * V)) - (A.Cma * S.m * V) / (qb * Sw * A.CLa)) / eUnit;
          const e = qc - S.qA;
          cmdE = S.trim + ff * qc + Kq * e;
          // elevator that balances the aircraft exactly at the AoA limits: never command beyond them
          const base = A.Cm0 + S.dCm;
          const deHi = -(base + A.Cma * Math.sin(aLim)) / eUnit + 2 * (aLim - S.alpha);
          const deLo = -(base + A.Cma * Math.sin(aLimN)) / eUnit + 2 * (aLimN - S.alpha);
          let limited = false;
          if (cmdE > deHi) {
            cmdE = deHi;
            limited = true;
          } else if (cmdE < deLo) {
            cmdE = deLo;
            limited = true;
          }
          if (!onGround) {
            const sat = limited || (cmdE >= 1 && e > 0) || (cmdE <= -1 && e < 0);
            if (!sat) S.trim = clamp(S.trim + Kq * L.bwPitch * 0.25 * e * h, -1, 1);
            else if (limited) S.trim += (clamp(cmdE, -1, 1) - S.trim) * Math.min(1, 2 * h);
          }
        }
      }
      S.cmdE = clamp(cmdE, -1, 1);

      // ---------------- roll ----------------
      let cmdA;
      if (!law) cmdA = ur;
      else if (onGround) {
        const Kp = L.bwRoll / Lda;
        cmdA = assist && ur > -0.01 && ur < 0.01 ? Kp * (2 * -S.phi - S.pA) : ur;
      } else {
        const Kp = L.bwRoll / Lda;
        let pmax = L.pMax;
        if (L.fbw && S.gearPos > 0.5) pmax *= 0.45;
        let pc;
        if (ur > 0.01 || ur < -0.01) {
          pc = ur * pmax;
          st.holdRoll = false;
          if (assist && L.maxBank != null) {
            if (S.phi > L.maxBank) pc = Math.min(pc, 2 * (L.maxBank - S.phi));
            else if (S.phi < -L.maxBank) pc = Math.max(pc, 2 * (-L.maxBank - S.phi));
          }
        } else {
          if (!st.holdRoll) {
            st.holdRoll = true;
            let ph = S.phi + 0.15 * S.pA;
            if (assist) {
              if (Math.abs(ph) < 7 * DEG || Math.abs(S.phi) < 5 * DEG) ph = 0;
              if (L.maxBankHold != null) ph = clamp(ph, -L.maxBankHold, L.maxBankHold);
            }
            st.phiHold = ph;
          }
          if (Math.abs(S.theta) < 1.2) pc = clamp(2 * wrap(st.phiHold - S.phi), -0.5 * pmax, 0.5 * pmax);
          else {
            pc = 0;
            st.phiHold = S.phi;
          }
        }
        // feed-forward: aileron for a steady roll rate against roll damping
        const V = S.V > 20 ? S.V : 20;
        const ff = (-A.Clp * (b / (2 * V))) / (A.Clda * CT.aileronMax);
        const e = pc - S.pA;
        cmdA = st.aTrim + ff * pc + Kp * e;
        const sat = (cmdA >= 1 && e > 0) || (cmdA <= -1 && e < 0);
        if (!sat) st.aTrim = clamp(st.aTrim + Kp * L.bwRoll * 0.25 * e * h, -0.3, 0.3);
      }
      S.cmdA = clamp(cmdA, -1, 1);

      // ---------------- yaw / nosewheel ----------------
      let cmdR;
      let cmdS = 0;
      if (onGround) {
        if (!assist || uy > 0.03 || uy < -0.03) {
          cmdR = uy;
          cmdS = uy;
          st.holdLine = false;
        } else if (!st.holdLine && (S.rA > 0.05 || S.rA < -0.05)) {
          // pedals just released mid-turn: stop the yaw first, then capture the line
          const er = -S.rA;
          cmdR = (L.bwYaw / Ndr) * er;
          cmdS = clamp(er / S.steerMaxRad, -1, 1);
        } else {
          if (!st.holdLine) captureLine(S);
          const rx = Math.cos(st.linePsi); // right of the line direction (sinψ, −cosψ)
          const rz = Math.sin(st.linePsi);
          const e = (S.pos.x - st.lineX) * rx + (S.pos.z - st.lineZ) * rz;
          const look = Math.max(30, 2.5 * S.gs);
          const psiT = st.linePsi - clamp(Math.atan(e / look), -0.15, 0.15);
          const eps = wrap(psiT - S.psi);
          const rDes = clamp(0.8 * eps, -0.25, 0.25);
          const er = rDes - S.rA;
          if (eps < 0.1 && eps > -0.1) st.rI = clamp(st.rI + 0.5 * eps * h, -0.5, 0.5);
          cmdR = (L.bwYaw / Ndr) * er + st.rI;
          const geo = Math.atan((rDes * S.wheelbase) / Math.max(S.gs, 1));
          cmdS = clamp((geo + er + 0.5 * eps) / S.steerMaxRad, -1, 1);
        }
      } else if (!law) {
        cmdR = uy;
      } else {
        const V = S.V > 20 ? S.V : 20;
        const rc = (G0 * sphi * Math.cos(S.theta)) / V;
        const w = L.bwYaw;
        const auto = (w * w * S.beta + 1.4 * w * (rc - S.rA)) / Ndr;
        const a = uy < 0 ? -uy : uy;
        cmdR = uy + (1 - a) * auto;
      }
      S.cmdR = clamp(cmdR, -1, 1);
      S.cmdSteer = cmdS;
    },
  };
}
