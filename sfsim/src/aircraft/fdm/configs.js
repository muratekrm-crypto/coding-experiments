// Per-aircraft flight-model configuration (agent P): JSBSim property mapping, detents, limits, assists.
// Speeds in knots (KIAS), angles in degrees, lengths in metres unless named otherwise.
//
// Property names are JSBSim-relative (instance root = /fdm/jsbsim). Arrays are per engine.

const common = {
  controls: {
    elevator: 'fcs/elevator-cmd-norm',     // + = nose down (JSBSim/FlightGear convention)
    aileron: 'fcs/aileron-cmd-norm',       // + = roll right
    rudder: 'fcs/rudder-cmd-norm',         // + = yaw left (JSBSim), see rudderSign
    pitchTrim: 'fcs/pitch-trim-cmd-norm',  // + = nose down
    rollTrim: 'fcs/roll-trim-cmd-norm',
    yawTrim: 'fcs/yaw-trim-cmd-norm',
    flaps: 'fcs/flap-cmd-norm',
    gear: 'gear/gear-cmd-norm',
    speedbrake: 'fcs/speedbrake-cmd-norm',
    spoilers: 'fcs/spoiler-cmd-norm',
    brakeL: 'fcs/left-brake-cmd-norm',
    brakeR: 'fcs/right-brake-cmd-norm',
    brakeC: 'fcs/center-brake-cmd-norm',
    steer: 'fcs/steer-cmd-norm',
  },
  readouts: {
    kcas: 'velocities/vc-kts', ktas: 'velocities/vtrue-kts', vgFps: 'velocities/vg-fps', mach: 'velocities/mach',
    aglFt: 'position/h-agl-ft', alpha: 'aero/alpha-deg', beta: 'aero/beta-deg', nz: 'accelerations/Nz',
    nPilotZ: 'accelerations/n-pilot-z-norm', qbar: 'aero/qbar-psf',
    flapPos: 'fcs/flap-pos-norm', gearPos: 'gear/gear-pos-norm', speedbrakePos: 'fcs/speedbrake-pos-norm', spoilerPos: 'fcs/spoiler-pos-norm',
    elevatorPos: 'fcs/elevator-pos-norm', aileronPos: 'fcs/left-aileron-pos-norm', rudderPos: 'fcs/rudder-pos-norm',
    fuelLbs: 'propulsion/total-fuel-lbs', massSlugs: 'inertia/mass-slugs', weightLbs: 'inertia/weight-lbs',
  },
  engineReadouts: { // '#' = engine index
    running: 'propulsion/engine[#]/set-running', thrust: 'propulsion/engine[#]/thrust-lbs', rpm: 'propulsion/engine[#]/engine-rpm',
    n1: 'propulsion/engine[#]/n1', n2: 'propulsion/engine[#]/n2', fuelFlow: 'propulsion/engine[#]/fuel-flow-rate-pps',
  },
  engineControls: {
    throttle: 'fcs/throttle-cmd-norm[#]', mixture: 'fcs/mixture-cmd-norm[#]', starter: 'propulsion/starter_cmd',
    magnetos: 'propulsion/magneto_cmd', cutoff: 'propulsion/cutoff_cmd',
  },
  rudderSign: -1,               // JSBSim rudder-cmd-norm + = trailing edge left? (verified in tools/P tests)
  steerSign: 1,
  surfaces: {},
};

