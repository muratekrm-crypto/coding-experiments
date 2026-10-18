// Turns the flight model's state into a compact "audio frame" (pure, allocation-free), detects
// touchdowns per wheel, and records a short history of frames so an instant replay can play the
// sound of the replayed moment.
import { KT, clamp } from './curves.js';

/** Engine sound type for an aircraft config: 'piston' | 'turbofan' | 'fighter'. */
export function engineType(config) {
  if (!config) return 'piston';
  if (config.engine === 'piston') return 'piston';
  const s = `${config.id ?? ''} ${config.name ?? ''}`;
  if (/fa18|f-?18|hornet/i.test(s) || config.engineSpec?.afterburner === true || config.afterburner === true) return 'fighter';
  if (config.engine === 'jet' || /737|b737|boeing/i.test(s)) return 'turbofan';
  return 'piston';
}

/** Total dry max thrust (N) by type when the config has no usable number. */
const DEFAULT_MAX_THRUST = { piston: 2400, turbofan: 2 * 121000, fighter: 2 * 48900 };
/** Buffet onset AoA (deg) by type when the config has none. */
const AOA_ONSET = { piston: 13, turbofan: 11, fighter: 24 };

/** 1 g stall speed (kt) by type when the config has none. */
const STALL_KT = { piston: 40, turbofan: 115, fighter: 112 };

const GROUND_TYPES = ['runway', 'taxiway', 'apron', 'ground', 'grass', 'dirt', 'water'];

export function createFrame() {
  return {
    type: 'piston',
    rpm: 0,
    power: 0,
    thrust: 0,
    ab: 0,
    airspeed: 0,
    ias: 0,
    qNorm: 0,
    qStall: 0,
    aoa: 0,
    aoaOnset: 13,
    sideslip: 0,
    stallWarning: false,
    stall: false,
    overspeed: false,
    onGround: true,
    groundSpeed: 0,
    groundType: 'runway',
    gearPos: 1,
    gearDown: true,
    retractable: false,
    flaps: 0,
    speedbrake: 0,
    scraping: false,
    crashed: false,
    verticalSpeed: 0,
    altitudeAGL: 0,
    wheelCompression: null,
    noseIndex: -1,
    hasGearTransit: false,
    // (nothing about the listener: the voices feed the delay lines, and every listener effect —
    // directivity, cockpit balance, muffling, distance — is applied after them by the mixer)
  };
}

/**
 * Max DRY thrust (N, all engines) used to normalise state.thrust: 1 = full dry power, the
 * Hornet's afterburner reaches ~1.6. Reads config.engineSpec ({thrust per engine} for jets,
 * {staticThrust} for the piston) and falls back to type defaults.
 */
export function maxThrustOf(config, type) {
  const c = config ?? {};
  const e = c.engineSpec ?? {};
  const n = c.engineCount ?? 1;
  if (Number.isFinite(e.thrust) && e.thrust > 100) return e.thrust * n;
  if (Number.isFinite(e.staticThrust) && e.staticThrust > 100) return e.staticThrust * n;
  for (const v of [c.maxThrust, c.staticThrust]) if (Number.isFinite(v) && v > 100) return v;
  return DEFAULT_MAX_THRUST[type] ?? 1e5;
}

/** Index of the nose wheel in config.gear.wheels (most forward, z < −1 m), −1 if none. */
export function noseWheelIndex(config) {
  const w = config?.gear?.wheels;
  if (!Array.isArray(w) || w.length < 3) return -1;
  let best = -1;
  for (let i = 0; i < w.length; i++) if ((w[i].z ?? 0) < -1 && (best < 0 || w[i].z < w[best].z)) best = i;
  return best;
}

/**
 * Fills `f` from the flight `state` + `config`. `track` keeps per-aircraft adaptive values
 * ({ maxThrust }); create it with {} and reset it on aircraft change.
 */
