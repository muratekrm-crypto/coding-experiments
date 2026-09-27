// Offline render harness (browser only): builds the real AudioEngine inside an
// OfflineAudioContext, drives it with the real mapping code from a scripted flight state and
// camera, and analyses the result. Used by render.test.js (headless Chromium via Playwright) and
// by the sandbox "self-test" button.
//
// spec = {
//   aircraft: 'c172' | 'b737' | 'fa18',
//   state: {...partial flight state},            // constant state, or
//   timeline: [{ at: s, state: {...} }, …],      // keyframes, linearly interpolated, updated at 60 Hz
//   view: { mode: 'cockpit'|'chase'|'tower'|'flyby', distance?, path? },   // camera
//   seconds, sampleRate, volume,
//   tap: { voice: 'engine'|'airframe'|'mech'|'warn', out: 'ext'|'int' } | null,  // raw voice output
//   events: [{ at, name, opts }],                // one-shots
//   traffic: [{ level, cutoffHz, toneHz, toneLevel, pan, prop, propHz }],  // AI traffic voices
//   muteAt: s,                                   // master mute (pause) at time s
//   viewAt: [{ at, mode }]                       // camera mode switches
// }
import { AudioEngine } from '../engine.js';
import { profileFor } from '../profiles.js';
import { createFrame, createFrameState, readState, computeView, computeFrame } from '../mapping.js';
import * as A from '../analysis.js';

const KT = 0.514444;

/** Full flight-state object with defaults (level flight at 100 m, engines at idle). */
export function makeState(over = {}) {
  const ias = over.ias ?? 0;
  return {
    position: { x: 0, y: 100, z: 0 },
    quaternion: { x: 0, y: 0, z: 0, w: 1 },
    velocity: { x: 0, y: 0, z: -ias },
    airspeed: ias,
    ias,
    mach: ias / 340,
    groundSpeed: ias,
    verticalSpeed: 0,
    altitudeAGL: 100,
    heading: 0,
    pitch: 0,
    roll: 0,
    aoa: 2,
    sideslip: 0,
    gForce: 1,
    throttle: 0,
    engineRpm: 0.25,
    thrust: 0,
    afterburner: 0,
    flaps: 0,
    gearDown: true,
    gearPosition: 1,
    speedbrake: 0,
    onGround: false,
    groundType: 'runway',
    scraping: false,
    stall: false,
    stallWarning: false,
    crashed: false,
    ...over,
  };
}

function lerpState(a, b, u) {
  const out = { ...a };
  for (const k of Object.keys(b)) {
    const va = a[k];
    const vb = b[k];
    out[k] = typeof va === 'number' && typeof vb === 'number' ? va + (vb - va) * u : u < 0.5 ? va ?? vb : vb;
  }
  return out;
}

function stateAt(spec, time) {
  if (!spec.timeline) return makeState(spec.state);
  const kf = spec.timeline;
  if (time <= kf[0].at) return makeState(kf[0].state);
  for (let i = 1; i < kf.length; i++) {
    if (time <= kf[i].at) {
      const u = (time - kf[i - 1].at) / (kf[i].at - kf[i - 1].at);
      const a = makeState(kf[i - 1].state);
      const b = makeState({ ...kf[i - 1].state, ...kf[i].state });
      return lerpState(a, b, u);
    }
  }
  return makeState(kf.reduce((acc, k) => ({ ...acc, ...k.state }), {}));
}

/** Camera pose for a view spec at time t (aircraft flies along its state position/velocity). */
function cameraAt(view, st, time) {
  const p = st.position;
  const mode = view.mode ?? 'cockpit';
  if (view.path) {
    // fixed camera; the aircraft moves along -Z through the origin: position = start + v·t
    return { x: view.path.camX ?? 0, y: view.path.camY ?? 100, z: view.path.camZ ?? 0, rx: 1, ry: 0, rz: 0 };
  }
  if (mode === 'cockpit') return { x: p.x, y: p.y + 0.5, z: p.z - 1, rx: 1, ry: 0, rz: 0 };
  const d = view.distance ?? 20;
  return { x: p.x + (view.side ?? 0), y: p.y + d * 0.2, z: p.z + d, rx: 1, ry: 0, rz: 0 };
}

/**
 * Renders a scenario; returns the AudioBuffer plus the last mapping frame.
 */