export const FDM_CONFIGS = {
  c172p: {
    ...common,
    engines: 1, engineType: 'piston',
    flaps: [0, 1 / 3, 2 / 3, 1], flapLabels: ['UP', '10°', '20°', '30°'],
    retractableGear: false, hasSpeedbrake: false,
    speeds: { vr: 55, vx: 62, vy: 74, vs0: 40, vs1: 48, vfe: 85, vno: 127, vne: 158, approach: 65, cruise: 110, cleanSpawn: 0 },
    takeoffFlaps: 1 / 3,
    payload: { 'inertia/pointmass-weight-lbs[1]': 180, 'inertia/pointmass-weight-lbs[4]': 60 },   // pilot + passenger + bags ≈ 2,120 lb
    limits: { gPos: 3.8, gNeg: -1.52, ultimate: 1.5, sinkCrash: 4.6, sinkHard: 3.0, tailStrikePitch: 13.5, maxTaxiTurnSpeed: 20, maxPitch: 20 },
    stallAlpha: 16, stallWarnAlpha: 13.5,
    groundSteerFadeKt: [25, 50],   // nose-wheel steering from rudder fades between these ground speeds
    eye: [-0.25, 0.62, 0.0],       // fallback cockpit eye (body frame, m, relative to VRP) until M provides one
    assist: { rollRate: 2.2, pitchRate: 1.6, yawRate: 3, center: 3.5, expo: 0.55, beta: 0.05, yawDamp: 0.25, trimRate: 0.10, pitchAuthorityKt: 115, holdPitchMax: 10 },
    autopilot: { maxBank: 25, maxVs: 3.5, kHdg: 1.2, kBank: 0.05, kP: 0.08, kAlt: 0.08, kVs: 0.012, kTheta: 0.07, kQ: 0.4 },
    throttleIdle: 0,
    startTime: 3,
  },
  // FlightGear A320-family FDE (normal-law FBW in the FDM): pilot inputs go to the FG /controls tree like FlightGear does
  a320: {
    ...common,
    controls: {
      ...common.controls,
      elevator: '/controls/flight/elevator', aileron: '/controls/flight/aileron', rudder: '/controls/flight/rudder',
      pitchTrim: '', rollTrim: '', yawTrim: '/controls/flight/rudder-trim',
      flaps: '/controls/flight/flaps', gear: '/controls/gear/lever', speedbrake: '/controls/flight/speedbrake', spoilers: '',
      brakeL: '/controls/gear/brake-left', brakeR: '/controls/gear/brake-right', brakeC: '', parkingBrake: '/controls/gear/brake-parking',
      steer: '/controls/gear/steering',
    },
    readouts: { ...common.readouts, speedbrakePos: 'fcs/speedbrake-pos-norm', spoilerPos: '' },
    engineControls: { throttle: '/controls/engines/engine[#]/throttle', mixture: '', starter: 'propulsion/starter_cmd', magnetos: '', cutoff: 'propulsion/cutoff_cmd' },
    fgInterface: true, fgControls: true, dynamicTrim: true,
    fgExtra: [['/engines/engine[#]/state', (m, i) => (m.state.engineRunning[i] ? 3 : 0)],
      ['/controls/engines/engine[#]/cutoff', (m, i) => (m.state.engineRunning[i] || m._engineStart ? 0 : 1)]],
    writeHook(m) { const h = m._hLeverCockpit ??= m.fdm.handle('/controls/gear/lever-cockpit', true); m.fdm.setH(h, m.cmd.gear > 0.5 ? 3 : 0); },
    // FlightGear property rules the A320 FDE relies on (Systems/a320-fbw-rules.xml, core-rules.xml), ported to JS:
    // the normal-law load-factor PI controller and the 1 s IAS predictor.
    preStep(m, dt) {
      const f = m.fdm;
      const H = m._a320 ??= { lfe: f.handle('/systems/fbw/pitch/load-factor-error'), eis: f.handle('/systems/fbw/pitch/e-i-sum'),
        out: f.handle('/systems/fbw/pitch/load-factor-pi', true), wow: f.handle('position/wow'), law: f.handle('/it-fbw/law'),
        vc: f.handle('velocities/vc-kts'), pred: f.handle('/systems/fbw/pitch/ias-predict', true), int: 0, ias: NaN };
      if (H.lfe < 0 || H.eis < 0) return;
      const vc = f.getH(H.vc), u = Math.min(1, Math.max(0, (vc - 140) / 210));
      const kp = -1.0 + 0.5 * u, law = f.getH(H.law);
      const ki = f.getH(H.wow) === 0 && (law === 0 || law === 1) ? -1.2 + 0.5 * u : 0;
      const err = -f.getH(H.lfe), eis = f.getH(H.eis);
      const lo = eis < 0 ? eis : 0, hi = eis > 0 ? eis : 0, cl = (v) => (v < lo ? lo : v > hi ? hi : v);
      const prop = cl(kp * err);
      H.int += ki * err * dt;
      const out = prop + H.int, co = cl(out);
      if (out !== co) H.int = co - prop;
      f.setH(H.out, co);
      const ias = m.state.ias / 0.514444;
      f.setH(H.pred, Number.isFinite(H.ias) && dt > 0 ? ias + (ias - H.ias) / dt : ias);
      H.ias = ias;
    },
    rudderSign: 1, steerSign: 1,
    engines: 2, engineType: 'turbofan',
    flaps: [0, 0.2, 0.4, 0.6, 0.8], flapLabels: ['0', '1', '2', '3', 'FULL'],
    retractableGear: true, hasSpeedbrake: true,
    // thrust lever 0..1 = FG lever position: IDLE 0, CL 0.60-0.65, FLX/MCT 0.78-0.83, TOGA >= 0.95
    throttleDetents: [0, 0.625, 0.805, 1],
    // fly-in trim seeds [kt, flaps, gear, gammaDeg, lever] (tools/P/calibrate: node tools/P/test-flight.mjs is the check)
    leverTable: [[180, 0.2, 0, 0, 0.301], [210, 0, 0, 0, 0.301], [300, 0, 0, 0, 0.306], [130, 0.8, 1, -3, 0.471], [145, 0.8, 1, -3, 0.511], [140, 0.8, 1, 0, 0.555]], leverPerKtps: 0.05,
    speeds: { vr: 145, v2: 150, vs0: 110, vs1: 135, vfe: 177, vno: 320, vne: 350, approach: 137, cruise: 250, cleanSpawn: 220 },
    takeoffFlaps: 0.2,
    limits: { gPos: 2.5, gNeg: -1.0, ultimate: 1.5, sinkCrash: 4.0, sinkHard: 3.05, tailStrikePitch: 11.7, maxTaxiTurnSpeed: 20 },
    stallAlpha: 15, stallWarnAlpha: 12.5,
    groundSteerFadeKt: [8, 30],
    eye: [-0.45, 1.40, -16.19],
    fbw: true,
    assist: { rollRate: 1.6, pitchRate: 1.2, yawRate: 2, center: 3, expo: 0.5, beta: 0, yawDamp: 0, trimRate: 0, pitchAuthorityKt: 9999, kbRollMax: 0.8, kbPitchMax: 0.7 },
    autopilot: { maxBank: 25, maxVs: 9, kHdg: 1.0, kBank: 0.035, kP: 0.08, kAlt: 0.06, kVs: 0.006, kTheta: 0.06, kQ: 0.6 },
    throttleIdle: 0,
    startTime: 40,
  },
  f16: {
    ...common,
    engines: 1, engineType: 'turbofan-ab',
    flaps: [0], flapLabels: ['AUTO'],            // leading/trailing edge flaps are scheduled by the FLCS
    retractableGear: true, hasSpeedbrake: true,
    // user throttle 0..1: 0..abDetent = idle..MIL, abDetent..1 = afterburner (repo F-16: throttle-cmd 0.5 = MIL, 1 = max AB)
    abDetent: 0.85, throttleMap: 'f16',
    speeds: { vr: 150, vs0: 120, vs1: 130, vfe: 300, vno: 600, vne: 800, approach: 155, cruise: 450, cleanSpawn: 300 },
    takeoffFlaps: 0,
    limits: { gPos: 9, gNeg: -3, ultimate: 1.5, sinkCrash: 5.5, sinkHard: 3.6, tailStrikePitch: 14, maxTaxiTurnSpeed: 25, maxPitch: 60 },
    stallAlpha: 25, stallWarnAlpha: 20,
    groundSteerFadeKt: [30, 70],
    eye: [0, 1.0, -4.6],
    fbw: true,
    assist: { rollRate: 1.5, pitchRate: 1.5, yawRate: 3, center: 4, expo: 0.6, beta: 0, yawDamp: 0, trimRate: 0, pitchAuthorityKt: 9999, kbRollMax: 0.45, kbPitchMax: 0.6 },
    autopilot: { maxBank: 30, maxVs: 15, kHdg: 1.2, kBank: 0.03, kP: 0.05, kAlt: 0.05, kVs: 0.004, kTheta: 0.05, kQ: 0.3 },
    throttleIdle: 0,
    startTime: 25,
  },
};
