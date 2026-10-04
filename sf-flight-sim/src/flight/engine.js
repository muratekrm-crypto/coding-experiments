// Engine models: piston + fixed-pitch propeller, and turbofan/turbojet with spool lag and an
// optional afterburner. No allocations; state lives on the returned object.
//
// engineRpm semantics (state.engineRpm): piston = fraction of rpmMax (2700 rpm, idle ≈ 0.25);
// jet = N1 fraction (idle ≈ 0.2).

/**
 * @param {object} cfg aircraft config (uses cfg.engineSpec, cfg.engineCount)
 */
export function createEngine(cfg) {
  const e = cfg.engineSpec;
  const count = cfg.engineCount ?? 1;
  const piston = e.type === 'piston';
  const abThr = e.abThreshold ?? 0.95;

  const s = {
    power: 0, // piston: power lever response 0..1
    rpm: piston ? e.rpmIdle : e.idleN1, // fraction (piston rpm / jet N1)
    afterburner: 0,
    thrust: 0, // N total
    yawMoment: 0, // N·m about body yaw (conventional, + = nose right)
    rollMoment: 0, // N·m about body roll (conventional, + = right wing down)
  };

  function pistonRpmTarget(pl, V) {
    const base = e.rpmIdle + (e.rpmStatic - e.rpmIdle) * Math.pow(pl, 0.75);
    const wind = (Math.max(V, 0) / 62) * (0.18 - 0.07 * pl);
    const r = base + wind;
    return r > 1.04 ? 1.04 : r;
  }

  function pistonThrust(pl, V, sigma) {
    const lapse = Math.max(0, sigma - (1 - sigma) / 7.55);
    const pf = e.idlePower + (1 - e.idlePower) * pl;
    const t = e.staticThrust - e.thrustSlope * Math.max(V, 0);
    const wm = 1 - pf;
    return lapse * pf * (t > 0 ? t : 0) - wm * wm * wm * e.windmillDrag * sigma * V * Math.abs(V);
  }

  function jetDryFraction(thr) {
    return e.afterburner ? Math.min(thr / abThr, 1) : thr;
  }

  function jetThrust(n1, ab, mach, sigma) {
    const idle = e.idleN1;
    let x = (n1 - idle) / (1 - idle);
    x = x < 0 ? 0 : x > 1.05 ? 1.05 : x;
    const f = e.idleThrust + (1 - e.idleThrust) * Math.pow(x, 1.6);
    const M = mach < 0 ? 0 : mach;
    const lapse =
      e.bypass === 'high'
        ? Math.pow(sigma, 0.75) * (1 - 0.8 * M + 0.55 * M * M)
        : Math.pow(sigma, 0.8) * (1 + 0.12 * M + 0.25 * M * M);
    let T = count * e.thrust * f * lapse;
    if (ab > 0) T += count * (e.thrustWet - e.thrust) * ab * Math.pow(sigma, 0.8) * (1 + 0.5 * M);
    return T;
  }

  function abTarget(thr, n1) {
    if (!e.afterburner || thr <= abThr) return 0;
    const x = (n1 - e.idleN1) / (1 - e.idleN1);
    if (x < 0.85) return 0;
    return 0.4 + 0.6 * Math.min((thr - abThr) / (1 - abThr), 1);
  }

  // Single-engine propeller asymmetry (P-factor, slipstream swirl, torque): left-turning and
  // left-rolling at high power / low speed. The fin offset and aileron rigging cancel it at the
  // rigging speed (cruise), so the aircraft flies straight hands-off in cruise but needs right
  // rudder on the take-off roll and in the climb, like the real thing.
  const vRig = e.rigSpeed ?? 55;
  function moments(T, V) {
    if (!piston) {
      s.yawMoment = 0;
      s.rollMoment = 0;
      return;
    }
    let k = 1 - (V > 0 ? V : 0) / vRig;
    k = k < -0.4 ? -0.4 : k;
    const t = T > 0 ? T : 0;
    s.yawMoment = -(e.pFactor ?? 0) * t * k;
    s.rollMoment = -(e.torqueRoll ?? 0) * t * k;
  }

  // FADEC idle schedule: 0 ground idle, 1 flight idle, 2 approach idle (flaps/gear out) — the
  // higher idles in the air keep the spool-up to go-around thrust quick
  function n1For(thr, idleMode) {
    const idle = e.idleN1;
    const minN1 = idleMode === 2 ? (e.approachIdleN1 ?? idle) : idleMode === 1 ? (e.flightIdleN1 ?? idle) : idle;
    return minN1 + (1 - minN1) * jetDryFraction(thr);
  }

  return {
    state: s,
    piston,
    /**
     * Advances the engine by h seconds.
     * @param {number} h
     * @param {number} thr throttle 0..1
     * @param {number} V true airspeed m/s
     * @param {number} sigma density ratio
     * @param {number} mach
     */
    update(h, thr, V, sigma, mach, idleMode = 0) {
      if (piston) {
        const tau = thr > s.power ? e.spoolUp : e.spoolDown;
        s.power += (thr - s.power) * Math.min(1, h / tau);
        const rt = pistonRpmTarget(s.power, V);
        s.rpm += (rt - s.rpm) * Math.min(1, h / 0.6);
        s.thrust = pistonThrust(s.power, V, sigma);
        s.afterburner = 0;
      } else {
        const idle = e.idleN1;
        const target = n1For(thr, idleMode);
        let x = (s.rpm - idle) / (1 - idle);
        x = x < 0 ? 0 : x > 1 ? 1 : x;
        // spool dynamics: first-order response (tau) for small changes, but the acceleration
        // rate is limited by the core speed — slow off idle, quick once spun up (the classic
        // "spool-up" from idle; ≈ 5 s idle → take-off thrust on a big turbofan)
        const err = target - s.rpm;
        let d = err / e.spoolTau;
        if (err > 0) {
          const maxUp = e.spoolRateLo + (e.spoolRateHi - e.spoolRateLo) * x;
          if (d > maxUp) d = maxUp;
        } else if (d < -e.spoolDownRate) d = -e.spoolDownRate;
        d *= h;
        s.rpm += Math.abs(d) > Math.abs(err) ? err : d;
        const abt = abTarget(thr, s.rpm);
        const rate = abt > s.afterburner ? 1.5 : 3;
        const dab = abt - s.afterburner;
        s.afterburner += Math.max(-rate * h, Math.min(rate * h, dab));
        if (s.afterburner < 1e-4) s.afterburner = 0;
        s.thrust = jetThrust(s.rpm, s.afterburner, mach, sigma);
      }
      moments(s.thrust, V);
    },
    /** Puts the engine in its steady state for this throttle (spawns, trim). */
    setSteady(thr, V, sigma, mach, idleMode = 0) {
      if (piston) {
        s.power = thr;
        s.rpm = pistonRpmTarget(thr, V);
        s.thrust = pistonThrust(thr, V, sigma);
        s.afterburner = 0;
      } else {
        s.rpm = n1For(thr, idleMode);
        s.afterburner = abTarget(thr, s.rpm);
        s.thrust = jetThrust(s.rpm, s.afterburner, mach, sigma);
      }
      moments(s.thrust, V);
    },
    /** Steady-state thrust for a throttle setting (no state change). */
    steadyThrust(thr, V, sigma, mach, idleMode = 0) {
      if (piston) return pistonThrust(thr, V, sigma);
      const n1 = n1For(thr, idleMode);
      return jetThrust(n1, abTarget(thr, n1), mach, sigma);
    },
    /** Engine stopped (crash). */
    stop() {
      s.thrust = 0;
      s.afterburner = 0;
      s.yawMoment = 0;
      s.rollMoment = 0;
    },
  };
}
