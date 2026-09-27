// Per-aircraft sound profiles. Keys match flight AIRCRAFT ids; unknown aircraft fall back by
// config.engine ('piston' | 'jet') and size. Values the flight config knows better
// (retractableGear, vSpeeds.vne) override the defaults in profileFor().
import { finite } from './dsp.js';

export const PROFILES = {
  c172: {
    id: 'c172',
    engine: 'piston',
    cylinders: 4, // Lycoming IO-360: firing frequency = rpm / 60 × 2
    propBlades: 2,
    maxRpm: 2700, // engineRpm 1.0 ≙ red line
    idleRpm01: 0.25, // fallback spool model only (when state.engineRpm is missing)
    spoolUp: 0.35,
    spoolDown: 0.5,
    retractableGear: false,
    motor: 'electric', // flap motor
    stallWarning: 'horn',
    overspeed: false,
    vne: 163,
    mmo: null,
    gpws: null,
    cockpitHz: 2600, // thin aluminium: little high-frequency loss
    refDistance: 18, // outside listener distance that sounds like the chase view
    spectatorGain: 0.7,
    windRef: 55, // IAS (m/s) at which wind noise reaches unit level
    windScale: 0.9,
    hissScale: 0.6,
    buffetAoa: [12, 16.5],
    gearDrag: 0.2, // fixed gear struts
    flapDrag: 0.35,
    speedbrakeDrag: 0,
    rollScale: 1.0,
    cabin: 0.04, // avionics fan / gyro whine
    interiorWind: 1.0,
  },
  b737: {
    id: 'b737',
    engine: 'turbofan',
    engines: 2,
    fanBlades: 24, // CFM56-7B
    n1MaxRpm: 5175,
    n2WhineHz: 5200,
    idleRpm01: 0.21,
    spoolUp: 2.5,
    spoolDown: 2.0,
    retractableGear: true,
    motor: 'hydraulic',
    stallWarning: 'shaker',
    overspeed: true,
    vne: 340, // Vmo
    mmo: 0.82,
    gpws: 'boeing',
    cockpitHz: 1100,
    refDistance: 45,
    spectatorGain: 1.3,
    windRef: 120,
    windScale: 1.0,
    hissScale: 0.8,
    buffetAoa: [11, 15],
    gearDrag: 0.6,
    flapDrag: 0.35,
    speedbrakeDrag: 0.8,
    rollScale: 1.0,
    cabin: 0.12, // air-conditioning packs / avionics fans
    interiorWind: 1.0,
  },
  fa18: {
    id: 'fa18',
    engine: 'fighter',
    engines: 2,
    idleRpm01: 0.25,
    spoolUp: 1.2,
    spoolDown: 1.0,
    retractableGear: true,
    motor: 'hydraulic',
    stallWarning: 'shaker',
    overspeed: false,
    vne: 750,
    mmo: null,
    gpws: 'betty',
    cockpitHz: 1500,
    refDistance: 30,
    spectatorGain: 1.6,
    windRef: 150,
    windScale: 0.8,
    hissScale: 0.7,
    buffetAoa: [22, 32],
    gearDrag: 0.5,
    flapDrag: 0.3,
    speedbrakeDrag: 0.9,
    rollScale: 0.9,
    cabin: 0.1,
    interiorWind: 0.8,
  },
};

/**
 * Sound profile for the player aircraft ({id, config} as in ctx.aircraft, or null → c172).
 * @returns {typeof PROFILES.c172}
 */
export function profileFor(aircraft) {
  const cfg = aircraft?.config ?? {};
  const id = aircraft?.id ?? cfg.id;
  let base = PROFILES[id];
  if (!base) {
    if (cfg.engine === 'jet') {
      const big = finite(cfg.wingspan, 30) > 20 && finite(cfg.engineCount, 2) >= 2;
      base = big ? PROFILES.b737 : PROFILES.fa18;
    } else {
      base = PROFILES.c172;
    }
  }
  return {
    ...base,
    retractableGear: typeof cfg.retractableGear === 'boolean' ? cfg.retractableGear : base.retractableGear,
    vne: finite(cfg.vSpeeds?.vne, base.vne),
  };
}
