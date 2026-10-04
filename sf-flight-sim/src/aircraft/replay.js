// Instant replay: a ring buffer of the last ~30 s of the player's flight state (fixed 30 Hz
// samples, interpolated on playback) plus discrete events (touchdown, crash) so effects replay at
// the right moments. Pure logic (no DOM / GPU) — unit tested in replay.test.js.
import * as THREE from 'three';

const MAX_WHEELS = 6;
const FIELDS = [
  't', 'px', 'py', 'pz', 'qx', 'qy', 'qz', 'qw', 'vx', 'vy', 'vz',
  'elev', 'ail', 'rud', 'flapsAngle', 'gearPosition', 'steering', 'speedbrake', 'engineRpm', 'afterburner',
  'throttle', 'onGround', 'groundSpeed', 'airspeed', 'lightsOn', 'scraping', 'crashed', 'aoa', 'gForce',
  'altitudeMSL', 'altitudeAGL', 'verticalSpeed', 'water', 'brake',
];
const F = Object.fromEntries(FIELDS.map((k, i) => [k, i]));
const NC = FIELDS.length; // first wheel-compression slot
const STRIDE = NC + MAX_WHEELS;

/** A fresh visual-state object (same shape the models read from the live flight state). */
export function createVisualState(nWheels = 3) {
  return {
    surfaces: { elevator: 0, aileron: 0, rudder: 0 },
    flapsAngle: 0,
    gearPosition: 1,
    gearCompression: new Array(nWheels).fill(0),
    steering: 0,
    speedbrake: 0,
    engineRpm: 0,
    afterburner: 0,
    throttle: 0,
    onGround: true,
    groundSpeed: 0,
    airspeed: 0,
    lightsOn: true,
    scraping: false,
    crashed: false,
    aoa: 0,
    gForce: 1,
    altitudeMSL: 0,
    altitudeAGL: 0,
    verticalSpeed: 0,
    groundType: 'ground',
    brake: 0,
  };
}

const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();

export class ReplayBuffer {
  /**
   * @param {{duration?:number, rate?:number}} o duration (s) kept, sample rate (Hz)
   */
  constructor({ duration = 30, rate = 30 } = {}) {
    this.duration = duration;
    this.rate = rate;
    this.capacity = Math.ceil(duration * rate) + 2;
    this.data = new Float64Array(this.capacity * STRIDE);
    this.head = 0; // next write slot
    this.count = 0;
    this.events = [];
    this.lastT = -Infinity;
  }

  clear() {
    this.head = 0;
    this.count = 0;
    this.events.length = 0;
    this.lastT = -Infinity;
  }

  /** Oldest / newest recorded times (s). */
  get startTime() {
    return this.count ? this.data[this.slot(0) * STRIDE + F.t] : 0;
  }

  get endTime() {
    return this.count ? this.data[this.slot(this.count - 1) * STRIDE + F.t] : 0;
  }

  get length() {
    return this.endTime - this.startTime;
  }

  /** ring slot of the i-th oldest frame */
  slot(i) {
    return (this.head - this.count + i + this.capacity * 2) % this.capacity;
  }

