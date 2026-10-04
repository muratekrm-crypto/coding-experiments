// Turns the flight state into the numbers the HUD draws (one reused object, no per-frame allocation):
// flight path vector, ground track, IAS trend, ground elevation, V-speeds, engine & systems.
import { KT } from '../core/geo.js';
import { bankLimitFor } from './warnings.js';

const RAD = 180 / Math.PI;

/** Rotates world vector (vx,vy,vz) into the body frame with the conjugate of body->world quaternion q. */
export function worldToBody(q, vx, vy, vz, out) {
  // same formula as THREE.Vector3.applyQuaternion, with the conjugate (inverse) rotation
  const qx = -q.x;
  const qy = -q.y;
  const qz = -q.z;
  const qw = q.w;
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  out.x = vx + qw * tx + qy * tz - qz * ty;
  out.y = vy + qw * ty + qz * tx - qx * tz;
  out.z = vz + qw * tz + qx * ty - qy * tx;
  return out;
}

/**
 * Flight path vector angles (deg) in the body frame: x = right of the nose, y = above the nose.
 * Body frame: nose -Z, up +Y, right +X.
 */
export function fpvAngles(q, vel, out) {
  const b = worldToBody(q, vel.x, vel.y, vel.z, out);
  const fwd = -b.z;
  const x = Math.atan2(b.x, Math.max(fwd, 1e-3)) * RAD;
  const y = Math.atan2(b.y, Math.max(fwd, 1e-3)) * RAD;
  out.x = x;
  out.y = y;
  return out;
}

/** Ground track (deg true) of a world velocity, or null when nearly stationary. */
export function trackOf(vx, vz, minSpeed = 2) {
  if (Math.hypot(vx, vz) < minSpeed) return null;
  return ((Math.atan2(vx, -vz) * RAD) % 360 + 360) % 360;
}

/**
 * Stall speed (kt, 1 g) for the current flap angle: the flight model's per-detent table
 * (config.stallSpeeds, interpolated by flap angle while the flaps travel), else a linear blend of
 * vSpeeds.stallClean → vSpeeds.stall by flap fraction. 0 when unknown.
 */
export function stallSpeedKt(cfg, flapsAngle, flapsFrac) {
  const tab = cfg?.stallSpeeds;
  const det = cfg?.flapDetents;
  if (tab?.length && det?.length === tab.length) {
    const a = flapsAngle ?? 0;
    if (!(a > det[0])) return tab[0];
    for (let i = 1; i < det.length; i++) {
      if (a <= det[i]) {
        const span = det[i] - det[i - 1];
        const f = span > 0 ? (a - det[i - 1]) / span : 1;
        return tab[i - 1] + (tab[i] - tab[i - 1]) * f;
      }
    }
    return tab[tab.length - 1];
  }
  const vs = cfg?.vSpeeds;
  if (!vs?.stall && !vs?.stallClean) return 0;
  const sc = vs.stallClean ?? vs.stall;
  const sf = vs.stall ?? sc;
  const k = Math.min(1, Math.max(0, flapsFrac ?? 0));
  return sc + (sf - sc) * k;
}