export function fillFrame(f, state, config, track) {
  const type = engineType(config);
  f.type = type;
  if (!track.maxThrust) track.maxThrust = maxThrustOf(config, type);
  const s = state ?? {};
  f.rpm = clamp(Number.isFinite(s.engineRpm) ? s.engineRpm : s.throttle ?? 0, 0, 1.2);
  const thr = Number.isFinite(s.thrust) ? Math.abs(s.thrust) : NaN;
  if (Number.isFinite(thr)) {
    // units sanity: if the model reports far more than expected, adapt instead of saturating
    if (thr > track.maxThrust * 2.4) track.maxThrust = thr / 1.6;
    f.thrust = clamp(thr / track.maxThrust, 0, 1.7);
  } else {
    f.thrust = Math.pow(f.rpm, 2.5);
  }
  f.power = type === 'piston' ? clamp(Math.max(s.throttle ?? 0, f.thrust * 0.8)) : f.thrust;
  f.ab = clamp(s.afterburner ?? 0);
  f.airspeed = Math.max(0, s.airspeed ?? 0);
  f.ias = Math.max(0, s.ias ?? f.airspeed);
  f.qNorm = (f.ias / 70) * (f.ias / 70);
  const vs1 = (config?.vSpeeds?.stall ?? STALL_KT[type]) * KT;
  f.qStall = (f.ias / vs1) * (f.ias / vs1);
  f.aoa = s.aoa ?? 0;
  f.aoaOnset = config?.aoaBuffet ?? config?.stallAoa ?? AOA_ONSET[type];
  f.sideslip = s.sideslip ?? 0;
  f.stallWarning = !!s.stallWarning;
  f.stall = !!s.stall;
  // overspeed clacker (jets): beyond VMO/VNE (kt IAS) or MMO
  const vne = config?.vSpeeds?.vne ?? config?.vSpeeds?.vmo ?? null;
  const mmo = config?.vSpeeds?.mmo ?? null;
  f.overspeed = type !== 'piston' && ((Number.isFinite(vne) && f.ias / KT > vne + 2) || (Number.isFinite(mmo) && (s.mach ?? 0) > mmo + 0.01));
  f.onGround = !!s.onGround;
  f.groundSpeed = Math.max(0, s.groundSpeed ?? 0);
  f.groundType = s.groundType ?? (f.onGround ? 'runway' : 'ground');
  f.retractable = !!config?.retractableGear;
  f.hasGearTransit = Number.isFinite(s.gearPosition);
  f.gearDown = s.gearDown ?? true;
  f.gearPos = f.hasGearTransit ? clamp(s.gearPosition) : f.gearDown ? 1 : 0;
  f.flaps = clamp(s.flaps ?? 0);
  f.speedbrake = clamp(s.speedbrake ?? 0);
  f.scraping = !!s.scraping;
  f.crashed = !!s.crashed;
  f.verticalSpeed = s.verticalSpeed ?? 0;
  f.altitudeAGL = s.altitudeAGL ?? 0;
  f.wheelCompression = Array.isArray(s.gearCompression) && s.gearCompression.length ? s.gearCompression : null;
  if (track.noseIndex === undefined) track.noseIndex = noseWheelIndex(config);
  f.noseIndex = track.noseIndex;
  if (f.crashed) {
    // The flight model stops integrating once crashed and leaves airspeed / AoA / ground speed /
    // scraping frozen at their pre-impact values: the wreck is at rest, so nothing may keep
    // blowing, buffeting, rolling or scraping (the crash one-shot carries the impact itself).
    f.airspeed = 0;
    f.ias = 0;
    f.qNorm = 0;
    f.qStall = 0;
    f.aoa = 0;
    f.sideslip = 0;
    f.groundSpeed = 0;
    f.verticalSpeed = 0;
    f.stallWarning = false;
    f.stall = false;
    f.overspeed = false;
    f.scraping = false;
    f.speedbrake = 0;
  }
  return f;
}

/**
 * Touchdown detection. Prefers per-wheel contact (gearCompression) → separate main-gear and
 * nose-wheel chirps; falls back to onGround transitions; bus 'aircraft:touchdown' events are
 * merged by the caller via noteBusEvent() so nothing is triggered twice.
 */
export function createTouchdownDetector() {
  const s = { wheelAir: [], vsHist: new Float32Array(8), vsN: 0, vsI: 0, wasOnGround: true, airTime: 0, busAt: -1e9, t: 0, usesWheels: false };
  const out = []; // reused: the caller consumes the events immediately
  return {
    reset(onGround = true) {
      s.wheelAir.length = 0;
      s.wasOnGround = onGround;
      s.airTime = 0;
      s.vsN = 0;
      s.vsI = 0;
      s.usesWheels = false;
    },
    noteBusEvent() {
      s.busAt = s.t;
    },
    get usesWheels() {
      return s.usesWheels;
    },
    /**
     * @param {object} f audio frame; wheels = config.gear.wheels (body frame) to tell the nose wheel
     * @returns {{sink:number, groundSpeed:number, scale:number, groundType:string}[]} touchdowns this frame
     */
    update(f, dt, wheels) {
      s.t += dt;
      out.length = 0;
      // recent max sink rate (VS drops as soon as the struts compress): 8-frame ring buffer
      s.vsHist[s.vsI] = f.verticalSpeed;
      s.vsI = (s.vsI + 1) % s.vsHist.length;
      s.vsN = Math.min(s.vsHist.length, s.vsN + 1);
      let sink = 0;
      for (let i = 0; i < s.vsN; i++) sink = Math.max(sink, -s.vsHist[i]);
      const comp = f.wheelCompression;
      if (comp) {
        let mains = 0;
        let nose = 0;
        for (let i = 0; i < comp.length; i++) {
          const c = comp[i] > 0.002;
          if (c) s.usesWheels = true;
          const air = s.wheelAir[i] ?? 0;
          if (c && air > 0.3 && !f.crashed) {
            const isNose = wheels?.[i] ? wheels[i].z < -1 : comp.length >= 3 && i === 0;
            if (isNose) nose++;
            else mains++;
          }
          s.wheelAir[i] = c ? 0 : air + dt;
        }
        if (s.usesWheels) {
          if (mains) out.push({ sink, groundSpeed: f.groundSpeed, scale: mains > 1 ? 1 : 0.8, groundType: f.groundType });
          if (nose) out.push({ sink: sink * 0.7, groundSpeed: f.groundSpeed, scale: 0.55, groundType: f.groundType });
        }
      }
      if (!s.usesWheels) {
        if (f.onGround && !s.wasOnGround && s.airTime > 0.5 && s.t - s.busAt > 0.3 && !f.crashed) {
          out.push({ sink, groundSpeed: f.groundSpeed, scale: 1, groundType: f.groundType });
        }
      }
      s.airTime = f.onGround ? 0 : s.airTime + dt;
      s.wasOnGround = f.onGround;
      return out;
    },
  };
}

