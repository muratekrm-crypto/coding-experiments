// Instant-replay recorder/player: a fixed-size ring buffer of aircraft states (typed arrays, no
// per-frame allocation) holding the last `seconds` of flight, sampled at most `rate` Hz, plus a
// small event log (touchdowns). Playback interpolates positions/scalars and slerps attitude into a
// state-shaped object that the visual model consumes exactly like the live flight state.
import * as THREE from 'three';

// Scalars recorded every sample (nested `surfaces.*` handled explicitly).
const SCALARS = [
  'flaps', 'flapsAngle', 'gearPosition', 'steering', 'speedbrake', 'engineRpm', 'throttle', 'afterburner',
  'airspeed', 'ias', 'groundSpeed', 'verticalSpeed', 'aoa', 'gForce', 'altitudeAGL', 'altitudeMSL',
  'heading', 'pitch', 'roll', 'mach', 'brake', 'sideslip',
];
const SURF = ['elevator', 'aileron', 'rudder'];
const FLAGS = ['onGround', 'crashed', 'lightsOn', 'scraping', 'stallWarning', 'gearDown', 'stall', 'parkingBrake'];
const MAX_WHEELS = 8;
const NS = SCALARS.length + SURF.length + MAX_WHEELS;

/** Creates an empty state-shaped object for playback. */
export function createReplayState() {
  const s = {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    velocity: new THREE.Vector3(),
    angularVelocity: new THREE.Vector3(),
    surfaces: { elevator: 0, aileron: 0, rudder: 0 },
    gearCompression: new Array(MAX_WHEELS).fill(0),
    crashReason: null,
    replay: true,
    time: 0,
  };
  for (const k of SCALARS) s[k] = 0;
  for (const k of FLAGS) s[k] = false;
  return s;
}

export class ReplayBuffer {
  /**
   * @param {{seconds?:number, rate?:number}} [o] window length (s) and max sample rate (Hz)
   */
  constructor({ seconds = 30, rate = 120 } = {}) {
    this.seconds = seconds;
    this.minInterval = 1 / rate;
    this.capacity = Math.ceil(seconds * rate) + 4;
    const c = this.capacity;
    this.T = new Float64Array(c);
    this.pos = new Float64Array(c * 3);
    this.quat = new Float32Array(c * 4);
    this.vel = new Float32Array(c * 3);
    this.avel = new Float32Array(c * 3);
    this.sc = new Float32Array(c * NS);
    this.flags = new Uint8Array(c);
    this.events = [];
    this.crashReason = null;
    this.clear();
  }

  clear() {
    this.head = 0; // next write slot
    this.count = 0;
    this.time = 0; // recording clock (s)
    this.lastT = -Infinity;
    this.events.length = 0;
    this.crashReason = null;
  }

  /** Oldest time available inside the window. */
  get startTime() {
    if (!this.count) return 0;
    const first = this.T[this._phys(0)];
    return Math.max(first, this.endTime - this.seconds);
  }

  get endTime() {
    return this.count ? this.T[this._phys(this.count - 1)] : 0;
  }

  get duration() {
    return this.count > 1 ? this.endTime - this.startTime : 0;
  }

  _phys(k) {
    return (this.head - this.count + k + this.capacity) % this.capacity;
  }

