// FDM configuration per aircraft type: aerodynamic section data, engine model tables, gear,
// hard points, collision spheres, flight-control-law parameters and structural limits.
// Geometry comes from src/aircraft/defs (frozen); everything here is the flight model's own
// tuning (see tools/fdm/run.mjs for the performance checks against real numbers).

const KT = 0.514444;

export const FDM_TYPES = {
  // ------------------------------------------------------------------ Cessna 172S
  c172: {
    aero: {
      wing: {
        strips: 7, chordBreak: 2.5, a0: 6.0, eL: 0.95, e: 0.74, alpha0Deg: -2.3, clMax: 1.66, clMin: -1.15, knee: 0.88,
        stallWidthDeg: 4, cd0: 0.0085, cdK: 0.006, cm0: -0.04, cnMax: 1.25, aileronTau: 0.36, stallAsym: 0.025,
        flaps: { maxDeg: 30, dCl: 1.2, dClMaxFrac: 0.72, dCd: 0.09, dCm: -0.25 },
      },
      htail: { strips: 3, a0: 6.0, eL: 0.9, clMax: 1.15, knee: 0.8, stallWidthDeg: 8, cd0: 0.009, eta: 0.9, incidenceDeg: -2.0, elevatorTau: 0.6 },
      vtail: { strips: 3, a0: 5.6, eL: 0.9, clMax: 1.1, cd0: 0.009, eta: 0.95, rudderTau: 0.55 },
      fuselage: { dragArea: 0.21, sideArea: 6.0, cyBeta: 0.35, zSide: -0.7, cmAlpha: 0.35, cnBeta: 0.03, pitchDamp: 0.4, yawDamp: 0.01 },
      gearDragArea: 0.11, gearDragY: -0.9, miscDragArea: 0.065, buffet: 0, wave: null, downwash: 1.0, slipstream: true,
    },
    engine: {
      type: 'piston', idleMap: 0.1, frictionFrac: 0.15, inertia: 1.7, bsfc: 0.27, swirl: 0.13, pFactor: 1.0, gyro: 1.2,
      J:  [-0.2, 0.0, 0.2, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.3],
      CT: [0.100, 0.097, 0.092, 0.084, 0.076, 0.066, 0.055, 0.042, 0.027, 0.011, -0.006, -0.042],
      CP: [0.064, 0.063, 0.062, 0.059, 0.056, 0.052, 0.047, 0.040, 0.032, 0.022, 0.011, -0.014],
    },
    gear: {
      nose: { stroke: 0.2, staticFrac: 0.35, zetaComp: 0.3, zetaExt: 0.6 },
      main: { stroke: 0.25, staticFrac: 0.3, zetaComp: 0.2, zetaExt: 0.5, progressive: 0.3 },
      limitSinkRate: 3.9, limitLoadFactor: 5.5, dampCap: 3.0, rollPaved: 0.02, rollGrass: 0.06, brakeMu: 0.55, latMu: 0.9, relaxLen: 0.25, bristleOmega: 24,
      hardPoints: [
        { name: 'prop', kind: 'prop', p: [0, -0.93, -2.18], maxImpact: 0.8, maxSlide: 1.0 },
        { name: 'belly', kind: 'belly', p: [0, -0.72, -0.4], maxImpact: 3, maxSlide: 22 },
        { name: 'tail', kind: 'tail', p: [0, -0.25, 4.6], maxImpact: 3, maxSlide: 90 },
        { name: 'wingL', kind: 'wing', p: [-5.5, 1.1, 0.1], maxImpact: 2, maxSlide: 6 },
        { name: 'wingR', kind: 'wing', p: [5.5, 1.1, 0.1], maxImpact: 2, maxSlide: 6 },
        { name: 'stabL', kind: 'stab', p: [-1.72, 0.28, 5.4], maxImpact: 3, maxSlide: 90 },
        { name: 'stabR', kind: 'stab', p: [1.72, 0.28, 5.4], maxImpact: 3, maxSlide: 90 },
        { name: 'roof', kind: 'wing', p: [0, 1.05, -0.3], maxImpact: 1, maxSlide: 3 },
      ],
    },
    spheres: [[0, -0.05, -1.5, 0.8], [0, 0.1, 0.8, 0.8], [0, 0.3, 4.0, 0.6], [-2.8, 1.0, 0.1, 0.7], [2.8, 1.0, 0.1, 0.7], [-5.0, 1.07, 0.1, 0.5], [5.0, 1.07, 0.1, 0.5], [0, 1.4, 5.3, 0.5]],
    controls: {
      elevUpDeg: 28, elevDownDeg: 23, ailUpDeg: 20, ailDownDeg: 15, rudderDeg: 17, trimDeg: 14, trimType: 'elevator',
      steerLowDeg: 25, steerHighDeg: 7, flapTime: 8, gearTime: 0, surfaceRate: 90,
      kbdPitchVref: 75 * KT, kbdRollVref: 90 * KT, maxRotPitch: 10.5, rotPitch: 9, climbPitch: 11, qRotKbd: 3.5,
    },
    fcs: { type: 'direct', qMax: 14, pMax: 40, apBankMax: 22, apVsMax: 3.3, apPitchMax: 12, apPitchMin: -8, kIndiQ: 3.5, kIndiP: 5, alphaMax: 30 },
    limits: { nPos: 3.8, nNeg: -1.52, ultimate: 1.5, vne: 163 * KT, overspeedCrash: 1.3, mmo: 0 },
    fuel: { capacityKg: 145, initialKg: 115 },
    speeds: { vs0: 40 * KT, vs1: 48 * KT, vr: 55 * KT, vy: 74 * KT, approach: 65 * KT, cruise: 110 * KT, minClean: 65 * KT, takeoffTrim: 72 * KT, stallWarnRatio: 0.74 },
  },

  // ------------------------------------------------------------------ Airbus A320neo
  a320: {
    aero: {
      wing: {
        strips: 8, a0: 6.3, eL: 0.95, e: 0.8, alpha0Deg: -3.3, clMax: 1.58, clMin: -1.0, knee: 0.8, stallWidthDeg: 7,
        cd0: 0.0065, cdK: 0.004, cm0: -0.07, cnMax: 1.3, aileronTau: 0.45, stallAsym: 0.02,
        flaps: { maxDeg: 35, dCl: 1.55, dClMaxFrac: 0.68, dCd: 0.075, dCm: -0.45 },
        slats: { maxDeg: 27, dClMax: 0.8, dCd: 0.006 },
      },
      htail: { strips: 3, a0: 6.0, eL: 0.9, clMax: 1.1, knee: 0.8, stallWidthDeg: 8, cd0: 0.008, eta: 0.92, incidenceDeg: -1.0, elevatorTau: 0.5 },
      vtail: { strips: 3, a0: 5.8, eL: 0.9, clMax: 1.1, cd0: 0.008, eta: 0.95, rudderTau: 0.55 },
      fuselage: { dragArea: 1.05, sideArea: 110, cyBeta: 0.25, zSide: -8, cmAlpha: 1.1, cnBeta: 0.05, pitchDamp: 0.4, yawDamp: 0.01 },
      gearDragArea: 2.3, gearDragY: -3.0, miscDragArea: 0.4, buffet: 0.5, wave: { mcr: 0.70, peak: 0.08 }, downwash: 1.3,
      speedbrakeArea: 0,
    },
    engine: {
      type: 'turbofan', idleN1: 20.5, tau: 0.7, spoolUp: 17, spoolDown: 16, fanRpm: 3900, tsfc: 1.6e-5, idleFlow: 0.09, ramDrag: 0.03,
      tfN1: [0, 20.5, 30, 40, 50, 60, 70, 80, 90, 100], tfT: [0, 0.03, 0.065, 0.11, 0.17, 0.26, 0.38, 0.54, 0.75, 1.0],
      lapseExp: 0.85, lapseM1: -0.55, lapseM2: 0.28,
    },
    gear: {
      nose: { stroke: 0.40, staticFrac: 0.5, zetaComp: 0.45, zetaExt: 0.9 },
      main: { stroke: 0.47, staticFrac: 0.55, zetaComp: 0.4, zetaExt: 0.85 },
      limitSinkRate: 3.9, limitLoadFactor: 4.2, dampCap: 2.2, rollPaved: 0.015, rollGrass: 0.05, brakeMu: 0.5, latMu: 0.85, relaxLen: 0.6, bristleOmega: 22,
      hardPoints: [
        { name: 'nose', kind: 'belly', p: [0, -1.8, -16.8], maxImpact: 2, maxSlide: 10 },
        { name: 'belly', kind: 'belly', p: [0, -2.05, -2], maxImpact: 2.5, maxSlide: 20 },
        { name: 'tail', kind: 'tail', p: [0, -1.2, 14.3], maxImpact: 3, maxSlide: 120 },
        { name: 'engL', kind: 'engine', p: [-5.75, -3.42, -5.2], maxImpact: 1.5, maxSlide: 10 },
        { name: 'engR', kind: 'engine', p: [5.75, -3.42, -5.2], maxImpact: 1.5, maxSlide: 10 },
        { name: 'wingL', kind: 'wing', p: [-17.9, 0.15, 5.0], maxImpact: 1.5, maxSlide: 8 },
        { name: 'wingR', kind: 'wing', p: [17.9, 0.15, 5.0], maxImpact: 1.5, maxSlide: 8 },
        { name: 'fin', kind: 'wing', p: [0, 7.8, 18.5], maxImpact: 1, maxSlide: 3 },
      ],
    },
    spheres: [[0, 0, -14, 2.1], [0, 0, -5, 2.1], [0, 0, 4, 2.1], [0, 0.3, 13, 1.8], [-8, -1.0, 1, 1.6], [8, -1.0, 1, 1.6], [-15, -0.2, 4, 1.0], [15, -0.2, 4, 1.0], [0, 5, 17, 1.6], [-5.75, -2.25, -5.2, 1.2], [5.75, -2.25, -5.2, 1.2]],
    controls: {
      elevUpDeg: 30, elevDownDeg: 17, ailUpDeg: 25, ailDownDeg: 25, rudderDeg: 30, trimType: 'stab', stabNoseUpDeg: 13.5, stabNoseDownDeg: 4,
      steerLowDeg: 60, steerHighDeg: 6, flapTime: 16, gearTime: 9, surfaceRate: 50, spoilerInFlight: 0.5, maxRotPitch: 10.5, rotPitch: 10, climbPitch: 15, qRotKbd: 3.5,
      kbdPitchVref: 0, kbdRollVref: 0,
    },
    fcs: {
      type: 'fbw', nMax: 2.5, nMin: -1.0, nMaxFlaps: 2.0, nMinFlaps: 0, pMax: 15, bankHold: 33, bankMax: 67, pitchMax: 30, pitchMin: -15,
      alphaProt: [11.5, 14.5, 15.5, 16, 16.5], qRot: 3.5, kIndiQ: 3.0, kIndiP: 3.5, flareLaw: true, trimRate: 0.9,
      apBankMax: 25, apVsMax: 7.6, apPitchMax: 15, apPitchMin: -10,
    },
    limits: { nPos: 2.5, nNeg: -1.0, ultimate: 1.5, vne: 350 * KT, overspeedCrash: 1.25, mmo: 0.82 },
    fuel: { capacityKg: 18700, initialKg: 9000 },
    speeds: { vs0: 108 * KT, vs1: 150 * KT, vr: 145 * KT, v2: 152 * KT, approach: 138 * KT, cruise: 250 * KT, minClean: 215 * KT, takeoffTrim: 160 * KT, stallWarnRatio: 0.8 },
  },

  // ------------------------------------------------------------------ F/A-18E Super Hornet
  f18: {
    aero: {
      wing: {
        strips: 6, a0: 6.0, eL: 0.9, e: 0.72, alpha0Deg: -0.5, clMax: 1.15, clMin: -0.95, knee: 0.85, stallWidthDeg: 16,
        cd0: 0.006, cdK: 0.012, cm0: -0.01, cnMax: 1.2, aileronTau: 0.5, stallAsym: 0.015, aileronDroop: 1.0,
        flaps: { maxDeg: 40, dCl: 1.6, dClMaxFrac: 0.7, dCd: 0.035, dCm: -0.1 },
      },
      lef: { dClMax: 0.75 },
      lex: { area: 3.2, chord: 3.8, x: 0.9, y: 0.1, z: -4.2, a0: 2.4, clMax: 1.35 },
      htail: { strips: 3, a0: 5.5, eL: 0.9, clMax: 1.4, knee: 0.85, stallWidthDeg: 10, cd0: 0.007, eta: 0.95, incidenceDeg: 0, elevatorTau: 1.0, diffStab: 0.45 },
      vtail: { strips: 3, a0: 5.0, eL: 0.9, clMax: 1.1, cd0: 0.007, eta: 0.9, rudderTau: 0.5 },
      fuselage: { dragArea: 0.42, sideArea: 22, cyBeta: 0.3, zSide: -3, cmAlpha: 1.2, cnBeta: 0.05, pitchDamp: 0.4, yawDamp: 0.01 },
      gearDragArea: 0.9, gearDragY: -1.6, miscDragArea: 0.12, buffet: 0.35, wave: { mcr: 0.8, peak: 0.042 }, downwash: 1.2,
      speedbrakeArea: 1.4, speedbrakeOnly: true,
    },
    engine: {
      type: 'turbofan', idleN1: 22, tau: 0.35, spoolUp: 30, spoolDown: 35, abGate: 0.9, fanRpm: 16800, tsfc: 2.3e-5, tsfcAB: 5.2e-5, idleFlow: 0.07, ramDrag: 0.02,
      tfN1: [0, 22, 40, 60, 80, 90, 100], tfT: [0, 0.05, 0.12, 0.3, 0.6, 0.8, 1.0],
      lapseExp: 0.8, lapseM1: -0.2, lapseM2: 0.35, lapseExpAB: 0.75, abM1: 0.1, abM2: 0.3, inletMach: 1.45,
    },
    gear: {
      nose: { stroke: 0.45, staticFrac: 0.45, zetaComp: 0.5, zetaExt: 0.9 },
      main: { stroke: 0.6, staticFrac: 0.42, zetaComp: 0.45, zetaExt: 0.9 },
      limitSinkRate: 7.8, limitLoadFactor: 6.5, dampCap: 4.0, rollPaved: 0.018, rollGrass: 0.06, brakeMu: 0.55, latMu: 0.85, relaxLen: 0.5, bristleOmega: 24,
      hardPoints: [
        { name: 'nose', kind: 'belly', p: [0, -0.7, -9.2], maxImpact: 2, maxSlide: 8 },
        { name: 'belly', kind: 'belly', p: [0, -1.1, 0], maxImpact: 2.5, maxSlide: 20 },
        { name: 'tail', kind: 'tail', p: [0, -0.35, 8.4], maxImpact: 3.5, maxSlide: 120 },
        { name: 'wingL', kind: 'wing', p: [-6.81, -0.36, 1.2], maxImpact: 1.5, maxSlide: 8 },
        { name: 'wingR', kind: 'wing', p: [6.81, -0.36, 1.2], maxImpact: 1.5, maxSlide: 8 },
        { name: 'stabL', kind: 'stab', p: [-3.45, 0.05, 8.0], maxImpact: 3.5, maxSlide: 120 },
        { name: 'stabR', kind: 'stab', p: [3.45, 0.05, 8.0], maxImpact: 3.5, maxSlide: 120 },
        { name: 'canopy', kind: 'wing', p: [0, 1.5, -5.5], maxImpact: 1, maxSlide: 3 },
      ],
    },
    spheres: [[0, 0, -6.5, 1.0], [0, 0, -1.5, 1.2], [0, 0.2, 4, 1.2], [-4, -0.2, 0.8, 0.9], [4, -0.2, 0.8, 0.9], [-6.2, -0.3, 1.4, 0.5], [6.2, -0.3, 1.4, 0.5], [-2.2, 2.8, 7.2, 0.7], [2.2, 2.8, 7.2, 0.7]],
    controls: {
      elevUpDeg: 24, elevDownDeg: 20, ailUpDeg: 25, ailDownDeg: 25, rudderDeg: 30, trimType: 'elevator', trimDeg: 10,
      steerLowDeg: 55, steerHighDeg: 8, flapTime: 3, gearTime: 6, surfaceRate: 100, maxRotPitch: 11.5, rotPitch: 11, climbPitch: 18, qRotKbd: 5,
      kbdPitchVref: 0, kbdRollVref: 0,
    },
    fcs: {
      type: 'fbw', nMax: 7.5, nMin: -3.0, nMaxFlaps: 4.0, nMinFlaps: -1, pMax: 210, bankHold: 0, bankMax: 0, pitchMax: 0, pitchMin: 0,
      alphaProt: [30, 17, 15], qRot: 8, kIndiQ: 4.5, kIndiP: 7, flareLaw: false, trimRate: 3,
      apBankMax: 30, apVsMax: 10, apPitchMax: 20, apPitchMin: -15,
    },
    limits: { nPos: 7.5, nNeg: -3.0, ultimate: 1.5, vne: 700 * KT, overspeedCrash: 1.3, mmo: 1.8 },
    fuel: { capacityKg: 6500, initialKg: 5000 },
    speeds: { vs0: 115 * KT, vs1: 130 * KT, vr: 145 * KT, approach: 140 * KT, cruise: 350 * KT, minClean: 220 * KT, takeoffTrim: 170 * KT, stallWarnRatio: 0.82 },
  },
};