  /**
   * Records a sample of the flight state at time t (s, monotonic). Samples closer than 1/rate to
   * the previous one are skipped. Returns true when a sample was stored.
   */
  record(t, s) {
    if (t < this.lastT) this.clear(); // time went backwards (reset): start over
    if (this.count && t - this.lastT < 1 / this.rate - 1e-6) return false;
    this.lastT = t;
    const o = this.head * STRIDE;
    const d = this.data;
    d[o + F.t] = t;
    d[o + F.px] = s.position.x;
    d[o + F.py] = s.position.y;
    d[o + F.pz] = s.position.z;
    d[o + F.qx] = s.quaternion.x;
    d[o + F.qy] = s.quaternion.y;
    d[o + F.qz] = s.quaternion.z;
    d[o + F.qw] = s.quaternion.w;
    d[o + F.vx] = s.velocity?.x ?? 0;
    d[o + F.vy] = s.velocity?.y ?? 0;
    d[o + F.vz] = s.velocity?.z ?? 0;
    d[o + F.elev] = s.surfaces?.elevator ?? 0;
    d[o + F.ail] = s.surfaces?.aileron ?? 0;
    d[o + F.rud] = s.surfaces?.rudder ?? 0;
    d[o + F.flapsAngle] = s.flapsAngle ?? 0;
    d[o + F.gearPosition] = s.gearPosition ?? 1;
    d[o + F.steering] = s.steering ?? 0;
    d[o + F.speedbrake] = s.speedbrake ?? 0;
    d[o + F.engineRpm] = s.engineRpm ?? 0;
    d[o + F.afterburner] = s.afterburner ?? 0;
    d[o + F.throttle] = s.throttle ?? 0;
    d[o + F.onGround] = s.onGround ? 1 : 0;
    d[o + F.groundSpeed] = s.groundSpeed ?? 0;
    d[o + F.airspeed] = s.airspeed ?? 0;
    d[o + F.lightsOn] = s.lightsOn === false ? 0 : 1;
    d[o + F.scraping] = s.scraping ? 1 : 0;
    d[o + F.crashed] = s.crashed ? 1 : 0;
    d[o + F.aoa] = s.aoa ?? 0;
    d[o + F.gForce] = s.gForce ?? 1;
    d[o + F.altitudeMSL] = s.altitudeMSL ?? s.position.y;
    d[o + F.altitudeAGL] = s.altitudeAGL ?? 0;
    d[o + F.verticalSpeed] = s.verticalSpeed ?? 0;
    d[o + F.water] = s.groundType === 'water' ? 1 : 0;
    d[o + F.brake] = s.brake ?? 0;
    const gc = s.gearCompression;
    for (let w = 0; w < MAX_WHEELS; w++) d[o + NC + w] = gc?.[w] ?? 0;
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) this.count++;
    // forget events that fell out of the window
    const t0 = this.startTime;
    while (this.events.length && this.events[0].t < t0 - 1) this.events.shift();
    return true;
  }

  /** Marks a discrete event (e.g. 'touchdown', 'crash') at time t. */
  event(t, type, data = null) {
    this.events.push({ t, type, data });
  }

  /** Events with t0 < t <= t1. */
  eventsBetween(t0, t1, out = []) {
    out.length = 0;
    for (const e of this.events) if (e.t > t0 && e.t <= t1) out.push(e);
    return out;
  }

  /** Index (0 = oldest) of the last frame with time <= t. */
  find(t) {
    let lo = 0;
    let hi = this.count - 1;
    const d = this.data;
    if (hi < 0) return -1;
    if (t <= d[this.slot(0) * STRIDE]) return 0;
    if (t >= d[this.slot(hi) * STRIDE]) return hi;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (d[this.slot(m) * STRIDE] <= t) lo = m;
      else hi = m;
    }
    return lo;
  }

  /**
   * Interpolated sample at time t.
   * @param {number} t
   * @param {{position:THREE.Vector3, quaternion:THREE.Quaternion, velocity:THREE.Vector3}} pose filled
   * @param {object} vs visual state (createVisualState) filled
   * @returns {boolean} false when the buffer is empty
   */
  sample(t, pose, vs) {
    if (!this.count) return false;
    const i = this.find(t);
    const j = Math.min(i + 1, this.count - 1);
    const d = this.data;
    const a = this.slot(i) * STRIDE;
    const b = this.slot(j) * STRIDE;
    const ta = d[a];
    const tb = d[b];
    const f = tb > ta ? Math.min(Math.max((t - ta) / (tb - ta), 0), 1) : 0;
    const L = (k) => d[a + k] + (d[b + k] - d[a + k]) * f;
    const N = (k) => (f < 0.5 ? d[a + k] : d[b + k]);
    if (pose) {
      pose.position.set(L(F.px), L(F.py), L(F.pz));
      _qa.set(d[a + F.qx], d[a + F.qy], d[a + F.qz], d[a + F.qw]);
      _qb.set(d[b + F.qx], d[b + F.qy], d[b + F.qz], d[b + F.qw]);
      pose.quaternion.slerpQuaternions(_qa, _qb, f);
      pose.velocity?.set(L(F.vx), L(F.vy), L(F.vz));
    }
    if (vs) {
      vs.surfaces.elevator = L(F.elev);
      vs.surfaces.aileron = L(F.ail);
      vs.surfaces.rudder = L(F.rud);
      vs.flapsAngle = L(F.flapsAngle);
      vs.gearPosition = L(F.gearPosition);
      vs.steering = L(F.steering);
      vs.speedbrake = L(F.speedbrake);
      vs.engineRpm = L(F.engineRpm);
      vs.afterburner = L(F.afterburner);
      vs.throttle = L(F.throttle);
      vs.onGround = N(F.onGround) > 0.5;
      vs.groundSpeed = L(F.groundSpeed);
      vs.airspeed = L(F.airspeed);
      vs.lightsOn = N(F.lightsOn) > 0.5;
      vs.scraping = N(F.scraping) > 0.5;
      vs.crashed = N(F.crashed) > 0.5;
      vs.aoa = L(F.aoa);
      vs.gForce = L(F.gForce);
      vs.altitudeMSL = L(F.altitudeMSL);
      vs.altitudeAGL = L(F.altitudeAGL);
      vs.verticalSpeed = L(F.verticalSpeed);
      vs.groundType = N(F.water) > 0.5 ? 'water' : 'ground';
      vs.brake = L(F.brake);
      const gc = vs.gearCompression;
      for (let w = 0; w < gc.length && w < MAX_WHEELS; w++) gc[w] = L(NC + w);
    }
    return true;
  }
}

