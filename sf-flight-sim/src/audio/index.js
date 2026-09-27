// Audio system (#10 in main.js). Fully synthesized WebAudio — no sound files.
//
//   AudioEngine (engine.js)   the WebAudio graph: engine voices, airframe, mechanics, warnings,
//                              radio FX, AI traffic, ambience, mixer + limiter
//   mapping.js                 flight state + camera → synthesis parameters (pure, unit-tested)
//   voice/*                    GPWS callouts, ATC director, speechSynthesis queue (pure logic +
//                              a feature-detected speech wrapper)
//
// The AudioContext is created (or resumed) on the first user gesture. Until then update() is a
// no-op. Pause / hidden tab → smooth mute (then the context is suspended to save CPU).
// ctx.audio exposes a small handle for the UI, missions and sandboxes (see `api` below).
import { AudioEngine } from './engine.js';
import { profileFor } from './profiles.js';
import {
  createFrame,
  createFrameState,
  readState,
  computeView,
  computeFrame,
  touchdownIntensity,
  airAbsorptionHz,
  dopplerFactor,
} from './mapping.js';
import { createCallouts, calloutInput } from './voice/callouts.js';
import { createAtcDirector } from './voice/atc.js';
import { SpeechQueue } from './voice/speech.js';
import { probeTerrain } from './voice/lookahead.js';
import { getRunwayFrames } from './voice/runways.js';
import { clamp, finite } from './dsp.js';
import { prewarmTasks, PREFERRED_RATE } from './buffers.js';
import { UI_SOUNDS } from './voices/ui.js';
import { prewarmWaveTasks } from './waves.js';

const FPM = 0.00508;
const ZERO = Object.freeze({ x: 0, y: 0, z: 0 });
const SILENT_TRAFFIC = Object.freeze({ level: 0, cutoffHz: 2000, toneHz: 1000, toneLevel: 0, pan: 0, prop: 0 });

/** System entry (main.js contract). Resolves immediately; heavy work waits for idle time / a click. */
export async function init(ctx) {
  const audio = createAudioSystem(ctx);
  ctx.audio = audio.api;
  prewarm();
  return { update: (dt, c) => audio.update(dt, c) };
}

/**
 * Pre-computes the context-independent data (noise buffers at 48 kHz, waveform coefficients) in
 * small idle-time jobs, so the first click only has to build the graph (~10–20 ms).
 */
function prewarm() {
  const jobs = [...prewarmWaveTasks(), ...prewarmTasks(PREFERRED_RATE)];
  const idle = globalThis.requestIdleCallback ?? ((fn) => setTimeout(() => fn({ timeRemaining: () => 8 }), 30));
  const step = (deadline) => {
    do {
      const job = jobs.shift();
      if (!job) return;
      try {
        job();
      } catch (err) {
        console.warn('[audio] prewarm failed', err);
      }
    } while (jobs.length && deadline?.timeRemaining?.() > 6);
    if (jobs.length) idle(step, { timeout: 2000 });
  };
  idle(step, { timeout: 2000 });
}

/**
 * @param {object} ctx engine context
 * @param {{gestureTarget?: EventTarget, keepAlive?: boolean}} [opts]
 *   keepAlive: never suspend the AudioContext while muted (sandbox auditions)
 */
