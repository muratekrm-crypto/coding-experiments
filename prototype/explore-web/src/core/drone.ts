// Kinematic free camera ("drone"). Pure functions over plain state; no engine types.
import { enuFromTo, stepGeodetic, type Geodetic } from "./geodesy";

export interface DroneState extends Geodetic {
  /** True heading, radians clockwise from north. */
  headingRad: number;
  /** Pitch, radians, positive up. */
  pitchRad: number;
}

export interface DroneInput {
  /** -1..1 each. `forward` moves along heading in the horizontal plane. */
  forward: number;
  right: number;
  up: number;
  /** rad/s */
  yawRate: number;
  pitchRate: number;
  /** m/s */
  speedMps: number;
}

const PITCH_LIMIT = (89 * Math.PI) / 180;
const TWO_PI = 2 * Math.PI;

export function stepDrone(s: DroneState, i: DroneInput, dt: number): DroneState {
  const headingRad = (((s.headingRad + i.yawRate * dt) % TWO_PI) + TWO_PI) % TWO_PI;
  const pitchRad = Math.min(PITCH_LIMIT, Math.max(-PITCH_LIMIT, s.pitchRad + i.pitchRate * dt));
  const sh = Math.sin(headingRad);
  const ch = Math.cos(headingRad);
  const vE = (i.forward * sh + i.right * ch) * i.speedMps;
  const vN = (i.forward * ch - i.right * sh) * i.speedMps;
  const vU = i.up * i.speedMps;
  return { ...stepGeodetic(s, vE, vN, vU, dt), headingRad, pitchRad };
}

/** Follows a polyline of waypoints at constant ground speed and constant ellipsoidal height. */
export class PathFollower {
  private leg = 0;
  done = false;

  constructor(
    private readonly waypoints: readonly Geodetic[],
    private readonly speedMps: number,
  ) {
    if (waypoints.length < 2) throw new Error("PathFollower needs at least 2 waypoints");
  }

  start(hM: number): DroneState {
    const a = this.waypoints[0]!;
    const b = this.waypoints[1]!;
    const d = enuFromTo({ ...a, hM }, { ...b, hM });
    return { latRad: a.latRad, lonRad: a.lonRad, hM, headingRad: Math.atan2(d.x, d.y), pitchRad: 0 };
  }

  step(s: DroneState, dt: number): DroneState {
    if (this.done) return s;
    const target = this.waypoints[this.leg + 1]!;
    const d = enuFromTo(s, { ...target, hM: s.hM });
    const dist = Math.hypot(d.x, d.y);
    if (dist < this.speedMps * dt * 2) {
      this.leg++;
      if (this.leg >= this.waypoints.length - 1) this.done = true;
      return s;
    }
    const headingRad = Math.atan2(d.x, d.y);
    const vE = Math.sin(headingRad) * this.speedMps;
    const vN = Math.cos(headingRad) * this.speedMps;
    return { ...stepGeodetic(s, vE, vN, 0, dt), headingRad, pitchRad: s.pitchRad };
  }
}
