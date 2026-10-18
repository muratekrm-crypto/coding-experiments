// Audio system (CONTRACTS.md #10): fully synthesized WebAudio — no sound files.
//
//   ctx.audio = { unlocked, unlock(), say(text, {role}), play(name), stats(), debug }
//
// The AudioContext is created on the first user gesture (pointer/key/touch) — before that the
// system only does cheap bookkeeping, so headless tests and the start menu cost nothing.
// Per frame it turns the player aircraft's flight state into an "audio frame" (frame.js), works
// out where the listener (ctx.camera) is relative to the aircraft, and drives the AudioEngine
// (mixer.js). GPWS callouts (callouts.js) and ATC (atc.js) speak through speechSynthesis
// (speech.js) when settings.callouts is on. An instant replay plays along: the system records a
// short history of audio frames and, while a replay runs, plays the recorded moment that matches
// the replayed aircraft position.
import * as THREE from 'three';
import { AudioEngine } from './mixer.js';
import { createFrame, fillFrame, createTouchdownDetector, createHistory, engineType } from './frame.js';
import { createGpws, gpwsProfileFor, PRIORITY } from './callouts.js';
import { createAtc, fallbackRunways } from './atc.js';
import { createSpeech } from './speech.js';
import { referenceDistance, dopplerMoving, trafficVelocity, travelDelay, clamp } from './curves.js';
import { trafficKind } from './voices/traffic.js';
import { pregenerate } from './buffers.js';
import { FT, FPM, KT, NM, headingFromDir } from '../core/geo.js';
import { getSpawn } from '../world/airports/spawns.js';

const GESTURES = ['pointerdown', 'mousedown', 'keydown', 'touchstart', 'touchend', 'click'];

/** Engine power 0..1 of an AI aircraft for its fly-by voice (ambient phase when known). */
export function trafficPower(a, climbRate = 0) {
  switch (a?.phase) {
    case 'takeoff':
    case 'climb':
    case 'goaround':
      return 1;
    case 'departure':
      return 0.85;
    case 'taxi':
    case 'lineup':
    case 'hold':
      return 0.25;
    case 'rollout':
      return (a.speed ?? 0) > 40 ? 0.8 : 0.3; // reverse thrust, then idle
    case 'landing':
    case 'final':
      return 0.45;
    case 'approach':
      return 0.4;
    case 'tour':
      return 0.6;
    default:
      return climbRate > 2 ? 1 : (a?.y ?? 0) < 20 ? 0.3 : 0.5;
  }
}
const TRAFFIC_RANGE = 3500; // m: AI aircraft closer than this to the camera get a fly-by voice
const NO_TRAFFIC = Object.freeze([]);
/** m/s: a camera "moving" faster than this from one frame to the next was cut, not flown. */
const CAMERA_TELEPORT_SPEED = 900;
/** m: on a cut, a camera this close to the player aircraft is taken to ride with it (chase, cockpit, orbit). */
const CAMERA_ATTACHED = 200;
/** m/s: a pooled AI entry "moving" faster than this was respawned elsewhere (fallback velocity). */
const TRAFFIC_TELEPORT_SPEED = 400;

/** Stable identity of an ambient aircraft (its list entries are pooled objects that get reused). */
export function trafficKey(a) {
  return a.callsign || a.id || a;
}
function findTraffic(list, key) {
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a && trafficKey(a) === key) return a;
  }
  return null;
}

/**
 * Whether a crash is a ditching (splash) or an impact (boom). Only the flight model's ditch reasons
 * ("Ditched in the Bay/Pacific") say water by name; a collision ("Collided with Bay Bridge",
 * "… Bay Ferry") is always an impact, whatever is under it. Anything else (terrain, hard landing,
 * unknown) is decided geometrically: water under the wreck and the wreck at the surface.
 * @param {string} reason state.crashReason
 * @param {{x:number,y:number,z:number}} [pos] wreck position
 * @param {{groundAt?: Function}} [world] ctx.world
 */
export function crashIsWater(reason, pos, world, scratch = { height: 0, type: 'ground', friction: 0.8 }) {
  const r = String(reason ?? '');
  if (/^\s*ditch/i.test(r)) return true;
  if (/^\s*collided\b/i.test(r)) return false;
  if (!pos || typeof world?.groundAt !== 'function') return /\b(water|ocean|sea|splash)\b/i.test(r);
  try {
    const g = world.groundAt(pos.x, pos.z, scratch);
    return g?.type === 'water' && pos.y < (g.height ?? 0) + 12;
  } catch {
    return false;
  }
}

/**
 * The audio system. Normally created by init(ctx); the sandbox and the offline checks construct it
 * directly with an injected (Offline)AudioContext.
 */
