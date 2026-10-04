// Engine models: piston + fixed-pitch propeller, and turbofan/turbojet with spool lag and an
// optional afterburner. No allocations: the per-substep inputs go into the engine's own `inp`,
// helpers exchange values through the scratch object `w` (double arguments / return values would
// be boxed on the heap by V8), and the state lives on the returned object.
//
// engineRpm semantics (state.engineRpm): piston = fraction of rpmMax (2700 rpm, idle ≈ 0.25);
// jet = N1 fraction (idle ≈ 0.2).

/**
 * Thrust lapse with Mach and density (fraction of the sea-level static thrust):
 *  - high bypass: ram drag makes thrust fall with speed (≈ 0.85 at the end of the take-off roll,
 *    ≈ 0.6 at M 0.8: 1 − 0.85 M + 0.45 M²), and with density at altitude (σ^0.75);
 *  - low bypass (fighters), dry: ram recovery roughly offsets the ram drag (1 + 0.05 M, σ^0.8) —
 *    no supersonic dash at sea level without the afterburner;
 *  - afterburner increment: grows with the ram pressure (1 + 0.5 M, σ^0.8).
 */
export function thrustLapse(highBypass, mach, sigma) {
  return highBypass ? Math.pow(sigma, 0.75) * (1 - 0.85 * mach + 0.45 * mach * mach) : Math.pow(sigma, 0.8) * (1 + 0.05 * mach);
}

/**
 * @param {object} cfg aircraft config (uses cfg.engineSpec, cfg.engineCount)
 */
