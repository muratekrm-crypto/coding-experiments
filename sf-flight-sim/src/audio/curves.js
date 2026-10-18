// Pure parameter curves for the synthesizer: physical frequencies (firing, blade-pass, buzzsaw),
// level curves vs. rpm/thrust/airspeed, ground roll, touchdown intensity and the listener model
// (distance attenuation, air absorption, sound-travel delay, doppler). No WebAudio here — Vitest
// covers all of it.

export const SPEED_OF_SOUND = 343; // m/s at ~20 °C
export const KT = 0.514444;

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
/** Hermite smoothstep from e0 to e1 (works with e0 > e1 for a falling edge). */
export function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

// --- engine profiles -------------------------------------------------------------------------

/** Lycoming IO-360 (C172S): 4 cylinders, 4-stroke → 2 firings per crank revolution; 2-blade prop. */
export const PISTON = Object.freeze({ maxRpm: 2700, cylinders: 4, propBlades: 2, idleRpm: 650 });

/**
 * Jet engine profiles. n1 is the flight model's engineRpm (fan speed fraction).
 *  - fanBlades × shaft frequency = fan blade-pass tone (the approach "whine")
 *  - buzzsaw: multiple pure tones at shaft-order harmonics once the fan tips go supersonic
 *  - n2: core spool whine (high, thin)
 */
export const JET_PROFILES = Object.freeze({
  // CFM56-7B: N1 100 % = 5175 rpm (86 Hz shaft), 24 wide-chord fan blades → BPF 2070 Hz.
  turbofan: Object.freeze({
    n1MaxRpm: 5175,
    fanBlades: 24,
    buzzsawOnset: 0.78,
    buzzsawFull: 0.92,
    n2ToneHz: 6200, // core whine at 100 % N2
    engines: 2,
    beatHz: 0.6, // the two engines never run at exactly the same N1 → slow beating of the fan tones
    afterburner: false,
  }),
  // F404-GE-402: small 3-stage fan, high shaft speed; harsher, hissier, with afterburner.
  fighter: Object.freeze({
    n1MaxRpm: 13270,
    fanBlades: 11, // effective tonal order of the first stage that dominates the howl
    buzzsawOnset: 0.86,
    buzzsawFull: 0.97,
    n2ToneHz: 7400,
    engines: 2,
    beatHz: 1.1,
    afterburner: true,
  }),
});

/** Piston firing frequency (Hz): rpm/60 revolutions × cylinders/2 firings per revolution. */
export function pistonFiringHz(rpmFrac, p = PISTON) {
  return ((Math.max(0, rpmFrac) * p.maxRpm) / 60) * (p.cylinders / 2);
}

/** Propeller blade-pass frequency (Hz). */
export function propBladePassHz(rpmFrac, p = PISTON) {
  return ((Math.max(0, rpmFrac) * p.maxRpm) / 60) * p.propBlades;
}

/** Fan shaft (1st order) frequency in Hz for a jet profile. */
export function fanShaftHz(n1, profile) {
  return (Math.max(0, n1) * profile.n1MaxRpm) / 60;
}

/** Fan blade-pass frequency in Hz. */
export function fanBladePassHz(n1, profile) {
  return fanShaftHz(n1, profile) * profile.fanBlades;
}

/** 0..1 buzzsaw (multiple-pure-tone) amount: fan tips supersonic above ~80 % N1. */
export function buzzsawAmount(n1, profile) {
  return smoothstep(profile.buzzsawOnset, profile.buzzsawFull, n1);
}

/**
 * Piston engine levels. rpm = fraction of 2700, power = throttle/manifold-pressure proxy 0..1.
 * Returns linear gains (pre-mix) and the brightness cutoff, written into `out` (no allocation in
 * the per-frame path; tests can omit it).
 */
export function pistonLevels(rpm, power, out = {}) {
  const running = smoothstep(0.06, 0.2, rpm); // below ~160 rpm the engine is stopped
  const p = clamp(power);
  const r = clamp(rpm, 0, 1.15);
  out.running = running;
  out.body = running * (0.22 + 0.45 * r + 0.4 * Math.pow(p, 0.8));
  out.rasp = running * (0.08 + 0.5 * Math.pow(p, 1.1) * (0.4 + 0.6 * r));
  out.prop = running * (0.05 + 0.55 * Math.pow(r, 2.6));
  out.chop = running * (0.06 + 0.32 * Math.pow(r, 1.8));
  out.mech = running * (0.04 + 0.07 * r);
  out.toneCutoff = 520 + 2900 * Math.pow(r, 1.5) + 900 * p;
  out.propCutoff = 260 + 4200 * Math.pow(r, 3);
  out.drive = 1.1 + 1.6 * p; // waveshaper drive: more grit under load
  out.idleMix = smoothstep(0.58, 0.36, r); // crossfade lumpy-idle cycle buffer ↔ power buffer
  return out;
}