export async function renderScenario(spec) {
  const sr = spec.sampleRate ?? 44100;
  const seconds = spec.seconds ?? 2;
  const oc = new OfflineAudioContext(2, Math.round(sr * seconds), sr);
  const engine = new AudioEngine(oc, { traffic: spec.traffic?.length ?? 0 });
  const profile = profileFor({ id: spec.aircraft ?? 'c172' });
  engine.setProfile(profile);
  engine.mixer.setMaster(spec.volume ?? 0.7, false, 0, true);
  if (spec.tap) {
    const voice = spec.tap.voice === 'engine' ? engine.engine : engine[spec.tap.voice];
    const node = spec.tap.out === 'int' ? voice.intOut : voice.extOut;
    node.disconnect();
    node.connect(oc.destination);
    engine.mixer.setMaster(spec.volume ?? 0.7, true, 0, true); // everything else silent
  }
  const fs = createFrameState();
  const frame = createFrame();
  const input = {};
  const view = {};
  let mode = spec.view?.mode ?? 'cockpit';
  const flyby = spec.view?.path;
  const apply = (time, snap, dt) => {
    let st = stateAt(spec, time);
    if (flyby) {
      const v = st.ias;
      st = { ...st, position: { x: 0, y: flyby.alt ?? 100, z: (flyby.startZ ?? 400) - v * time }, velocity: { x: 0, y: 0, z: -v } };
    }
    for (const s of spec.viewAt ?? []) if (time >= s.at - 1e-6) mode = s.mode;
    readState(st, profile, fs, dt, input);
    const cam = cameraAt({ ...spec.view, mode }, st, time);
    const src = { x: st.position.x, y: st.position.y, z: st.position.z, vx: st.velocity.x, vy: st.velocity.y, vz: st.velocity.z, fx: 0, fy: 0, fz: -1 };
    if (mode !== apply.lastMode) fs.modeChanged = true;
    apply.lastMode = mode;
    computeView(cam, src, mode, fs, dt, view);
    computeFrame(input, profile, view, fs, dt, frame);
    engine.update(frame, time, snap);
    for (const ev of frame.events) engine.event(ev, {}, time);
  };
  apply(0, true, 0);
  engine.fadeVoices(1, 0, true);
  (spec.traffic ?? []).forEach((p, i) => engine.setTraffic(i, p, 0, true));
  for (const e of spec.events ?? []) engine.event(e.name, e.opts ?? {}, e.at);
  const dynamic = spec.timeline || spec.viewAt || flyby || spec.muteAt !== undefined || spec.dynamic;
  if (dynamic) {
    const fps = 60;
    const quantum = 128 / sr;
    let lastQ = -1;
    for (let f = 1; f / fps < seconds - 0.01; f++) {
      const q = Math.round(f / fps / quantum);
      if (q === lastQ) continue;
      lastQ = q;
      const at = q * quantum;
      oc.suspend(at).then(() => {
        apply(oc.currentTime, false, 1 / fps);
        if (spec.muteAt !== undefined && oc.currentTime >= spec.muteAt && !apply.muted) {
          apply.muted = true;
          engine.mixer.setMaster(spec.volume ?? 0.7, true, oc.currentTime);
        }
        oc.resume();
      });
    }
  }
  const buffer = await oc.startRendering();
  return { buffer, frame, view: { ...view } };
}

/**
 * Renders and analyses (left channel unless mono sum requested).
 * analysis = { from, to, peaks: [[name, f0, f1]], at: [hz], bands: [[name, f0, f1]],
 *              centroid: [f0, f1], envelope: windowSec, fftSize }
 */
