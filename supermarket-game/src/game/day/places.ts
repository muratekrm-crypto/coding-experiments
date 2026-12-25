/** Where the camera stands for the title and for the night, and where the day begins. */
import type { PerspectiveCamera } from 'three';
import { fieldIn } from '../../shared/field';
import type { Pose } from '../player';

type Spot = readonly [x: number, y: number, z: number];

/** Looks from one place to another. Radians and metres, like everything that has eyes here; `fov` as at 16:9. */
function lookFrom(eye: PerspectiveCamera, [x, y, z]: Spot, [toX, toY, toZ]: Spot, fov: number): void {
  eye.position.set(x, y, z);
  const [dx, dy, dz] = [toX - x, toY - y, toZ - z];
  eye.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz) + Math.PI, 0, 'YXZ');
  eye.fov = fieldIn(fov, eye.aspect);
}

/** Across the street, a little to the right: the harbour behind the last roof, the lit shop, and below it stones that are quiet enough for words. Somebody stands there and breathes. */
export function titleView(eye: PerspectiveCamera, seconds: number, isStill: boolean, wide = 1): void {
  const sway = isStill ? 0 : Math.sin(seconds * 0.11);
  const breath = isStill ? 0 : Math.sin(seconds * 0.5) * 0.008;
  lookFrom(eye, [9.8 + 0.4 * sway, 1.62 + breath, 9.6], [2.2 + 0.13 * sway, 1.3, 0], 56 * wide);
}

/** The same street at night: the lamp that stays on, the dark shop, the window over it, the sky. The eyes go slowly up to the stars. */
export function nightView(eye: PerspectiveCamera, seconds: number, isStill: boolean): void {
  lookFrom(eye, [8.2, 1.62, 10.8], [2.2, 3.4 + (isStill ? 0 : seconds * 0.05), 0], 50);
}

/** On the pavement, before the first delivery. Shop front, cartons, sign: all one needs to know is in sight. */
export const FIRST_MORNING: Pose = { x: 5.6, z: 4.2, heading: Math.PI, pitch: -0.2, crouched: false };
/** Down the stairs and through the back: in the door behind the counter, with the window and its light in front. */
export const MORNING: Pose = { x: 6.95, z: -6.1, heading: -0.35, pitch: -0.05, crouched: false };
