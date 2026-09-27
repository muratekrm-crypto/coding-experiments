// Simple "robot pilot" for unit tests and the flight sandbox: pitch-attitude hold with gains
// derived from the aircraft's own pitch control power, plus altitude / speed / heading helpers.
// Not used by the game itself.

const G = 9.80665;
const DEG = Math.PI / 180;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * @param {{state:object, model:object}} sim a flight sim from createFlightSim
 */
export function createTestPilot(sim) {
  const s = sim.state;
  const M = sim.model;
  let integ = 0;
  let bankInteg = 0;
  let alphaF = null;

  const pilot = {
    /** Pitch control (−1..1) that flies `targetDeg` pitch attitude with ~1.5 rad/s response. */
    pitchFor(targetDeg, h) {
      const qbar = Math.max(0.5 * 1.2 * s.airspeed * s.airspeed, 200);
      const Mde = (M.a.Cmde * qbar * M.S * M.c) / M.Ipitch; // rad/s² per unit elevator
      const err = (targetDeg - s.pitch) * DEG;
      const q = s.angularVelocity.x;
      if (M.fbw && !s.onGround) {
        // fly-by-wire: stick commands pitch rate
        return clamp((err * 1.2) / M.fbw.qMax, -1, 1);
      }
      const w = 1.4;
      integ = clamp(integ + (err * 0.6 * w * w * h) / Mde, -1, 1);
      return clamp((w * w * err - 2 * 0.9 * w * q) / Mde + integ, -1, 1);
    },
    /** Pitch control that holds altitude `alt` (m MSL) via a flight-path command. */
    holdAltitude(alt, h, maxGammaDeg = 6) {
      const gamma = clamp((alt - s.altitudeMSL) * 0.02 - s.verticalSpeed * 0.08, -maxGammaDeg * DEG, maxGammaDeg * DEG);
      // slow-filtered AoA so the attitude loop is not fighting its own short-period response
      const a = s.aoa * Math.cos(s.roll * DEG);
      alphaF = alphaF === null ? a : alphaF + (a - alphaF) * Math.min(1, h / 2.5);
      return pilot.pitchFor(alphaF + gamma / DEG, h);
    },
    /** Roll control that holds bank angle `deg`. */
    rollFor(deg, h) {
      const err = (deg - s.roll) * DEG;
      bankInteg = clamp(bankInteg + err * h * 0.3, -0.3, 0.3);
      return clamp(err * 1.5 + bankInteg - s.angularVelocity.z * -0.6, -1, 1);
    },
    reset() {
      integ = 0;
      bankInteg = 0;
      alphaF = null;
    },
    G,
  };
  return pilot;
}

/**
 * Minimal auto-lander for tests/sandbox: −3° approach with speed on the throttle, flare, rollout.
 * Call every step; mutates `c` (controls) and returns the current phase.
 * @param {{state:object, model:object}} sim
 */
export function createAutoLander(sim, { vref, flareHeight, gamma = -3 } = {}) {
  const s = sim.state;
  const cfg = sim.config;
  const pilot = createTestPilot(sim);
  const KT = 0.514444;
  const vApp = (vref ?? cfg.vSpeeds.vref + 5) * KT;
  const flareH = flareHeight ?? Math.max(4, cfg.gearHeight * 3);
  let phase = 'approach';
  let thrI = null;
  let alphaF = null;
  let flareT = 0;
  let flareThr = 0;
  let flareTheta = null;
  let flareI = 0;
  return {
    get phase() {
      return phase;
    },
    step(c, h) {
      const agl = s.altitudeAGL;
      const a = s.aoa;
      alphaF = alphaF === null ? a : alphaF + (a - alphaF) * Math.min(1, h / 2);
      if (phase === 'approach') {
        const gNow = (Math.asin(clamp(s.verticalSpeed / Math.max(s.airspeed, 1), -1, 1)) * 180) / Math.PI;
        c.pitch = pilot.pitchFor(alphaF + gamma + (gamma - gNow) * 0.5, h);
        if (thrI === null) thrI = s.throttle;
        thrI = clamp(thrI + (vApp - s.airspeed) * 0.01 * h, 0, 1);
        c.throttle = clamp(thrI + (vApp - s.airspeed) * 0.04, 0, 1);
        if (agl < flareH) {
          phase = 'flare';
          flareThr = c.throttle;
        }
      } else if (phase === 'flare') {
        flareT += h;
        if (flareTheta === null) flareTheta = s.pitch;
        // exponential flare: sink-rate target shrinks with height, PI on sink rate → pitch attitude
        const vsT = -(0.3 + agl * 0.12);
        const e = vsT - s.verticalSpeed;
        flareI = clamp(flareI + e * h * 1.2, -2, 6);
        c.pitch = pilot.pitchFor(flareTheta + clamp(e * 1.4 + flareI, -2, 8), h);
        c.throttle = clamp(flareThr * (1 - flareT / 3), 0, 1);
        if (s.onGround) phase = 'rollout';
      } else {
        c.throttle = 0;
        c.pitch = s.groundSpeed > 20 ? pilot.pitchFor(0, h) * 0.3 : 0;
        c.brake = s.gearCompression[0] > 0 ? 1 : 0;
      }
      return phase;
    },
  };
}