export async function renderAndAnalyze(spec, analysis = {}) {
  const { buffer, frame, view } = await renderScenario(spec);
  const sr = buffer.sampleRate;
  const L = buffer.getChannelData(0);
  const R = buffer.getChannelData(1);
  const from = Math.floor((analysis.from ?? 0.3) * sr);
  const to = Math.min(L.length, Math.floor((analysis.to ?? buffer.duration) * sr));
  const seg = L.subarray(from, to);
  const out = {
    sampleRate: sr,
    rms: A.rms(seg),
    rmsDb: 20 * Math.log10(A.rms(seg) + 1e-12),
    dbA: A.aWeightedDb(A.powerSpectrum(seg, sr, { size: 8192 })),
    peak: Math.max(A.peakAbs(L), A.peakAbs(R)),
    nonFinite: A.countNonFinite(L) + A.countNonFinite(R),
    maxStep: A.maxAbsStep(seg),
    frame: JSON.parse(JSON.stringify(frame)),
    view,
  };
  if (analysis.envelope) out.envelope = Array.from(A.envelope(L, sr, analysis.envelope));
  if (analysis.steps) {
    out.steps = analysis.steps.map(([a, b]) => A.maxAbsStep(L, Math.floor(a * sr), Math.floor(b * sr)));
  }
  if (analysis.peaks || analysis.at || analysis.bands || analysis.centroid || analysis.tonality) {
    const spec2 = A.powerSpectrum(seg, sr, { size: analysis.fftSize ?? 16384 });
    const db = (p) => 10 * Math.log10(p + 1e-30);
    if (analysis.peaks) {
      out.peaks = {};
      for (const [name, f0, f1] of analysis.peaks) {
        const pk = A.peakFrequency(spec2, f0, f1);
        out.peaks[name] = { hz: pk.hz, db: db(pk.power) };
      }
    }
    if (analysis.at) out.at = analysis.at.map((hz) => db(A.powerAt(spec2, hz, analysis.halfWidth ?? spec2.binHz * 1.5)));
    if (analysis.bands) {
      out.bands = {};
      for (const [name, f0, f1] of analysis.bands) out.bands[name] = db(A.bandPower(spec2, f0, f1));
    }
    if (analysis.centroid) out.centroid = A.spectralCentroid(spec2, analysis.centroid[0], analysis.centroid[1]);
    if (analysis.tonality) out.tonality = A.peakToMedianDb(spec2, analysis.tonality[0], analysis.tonality[1]);
  }
  if (analysis.segments) {
    out.segments = analysis.segments.map(([a, b, f0, f1]) => {
      const s = L.subarray(Math.floor(a * sr), Math.floor(b * sr));
      const sp = A.powerSpectrum(s, sr, { size: 8192 });
      const pk = A.peakFrequency(sp, f0, f1);
      return { hz: pk.hz, rms: A.rms(s) };
    });
  }
  return out;
}

/**
 * Smoothing probe: a 100 Hz full-scale sine through (a) a GainNode driven by Param.set() with
 * abrupt target jumps every 0.25 s at 60 Hz update rate, or (b) the real Mixer whose master mute
 * toggles (pause / resume). A discontinuity would show as a sample step far above the sine's own
 * maximum slope (2π·100/sr ≈ 0.014).
 */
export async function rampProbe(kind = 'param', { sampleRate = 44100, seconds = 2 } = {}) {
  const { Param } = await import('../nodes.js');
  const { Mixer } = await import('../mixer.js');
  const oc = new OfflineAudioContext(1, Math.round(sampleRate * seconds), sampleRate);
  const osc = oc.createOscillator();
  osc.frequency.value = 100;
  osc.start(0);
  const g = oc.createGain();
  g.gain.value = 0;
  let drive;
  if (kind === 'mute') {
    const mixer = new Mixer(oc, oc.destination);
    mixer.limiter.threshold.value = 0; // measure the ramp, not the compressor
    mixer.setMaster(1, false, 0, true);
    mixer.setView({ airHz: 20000, extGain: 1, pan: 0, cockpitHz: 2000, intGain: 0, warnGain: 0, worldHz: 20000, worldGain: 0 }, 0, true);
    g.gain.value = 0.5;
    osc.connect(g).connect(mixer.extIn);
    drive = (t, i) => mixer.setMaster(1, i % 2 === 0, t);
  } else {
    osc.connect(g).connect(oc.destination);
    const p = new Param(g.gain, { tau: 0.03 });
    const targets = [1, 0.1, 0.8, 0, 0.6, 0.05, 1, 0];
    drive = (t, i) => p.set(targets[i % targets.length], t);
  }
  const quantum = 128 / sampleRate;
  for (let i = 0; i * 0.25 < seconds - 0.3; i++) {
    const at = Math.round((0.1 + i * 0.25) / quantum) * quantum;
    oc.suspend(at).then(() => {
      drive(oc.currentTime, i);
      oc.resume();
    });
  }
  const buf = await oc.startRendering();
  const x = buf.getChannelData(0);
  return { maxStep: A.maxAbsStep(x), peak: A.peakAbs(x), naturalStep: (2 * Math.PI * 100) / sampleRate, envelope: Array.from(A.envelope(x, sampleRate, 0.01)) };
}

export { KT };