class AudioSystem {
  /**
   * @param {object} ctx engine context (bus, settings, camera, aircraft, …)
   * @param {{audioContext?: BaseAudioContext, speech?: boolean, listen?: boolean, synth?: object,
   *          Utterance?: Function, now?: () => number, random?: () => number, seed?: number}} [opts]
   *   audioContext: use this context instead of creating one on the first gesture;
   *   speech: false disables speechSynthesis; synth/Utterance/now: inject a speech engine and clock
   *   (offline checks record what would be spoken); listen: false skips DOM listeners;
   *   random/seed: RNG for the sound variations / ATC seed (offline checks render deterministically).
   */
  constructor(ctx, { audioContext = null, speech = true, listen = true, synth = null, Utterance = null, now = null, random = null, seed = null } = {}) {
    this.ctx = ctx;
    this.opts = { audioContext, speech, listen, synth, Utterance, now, random };
    this.ac = null;
    this.engine = null;
    this.speech = null;
    this.frame = createFrame();
    this.track = {};
    this.view = { interior: 0, distance: 15, pan: 0, front: 0, jump: true, dRef: 15 };
    this.detector = createTouchdownDetector();
    this.history = createHistory(40, 20);
    this.gpws = createGpws('none');
    this.atc = createAtc({ seed: seed ?? (Date.now() & 0xffff) + 1 });
    this.lastAircraft = null;
    this.replayActive = false;
    this.replayIdx = -1;
    this.lastMode = null;
    this.prevRel = new THREE.Vector3();
    this.lastWall = performance.now();
    this.delayed = [];
    this.lookAheadT = 0;
    this.terrainAhead = null;
    this.pendingGear = null;
    this.trafficSlots = [null, null, null]; // keys (callsigns) of the AI aircraft each fly-by voice follows
    // fresh: the slot got a new aircraft this frame (its voice jumps to it instead of gliding)
    this.trafficTargets = [0, 1, 2].map(() => ({ active: false, kind: 'jet', distance: 1e9, pan: 0, doppler: 1, power: 0.6, alpha: 1, fresh: false }));
    this.trafficPrev = new Map(); // key → differentiated motion, only for entries that publish no speed/heading
    this.trafficTimer = 0;
    this._trafficCut = false; // a camera cut not yet handed to the fly-by voices (e.g. while paused)
    // listener (camera) velocity for the fly-by doppler: 0 = no position yet, 1 = guessed on a cut, 2 = measured
    this.camVel = new THREE.Vector3();
    this._camPrev = new THREE.Vector3();
    this._camState = 0;
    this._srcVel = { x: 0, y: 0, z: 0 };
    this._near = []; // reused by the 4 Hz nearest-aircraft pick
    this._chosen = [];
    this.perf = { updateMs: 0, frames: 0, maxMs: 0, maxWindow: 0, maxPrev: 0 };
    this.lastSay = null;
    this.crashedHandled = false;
    // scratch objects (no per-frame allocation)
    this._cam = new THREE.Vector3();
    this._camQ = new THREE.Quaternion();
    this._camQi = new THREE.Quaternion();
    this._ac = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._rel = new THREE.Vector3();
    this._tmp = new THREE.Vector3();
    this._rpos = { x: 0, y: 0, z: 0 };
    this._rfwd = { x: 0, y: 0, z: -1 };
    this._ground = { height: 0, type: 'ground', friction: 0.8 };
    this._gpwsIn = { aglFt: 0, vsFpm: 0, gearDown: true, onGround: true, rollDeg: 0, iasKt: 0, crashed: false, terrainAhead: null };
    this._atcIn = { x: 0, z: 0, altFt: 0, aglFt: 0, vsFpm: 0, iasKt: 0, gsKt: 0, heading: 0, track: 0, onGround: true, crashed: false, gearDown: true, groundType: 'runway' };
    this._atcOpts = { busy: false, visible: (a) => this._visible(a) };

    const self = this;
    this.api = {
      unlocked: false,
      /** Creates/resumes the AudioContext — call from a user gesture. Resolves to true when running. */
      unlock: () => self.unlock(),
      /** Speaks a line (respects settings.callouts). role: 'tower'|'ground'|'approach'|'departure'|'pilot'|'gpws'|'system'. */
      say: (text, opts = {}) => self.say(text, opts),
      /** Plays a named one-shot: 'ring', 'missionComplete', 'missionFail', 'chime', 'click', 'select', 'warning', 'whoop'. */
      play: (name) => self.play(name),
      stats: () => self.stats(),
      debug: self,
    };

    this._onGesture = () => {
      this._primeSpeech();
      this.unlock();
    };
    this._onVisibility = () => {
      if (!this.ac || this.opts.audioContext) return;
      if (document.hidden) this.ac.suspend?.().catch(() => {});
      else this.ac.resume?.().catch(() => {});
      if (document.hidden) this.speech?.cancelAll();
    };
    if (listen && typeof window !== 'undefined') {
      // listeners stay until the context really runs (some first gestures don't count as activation)
      for (const g of GESTURES) window.addEventListener(g, this._onGesture, { capture: true, passive: true });
      document.addEventListener('visibilitychange', this._onVisibility);
    }
    this._offBus = this._wireBus();
    if (audioContext) this.unlock();
  }

