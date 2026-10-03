// Shared constants. SI units everywhere: meters, seconds, kilograms, newtons, radians.
// World frame: three.js convention, +Y up. The track lies roughly on the XZ plane.
// Car LOCAL frame (physics + render agree on this):  forward = -Z,  right = +X,  up = +Y.
// Cars race COUNTER-CLOCKWISE seen from above (every turn is a LEFT turn), in the direction of increasing
// track arc-length s.  Track lateral coordinate d: d > 0 = to the RIGHT of travel = toward the OUTSIDE wall.
import { Vector3 } from 'three';

export const CAR_FORWARD = Object.freeze(new Vector3(0, 0, -1));
export const CAR_RIGHT = Object.freeze(new Vector3(1, 0, 0));
export const CAR_UP = Object.freeze(new Vector3(0, 1, 0));

export const GRAVITY = 9.81;            // m/s^2
export const AIR_DENSITY = 1.204;       // kg/m^3 at ~20 C sea level (Los Angeles)

export const PHYSICS_HZ = 240;          // fixed physics substep rate
export const PHYSICS_DT = 1 / PHYSICS_HZ;
export const CONTROL_HZ = 120;          // AI / player-input controller update rate (every 2nd substep)
export const MAX_FRAME_DT = 0.1;        // clamp for long frames (tab switch etc.)

export const MPH = 0.44704;             // m/s per mph
export const KMH = 1 / 3.6;             // m/s per km/h
export const toMph = (ms) => ms / MPH;
export const toKmh = (ms) => ms * 3.6;
export const DEG = Math.PI / 180;