  /** Records a state after the sim advanced by dt (> 0). */
  record(state, dt) {
    this.time += dt;
    if (this.count && this.time - this.lastT < this.minInterval * 0.999) {
      // too soon: overwrite the newest sample in place (keeps the freshest pose)
      this._write((this.head - 1 + this.capacity) % this.capacity, state, this.lastT);
      return;
    }
    this._write(this.head, state, this.time);
    this.lastT = this.time;
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) this.count++;
    if (state.crashed && state.crashReason) this.crashReason = state.crashReason;
    // forget events that fell out of the window
    const t0 = this.startTime;
    while (this.events.length && this.events[0].t < t0) this.events.shift();
  }

  _write(i, s, t) {
    this.T[i] = t;
    const p = s.position;
    this.pos[i * 3] = p.x;
    this.pos[i * 3 + 1] = p.y;
    this.pos[i * 3 + 2] = p.z;
    const q = s.quaternion;
    this.quat[i * 4] = q.x;
    this.quat[i * 4 + 1] = q.y;
    this.quat[i * 4 + 2] = q.z;
    this.quat[i * 4 + 3] = q.w;
    const v = s.velocity;
    this.vel[i * 3] = v?.x ?? 0;
    this.vel[i * 3 + 1] = v?.y ?? 0;
    this.vel[i * 3 + 2] = v?.z ?? 0;
    const w = s.angularVelocity;
    this.avel[i * 3] = w?.x ?? 0;
    this.avel[i * 3 + 1] = w?.y ?? 0;
    this.avel[i * 3 + 2] = w?.z ?? 0;
    const o = i * NS;
    for (let k = 0; k < SCALARS.length; k++) {
      const val = s[SCALARS[k]];
      this.sc[o + k] = Number.isFinite(val) ? val : typeof val === 'boolean' ? +val : 0;
    }
    const surf = s.surfaces;
    for (let k = 0; k < SURF.length; k++) this.sc[o + SCALARS.length + k] = surf?.[SURF[k]] ?? 0;
    const gc = s.gearCompression;
    for (let k = 0; k < MAX_WHEELS; k++) this.sc[o + SCALARS.length + SURF.length + k] = gc?.[k] ?? 0;
    let f = 0;
    for (let k = 0; k < FLAGS.length; k++) if (s[FLAGS[k]]) f |= 1 << k;
    this.flags[i] = f;
  }

  /** Logs a discrete event (e.g. touchdown) at the current recording time. */
  event(type, payload = null) {
    this.events.push({ t: this.time, type, payload });
  }

  /** Events with t in (t0, t1]. */
  eventsBetween(t0, t1, out = []) {
    out.length = 0;
    for (const e of this.events) if (e.t > t0 && e.t <= t1) out.push(e);
    return out;
  }

  /** Chronological index k of the last sample with T <= t (clamped). */
  _find(t) {
    let lo = 0;
    let hi = this.count - 1;
    if (t <= this.T[this._phys(0)]) return 0;
    if (t >= this.T[this._phys(hi)]) return hi;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.T[this._phys(mid)] <= t) lo = mid;
      else hi = mid;
    }
    return lo;
  }

  /** Interpolated state at recording time t → out (from createReplayState()). */
  sample(t, out) {
    if (!this.count) return out;
    const k = this._find(t);
    const i = this._phys(k);
    const j = this._phys(Math.min(k + 1, this.count - 1));
    const t0 = this.T[i];
    const t1 = this.T[j];
    const f = t1 > t0 ? Math.min(Math.max((t - t0) / (t1 - t0), 0), 1) : 0;
    const L = (a, b) => a + (b - a) * f;
    out.position.set(L(this.pos[i * 3], this.pos[j * 3]), L(this.pos[i * 3 + 1], this.pos[j * 3 + 1]), L(this.pos[i * 3 + 2], this.pos[j * 3 + 2]));
    _qa.set(this.quat[i * 4], this.quat[i * 4 + 1], this.quat[i * 4 + 2], this.quat[i * 4 + 3]);
    _qb.set(this.quat[j * 4], this.quat[j * 4 + 1], this.quat[j * 4 + 2], this.quat[j * 4 + 3]);
    out.quaternion.slerpQuaternions(_qa, _qb, f);
    out.velocity.set(L(this.vel[i * 3], this.vel[j * 3]), L(this.vel[i * 3 + 1], this.vel[j * 3 + 1]), L(this.vel[i * 3 + 2], this.vel[j * 3 + 2]));
    out.angularVelocity.set(L(this.avel[i * 3], this.avel[j * 3]), L(this.avel[i * 3 + 1], this.avel[j * 3 + 1]), L(this.avel[i * 3 + 2], this.avel[j * 3 + 2]));
    const oi = i * NS;
    const oj = j * NS;
    for (let k2 = 0; k2 < SCALARS.length; k2++) out[SCALARS[k2]] = L(this.sc[oi + k2], this.sc[oj + k2]);
    for (let k2 = 0; k2 < SURF.length; k2++) out.surfaces[SURF[k2]] = L(this.sc[oi + SCALARS.length + k2], this.sc[oj + SCALARS.length + k2]);
    for (let k2 = 0; k2 < MAX_WHEELS; k2++) {
      const o = SCALARS.length + SURF.length + k2;
      out.gearCompression[k2] = L(this.sc[oi + o], this.sc[oj + o]);
    }
    const fl = f < 0.5 ? this.flags[i] : this.flags[j];
    for (let k2 = 0; k2 < FLAGS.length; k2++) out[FLAGS[k2]] = !!(fl & (1 << k2));
    out.crashReason = out.crashed ? this.crashReason : null;
    out.time = t;
    return out;
  }

  /** Position at time t (cheap, for camera planning). */
  positionAt(t, out) {
    const k = this._find(t);
    const i = this._phys(k);
    const j = this._phys(Math.min(k + 1, this.count - 1));
    const t0 = this.T[i];
    const t1 = this.T[j];
    const f = t1 > t0 ? Math.min(Math.max((t - t0) / (t1 - t0), 0), 1) : 0;
    return out.set(
      this.pos[i * 3] + (this.pos[j * 3] - this.pos[i * 3]) * f,
      this.pos[i * 3 + 1] + (this.pos[j * 3 + 1] - this.pos[i * 3 + 1]) * f,
      this.pos[i * 3 + 2] + (this.pos[j * 3 + 2] - this.pos[i * 3 + 2]) * f,
    );
  }

  velocityAt(t, out) {
    const i = this._phys(this._find(t));
    return out.set(this.vel[i * 3], this.vel[i * 3 + 1], this.vel[i * 3 + 2]);
  }

  /** First time in [t0, t1] where the flag `name` becomes true (or null). */
  findFlagRise(name, t0 = this.startTime, t1 = this.endTime) {
    const bit = 1 << FLAGS.indexOf(name);
    let prev = null;
    for (let k = this._find(t0); k < this.count; k++) {
      const i = this._phys(k);
      if (this.T[i] > t1) break;
      const on = !!(this.flags[i] & bit);
      if (prev === false && on) return this.T[i];
      prev = on;
    }
    return null;
  }
}

