// Aerodynamic helpers + derivation of the flat, precomputed model used by the physics loop.

const DEG = Math.PI / 180;
const G = 9.80665;
const FLAT_PLATE_CL = 1.05; // CL of a flat plate at 45° ≈ 1.05·sin(2α)

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Critical angles of attack for a lift curve that is linear (CL0 + CLa·α), rounds off
 * quadratically over `delta` rad and peaks at exactly CLmax / CLmin.
 */
export function stallAngles(CL0, CLa, CLmax, CLmin, delta, out = {}) {
  out.pos = (CLmax - CL0) / CLa + delta / 2;
  out.neg = (CLmin - CL0) / CLa - delta / 2;
  return out;
}

/**
 * Lift coefficient over the full ±180° AoA range:
 * linear → smooth quadratic cap (peak = CLmax at aPos) → lift break: gaussian blend (`decay` rad)
 * from CLmax onto flat-plate lift 1.05·sin 2α. Mirrored for negative AoA. C¹-continuous everywhere.
 */
export function liftCurve(a, CL0, CLa, CLmax, CLmin, aPos, aNeg, delta, decay) {
  if (a >= aPos) {
    const x = (a - aPos) / decay;
    const g = Math.exp(-x * x);
    return CLmax * g + FLAT_PLATE_CL * Math.sin(2 * a) * (1 - g);
  }
  if (a <= aNeg) {
    const x = (aNeg - a) / decay;
    const g = Math.exp(-x * x);
    return CLmin * g + FLAT_PLATE_CL * Math.sin(2 * a) * (1 - g);
  }
  if (a > aPos - delta) {
    const d = aPos - a;
    return CLmax - (CLa / (2 * delta)) * d * d;
  }
  if (a < aNeg + delta) {
    const d = a - aNeg;
    return CLmin + (CLa / (2 * delta)) * d * d;
  }
  return CL0 + CLa * a;
}

/** Interpolates a per-detent table at a flap angle (deg) given the detent angles (deg). */
export function flapTable(detents, table, deg) {
  const n = detents.length;
  if (!table || n === 0) return 0;
  if (deg <= detents[0]) return table[0] ?? 0;
  for (let i = 1; i < n; i++) {
    if (deg <= detents[i]) {
      const t = (deg - detents[i - 1]) / Math.max(1e-6, detents[i] - detents[i - 1]);
      return lerp(table[i - 1] ?? 0, table[i] ?? 0, t);
    }
  }
  return table[n - 1] ?? 0;
}

/**
 * Builds the flat, precomputed model the physics loop uses from an aircraft config.
 * Derives gear spring/damper rates from the static load on each wheel so any config
 * parks at exactly `gearHeight` with the fuselage level.
 */
export function prepareModel(config) {
  const a = config.aero;
  const mass = config.mass;
  const W = mass * G;
  const S = config.wingArea;
  const b = config.wingspan;
  const c = config.chord;
  const AR = (b * b) / S;
  const ctl = config.controls ?? {};
  const g = config.gear;

  // --- static wheel loads (nose on centreline, symmetric mains)
  const wheelsCfg = g.wheels;
  const nose = wheelsCfg.find((w) => w.steer) ?? wheelsCfg[0];
  const mains = wheelsCfg.filter((w) => w !== nose);
  const zm = mains.reduce((s, w) => s + w.z, 0) / Math.max(1, mains.length);
  const noseLoad = (W * zm) / (zm - nose.z);
  const mainLoad = (W - noseLoad) / Math.max(1, mains.length);

  const wheels = wheelsCfg.map((w) => {
    const load = w === nose ? noseLoad : mainLoad;
    const k = load / w.staticCompression;
    const m = load / G;
    // damping on the rigid-body effective mass at the wheel (heave + pitch + roll)
    const mEff = 1 / (1 / mass + (w.z * w.z) / config.inertia.pitch + (w.x * w.x) / config.inertia.roll);
    const cComp = 2 * 0.6 * Math.sqrt(k * Math.max(m, mEff));
    // tyre "bristle" stiffness: ~2.5 Hz on the wheel's share of the mass (lateral & longitudinal)
    const kt = m * (2 * Math.PI * 2.5) ** 2;
    return {
      name: w.name,
      x: w.x,
      y: -(config.gearHeight + w.staticCompression), // wheel bottom at full extension
      z: w.z,
      steer: !!w.steer,
      brake: !!w.brake,
      staticLoad: load,
      staticCompression: w.staticCompression,
      maxCompression: w.maxCompression,
      k,
      cComp,
      cExt: cComp * 1.6, // rebound damped harder: no bouncing
      kt,
      ct: 2 * 0.7 * Math.sqrt(kt * m),
      // runtime
      dLon: 0,
      dLat: 0,
      comp: 0,
      contact: false,
      steerAngle: 0,
    };
  });

  const contacts = (config.contacts ?? []).map((p) => ({ ...p, contact: false, wasContact: false }));
  const spheres = (config.collisionSpheres ?? []).map((s) => ({ ...s }));
  let extent = 0;
  for (const p of [...wheels, ...contacts, ...spheres]) {
    extent = Math.max(extent, Math.hypot(p.x, p.y, p.z) + (p.r ?? 0));
  }

  const pp = config.powerplant;
  const flapDetents = config.flapDetents ?? [0];
  return {
    config,
    mass,
    weight: W,
    Iroll: config.inertia.roll,
    Ipitch: config.inertia.pitch,
    Iyaw: config.inertia.yaw,
    S,
    b,
    c,
    AR,
    K: 1 / (Math.PI * (a.oswald ?? 0.8) * AR),
    a,
    stallRound: (a.stallRoundDeg ?? 3) * DEG,
    stallDecay: (a.stallDecayDeg ?? 7) * DEG,
    flapDetents,
    flapMax: Math.max(...flapDetents, 1e-6),
    wheels,
    noseWheel: wheels.find((w) => w.steer) ?? null,
    contacts,
    spheres,
    extent,
    gearHeight: config.gearHeight,
    retractable: !!config.retractableGear,
    gearTransit: g.transitTime || 5,
    steerMax: (g.steerMaxDeg ?? 30) * DEG,
    steerMin: (g.steerMinDeg ?? 6) * DEG,
    steerFade: (g.steerFadeKt ?? 40) * 0.514444,
    brakeMu: g.brakeMu ?? 0.5,
    relax: g.relaxationLength ?? 0.4,
    elevatorRate: ctl.elevatorRate ?? 2,
    aileronRate: ctl.aileronRate ?? 2,
    rudderRate: ctl.rudderRate ?? 2,
    trimGain: ctl.trimGain ?? 0.5,
    rudderLimit: (ctl.rudderLimitKt ?? 0) * 0.514444,
    flapRate: ctl.flapRateDeg ?? 5,
    refQbar: 0.5 * 1.225 * (ctl.refSpeed ?? 60) ** 2,
    assist: ctl.assist ?? { roll: 1, yaw: 1 },
    fbw: ctl.fbw ?? null,
    pp,
    engineCount: config.engineCount ?? 1,
    thrustY: pp.thrustY ?? 0,
    // contact spring for hard points (tail, wingtips, belly…)
    contactK: W / 0.04,
    contactC: 0.25 * Math.sqrt((W / 0.04) * mass),
  };
}