export function createEngine(cfg) {
  const e = cfg.engineSpec;
  const count = cfg.engineCount ?? 1;
  const piston = e.type === 'piston';
  const abThr = e.abThreshold ?? 0.95;
  const highBypass = e.bypass === 'high';
  const vRig = e.rigSpeed ?? 55;

  // spec values used per substep, as closure constants (piston and jet specs have different
  // shapes: polymorphic loads of numbers from them could box)
  const _afterburner = !!e.afterburner;
  const _approachIdleN1 = e.approachIdleN1 ?? e.idleN1;
  const _flightIdleN1 = e.flightIdleN1 ?? e.idleN1;
  const _idleN1 = e.idleN1 ?? 0;
  const _idlePower = e.idlePower ?? 0;
  const _idleThrust = e.idleThrust ?? 0;
  const _pFactor = e.pFactor ?? 0;
  const _rpmIdle = e.rpmIdle ?? 0;
  const _rpmStatic = e.rpmStatic ?? 0;
  const _spoolDown = e.spoolDown ?? 0;
  const _spoolDownRate = e.spoolDownRate ?? 0;
  const _spoolRateHi = e.spoolRateHi ?? 0;
  const _spoolRateLo = e.spoolRateLo ?? 0;
  const _spoolTau = e.spoolTau ?? 0;
  const _spoolUp = e.spoolUp ?? 0;
  const _staticThrust = e.staticThrust ?? 0;
  const _thrust = e.thrust ?? 0;
  const _thrustSlope = e.thrustSlope ?? 0;
  const _thrustWet = e.thrustWet ?? 0;
  const _torqueRoll = e.torqueRoll ?? 0;
  const _windmillDrag = e.windmillDrag ?? 0;

  const s = {
    power: 0, // piston: power lever response 0..1
    rpm: piston ? e.rpmIdle : e.idleN1, // fraction (piston rpm / jet N1)
    afterburner: 0,
    thrust: 0, // N total
    yawMoment: 0, // N·m about body yaw (conventional, + = nose right)
    rollMoment: 0, // N·m about body roll (conventional, + = right wing down)
  };

  /** Per-substep inputs of step(). */
  const inp = {
    h: 0, // s
    thr: 0, // throttle 0..1
    V: 0, // true airspeed m/s
    sigma: 1, // density ratio
    mach: 0,
    idleMode: 0, // jets: 0 ground idle, 1 flight idle, 2 approach idle
  };

  // scratch for the helpers (inputs pl/V/sigma/mach/n1/thr/idleMode → outputs)
  const w = { pl: 0, V: 0, sigma: 1, mach: 0, n1: 0, ab: 0, thr: 0, idleMode: 0, rpmT: 0, T: 0, abT: 0, n1T: 0 };

  function pistonRpmTarget() {
    const pl = w.pl;
    // pl^0.75 as exp(0.75·ln pl): Math.pow is not always compiled inline and may box
    const base = _rpmIdle + (_rpmStatic - _rpmIdle) * (pl > 0 ? Math.exp(0.75 * Math.log(pl)) : 0);
    const wind = ((w.V > 0 ? w.V : 0) / 62) * (0.18 - 0.07 * pl);
    const r = base + wind;
    w.rpmT = r > 1.04 ? 1.04 : r;
  }

  function pistonThrust() {
    const sigma = w.sigma;
    const V = w.V;
    let lapse = sigma - (1 - sigma) / 7.55;
    if (lapse < 0) lapse = 0;
    const pf = _idlePower + (1 - _idlePower) * w.pl;
    const t = _staticThrust - _thrustSlope * (V > 0 ? V : 0);
    const wm = 1 - pf;
    w.T = lapse * pf * (t > 0 ? t : 0) - wm * wm * wm * _windmillDrag * sigma * V * (V < 0 ? -V : V);
  }

  function jetThrust() {
    const idle = _idleN1;
    let x = (w.n1 - idle) / (1 - idle);
    x = x < 0 ? 0 : x > 1.05 ? 1.05 : x;
    const f = _idleThrust + (1 - _idleThrust) * (x > 0 ? Math.exp(1.6 * Math.log(x)) : 0); // x^1.6
    const M = w.mach < 0 ? 0 : w.mach;
    const sigma = w.sigma;
    // (thrustLapse() inlined: no double arguments in the hot loop)
    const lnS = Math.log(sigma > 1e-3 ? sigma : 1e-3);
    const s08 = Math.exp(0.8 * lnS); // σ^0.8
    const lapse = highBypass ? Math.exp(0.75 * lnS) * (1 - 0.85 * M + 0.45 * M * M) : s08 * (1 + 0.05 * M);
    let T = count * _thrust * f * lapse;
    if (w.ab > 0) T += count * (_thrustWet - _thrust) * w.ab * s08 * (1 + 0.5 * M);
    w.T = T;
  }

  function abTarget() {
    w.abT = 0;
    if (!_afterburner || w.thr <= abThr) return;
    const x = (w.n1 - _idleN1) / (1 - _idleN1);
    if (x < 0.85) return;
    const k = (w.thr - abThr) / (1 - abThr);
    w.abT = 0.4 + 0.6 * (k < 1 ? k : 1);
  }

  // FADEC idle schedule: 0 ground idle, 1 flight idle, 2 approach idle (flaps/gear out) — the
  // higher idles in the air keep the spool-up to go-around thrust quick
  function n1For() {
    const idle = _idleN1;
    const im = w.idleMode;
    const minN1 = im === 2 ? _approachIdleN1 : im === 1 ? _flightIdleN1 : idle;
    let dry = w.thr;
    if (_afterburner) {
      dry = w.thr / abThr;
      if (dry > 1) dry = 1;
    }
    w.n1T = minN1 + (1 - minN1) * dry;
  }

  // Single-engine propeller asymmetry (P-factor, slipstream swirl, torque): left-turning and
  // left-rolling at high power / low speed. The fin offset and aileron rigging cancel it at the
  // rigging speed (cruise), so the aircraft flies straight hands-off in cruise but needs right
  // rudder on the take-off roll and in the climb, like the real thing.
  function moments() {
    if (!piston) {
      s.yawMoment = 0;
      s.rollMoment = 0;
      return;
    }
    let k = 1 - (w.V > 0 ? w.V : 0) / vRig;
    k = k < -0.4 ? -0.4 : k;
    const t = s.thrust > 0 ? s.thrust : 0;
    s.yawMoment = -_pFactor * t * k;
    s.rollMoment = -_torqueRoll * t * k;
  }

  /** Advances the engine by inp.h seconds (hot loop: reads `inp`). */
  function step() {
    const h = inp.h;
    const thr = inp.thr;
    w.V = inp.V;
    w.sigma = inp.sigma;
    w.mach = inp.mach;
    if (piston) {
      const tau = thr > s.power ? _spoolUp : _spoolDown;
      const k = h / tau;
      s.power += (thr - s.power) * (k < 1 ? k : 1);
      w.pl = s.power;
      pistonRpmTarget();
      const kr = h / 0.6;
      s.rpm += (w.rpmT - s.rpm) * (kr < 1 ? kr : 1);
      pistonThrust();
      s.thrust = w.T;
      s.afterburner = 0;
    } else {
      const idle = _idleN1;
      w.thr = thr;
      w.idleMode = inp.idleMode;
      n1For();
      const target = w.n1T;
      let x = (s.rpm - idle) / (1 - idle);
      x = x < 0 ? 0 : x > 1 ? 1 : x;
      // spool dynamics: first-order response (tau) for small changes, but the acceleration
      // rate is limited by the core speed — slow off idle, quick once spun up (the classic
      // "spool-up" from idle; ≈ 5 s idle → take-off thrust on a big turbofan)
      const err = target - s.rpm;
      let d = err / _spoolTau;
      if (err > 0) {
        const maxUp = _spoolRateLo + (_spoolRateHi - _spoolRateLo) * x;
        if (d > maxUp) d = maxUp;
      } else if (d < -_spoolDownRate) d = -_spoolDownRate;
      d *= h;
      s.rpm += (d < 0 ? -d : d) > (err < 0 ? -err : err) ? err : d;
      w.n1 = s.rpm;
      abTarget();
      const rate = w.abT > s.afterburner ? 1.5 : 3;
      let dab = w.abT - s.afterburner;
      dab = dab > rate * h ? rate * h : dab < -rate * h ? -rate * h : dab;
      s.afterburner += dab;
      if (s.afterburner < 1e-4) s.afterburner = 0;
      w.ab = s.afterburner;
      jetThrust();
      s.thrust = w.T;
    }
    moments();
  }

  /** Fills the scratch for the (non-hot) steady-state helpers. */
  function load(thr, V, sigma, mach, idleMode) {
    w.thr = thr;
    w.pl = thr;
    w.V = V;
    w.sigma = sigma;
    w.mach = mach;
    w.idleMode = idleMode;
  }

  return {
    state: s,
    piston,
    inp,
    step,
    /**
     * Advances the engine by h seconds (convenience wrapper; the sim's hot loop uses inp + step).
     * @param {number} h
     * @param {number} thr throttle 0..1
     * @param {number} V true airspeed m/s
     * @param {number} sigma density ratio
     * @param {number} mach
     * @param {number} [idleMode] jets: 0 ground, 1 flight, 2 approach idle
     */
    update(h, thr, V, sigma, mach, idleMode = 0) {
      inp.h = h;
      inp.thr = thr;
      inp.V = V;
      inp.sigma = sigma;
      inp.mach = mach;
      inp.idleMode = idleMode;
      step();
    },
    /** Puts the engine in its steady state for this throttle (spawns, trim). */
    setSteady(thr, V, sigma, mach, idleMode = 0) {
      load(thr, V, sigma, mach, idleMode);
      if (piston) {
        s.power = thr;
        pistonRpmTarget();
        s.rpm = w.rpmT;
        pistonThrust();
        s.thrust = w.T;
        s.afterburner = 0;
      } else {
        n1For();
        s.rpm = w.n1T;
        w.n1 = s.rpm;
        abTarget();
        s.afterburner = w.abT;
        w.ab = s.afterburner;
        jetThrust();
        s.thrust = w.T;
      }
      moments();
    },
    /** Steady-state thrust for a throttle setting (no state change). */
    steadyThrust(thr, V, sigma, mach, idleMode = 0) {
      load(thr, V, sigma, mach, idleMode);
      if (piston) {
        pistonThrust();
        return w.T;
      }
      n1For();
      w.n1 = w.n1T;
      abTarget();
      w.ab = w.abT;
      jetThrust();
      return w.T;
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
