// Audio system: fully synthesized WebAudio soundscape (no audio files).
//   piston engine + prop (c172), twin turbofan (b737), fighter jet + afterburner (fa18), wind,
//   ground roll, stall horn / stick shaker, overspeed clacker, gear & flap motors, tyre chirp,
//   gear clunk, crash boom, and GPWS-style voice callouts via speechSynthesis (jets, toggleable).
// Resumes the AudioContext on the first user gesture, mutes while paused, follows settings.volume,
// muffles in the cockpit view and applies distance attenuation + doppler for external cameras.
import {
  createNoiseBuffers, PistonVoice, JetVoice, WindVoice, RollVoice, ScrapeVoice, StallVoice, ClackerVoice, MotorVoice,
  playChirp, playThump, playClunk, playBoom,
} from './synth.js';
import { createCalloutTracker, CALLOUT_WORDS, pickAuralWarning, createSpeech } from './callouts.js';
import { createWarningMonitor } from '../ui/warnings.js';
import { prefs } from '../ui/prefs.js';

const FT = 0.3048;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export async function init(ctx) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return { update() {} };

  // The AudioContext (and the whole graph) is created on the first user gesture: creating it
  // earlier only yields a suspended context and autoplay warnings.
  //   voices → ext → cabin (lowpass) → dist (attenuation) → master → compressor → out
  //   cockpit-only sounds (warnings, motors) → inside → master;  one-shots → fx → master
  let ac = null;
  let master, dist, cabin, ext, inside, fx, buffers, wind, roll, scrape;

  function start() {
    if (ac) return true;
    try {
      ac = new AC({ latencyHint: 'interactive' });
    } catch (err) {
      console.warn('[audio] AudioContext unavailable', err);
      return false;
    }
    master = ac.createGain();
    master.gain.value = 0;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    master.connect(comp).connect(ac.destination);
    dist = ac.createGain();
    cabin = ac.createBiquadFilter();
    cabin.type = 'lowpass';
    cabin.frequency.value = 18000;
    cabin.Q.value = 0.5;
    ext = ac.createGain();
    ext.connect(cabin).connect(dist).connect(master);
    inside = ac.createGain();
    inside.connect(master);
    fx = ac.createGain();
    fx.connect(master);
    buffers = createNoiseBuffers(ac);
    wind = new WindVoice(ac, ext, buffers);
    roll = new RollVoice(ac, ext, buffers);
    scrape = new ScrapeVoice(ac, ext, buffers);
    buildAircraft();
    api.context = ac;
    api.master = master;
    return true;
  }

  let engine = null;
  let stallV = null;
  let clacker = null;
  let gearMotor = null;
  let flapMotor = null;
  let kind = 'piston';

  function buildAircraft() {
    if (!ac) return;
    for (const v of [engine, stallV, clacker, gearMotor, flapMotor]) v?.dispose();
    const a = ctx.aircraft;
    const cfg = a?.config ?? {};
    const id = a?.id ?? cfg.id;
    const isJet = (cfg.engine ?? (id === 'c172' ? 'piston' : 'jet')) === 'jet';
    const fighter = isJet && (cfg.afterburner === true || id === 'fa18');
    kind = !isJet ? 'piston' : fighter ? 'fighter' : 'airliner';
    engine = isJet ? new JetVoice(ac, ext, buffers, { fighter }) : new PistonVoice(ac, ext, buffers, { maxRpm: cfg.powerplant?.maxRpm ?? cfg.maxRpm ?? 2700 });
    stallV = new StallVoice(ac, inside, buffers, { kind: isJet ? 'shaker' : 'horn' });
    clacker = isJet ? new ClackerVoice(ac, inside) : null;
    gearMotor = cfg.retractableGear === false || id === 'c172' ? null : new MotorVoice(ac, inside, buffers, { hz: 140, type: 'sawtooth', cutoff: 700, level: 0.06 });
    flapMotor = isJet
      ? new MotorVoice(ac, inside, buffers, { hz: 110, type: 'triangle', cutoff: 600, level: 0.04 })
      : new MotorVoice(ac, inside, buffers, { hz: 230, type: 'sawtooth', cutoff: 1300, level: 0.035 });
    callouts.reset();
    prevGear = a?.state?.gearPosition ?? 1;
    prevFlaps = a?.state?.flaps ?? 0;
  }

  // ---------------------------------------------------------------- state
  const monitor = createWarningMonitor(ctx);
  const callouts = createCalloutTracker();
  const speech = createSpeech();
  let prevGear = 1;
  let prevFlaps = 0;
  let prevGearMoving = false;
  let gearMoving = 0;
  let flapMoving = 0;
  let lastWarnSpoken = { id: null, t: -1e9 };
  let prevCam = null;
  let camVel = 0;
  let doppler = 1;
  let crashed = false;
  let quietUntil = 0;

  // ---------------------------------------------------------------- gesture unlock
  const unlock = () => {
    if (!start()) return;
    if (ac.state !== 'running') ac.resume().catch(() => {});
  };
  for (const ev of ['pointerdown', 'keydown', 'touchend', 'mousedown']) window.addEventListener(ev, unlock, { capture: true, passive: true });

  // ---------------------------------------------------------------- events
  const bus = ctx.bus;
  bus.on('aircraft:changed', () => {
    buildAircraft();
    crashed = false;
    quietUntil = performance.now() + 1200;
  });
  bus.on('sim:reset', () => {
    crashed = false;
    callouts.reset();
    speech.cancel();
    quietUntil = performance.now() + 1200;
  });
  bus.on('aircraft:touchdown', ({ verticalSpeed = 0, groundSpeed = 0 } = {}) => {
    if (!ac || performance.now() < quietUntil || ctx.paused) return;
    const sink = Math.abs(verticalSpeed);
    const intensity = clamp(sink / 3 + groundSpeed / 90, 0.15, 1);
    playChirp(ac, fx, buffers, intensity);
    if (sink > 2) playThump(ac, fx, { freq: 65, level: clamp(sink / 5, 0.2, 0.9), decay: 0.3 });
  });
  bus.on('aircraft:crash', () => {
    if (crashed) return;
    crashed = true;
    speech.cancel();
    if (ac) playBoom(ac, fx, buffers);
  });
  bus.on('sim:pause', () => speech.cancel());

  // ---------------------------------------------------------------- update
  let paramAcc = 0;
  const api = {
    /** exposed for debugging / tests (null until the first user gesture) */
    context: null,
    master: null,
    update(dt) {
      if (!ac) return;
      const now = ac.currentTime;
      const a = ctx.aircraft;
      const s = a?.state;
      const paused = ctx.paused;
      const vol = clamp(ctx.settings.volume ?? 0.7, 0, 1);
      master.gain.setTargetAtTime(paused || !s ? 0 : vol * 0.9, now, paused ? 0.05 : 0.25);
      if (paused || !s || ac.state !== 'running') return;

      paramAcc += dt;
      if (paramAcc < 1 / 45) return; // param updates at ~45 Hz are plenty
      const step = paramAcc;
      paramAcc = 0;

      // camera: cockpit muffling, distance attenuation, doppler
      const cam = ctx.camera?.position;
      const p = s.position;
      const cockpit = ctx.cameraMode === 'cockpit';
      let att = 1;
      if (cam && p) {
        const dx = p.x - cam.x;
        const dy = p.y - cam.y;
        const dz = p.z - cam.z;
        const d = Math.hypot(dx, dy, dz);
        att = cockpit ? 1 : clamp(1 / (1 + Math.max(0, d - 40) / 160), 0.02, 1);
        // radial velocity of the aircraft relative to the camera (+ = receding)
        if (!cockpit && d > 1 && s.velocity) {
          const camV = prevCam ? { x: (cam.x - prevCam.x) / step, y: (cam.y - prevCam.y) / step, z: (cam.z - prevCam.z) / step } : { x: 0, y: 0, z: 0 };
          const vr = ((s.velocity.x - camV.x) * dx + (s.velocity.y - camV.y) * dy + (s.velocity.z - camV.z) * dz) / d;
          camVel += (clamp(vr, -250, 250) - camVel) * Math.min(1, step * 4);
        } else camVel *= 0.8;
        prevCam = { x: cam.x, y: cam.y, z: cam.z };
      }
      doppler = clamp(343 / (343 + camVel), 0.6, 1.6);
      const cabinHz = cockpit ? (kind === 'piston' ? 1700 : 900) : 18000;
      cabin.frequency.setTargetAtTime(cabinHz, now, 0.08);
      ext.gain.setTargetAtTime(cockpit ? (kind === 'piston' ? 0.9 : 0.55) : 1, now, 0.08);
      dist.gain.setTargetAtTime(att, now, 0.1);

      const rpm = s.engineRpm ?? s.throttle ?? 0;
      const thr = s.throttle ?? 0;
      const ab = typeof s.afterburner === 'number' ? s.afterburner : s.afterburner ? 1 : kind === 'fighter' && thr > 0.95 ? 1 : 0;
      const engineLevel = crashed ? 0 : 1;
      // thrust fraction of the maximum (afterburner) thrust, when the flight model provides it
      const pp = a.config?.powerplant;
      const maxT = (pp?.abThrust ?? pp?.thrust ?? 0) * (a.config?.engineCount ?? 1);
      const thrustFrac = typeof s.thrust === 'number' && maxT > 0 ? s.thrust / maxT : null;
      engine?.set({ rpm, throttle: thr, thrustFrac, ab, doppler, level: engineLevel, cockpit }, now);
      scrape?.set({ on: !!s.scraping && !crashed, speed: s.groundSpeed ?? 0 }, now);
      wind.set({ airspeed: s.ias ?? s.airspeed ?? 0, sideslip: s.sideslip ?? 0, dt: step }, now);
      roll.set({ onGround: !!s.onGround && !crashed, groundSpeed: s.groundSpeed ?? 0 }, now);

      // warnings
      const w = monitor.update(step);
      stallV?.set({ on: w.stall && !crashed }, now);
      clacker?.set({ on: w.overspeed && !crashed }, now);

      // gear / flap motors + gear lock clunk
      const gp = s.gearPosition ?? (s.gearDown ? 1 : 0);
      const gMove = Math.abs(gp - prevGear) > 1e-4;
      gearMoving = gMove ? 0.15 : Math.max(0, gearMoving - step);
      if (gearMotor && !gMove && prevGearMoving && (gp >= 0.999 || gp <= 0.001) && performance.now() > quietUntil) playClunk(ac, inside, buffers, 0.3);
      prevGearMoving = gMove;
      gearMotor?.set({ on: gearMoving > 0 }, now);
      prevGear = gp;
      const fl = s.flaps ?? 0;
      flapMoving = Math.abs(fl - prevFlaps) > 1e-4 ? 0.15 : Math.max(0, flapMoving - step);
      flapMotor?.set({ on: flapMoving > 0 && performance.now() > quietUntil }, now);
      prevFlaps = fl;

      // GPWS voice (jets only, toggleable)
      const voiceOn = prefs.get('callouts') !== false && kind !== 'piston' && speech.available && !crashed;
      const aglFt = (s.altitudeAGL ?? 1e5) / FT;
      const descending = (s.verticalSpeed ?? 0) < -0.5 && !s.onGround;
      const co = callouts.update(aglFt, voiceOn && descending && performance.now() > quietUntil);
      const t = performance.now() / 1000;
      const aural = voiceOn ? pickAuralWarning(w.list) : null;
      if (aural && (aural.id !== lastWarnSpoken.id || t - lastWarnSpoken.t > aural.every)) {
        speech.speak(aural.text, { volume: vol, rate: 1.05, interrupt: aural.priority === 0 });
        lastWarnSpoken = { id: aural.id, t };
      } else if (co !== null) {
        speech.speak(CALLOUT_WORDS[co], { volume: vol, rate: co <= 50 ? 1.35 : 1.1, interrupt: co <= 50 });
      }
    },
  };
  return api;
}
