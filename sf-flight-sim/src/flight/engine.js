// Powerplant models: piston + fixed-pitch propeller, and turbofan/turbojet with spool lag and
// optional afterburner. Engines are advanced with the physics substep; no allocations.

/**
 * @param {object} pp config.powerplant
 * @param {number} count number of engines (jets: thrust is per engine)
 * @returns {{thrust:number, rpm:number, power:number, torque:number, afterburner:number,
 *   update(h:number, throttle:number, V:number, rho:number, sigma:number, mach:number):number,
 *   reset(throttle:number, V:number, rho:number, sigma:number, mach:number):number}}
 */
export function createEngine(pp, count = 1) {
  return pp.type === 'piston' ? createPiston(pp) : createJet(pp, count);
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function createPiston(pp) {
  const Pmax = pp.power;
  const eta = pp.propEfficiency;
  // speed at which the momentum-limited static thrust meets the power-limited thrust
  const Vs = (eta * Pmax) / pp.staticThrust;
  const Vs3 = Vs * Vs * Vs;
  const idleP = pp.idlePower;
  const rpmToRad = (pp.maxRpm * 2 * Math.PI) / 60;

  const e = {
    thrust: 0,
    rpm: pp.idleRpm,
    power: 0,
    torque: 0,
    afterburner: 0,
    pf: idleP, // lagged power fraction
    compute(V, rho, sigma, throttle) {
      const lapse = Math.max(0.05, (sigma - 0.117) / 0.883);
      const P = Pmax * e.pf * lapse;
      const va = Math.abs(V);
      let T = (eta * P) / Math.cbrt(va * va * va + Vs3);
      // windmilling prop drag grows as power is pulled back
      T -= 0.5 * rho * va * va * pp.propDragArea * (1 - e.pf);
      e.power = P;
      e.thrust = T;
      const thr = clamp01(throttle);
      const rpmTarget = pp.idleRpm + (1 - pp.idleRpm) * (0.9 * Math.pow(thr, 0.6) + 0.1 * Math.min(va / 60, 1));
      e._rpmTarget = rpmTarget;
      e.torque = (P / Math.max(e.rpm * rpmToRad, 30)) || 0;
      return T;
    },
    update(h, throttle, V, rho, sigma) {
      const target = idleP + (1 - idleP) * clamp01(throttle);
      e.pf += (target - e.pf) * Math.min(1, h / pp.spoolTime);
      const T = e.compute(V, rho, sigma, throttle);
      e.rpm += (e._rpmTarget - e.rpm) * Math.min(1, h / (pp.spoolTime * 1.5));
      return T;
    },
    reset(throttle, V, rho, sigma) {
      e.pf = idleP + (1 - idleP) * clamp01(throttle);
      e.compute(V, rho, sigma, throttle);
      e.rpm = e._rpmTarget;
      e.compute(V, rho, sigma, throttle);
      return e.thrust;
    },
    _rpmTarget: pp.idleRpm,
  };
  return e;
}

function createJet(pp, count) {
  const hasAB = pp.abThrust > pp.thrust;
  const installed = pp.installedFactor ?? 1;
  const idle = pp.idleN1;
  const e = {
    thrust: 0,
    rpm: idle, // N1 fraction
    power: 0,
    torque: 0,
    afterburner: 0,
    n1Target(throttle) {
      const t = clamp01(throttle);
      const dry = hasAB ? Math.min(t / 0.95, 1) : t;
      return idle + (1 - idle) * dry;
    },
    abTarget(throttle) {
      if (!hasAB || throttle <= 0.95 || e.rpm < 0.92) return 0;
      return clamp01((throttle - 0.95) / 0.05 + 0.25);
    },
    compute(V, sigma, mach) {
      const n = clamp01((e.rpm - idle) / (1 - idle));
      const f = pp.idleThrust + (1 - pp.idleThrust) * Math.pow(n, 1.7);
      const m = Math.abs(mach);
      const lapse = Math.pow(Math.max(sigma, 0.05), pp.lapseDensity) * Math.max(0.25, 1 - pp.lapseM1 * m + pp.lapseM2 * m * m);
      let T = pp.thrust * f;
      if (hasAB) T += (pp.abThrust - pp.thrust) * e.afterburner;
      e.thrust = T * lapse * count * installed;
      return e.thrust;
    },
    update(h, throttle, V, rho, sigma, mach) {
      const target = e.n1Target(throttle);
      let tau;
      if (target > e.rpm) {
        const n = clamp01((e.rpm - idle) / (1 - idle));
        tau = pp.spoolUpLow + (pp.spoolUpHigh - pp.spoolUpLow) * n;
      } else {
        tau = pp.spoolDown;
      }
      e.rpm += (target - e.rpm) * Math.min(1, h / tau);
      if (hasAB) {
        const abT = e.abTarget(throttle);
        const abTau = abT > e.afterburner ? pp.abTime ?? 0.6 : 0.25;
        e.afterburner += (abT - e.afterburner) * Math.min(1, h / abTau);
      }
      return e.compute(V, sigma, mach);
    },
    reset(throttle, V, rho, sigma, mach) {
      e.rpm = e.n1Target(throttle);
      e.afterburner = e.abTarget(throttle);
      return e.compute(V, sigma, mach);
    },
  };
  return e;
}