const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();

/**
 * Playback controller over a ReplayBuffer: loops the window, reports events crossed.
 */
export class ReplayPlayer {
  constructor(buffer) {
    this.buffer = buffer;
    this.state = createReplayState();
    this.active = false;
    this.t = 0;
    this.t0 = 0;
    this.t1 = 0;
    this.loops = 0;
    this.speed = 1;
    this._events = [];
    this.onLoop = null;
  }

  /** Starts playback of the current window. Returns false when there is nothing to play. */
  start() {
    const b = this.buffer;
    if (b.count < 2 || b.duration < 0.5) return false;
    this.t0 = b.startTime;
    this.t1 = b.endTime;
    this.t = this.t0;
    this.loops = 0;
    this.active = true;
    b.sample(this.t, this.state);
    return true;
  }

  stop() {
    this.active = false;
  }

  /** Advances playback by dt real seconds; returns { state, events, looped }. */
  step(dt) {
    const prev = this.t;
    this.t += dt * this.speed;
    let looped = false;
    // hold the last frame briefly before looping (lets a crash fireball play out)
    if (this.t > this.t1 + 3) {
      this.t = this.t0;
      this.loops++;
      looped = true;
      this.onLoop?.();
    }
    this.buffer.sample(Math.min(this.t, this.t1), this.state);
    this.buffer.eventsBetween(looped ? this.t0 - 1 : prev, this.t, this._events);
    return { state: this.state, events: this._events, looped };
  }

  get progress() {
    return this.t1 > this.t0 ? (Math.min(this.t, this.t1) - this.t0) / (this.t1 - this.t0) : 0;
  }
}