  /** iOS/Safari only speak after a speak() call inside a user gesture: prime it once, silently. */
  _primeSpeech() {
    if (this._speechPrimed || !this.opts.speech || this.ctx.settings?.callouts === false) return;
    this._speechPrimed = true;
    try {
      const synth = globalThis.speechSynthesis;
      const U = globalThis.SpeechSynthesisUtterance;
      if (synth && U) {
        const u = new U(' ');
        u.volume = 0;
        synth.speak(u);
      }
    } catch {
      /* speech unavailable */
    }
  }

  /** Removes DOM/bus listeners and closes the context (sandbox / tests). */
  dispose() {
    for (const g of GESTURES) window.removeEventListener(g, this._onGesture, { capture: true });
    document.removeEventListener('visibilitychange', this._onVisibility);
    for (const off of this._offBus ?? []) off();
    this.speech?.cancelAll();
    this.engine?.sleepAll();
    if (this.ac && !this.opts.audioContext) this.ac.close?.().catch(() => {});
  }

  _wireBus() {
    const { bus } = this.ctx;
    const offs = [];
    const on = (type, fn) => offs.push(bus.on(type, fn));
    on('settings:changed', ({ key, value }) => {
      if (key === 'volume') {
        this.engine?.setVolume(value);
        this.speech?.setVolume(value);
      } else if (key === 'callouts') {
        this.speech?.setEnabled(!!value);
      } else if (key === 'wind') {
        this.atc.state.wind = value;
      }
    });
    on('sim:pause', () => this.speech?.cancelAll());
    on('aircraft:touchdown', (e) => {
      this.detector.noteBusEvent();
      // per-wheel detection (gearCompression) handles touchdowns whenever the flight model has it
      const comp = this.ctx.aircraft?.state?.gearCompression;
      if ((Array.isArray(comp) && comp.length) || this.detector.usesWheels || !this.engine || this.replayActive) return;
      const td = { sink: -(e?.verticalSpeed ?? -1), groundSpeed: e?.groundSpeed ?? this.frame.groundSpeed, scale: 1, groundType: e?.groundType ?? this.frame.groundType };
      this.engine.event('touchdown', td);
      this.history.event('touchdown', td);
    });
    on('aircraft:crash', (e) => this._crash(e?.reason, e?.state));
    on('aircraft:gear', (e) => {
      this.pendingGear = { down: !!e?.down, at: (this.ctx.time?.elapsed ?? 0) + 0.3 };
    });
    on('camera:mode', () => (this.view.jump = true));
    on('replay:state', (e) => {
      this.replayActive = !!e?.active;
      this.replayIdx = -1;
      this.view.jump = true;
    });
    return offs;
  }

  // --- public API -------------------------------------------------------------------------------