/**
 * Jet engine levels from N1 (0..1), normalised thrust (0..~1.7) and afterburner (0..1).
 * fan/buzz/whine are tonal, roar/hiss broadband, ab* only for fighter profiles. Written into `out`.
 */
export function jetLevels(n1, thrustNorm, ab, profile, out = {}) {
  const running = smoothstep(0.04, 0.16, n1);
  const r = clamp(n1, 0, 1.1);
  const t = clamp(thrustNorm, 0, 1.6);
  const power = clamp(Math.max(t, Math.pow(r, 3)), 0, 1.6);
  const abA = profile.afterburner ? clamp(ab) : 0;
  out.running = running;
  out.fan = running * (0.08 + 0.32 * smoothstep(0.15, 0.75, r)) * (profile.afterburner ? 0.55 : 1);
  // MPT lines comparable to the blade-pass tone in the forward arc (CFM56 take-off spectra)
  out.buzz = running * buzzsawAmount(r, profile) * (profile.afterburner ? 1.2 : 2.2);
  out.whine = running * (0.07 + 0.06 * smoothstep(0.2, 0.7, r));
  out.roar = running * (0.05 + 0.75 * Math.pow(power, 1.6));
  out.roarCutoff = 260 + 2600 * Math.pow(Math.min(power, 1.2), 1.2) + 1200 * abA;
  out.hiss = running * (0.02 + 0.2 * Math.pow(r, 2.2)) * (profile.afterburner ? 1.6 : 1);
  out.rumbleDepth = 0.15 + 0.25 * power;
  out.abRumble = abA * (0.6 + 0.4 * abA);
  out.abCrackle = abA;
  return out;
}

// --- airframe / environment -------------------------------------------------------------------

/** Wind/airflow noise level for a true airspeed (m/s); grows ~ with dynamic pressure, then flattens. */
export function windLevel(airspeed) {
  const v = Math.max(0, airspeed);
  return clamp(Math.pow(v / 110, 1.8), 0, 1.4) * smoothstep(3, 18, v);
}

/** Centre frequency (Hz) of the airflow noise band. */
export function windCenterHz(airspeed) {
  return 300 + 9 * clamp(airspeed, 0, 350);
}

/**
 * Buffet amount 0..1 from angle of attack relative to the buffet onset, plus the warning flags.
 * qStall = dynamic pressure relative to the one at the aircraft's stall speed ((IAS/Vs)²): full
 * buffet at (and above) the stall speed, fading out towards 0 kt.
 */
export function buffetAmount(aoa, onsetDeg, stallWarning, stall, qStall) {
  let b = smoothstep(onsetDeg - 2, onsetDeg + 5, Math.abs(aoa));
  if (stallWarning) b = Math.max(b, 0.3);
  if (stall) b = Math.max(b, 0.9);
  return b * clamp(qStall * 1.2, 0, 1);
}

const GROUND_PROFILES = {
  runway: { hum: 1, rough: 0.12, water: 0, joint: 15.24 },
  taxiway: { hum: 0.9, rough: 0.14, water: 0, joint: 12 },
  apron: { hum: 0.85, rough: 0.16, water: 0, joint: 6 },
  ground: { hum: 0.35, rough: 1, water: 0, joint: 0 },
  grass: { hum: 0.3, rough: 1, water: 0, joint: 0 },
  dirt: { hum: 0.3, rough: 1, water: 0, joint: 0 },
  water: { hum: 0, rough: 0.25, water: 1, joint: 0 },
};

/**
 * Rolling noise by ground type: tyre hum (paved), rough rumble (grass/dirt), water spray.
 * joint = spacing (m) of expansion joints / centreline lights that produce rhythmic thumps (0 = none),
 * bumpy = unpaved (random bumps). Written into `out`.
 */
export function rollingLevels(groundSpeed, groundType, out = {}) {
  const g = GROUND_PROFILES[groundType] ?? GROUND_PROFILES.ground;
  const v = Math.max(0, groundSpeed);
  const s = smoothstep(0.3, 4, v) * clamp(Math.pow(v / 45, 0.9), 0, 1.3);
  out.hum = s * g.hum;
  out.humHz = 90 + 4.2 * Math.min(v, 90);
  // unpaved: the surface itself is rough, so the rumble is strong already at taxi speeds
  const sr = g.rough >= 0.5 ? smoothstep(0.3, 4, v) * clamp(Math.pow(v / 45, 0.6), 0, 1.3) : s;
  out.rough = sr * g.rough * (0.6 + 0.4 * clamp(v / 30));
  out.water = s * g.water;
  out.joint = g.joint;
  out.bumpy = g.rough >= 0.5;
  return out;
}