export function createAudioSystem(ctx, { gestureTarget = globalThis.window, keepAlive = false } = {}) {
  const { bus, settings } = ctx;
  let ac = null;
  let engine = null;
  let profile = profileFor(ctx.aircraft);
  let aircraftRef = ctx.aircraft ?? null;
  let fs = createFrameState();
  const frame = createFrame();
  const input = readState({}, profile, fs, 0, {});
  const view = { mode: 'near', distance: 20, pan: 0, dir: 0, doppler: 1 };
  const camPose = { x: 0, y: 0, z: 0, rx: 1, ry: 0, rz: 0 };
  const srcPose = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: -1 };
  let snapNext = true;
  let cameraMode = ctx.cameraMode ?? 'chase';
  let lastMode = null;
  let paused = !!ctx.paused;
  let hidden = typeof document !== 'undefined' && !!document.hidden;
  let replayActive = false;
  let replayState = null;
  const replayPrev = { valid: false, onGround: false, crashed: false, vs: 0, x: 0, y: 0, z: 0 };
  let suspendTimer = 0;
  let uiUntil = 0; // context time until which a UI sound is playing (keeps a paused context awake)

  const speech = new SpeechQueue({
    onStart: (it) => it.radio && engine?.radioOpen(0.8),
    onEnd: (it) => it.radio && engine?.radioClose(0.8),
  });
  let callouts = createCallouts(profile.gpws);
  const atc = createAtcDirector();
  const probe = { tti: Infinity, kind: null, type: null };
  const calloutIn = {};
  let calloutsArmed = false; // armed from the first real state after a spawn (see updateVoice)
  let probeTimer = 0;
  let voiceTimer = 0;
  let voiceClock = 0;
  let trafficTimer = 0;
  const slots = Array.from({ length: 3 }, () => ({ obj: null, level: 0 }));
  const trafficPrev = new WeakMap();

  // --- lifecycle -------------------------------------------------------------------------------

  function unlock() {
    if (!ac) {
      const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AC) return false;
      try {
        // 48 kHz on purpose: matches the pre-computed noise data (the browser resamples to the
        // device rate at the output if it differs).
        try {
          ac = new AC({ latencyHint: 'interactive', sampleRate: PREFERRED_RATE });
        } catch {
          ac = new AC({ latencyHint: 'interactive' });
        }
        engine = new AudioEngine(ac);
      } catch (err) {
        console.warn('[audio] WebAudio unavailable', err);
        ac = null;
        engine = null;
        return false;
      }
      engine.setProfile(profile);
      engine.mixer.setMaster(volume(), true, ac.currentTime, true);
      snapNext = true;
      speech.unlock();
      applyRunState();
    } else if (ac.state !== 'running' && !isMuted()) {
      ac.resume().catch(() => {});
    }
    return true;
  }

  const volume = () => clamp(finite(settings?.volume, 0.7), 0, 1);

  /** Silent while paused (menus) or hidden — but the instant replay pauses the sim and plays on. */
  const isMuted = () => (paused && !replayActive) || hidden;

  function applyRunState() {
    if (!engine) return;
    const muted = isMuted();
    engine.mixer.setMaster(volume(), muted, ac.currentTime);
    speech.volume = volume();
    clearTimeout(suspendTimer);
    if (muted) {
      speech.cancel();
      engine.radioClose();
      scheduleSuspend();
    } else if (ac.state !== 'running') {
      ac.resume().catch(() => {});
    }
  }

  /** While muted, suspend the context (saves CPU) — but not before a playing UI sound ends. */
  function scheduleSuspend() {
    clearTimeout(suspendTimer);
    if (keepAlive || !ac) return;
    const wait = Math.max(0.5, uiUntil - ac.currentTime + 0.2);
    suspendTimer = setTimeout(() => {
      if (!isMuted() || ac.state !== 'running') return;
      if (ac.currentTime < uiUntil) scheduleSuspend();
      else ac.suspend().catch(() => {});
    }, wait * 1000);
  }

  /** UI / mission sound: plays in any view and even while paused (a result screen may pause). */
  function playUi(name, opts) {
    if (hidden) return;
    if (ac.state !== 'running') ac.resume().catch(() => {});
    const end = engine.ui(name, opts ?? {});
    uiUntil = Math.max(uiUntil, Number.isFinite(end) ? end : 0);
    if (isMuted()) scheduleSuspend();
  }

  function onAircraftChanged(a) {
    aircraftRef = a ?? null;
    profile = profileFor(a);
    fs = createFrameState();
    lastMode = null;
    snapNext = true;
    callouts = createCallouts(profile.gpws);
    calloutsArmed = false;
    atc.reset();
    speech.cancel();
    probe.tti = Infinity;
    if (engine) {
      engine.radioClose();
      engine.setProfile(profile);
    }
  }

  // --- events ----------------------------------------------------------------------------------

  const offs = [];
  const on = (type, fn) => offs.push(bus.on(type, fn));
  on('aircraft:changed', (a) => onAircraftChanged(a ?? ctx.aircraft));
  on('aircraft:touchdown', (e) => {
    if (!engine || paused) return;
    const gt = ctx.aircraft?.state?.groundType;
    engine.event('touchdown', {
      intensity: touchdownIntensity(e?.verticalSpeed, e?.groundSpeed),
      grass: gt === 'ground' || gt === 'grass',
      doppler: view.doppler ?? 1,
    });
  });
  on('aircraft:gear', (e) => {
    if (!profile.retractableGear) return;
    fs.gearRun = Math.max(fs.gearRun, 1.0);
    if (e?.down && engine && !paused) engine.event('gearRelease');
  });
  on('aircraft:flaps', () => {
    fs.flapRun = Math.max(fs.flapRun, 0.8);
  });
  on('aircraft:crash', (e) => {
    speech.cancel();
    atc.silence();
    if (!engine) return;
    engine.radioClose();
    const st = e?.state ?? ctx.aircraft?.state;
    const water = /water|ditch|bay|sea|ocean|pacific/i.test(String(e?.reason ?? '')) || st?.groundType === 'water';
    engine.event('crash', { water });
  });
  on('sim:pause', () => {
    paused = true;
    applyRunState();
  });
  on('sim:resume', () => {
    paused = false;
    applyRunState();
  });
  on('settings:changed', ({ key, value } = {}) => {
    if (key === 'volume') applyRunState();
    if (key === 'callouts') {
      speech.enabled = value !== false;
      if (value === false) {
        speech.cancel();
        engine?.radioClose();
      }
    }
  });
  on('camera:mode', (e) => {
    if (e?.mode) cameraMode = e.mode;
    fs.modeChanged = true;
  });
  on('replay:state', (e) => {
    replayActive = !!e?.active;
    replayState = replayActive ? (e?.state ?? null) : null;
    replayPrev.valid = false;
    speech.cancel();
    engine?.radioClose();
    fs.modeChanged = true;
    snapNext = true; // dip + jump to the replayed (or live) state — no glide between the two
    applyRunState();
  });

  const gestureOpts = { capture: true, passive: true };
  const onGesture = () => unlock();
  const onVisibility = () => {
    hidden = !!document.hidden;
    applyRunState();
  };
  if (gestureTarget?.addEventListener) {
    for (const ev of ['pointerdown', 'keydown', 'touchstart', 'mousedown']) gestureTarget.addEventListener(ev, onGesture, gestureOpts);
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);

  // --- per frame -------------------------------------------------------------------------------

  function readCamera(cam, out) {
    if (!cam) {
      out.x = srcPose.x;
      out.y = srcPose.y;
      out.z = srcPose.z + 20;
      out.rx = 1;
      out.ry = 0;
      out.rz = 0;
      return;
    }
    cam.updateWorldMatrix?.(true, false);
    const e = cam.matrixWorld?.elements;
    if (e) {
      out.x = e[12];
      out.y = e[13];
      out.z = e[14];
      const l = Math.hypot(e[0], e[1], e[2]) || 1;
      out.rx = e[0] / l;
      out.ry = e[1] / l;
      out.rz = e[2] / l;
    } else {
      out.x = cam.position?.x ?? 0;
      out.y = cam.position?.y ?? 0;
      out.z = cam.position?.z ?? 0;
      out.rx = 1;
      out.ry = 0;
      out.rz = 0;
    }
  }

  function readSource(st, out) {
    const p = st.position ?? ZERO;
    const v = st.velocity ?? ZERO;
    out.x = finite(p.x);
    out.y = finite(p.y);
    out.z = finite(p.z);
    out.vx = finite(v.x);
    out.vy = finite(v.y);
    out.vz = finite(v.z);
    const q = st.quaternion;
    if (q && Number.isFinite(q.w)) {
      out.fx = -2 * (q.x * q.z + q.w * q.y);
      out.fy = -2 * (q.y * q.z - q.w * q.x);
      out.fz = -(1 - 2 * (q.x * q.x + q.y * q.y));
    } else {
      const h = (finite(st.heading) * Math.PI) / 180;
      out.fx = Math.sin(h);
      out.fy = 0;
      out.fz = -Math.cos(h);
    }
  }

  /** State to listen to: during the instant replay, the frame the aircraft system displays. */
  function sourceState(c, a) {
    if (!replayActive) return a.state;
    return replayState ?? c.aircraftVisual?.state ?? a.state;
  }

  /**
   * Replay one-shots: the flight model's bus events do not fire during playback, so touchdowns
   * and crashes are derived from the replayed state. A jump in position (the replay looping) is
   * a cut: no event, just a snap.
   */
  function replayEvents(st) {
    const p = st.position ?? ZERO;
    const r = replayPrev;
    const jump = r.valid && Math.hypot(p.x - r.x, p.y - r.y, p.z - r.z) > 60;
    if (jump) snapNext = true;
    else if (r.valid) {
      if (st.onGround && !r.onGround && !st.crashed) {
        const gt = st.groundType;
        engine.event('touchdown', { intensity: touchdownIntensity(r.vs, st.groundSpeed), grass: gt === 'ground' || gt === 'grass', doppler: view.doppler ?? 1 });
      }
      if (st.crashed && !r.crashed) engine.event('crash', { water: st.groundType === 'water' });
    }
    r.valid = true;
    r.onGround = !!st.onGround;
    r.crashed = !!st.crashed;
    r.vs = finite(st.verticalSpeed, 0);
    r.x = p.x;
    r.y = p.y;
    r.z = p.z;
  }

  function update(dt, c = ctx) {
    if (!engine) return;
    if (!!c.paused !== paused) {
      paused = !!c.paused;
      applyRunState();
    }
    if (isMuted()) return;
    const a = c.aircraft;
    if (!a?.state) return;
    if (a !== aircraftRef) onAircraftChanged(a);
    const st = sourceState(c, a);
    // The replay runs while the sim is paused (dt = 0): use real frame time instead.
    if (replayActive) {
      dt = finite(c.time?.dt, dt);
      replayEvents(st);
    }
    // Replay without a replayed state available: we would hear the frozen live aircraft → duck.
    engine.duck = replayActive && st === a.state ? 0.3 : 1;

    readState(st, profile, fs, dt, input);
    readCamera(c.camera, camPose);
    readSource(st, srcPose);
    const mode = replayActive ? 'replay' : (c.cameraMode ?? cameraMode);
    if (mode !== lastMode) {
      fs.modeChanged = true;
      lastMode = mode;
    }
    computeView(camPose, srcPose, mode, fs, dt, view);
    computeFrame(input, profile, view, fs, dt, frame);
    frame.ambient.level = frame.mix.ambient * ambientWind();
    const t = ac.currentTime;
    if (snapNext) {
      engine.respawn(frame, t);
      snapNext = false;
    } else {
      engine.update(frame, t, false);
    }
    for (const ev of frame.events) engine.event(ev, { doppler: view.doppler });
    updateTraffic(dt, c, t);
    updateVoice(dt, c, st);
    speech.update();
  }

  function ambientWind() {
    const kt = finite(settings?.wind?.speedKt, 8);
    return 0.05 + 0.1 * Math.min(1, kt / 25);
  }

  // --- AI traffic ------------------------------------------------------------------------------

  function trafficList(c) {
    const amb = c.ambient;
    if (!amb || settings?.traffic === false) return null;
    let list = amb.aircraft ?? amb.traffic?.aircraft ?? amb.planes ?? null;
    if (typeof list === 'function') list = list.call(amb);
    return Array.isArray(list) ? list : null;
  }

  const posOf = (o) => {
    const p = o?.position ?? o?.pos ?? o?.object?.position ?? o;
    return p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z) ? p : null;
  };
  // 0 jet, 1 propeller, 2 helicopter (ctx.ambient types: airliner | heavy | regional | ga | heli)
  const kindOf = (o) => {
    const k = String(o?.kind ?? o?.type ?? o?.category ?? o?.model ?? '');
    return /heli/i.test(k) ? 2 : /prop|cessna|c172|piston|^ga$/i.test(k) ? 1 : 0;
  };
  const trafficVel = slots.map(() => ({ x: 0, y: 0, z: 0 }));
  /** World velocity of an AI aircraft: explicit vector, heading/speed/vs, or finite difference. */
  function velOf(o, p, dt, out) {
    const v = o.velocity ?? o.vel;
    if (v && Number.isFinite(v.x)) {
      out.x = v.x;
      out.y = v.y ?? 0;
      out.z = v.z;
    } else if (Number.isFinite(o.speed) && Number.isFinite(o.heading)) {
      const h = (o.heading * Math.PI) / 180;
      out.x = Math.sin(h) * o.speed;
      out.y = finite(o.vs, 0);
      out.z = -Math.cos(h) * o.speed;
    } else {
      const prev = trafficPrev.get(o);
      if (prev && dt > 0) {
        out.x = (p.x - prev.x) / dt;
        out.y = (p.y - prev.y) / dt;
        out.z = (p.z - prev.z) / dt;
      } else out.x = out.y = out.z = 0;
      if (prev) {
        prev.x = p.x;
        prev.y = p.y;
        prev.z = p.z;
      } else trafficPrev.set(o, { x: p.x, y: p.y, z: p.z });
    }
    return out;
  }

  function updateTraffic(dt, c, t) {
    trafficTimer -= dt;
    if (trafficTimer <= 0) {
      trafficTimer = 0.3;
      const list = trafficList(c);
      const cand = [];
      if (list) {
        for (const o of list) {
          const p = posOf(o);
          if (!p || o?.visible === false || o?.active === false) continue;
          const d = Math.hypot(p.x - camPose.x, p.y - camPose.y, p.z - camPose.z);
          if (d < 5000) cand.push([d, o]);
        }
        cand.sort((x, y) => x[0] - y[0]);
      }
      const chosen = cand.slice(0, slots.length).map((x) => x[1]);
      // keep existing assignments stable; fill freed slots
      for (const s of slots) if (s.obj && !chosen.includes(s.obj)) s.obj = null;
      for (const o of chosen) {
        if (slots.some((s) => s.obj === o)) continue;
        const free = slots.find((s) => !s.obj);
        if (free) free.obj = o;
      }
    }
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      const p = s.obj ? posOf(s.obj) : null;
      if (!p) {
        if (s.level > 0) {
          s.level = 0;
          engine.setTraffic(i, SILENT_TRAFFIC, t);
        }
        continue;
      }
      const v = velOf(s.obj, p, dt, trafficVel[i]);
      const dx = p.x - camPose.x;
      const dy = p.y - camPose.y;
      const dz = p.z - camPose.z;
      const d = Math.hypot(dx, dy, dz) || 1;
      const nx = dx / d;
      const ny = dy / d;
      const nz = dz / d;
      const dop = dopplerFactor(fs.cvx * nx + fs.cvy * ny + fs.cvz * nz, v.x * nx + v.y * ny + v.z * nz);
      const kind = kindOf(s.obj);
      const thrust = clamp(finite(s.obj.thrust, 0.5), 0, 1);
      // ≈ −6 dB per doubling beyond 300 m; jets scale with thrust (idle approach vs take-off)
      s.level = clamp(0.5 * Math.min(1, (300 / d) ** 1.1), 0, 0.5) * (d < 5000 ? 1 : 0) * (kind ? 0.6 : 0.45 + 0.75 * thrust);
      engine.setTraffic(
        i,
        {
          level: s.level,
          cutoffHz: airAbsorptionHz(d),
          toneHz: 1150 * dop,
          toneLevel: 0.05,
          pan: clamp(nx * camPose.rx + ny * camPose.ry + nz * camPose.rz, -1, 1) * 0.8,
          prop: kind ? 1 : 0,
          propHz: (kind === 2 ? 22 : 85) * dop,
        },
        t,
      );
    }
  }

  // --- voice: GPWS callouts + ATC ----------------------------------------------------------------

  function updateVoice(dt, c, st) {
    voiceTimer += dt;
    if (voiceTimer < 0.1) return;
    const vdt = voiceTimer;
    voiceTimer = 0;
    voiceClock += vdt;
    speech.enabled = settings?.callouts !== false;
    if (replayActive) return;

    // terrain look-ahead (5 Hz)
    probeTimer -= vdt;
    if (probeTimer <= 0) {
      probeTimer = 0.2;
      const landing = input.gearPosition > 0.95 && input.vs > -1200 * FPM;
      const clearance = finite(profileGearHeight(), 1.5) + 3;
      probeTerrain(c.world, st, { clearance, landing }, probe);
      if (input.onGround || input.agl < 15) probe.tti = Infinity;
    }
    calloutInput(input, probe, calloutIn);
    if (!calloutsArmed) {
      // arm only the thresholds below the height we actually start at (spawn on final at
      // 1300 ft → "one thousand" is armed; spawn on the runway → nothing until we climb)
      callouts.reset(calloutIn.ra);
      calloutsArmed = true;
    }
    const items = callouts.update(calloutIn, voiceClock);
    const role = profile.gpws === 'betty' ? 'betty' : 'gpws';
    for (const it of items) speech.say({ ...it, role });

    const pos = st.position ?? ZERO;
    const airborne = !input.onGround;
    const msgs = atc.update(vdt, {
      x: finite(pos.x),
      z: finite(pos.z),
      heading: input.heading,
      onGround: input.onGround,
      altitude: finite(st.altitudeMSL, finite(pos.y)),
      agl: input.agl,
      gs: input.groundSpeed,
      gearDown: profile.retractableGear ? input.gearPosition > 0.95 : true,
      traffic: settings?.traffic === false ? null : c.ambient?.aircraft,
      crashed: input.crashed,
      frames: getRunwayFrames(c),
      wind: settings?.wind ?? { speedKt: 0, fromDeg: 0 },
      quiet:
        speech.busy ||
        callouts.warningActive ||
        (airborne && input.agl < 300 && input.vs < -1) ||
        (airborne && input.agl < 150) ||
        (input.onGround && input.groundSpeed > 20),
    });
    for (const m of msgs) speech.say({ ...m, retry: m.priority >= 1 });
  }

  function profileGearHeight() {
    return aircraftRef?.config?.gearHeight;
  }

  // --- public handle -----------------------------------------------------------------------------

  const api = {
    /** The AudioContext (null until the first user gesture). */
    get context() {
      return ac;
    },
    /** True once audio is running. */
    get unlocked() {
      return !!ac && ac.state === 'running';
    },
    /** Create / resume the AudioContext (call from a user gesture). */
    unlock,
    /** Speak a radio line (missions, tutorials): role 'tower' | 'approach' | 'ground' | 'pilot' | 'gpws'. */
    say(text, { role = 'tower', priority = 1, radio = role !== 'gpws' && role !== 'betty' } = {}) {
      return speech.say({ text, role, priority, radio, maxDelay: 20, interrupt: priority >= 2, retry: true });
    },
    /**
     * Play a sound by name.
     * UI / missions (any view, even while paused, low level): 'ring' (opts.step optional —
     * consecutive rings climb a pentatonic scale), 'missionComplete', 'missionFail'.
     * Aircraft one-shots: 'touchdown' | 'gearDownLock' | 'gearUpLock' | 'gearRelease' | 'abLight' | 'crash'.
     */
    play(name, opts) {
      if (!engine) return;
      if (UI_SOUNDS.includes(name)) playUi(name, opts);
      else if (!paused) engine.event(name, opts);
    },
    /** Debug snapshot. */
    stats() {
      return {
        state: ac?.state ?? 'locked',
        sampleRate: ac?.sampleRate ?? 0,
        profile: profile.id,
        view: { ...view },
        speech: { supported: speech.supported, available: speech.available, voices: speech.voiceCount, busy: speech.busy },
        atcPhase: atc.phase,
        probe: { ...probe },
      };
    },
    /** Internals for sandboxes / tests. */
    get engine() {
      return engine;
    },
    get frame() {
      return frame;
    },
    speech,
    dispose() {
      for (const off of offs) off();
      if (gestureTarget?.removeEventListener) {
        for (const ev of ['pointerdown', 'keydown', 'touchstart', 'mousedown']) gestureTarget.removeEventListener(ev, onGesture, gestureOpts);
      }
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
      speech.cancel();
      clearTimeout(suspendTimer);
      engine?.dispose();
      ac?.close?.().catch?.(() => {});
      ac = null;
      engine = null;
    },
  };

  if (ctx.aircraft) atc.reset();
  return { api, update };
}