const FIELDS = ['rpm', 'power', 'thrust', 'ab', 'airspeed', 'ias', 'qNorm', 'qStall', 'aoa', 'sideslip', 'groundSpeed', 'gearPos', 'flaps', 'speedbrake', 'verticalSpeed', 'altitudeAGL'];
const FLAGS = ['stallWarning', 'stall', 'overspeed', 'onGround', 'scraping', 'crashed', 'gearDown'];

/**
 * Ring buffer of recent audio frames + positions (for instant replay). Allocation-free after
 * construction. Events (touchdown/crash) are stored with their sample index.
 */
export function createHistory(seconds = 40, hz = 20) {
  const n = Math.round(seconds * hz);
  const num = FIELDS.map(() => new Float32Array(n));
  const flg = new Uint8Array(n);
  const gtype = new Uint8Array(n);
  const pos = new Float64Array(n * 3);
  const fwd = new Float32Array(n * 3);
  const times = new Float64Array(n);
  let head = 0; // next write slot
  let count = 0;
  let acc = 0;
  let seq = 0; // monotonically increasing sample number
  const events = []; // { seq, name, data }

  return {
    get count() {
      return count;
    },
    /** Records one sample every 1/hz seconds of simulation time. */
    record(t, f, p, forward, dt) {
      acc += dt;
      if (acc < 1 / hz && count) return false;
      acc = 0;
      for (let k = 0; k < FIELDS.length; k++) num[k][head] = f[FIELDS[k]];
      let b = 0;
      for (let k = 0; k < FLAGS.length; k++) if (f[FLAGS[k]]) b |= 1 << k;
      flg[head] = b;
      gtype[head] = Math.max(0, GROUND_TYPES.indexOf(f.groundType));
      pos[head * 3] = p.x;
      pos[head * 3 + 1] = p.y;
      pos[head * 3 + 2] = p.z;
      fwd[head * 3] = forward.x;
      fwd[head * 3 + 1] = forward.y;
      fwd[head * 3 + 2] = forward.z;
      times[head] = t;
      head = (head + 1) % n;
      count = Math.min(n, count + 1);
      seq++;
      while (events.length && events[0].seq < seq - n) events.shift();
      return true;
    },
    /** Attaches an event to the latest sample. */
    event(name, data) {
      events.push({ seq: seq, name, data });
    },
    /** Index (0 = oldest) of the sample nearest to p, searching ±window around `hint` first. */
    nearest(p, hint = -1, window = 30) {
      if (!count) return -1;
      let best = -1;
      let bestD = Infinity;
      const scan = (a, b) => {
        for (let i = Math.max(0, a); i <= Math.min(count - 1, b); i++) {
          const j = ((head - count + i) % n + n) % n;
          const dx = pos[j * 3] - p.x;
          const dy = pos[j * 3 + 1] - p.y;
          const dz = pos[j * 3 + 2] - p.z;
          const d = dx * dx + dy * dy + dz * dz;
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
      };
      if (hint >= 0) scan(hint - 2, hint + window);
      if (best < 0 || bestD > 400) scan(0, count - 1);
      return best;
    },
    /** Writes sample i (0 = oldest) into frame f; returns {pos, forward} views (reused objects). */
    sample(i, f, outPos, outFwd) {
      const j = ((head - count + i) % n + n) % n;
      for (let k = 0; k < FIELDS.length; k++) f[FIELDS[k]] = num[k][j];
      for (let k = 0; k < FLAGS.length; k++) f[FLAGS[k]] = !!(flg[j] & (1 << k));
      f.groundType = GROUND_TYPES[gtype[j]];
      f.wheelCompression = null;
      if (outPos) {
        outPos.x = pos[j * 3];
        outPos.y = pos[j * 3 + 1];
        outPos.z = pos[j * 3 + 2];
      }
      if (outFwd) {
        outFwd.x = fwd[j * 3];
        outFwd.y = fwd[j * 3 + 1];
        outFwd.z = fwd[j * 3 + 2];
      }
      return f;
    },
    /** Events whose sample lies in (fromIdx, toIdx] (indices 0 = oldest). */
    eventsBetween(fromIdx, toIdx) {
      const base = seq - count; // seq of index 0
      return events.filter((e) => e.seq - 1 - base > fromIdx && e.seq - 1 - base <= toIdx);
    },
    clear() {
      head = 0;
      count = 0;
      events.length = 0;
    },
  };
}