/**
 * Touchdown intensities from sink rate (m/s, positive down) and ground speed (m/s).
 * chirp = tyre spin-up squeal (needs forward speed), thump = gear/structure, rattle = hard landing.
 */
export function touchdownIntensity(sink, groundSpeed) {
  const s = Math.max(0, sink);
  const speedF = smoothstep(5, 35, groundSpeed);
  return {
    chirp: speedF * clamp(0.45 + 0.55 * smoothstep(0.1, 2.6, s)),
    thump: clamp(0.12 + 0.88 * smoothstep(0.2, 3.2, s)),
    rattle: smoothstep(2.2, 4.5, s),
  };
}

// --- listener model ---------------------------------------------------------------------------

/**
 * Distance attenuation relative to a reference distance (gain 1 at d ≤ dRef).
 * rolloff < 1 keeps loud aircraft audible further away than pure 1/r (game-friendly).
 */
export function distanceGain(d, dRef, rolloff = 0.9) {
  return d <= dRef ? 1 : Math.pow(dRef / d, rolloff);
}

/** Air-absorption low-pass cutoff (Hz) for a source at distance d (m). */
export function airAbsorptionHz(d) {
  return clamp(20000 * Math.exp(-Math.max(0, d) / 1400), 900, 20000);
}

/**
 * Sound travel delay (s) with a soft cap: physical d/c up close (so the variable delay line
 * produces a real doppler shift), smoothly saturating at `cap` seconds far away.
 */
export function travelDelay(d, cap = 4) {
  const t = Math.max(0, d) / SPEED_OF_SOUND;
  return cap * Math.tanh(t / cap);
}

/** Doppler frequency factor for a source whose distance grows at `radialVelocity` m/s. */
export function dopplerFactor(radialVelocity, c = SPEED_OF_SOUND) {
  const v = clamp(radialVelocity, -0.8 * c, 0.8 * c);
  return c / (c + v);
}

/**
 * Doppler factor with both ends moving: f'/f = (c + listener speed towards the source) /
 * (c + source speed away from the listener) — both components along the listener→source line.
 */
export function dopplerMoving(sourceAway, listenerToward, c = SPEED_OF_SOUND) {
  const s = clamp(sourceAway, -0.8 * c, 0.8 * c);
  const l = clamp(listenerToward, -0.8 * c, 0.8 * c);
  return (c + l) / (c + s);
}

/**
 * World velocity (m/s) of an ambient AI aircraft from the motion it publishes (speed along its
 * flight path, heading in degrees true, vertical speed): exact, and independent of the camera, of
 * the voice slot it got and of the pooled list entry it lives in. Writes `out`; false when the
 * entry carries no usable speed/heading.
 */
export function trafficVelocity(a, out) {
  const spd = a?.speed;
  const hdg = a?.heading;
  if (!Number.isFinite(spd) || !Number.isFinite(hdg)) return false;
  const vs = Number.isFinite(a.vs) ? a.vs : 0;
  const h = Math.sqrt(Math.max(0, spd * spd - vs * vs)); // speed is along the (climbing) path
  const r = (hdg * Math.PI) / 180;
  out.x = Math.sin(r) * h;
  out.y = vs;
  out.z = -Math.cos(r) * h;
  return true;
}

/**
 * Mix of the player aircraft by type, cockpit (interior) vs. external views. engine/wind/ground are
 * gains, lp = interior hull muffling low-pass (Hz), tone = interior weight of the engine tones.
 */
export const INTERIOR_MIX = Object.freeze({
  // C172: the engine dominates the cabin; 737: airflow over the windshield dominates, engines far
  // behind; Hornet: loud engines right behind the seat
  // tone = weight of the engines' tonal parts (fan/prop/buzzsaw) inside, relative to their roar
  piston: Object.freeze({ engine: 0.95, wind: 0.42, ground: 0.8, lp: 1500, tone: 1 }),
  turbofan: Object.freeze({ engine: 0.3, wind: 1.4, ground: 0.6, lp: 1500, tone: 0.4 }),
  fighter: Object.freeze({ engine: 0.45, wind: 1.0, ground: 0.6, lp: 1600, tone: 0.7 }),
});

/** Reference distance (m) for the player aircraft's attenuation, scaled by its size. */
export function referenceDistance(lengthM) {
  return clamp((lengthM || 10) * 1.6, 12, 70);
}

/** Equal-power crossfade gains for t ∈ [0, 1] → [a, b]. */
export function equalPower(t) {
  const x = clamp(t);
  return [Math.cos((x * Math.PI) / 2), Math.sin((x * Math.PI) / 2)];
}