/**
 * Playback controller. Starting a replay pauses the sim (ctx.paused) and remembers the previous
 * pause state; stopping restores it. Emits `replay:state {active, duration}`.
 */
export class ReplayController {
  constructor(ctx, buffer = new ReplayBuffer()) {
    this.ctx = ctx;
    this.buffer = buffer;
    this.active = false;
    this.time = 0;
    this.speed = 1;
    this.prevPaused = false;
    this.startAt = 0;
    this.endAt = 0;
    this.pose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3() };
    this._ev = [];
  }

  get duration() {
    return this.endAt - this.startAt;
  }

  /** seconds into the replay */
  get elapsed() {
    return this.time - this.startAt;
  }

  canStart() {
    return this.buffer.count >= 20 && this.buffer.length > 1;
  }

  start() {
    if (this.active) return true;
    if (!this.canStart()) return false;
    this.active = true;
    this.startAt = this.buffer.startTime;
    this.endAt = this.buffer.endTime;
    this.time = this.startAt;
    this.prevPaused = !!this.ctx.paused;
    this.ctx.paused = true;
    this.ctx.bus?.emit('replay:state', { active: true, duration: this.duration });
    return true;
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    this.ctx.paused = this.prevPaused;
    this.ctx.bus?.emit('replay:state', { active: false });
  }

  toggle() {
    return this.active ? (this.stop(), false) : this.start();
  }

  /**
   * Advances playback by real seconds; fills pose + vs. Returns the events passed this step, or
   * null when the replay just ended (and was stopped).
   */
  advance(dt, vs) {
    if (!this.active) return null;
    const t0 = this.time;
    this.time = Math.min(this.time + Math.max(dt, 0) * this.speed, this.endAt);
    this.buffer.sample(this.time, this.pose, vs);
    const ev = this.buffer.eventsBetween(t0 === this.startAt ? t0 - 1e-6 : t0, this.time, this._ev);
    if (this.time >= this.endAt - 1e-9 && dt > 0) {
      this.stop();
      return null;
    }
    return ev;
  }

  /** Pose at an arbitrary replay time (for cinematic camera planning). */
  poseAt(t, out) {
    this.buffer.sample(Math.min(Math.max(t, this.startAt), this.endAt), out, null);
    return out;
  }
}