export function createHudData() {
  const d = {
    units: 'imperial',
    ias: 0,
    gs: 0,
    alt: 0,
    agl: 0,
    vs: 0,
    heading: 0,
    track: 0,
    pitch: 0,
    roll: 0,
    slip: 0,
    aoa: 0,
    gForce: 1,
    mach: 0,
    onGround: true,
    groundElev: 0,
    fpvValid: false,
    fpvX: 0,
    fpvY: 0,
    iasTrend: 0,
    vSpeeds: null,
    vStallKt: 0,
    flapsFrac: 0,
    gearDown: true,
    overspeed: false,
    bankLimit: 60,
    engineKind: 'piston',
    engineCount: 1,
    throttle: 0,
    rpm: 0,
    maxRpm: 2700,
    afterburner: 0,
    flapsAngle: 0,
    flapDetents: null,
    flapsDetent: 0,
    retractable: false,
    gearPos: 1,
    trim: 0,
    brake: 0,
    parkingBrake: false,
    speedbrake: 0,
    approach: null,
  };
  const tmp = { x: 0, y: 0, z: 0 };
  let lastIas = null;
  let trendLP = 0;

  return {
    d,
    reset() {
      lastIas = null;
      trendLP = 0;
    },
    /**
     * @param {object} s flight state (CONTRACTS.md)
     * @param {object} cfg aircraft config
     * @param {string} units settings.units
     * @param {number} dt seconds (0 while paused)
     */
    update(s, cfg, units, dt) {
      d.units = units;
      if (!s) return d;
      const v = s.velocity;
      d.ias = s.ias ?? s.airspeed ?? 0;
      d.gs = s.groundSpeed ?? (v ? Math.hypot(v.x, v.z) : 0);
      d.alt = s.altitudeMSL ?? s.position?.y ?? 0;
      d.agl = s.altitudeAGL ?? 0;
      d.vs = s.verticalSpeed ?? v?.y ?? 0;
      d.heading = s.heading ?? 0;
      d.pitch = s.pitch ?? 0;
      d.roll = s.roll ?? 0;
      d.slip = s.sideslip ?? 0;
      d.aoa = s.aoa ?? 0;
      d.gForce = s.gForce ?? 1;
      d.mach = s.mach ?? 0;
      d.onGround = !!s.onGround;
      const gh = cfg?.gearHeight ?? 1.5;
      d.groundElev = d.alt - d.agl - gh;
      // flight path vector + track
      const spd = v ? Math.hypot(v.x, v.y, v.z) : 0;
      if (v && s.quaternion && spd > 12 && !d.onGround) {
        fpvAngles(s.quaternion, v, tmp);
        d.fpvX = tmp.x;
        d.fpvY = tmp.y;
        d.fpvValid = Number.isFinite(tmp.x) && Number.isFinite(tmp.y);
      } else {
        d.fpvValid = false;
      }
      const tr = v ? trackOf(v.x, v.z) : null;
      d.track = tr ?? d.heading;
      // IAS trend: speed in 10 s at the current (smoothed) acceleration
      if (dt > 0) {
        if (lastIas != null) {
          const acc = (d.ias - lastIas) / dt;
          const k = Math.min(1, dt / 0.6);
          trendLP += (acc - trendLP) * k;
        }
        lastIas = d.ias;
      }
      d.iasTrend = trendLP * 10;
      // configuration
      const vsp = cfg?.vSpeeds ?? null;
      d.vSpeeds = vsp;
      const det = cfg?.flapDetents ?? null;
      d.flapDetents = det;
      d.flapsDetent = s.flapsDetent ?? 0;
      const maxFlap = det?.length ? det[det.length - 1] : 30;
      d.flapsAngle = s.flapsAngle ?? (det ? det[d.flapsDetent] ?? 0 : (s.flaps ?? 0) * maxFlap);
      d.flapsFrac = s.flaps ?? (maxFlap > 0 ? d.flapsAngle / maxFlap : 0);
      d.vStallKt = stallSpeedKt(cfg, d.flapsAngle, d.flapsFrac);
      d.retractable = !!cfg?.retractableGear;
      d.gearPos = s.gearPosition ?? (s.gearDown ? 1 : 0);
      d.gearDown = d.retractable ? d.gearPos > 0.99 : true;
      d.overspeed = !!(vsp?.vne && d.ias / KT > vsp.vne);
      d.bankLimit = bankLimitFor(cfg) ?? 90;
      d.engineKind = cfg?.engine ?? 'piston';
      d.engineCount = cfg?.engineCount ?? 1;
      d.throttle = s.throttle ?? 0;
      d.rpm = s.engineRpm ?? 0;
      d.maxRpm = cfg?.engineSpec?.rpmMax ?? 2700;
      d.afterburner = s.afterburner ?? 0;
      d.trim = s.trim ?? 0;
      d.brake = s.brake ?? 0;
      d.parkingBrake = !!s.parkingBrake;
      d.speedbrake = s.speedbrake ?? 0;
      return d;
    },
  };
}