  async unlock() {
    try {
      if (!this.ac) {
        const AC = this.opts.audioContext ? null : globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!this.opts.audioContext && !AC) return false;
        this.ac = this.opts.audioContext ?? new AC({ latencyHint: 'interactive' });
        // live contexts warm up over a few frames; offline renders build on demand (deterministic)
        this.engine = new AudioEngine(this.ac, { volume: this.ctx.settings?.volume ?? 0.7, random: this.opts.random ?? Math.random, warmup: !this.opts.audioContext });
        this.speech = createSpeech({
          synth: this.opts.speech ? this.opts.synth ?? globalThis.speechSynthesis ?? null : null,
          Utterance: this.opts.Utterance ?? globalThis.SpeechSynthesisUtterance ?? null,
          now: this.opts.now ?? (() => performance.now() / 1000),
          random: this.opts.random ?? Math.random,
          onRadio: (on) => this.engine.radioKey(on, 0.8),
          onSpeak: (x) => {
            this.lastSay = x;
            this.ctx.bus.emit('audio:say', x);
          },
        });
        this.speech.setVolume(this.ctx.settings?.volume ?? 0.7);
        this.speech.setEnabled(this.ctx.settings?.callouts !== false);
        this.view.jump = true;
        this.lastAircraft = null; // re-run the aircraft setup with the engine present
      }
      if (this.opts.audioContext) {
        this.api.unlocked = true; // offline/injected contexts are driven by their owner
        return true;
      }
      if (this.ac.state !== 'running' && !document.hidden) await this.ac.resume();
      this.api.unlocked = this.ac.state === 'running';
      if (this.api.unlocked) for (const g of GESTURES) window.removeEventListener(g, this._onGesture, { capture: true });
      return this.api.unlocked;
    } catch (err) {
      console.warn('[audio] unlock failed', err);
      return false;
    }
  }

  say(text, { role = 'tower', priority, interrupt, voiceKey } = {}) {
    if (!this.speech || this.ctx.settings?.callouts === false || !text) return false;
    const gp = role === 'gpws';
    return this.speech.say(String(text), { role, priority: priority ?? (gp ? PRIORITY.altitude : 12), interrupt: interrupt ?? gp, voiceKey });
  }

  play(name) {
    if (!this.engine) return false;
    return this.engine.play(name);
  }

  stats() {
    return {
      unlocked: this.api.unlocked,
      context: this.ac ? { state: this.ac.state, sampleRate: this.ac.sampleRate, baseLatency: this.ac.baseLatency ?? null } : null,
      engine: this.engine?.stats() ?? null,
      speech: this.speech?.stats() ?? null,
      type: this.frame.type,
      gpws: this.gpws.profile,
      replay: this.replayActive,
      view: { interior: this.view.interior, distance: Math.round(this.view.distance * 10) / 10 },
      traffic: this.trafficTargets.filter((t) => t.active).length,
      updateMs: Math.round(this.perf.updateMs * 1000) / 1000,
      updateMaxMs: Math.round(Math.max(this.perf.maxMs, this.perf.maxPrev) * 100) / 100,
      lastSay: this.lastSay?.text ?? null,
    };
  }

  // --- helpers ----------------------------------------------------------------------------------

  _runways() {
    const r = this.ctx.airports?.RUNWAYS;
    if (Array.isArray(r) && r.length && Number.isFinite(r[0]?.threshold?.x)) return r;
    return fallbackRunways();
  }

  _spawn() {
    const id = this.ctx.settings?.spawnId;
    return this.ctx.airports?.SPAWNS?.find?.((s) => s.id === id) ?? getSpawn(id);
  }

  _onAircraftChanged(a) {
    this.track = {};
    const type = engineType(a.config);
    this.gpws = createGpws(gpwsProfileFor(type));
    this.detector.reset(!!a.state?.onGround);
    this.history.clear();
    this.crashedHandled = false;
    this.terrainAhead = null;
    this.delayed.length = 0;
    this.view.jump = true;
    this.trafficPrev.clear();
    this.speech?.cancelAll();
    this.engine?.event('reset');
    this.atc.reset({ aircraftId: a.id, type, spawn: this._spawn(), runways: this._runways(), wind: this.ctx.settings?.wind });
  }

  _crash(reason, state) {
    if (!this.engine || this.crashedHandled) return;
    this.crashedHandled = true;
    const s = state ?? this.ctx.aircraft?.state;
    const water = crashIsWater(reason, s?.position, this.ctx.world, this._ground);
    const speed = s?.airspeed ?? 50;
    const data = { water, size: clamp(0.45 + speed / 120, 0.45, 1.2) };
    this.engine.event('crash', data);
    this.history.event('crash', data);
    this.speech?.cancelAll();
  }

  /** Camera ↔ aircraft geometry → view {interior, distance, pan, front, jump}. */
  _computeView(pos, fwd, mode, dt) {
    const ctx = this.ctx;
    const cam = ctx.camera;
    if (cam.parent && cam.parent !== ctx.scene) {
      cam.getWorldPosition(this._cam);
      cam.getWorldQuaternion(this._camQ);
    } else {
      this._cam.copy(cam.position);
      this._camQ.copy(cam.quaternion);
    }
    const rel = this._rel.set(pos.x - this._cam.x, pos.y - this._cam.y, pos.z - this._cam.z);
    const d = Math.max(0.01, rel.length());
    const v = this.view;
    // inside: the cockpit camera, or any camera sitting at the cockpit eye (e.g. a replay
    // director's cockpit shot). Eye ≈ CG + nose·(−eye.z) + up·eye.y (lateral offset ignored).
    const eye = this.ctx.aircraftVisual?.info?.cockpitEye ?? this.ctx.aircraft?.config?.cockpitEye;
    let atEye = false;
    if (Array.isArray(eye) && mode !== 'cockpit') {
      const ex = pos.x - fwd.x * eye[2] - this._cam.x;
      const ey = pos.y - fwd.y * eye[2] + eye[1] - this._cam.y;
      const ez = pos.z - fwd.z * eye[2] - this._cam.z;
      atEye = ex * ex + ey * ey + ez * ez < 2.2 * 2.2;
    }
    const cockpit = mode === 'cockpit' || atEye;
    v.interior = cockpit || d < 2.5 ? 1 : 0;
    v.distance = cockpit ? 0 : d;
    this._camQi.copy(this._camQ).invert();
    this._tmp.copy(rel).applyQuaternion(this._camQi);
    v.pan = clamp(this._tmp.x / d, -1, 1);
    // directivity (tones forward, roar aft) belongs to the EMISSION: what is heard now left the
    // aircraft one travel time ago (the delay lines), from about where it was then — judge the
    // radiation angle from there, so a fly-by turns from whine to roar as it is heard passing
    const vel = this.ctx.aircraft?.state?.velocity;
    const tr = cockpit || this.replayActive || !vel ? 0 : travelDelay(d);
    const rx = rel.x - (vel?.x ?? 0) * tr;
    const ry = rel.y - (vel?.y ?? 0) * tr;
    const rz = rel.z - (vel?.z ?? 0) * tr;
    const rd = Math.max(0.01, Math.hypot(rx, ry, rz));
    v.front = clamp(-(fwd.x * rx + fwd.y * ry + fwd.z * rz) / rd, -1, 1);
    const speed = this.ctx.aircraft?.state?.velocity?.length?.() ?? 0;
    const jumpDist = this._tmp.copy(rel).sub(this.prevRel).length();
    if (mode !== this.lastMode || jumpDist > 30 + 2.5 * speed * Math.max(dt, 1 / 60)) v.jump = true;
    this.prevRel.copy(rel);
    this.lastMode = mode;
    // louder sources stay at full volume further out: the Hornet's reference distance is doubled
    v.dRef = referenceDistance(this.ctx.aircraft?.config?.length ?? this.ctx.aircraftVisual?.info?.length ?? 10) * (this.frame.type === 'fighter' ? 2 : 1);
  }

  /**
   * Listener (camera) velocity for the fly-by doppler, measured from the camera's world position
   * frame to frame. A cut has no meaningful velocity: on the cut frame it is guessed (a camera close
   * to the player aircraft rides with it — chase, cockpit, orbit — anything else stands still) and
   * the next frame measures it again. (The guess is never heard: a cut silences the fly-by voices
   * until they have jumped to their new values — see AudioEngine.updateTraffic.)
   * @param {number} dt seconds since the previous frame (real frame time: cameras move in pauses too)
   * @param {boolean} jumped the view was cut this frame (mode switch, replay, reset…)
   * @returns {boolean} true when the camera was cut or teleported this frame
   */
  _trackCamera(dt, jumped) {
    const p = this._cam;
    const prev = this._camPrev;
    const v = this.camVel;
    let cut = jumped || this._camState === 0;
    if (!cut && dt > 0) {
      const rx = (p.x - prev.x) / dt;
      const ry = (p.y - prev.y) / dt;
      const rz = (p.z - prev.z) / dt;
      if (rx * rx + ry * ry + rz * rz > CAMERA_TELEPORT_SPEED * CAMERA_TELEPORT_SPEED) cut = true;
      else if (this._camState === 1) {
        v.set(rx, ry, rz); // first measurement after a cut replaces the guess outright
        this._camState = 2;
      } else {
        const k = Math.min(1, dt / 0.12);
        v.x += (rx - v.x) * k;
        v.y += (ry - v.y) * k;
        v.z += (rz - v.z) * k;
      }
    }
    if (cut) {
      const s = this.ctx.aircraft?.state;
      const ap = s?.position;
      const sv = s?.velocity;
      const attached = !!ap && !!sv && Number.isFinite(sv.x) && Math.hypot(ap.x - p.x, ap.y - p.y, ap.z - p.z) < CAMERA_ATTACHED;
      if (attached) v.set(sv.x, sv.y, sv.z);
      else v.set(0, 0, 0);
      this._camState = 1;
    }
    prev.copy(p);
    return cut;
  }

  /**
   * Velocity of an AI entry that publishes no speed/heading: its world position differentiated per
   * aircraft (independent of the camera — a cut cannot fake a radial speed), restarted when the
   * pooled entry jumps (respawn).
   */
  _fallbackVelocity(key, a, dt, out) {
    const y = a.y ?? 0;
    let m = this.trafficPrev.get(key);
    if (!m) {
      m = { x: a.x, y, z: a.z, vx: 0, vy: 0, vz: 0, n: 0 };
      this.trafficPrev.set(key, m);
    } else if (dt > 0) {
      const rx = (a.x - m.x) / dt;
      const ry = (y - m.y) / dt;
      const rz = (a.z - m.z) / dt;
      if (rx * rx + ry * ry + rz * rz > TRAFFIC_TELEPORT_SPEED * TRAFFIC_TELEPORT_SPEED) {
        m.vx = m.vy = m.vz = 0;
        m.n = 0;
      } else if (m.n === 0) {
        m.vx = rx;
        m.vy = ry;
        m.vz = rz;
        m.n = 1;
      } else {
        const k = Math.min(1, dt / 0.3);
        m.vx += (rx - m.vx) * k;
        m.vy += (ry - m.vy) * k;
        m.vz += (rz - m.vz) * k;
      }
      m.x = a.x;
      m.y = y;
      m.z = a.z;
    }
    out.x = m.vx;
    out.y = m.vy;
    out.z = m.vz;
  }

  /**
   * Nearest AI aircraft around the camera → up to 3 fly-by voices with doppler. Slots follow an
   * aircraft by callsign (the ambient list is a pool of reused objects); a voice whose aircraft left
   * fades out, and a newcomer only takes a slot once that voice is quiet (release → attack, never a
   * jump between two aircraft) — except on a camera cut, where the whole fly-by mix is silenced for
   * a moment and re-built for the new view. The ambient visual fade (alpha) drives the voice's fade.
   * Doppler is analytic: the aircraft's published velocity and the camera's, projected on the line
   * between them — no differencing of distances, so cuts, slot changes and re-enabling traffic can
   * never produce a phantom radial speed.
   * @param {number} dt simulation step of the voices (s)
   * @param {boolean} frozen the AI traffic is not moving (the sim is paused for a replay)
   * @param {boolean} cut the camera was cut this frame
   */
  _updateTraffic(dt, frozen = false, cut = false) {
    const list = this.ctx.ambient?.aircraft;
    const targets = this.trafficTargets;
    const slots = this.trafficSlots;
    for (let i = 0; i < targets.length; i++) targets[i].fresh = false;
    if (!Array.isArray(list) || !list.length || this.ctx.settings?.traffic === false) {
      for (let i = 0; i < slots.length; i++) {
        slots[i] = null;
        targets[i].active = false;
      }
      this.trafficPrev.clear();
      this.trafficTimer = 0; // traffic back on: pick the nearest at once
      this.engine.updateTraffic(targets, dt, cut);
      return;
    }
    const cam = this._cam;
    // re-pick the nearest every 0.25 s (stable slot assignment), and at once after a cut
    this.trafficTimer -= dt;
    if (this.trafficTimer <= 0 || cut) {
      this.trafficTimer = 0.25;
      const near = this._near;
      let n = 0;
      for (const a of list) {
        if (!a || !Number.isFinite(a.x)) continue;
        const d = Math.hypot(a.x - cam.x, (a.y ?? 0) - cam.y, a.z - cam.z);
        const key = trafficKey(a);
        // hysteresis: an aircraft already followed keeps its voice a little beyond the range
        if (d >= TRAFFIC_RANGE * (slots.includes(key) ? 1.15 : 1) || !((a.alpha ?? 1) > 0.01)) continue;
        const e = near[n] ?? (near[n] = { key: null, d: 0 });
        e.key = key;
        e.d = d;
        n++;
      }
      near.length = n;
      near.sort((p, q) => p.d - q.d);
      const chosen = this._chosen;
      chosen.length = 0;
      for (let i = 0; i < Math.min(n, slots.length); i++) chosen.push(near[i].key);
      for (let i = 0; i < slots.length; i++) {
        if (slots[i] !== null && !chosen.includes(slots[i])) {
          this.trafficPrev.delete(slots[i]);
          slots[i] = null;
        }
      }
      for (const key of chosen) {
        if (slots.includes(key)) continue;
        for (let i = 0; i < slots.length; i++) {
          // on a cut every voice is free: the cut fade hides the hand-over
          if (slots[i] === null && (cut || this.engine.trafficIdle(i))) {
            slots[i] = key;
            targets[i].fresh = true;
            this.trafficPrev.delete(key);
            break;
          }
        }
      }
    }
    const sv = this._srcVel;
    const cv = this.camVel;
    for (let i = 0; i < slots.length; i++) {
      const t = targets[i];
      const a = slots[i] === null ? null : findTraffic(list, slots[i]);
      if (!a) {
        if (slots[i] !== null) this.trafficPrev.delete(slots[i]);
        slots[i] = null;
        t.active = false; // the voice releases (fades out) on its own
        continue;
      }
      const dx = a.x - cam.x;
      const dy = (a.y ?? 0) - cam.y;
      const dz = a.z - cam.z;
      const d = Math.max(1, Math.hypot(dx, dy, dz));
      if (frozen) sv.x = sv.y = sv.z = 0;
      else if (!trafficVelocity(a, sv)) this._fallbackVelocity(slots[i], a, dt, sv);
      // radial components on the camera → aircraft line
      const away = (sv.x * dx + sv.y * dy + sv.z * dz) / d;
      const toward = (cv.x * dx + cv.y * dy + cv.z * dz) / d;
      this._tmp.set(dx, dy, dz).applyQuaternion(this._camQi);
      t.active = true;
      t.kind = trafficKind(a.type);
      t.distance = d;
      t.pan = clamp(this._tmp.x / d, -1, 1);
      t.doppler = dopplerMoving(away, toward);
      t.power = trafficPower(a, Number.isFinite(a.vs) ? a.vs : sv.y);
      t.alpha = clamp(Number.isFinite(a.alpha) ? a.alpha : 1);
    }
    this.engine.updateTraffic(targets, dt, cut);
  }

  /** EGPWS look-ahead along the velocity vector (terrain only, sea excluded). */
  _lookAhead(state, dt) {
    this.lookAheadT -= dt;
    if (this.lookAheadT > 0) return this.terrainAhead;
    this.lookAheadT = 0.5;
    this.terrainAhead = null;
    const w = this.ctx.world;
    const v = state.velocity;
    const p = state.position;
    if (!w?.heightAt || !v || !p || state.onGround || (state.airspeed ?? 0) < 40) return null;
    // landing: gear down near a runway threshold → no look-ahead nuisance warnings
    if (this.frame.gearPos > 0.9 && state.altitudeAGL < 2500 * FT) {
      for (const rw of this._runways()) if (Math.hypot(p.x - rw.threshold.x, p.z - rw.threshold.z) < 6 * NM) return null;
    }
    for (let t = 4; t <= 60; t += 4) {
      const x = p.x + v.x * t;
      const y = p.y + v.y * t;
      const z = p.z + v.z * t;
      const h = w.heightAt(x, z);
      if (h > 10 && y < h + 30) {
        this.terrainAhead = { seconds: t };
        break;
      }
    }
    return this.terrainAhead;
  }

  /**
   * GPWS + ATC. Their state machines run even while callouts are off (output dropped), so turning
   * callouts back on mid-flight never plays a stale spawn clearance or a missed callout.
   */
  _voice(state, dt) {
    const sp = this.speech;
    const speak = !!sp?.available && this.ctx.settings?.callouts !== false;
    const f = this.frame;
    // GPWS (input object reused every frame)
    const g = this._gpwsIn;
    g.aglFt = (state.altitudeAGL ?? 0) / FT;
    g.vsFpm = (state.verticalSpeed ?? 0) / FPM;
    g.gearDown = f.gearPos > 0.9;
    g.onGround = f.onGround;
    g.rollDeg = state.roll ?? 0;
    g.iasKt = f.ias / KT;
    g.crashed = f.crashed;
    g.terrainAhead = f.type === 'piston' ? null : this._lookAhead(state, dt);
    const msgs = this.gpws.update(g, dt);
    for (let i = 0; speak && i < msgs.length; i++) {
      const m = msgs[i];
      const item = { lines: [{ role: 'gpws', text: m.text, voiceKey: 'gpws' }], priority: m.priority, interrupt: true, kind: m.kind };
      if (m.whoop) {
        this.engine.play('whoop');
        this.delayed.push({ at: this.ctx.time.elapsed + 0.85, item });
      } else sp.enqueue(item);
    }
    if (!speak) this.delayed.length = 0;
    for (let i = this.delayed.length - 1; i >= 0; i--) {
      if (this.ctx.time.elapsed >= this.delayed[i].at) {
        sp.enqueue(this.delayed[i].item);
        this.delayed.splice(i, 1);
      }
    }
    // ATC (input/options objects reused every frame)
    const v = state.velocity;
    const p = state.position;
    const a = this._atcIn;
    a.x = p?.x ?? 0;
    a.z = p?.z ?? 0;
    a.altFt = (state.altitudeMSL ?? p?.y ?? 0) / FT;
    a.aglFt = g.aglFt;
    a.vsFpm = g.vsFpm;
    a.iasKt = g.iasKt;
    a.gsKt = f.groundSpeed / KT;
    a.heading = state.heading ?? 0;
    a.track = v && Math.hypot(v.x, v.z) > 3 ? headingFromDir(v.x, v.z) : a.heading;
    a.onGround = f.onGround;
    a.crashed = f.crashed;
    a.gearDown = g.gearDown;
    a.groundType = f.groundType;
    this._atcOpts.busy = speak ? sp.busy : false;
    const traffic = this.ctx.settings?.traffic === false ? NO_TRAFFIC : this.ctx.ambient?.aircraft ?? NO_TRAFFIC;
    const exchanges = this.atc.update(a, traffic, dt, this._atcOpts);
    for (let i = 0; speak && i < exchanges.length; i++) sp.enqueue(exchanges[i]);
  }

  /** AI aircraft the player could plausibly see: within 18 km and in front of the camera (or close). */
  _visible(a) {
    const dx = a.x - this._cam.x;
    const dy = (a.y ?? 0) - this._cam.y;
    const dz = a.z - this._cam.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > 18000) return false;
    if (d < 6000) return true;
    this._tmp.set(dx, dy, dz).applyQuaternion(this._camQi);
    return -this._tmp.z / d > 0.35; // within ~70° of the view direction
  }

  // --- frame ------------------------------------------------------------------------------------

  update(dt) {
    const ctx = this.ctx;
    const now = performance.now();
    const wall = Math.min(0.25, Math.max(0, (now - this.lastWall) / 1000));
    this.lastWall = now;
    const a = ctx.aircraft;
    if (!a?.state) return;
    if (a !== this.lastAircraft) {
      this.lastAircraft = a;
      this._onAircraftChanged(a);
    }
    if (!this.engine) {
      // no AudioContext yet (before the first gesture): keep the cheap bookkeeping that stats()
      // reports — engine type and listener geometry — current
      fillFrame(this.frame, a.state, a.config, this.track);
      const fw = this._fwd.set(0, 0, -1);
      if (a.state.quaternion) fw.applyQuaternion(a.state.quaternion);
      if (a.state.position) this._computeView(a.state.position, fw, ctx.cameraMode ?? 'chase', dt);
      return;
    }
    const t0 = performance.now();
    const state = a.state;
    const replay = this.replayActive || ctx.cameraMode === 'replay';
    const hidden = !this.opts.audioContext && typeof document !== 'undefined' && document.hidden;
    const paused = (ctx.paused && !replay) || hidden;
    this.engine.setPaused(paused);
    const realDt = dt > 0 ? dt : ctx.manual ? 0 : wall;
    const f = fillFrame(this.frame, state, a.config, this.track);

    // aircraft position/orientation: live, or the recorded moment matching the replayed visual
    let pos = state.position;
    const fwd = this._fwd.set(0, 0, -1);
    if (state.quaternion) fwd.applyQuaternion(state.quaternion);
    let stepDt = dt;
    if (replay && this.history.count > 10) {
      const holder = ctx.aircraftVisual?.holder;
      if (holder) {
        holder.getWorldPosition(this._ac);
        if (this._ac.distanceToSquared(state.position) > 0.25) {
          const idx = this.history.nearest(this._ac, this.replayIdx);
          if (idx >= 0) {
            const ev = this.replayIdx >= 0 && idx > this.replayIdx ? this.history.eventsBetween(this.replayIdx, idx) : [];
            this.replayIdx = idx;
            this.history.sample(idx, f, this._rpos, this._rfwd);
            pos = this._ac;
            fwd.set(this._rfwd.x, this._rfwd.y, this._rfwd.z);
            for (const e of ev) this.engine.event(e.name, e.data);
          }
        }
      }
      stepDt = dt > 0 ? dt : realDt;
    } else if (!paused) {
      this.history.record(ctx.time.elapsed, f, state.position, fwd, dt);
      this.replayIdx = -1;
    }

    this._computeView(pos, fwd, ctx.cameraMode ?? 'chase', stepDt);

    if (!paused && !replay) {
      for (const td of this.detector.update(f, dt, a.config?.gear?.wheels)) {
        this.engine.event('touchdown', td);
        this.history.event('touchdown', td);
      }
      if (f.crashed && !this.crashedHandled) this._crash(state.crashReason, state);
      if (this.pendingGear && ctx.time.elapsed >= this.pendingGear.at) {
        // no modelled transit (gearPosition snapped or missing) → simulate the motor run
        const g = this.pendingGear;
        this.pendingGear = null;
        if (f.retractable && (!f.hasGearTransit || f.gearPos === (g.down ? 1 : 0))) this.engine.event('gear', { down: g.down, type: f.type });
      }
    }

    // the camera moves on real frame time (also in pauses and replays): track its velocity for the
    // fly-by doppler every frame; a cut is handed to the fly-by voices on their next update
    const camDt = ctx.time?.dt > 0 ? ctx.time.dt : stepDt;
    if (this._trackCamera(camDt, this.view.jump)) this._trafficCut = true;
    this.engine.update(f, this.view, paused ? 0 : stepDt, realDt || 1 / 60);
    this.view.jump = false;
    if (!paused) {
      this._updateTraffic(stepDt, !(dt > 0), this._trafficCut);
      this._trafficCut = false;
    }
    // callouts / ATC / speech: a failure there must never take the sounds down with it (main.js
    // disables a system whose update throws) — report it, reset the speech queue, carry on
    try {
      if (!paused && !replay && dt > 0) this._voice(state, dt);
      this.speech?.update();
    } catch (err) {
      if (!this._voiceFailed) console.error('[audio] callouts/ATC failed — speech queue reset', err);
      this._voiceFailed = true;
      this.speech?.cancelAll();
    }

    const ms = performance.now() - t0;
    const pf = this.perf;
    pf.updateMs += (ms - pf.updateMs) * 0.05;
    pf.frames++;
    // worst frame over a rolling ~5 s window (speechSynthesis.speak can be slow in some browsers)
    pf.maxMs = Math.max(pf.maxMs, ms);
    if (++pf.maxWindow >= 300) {
      pf.maxPrev = pf.maxMs;
      pf.maxMs = 0;
      pf.maxWindow = 0;
    }
  }
}

/** @param {object} ctx engine context */
export async function init(ctx) {
  // synthesize the source material in a worker now, so the first gesture costs no frame time
  pregenerate();
  const sys = new AudioSystem(ctx);
  ctx.audio = sys.api;
  ctx.bus.emit('loading:progress', { label: 'Audio', fraction: 1 });
  return { update: (dt) => sys.update(dt) };
}

export { AudioSystem };
