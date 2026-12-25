/** Where the picture is taken from: the eyes of the player, unless somebody else holds the camera. */
import type { PerspectiveCamera } from 'three';
import type { Ctx } from '../app';
import { fieldIn } from '../shared/field';
import { EYE_CROUCHED, EYE_STANDING } from '../sim/systems/player';

/** Sets position, rotation and `fov` of the eye; it has the shape of the window already. The projection is worked out afterwards. */
export type Pose = (eye: PerspectiveCamera, ctx: Ctx, dt: number, alpha: number) => void;

/** A camera on a tripod, for pictures. */
export interface Tripod {
  pos: readonly [x: number, y: number, z: number];
  look: readonly [x: number, y: number, z: number];
  /** Degrees from top to bottom, in every window. */
  fov?: number;
}

export interface CameraSocket {
  /** Hands the camera to somebody: first person, title, a visit in the ledger. null gives it back to the plain view of the player. */
  use(pose: Pose | null): void;
  /** A fixed camera before everybody else, for tests and pictures; null takes it away. */
  tripod: Tripod | null;
  /** The camera of a scene, before whoever holds it: the title, the night. null gives it back to them. */
  scene: Pose | null;
  /** Radians to the left and up, on top of whatever is seen: looking around on trial from the page with the settings. Not held, it goes back. */
  readonly aside: { heading: number; pitch: number; isHeld: boolean };
  /** Runs once per picture, before anything that depends on it. */
  place(ctx: Ctx, dt: number, alpha: number): void;
}

/** What the player sees at the last tick, without steps or sway. */
export const plainPose: Pose = (eye, { sim, settings }) => {
  const { x, z, heading, pitch, crouched } = sim.state.player;
  eye.position.set(x, crouched ? EYE_CROUCHED : EYE_STANDING, z);
  // The camera of three.js looks along −z.
  eye.rotation.set(pitch, heading + Math.PI, 0, 'YXZ');
  eye.fov = fieldIn(settings.get('fieldOfView'), eye.aspect);
};

/** Per second, and radians that nobody sees. */
const GOES_BACK = 16;
const NOTHING = 0.0005;

export function createCameraSocket(eye: PerspectiveCamera): CameraSocket {
  let holder: Pose = plainPose;
  let { fov, aspect } = eye;

  const socket: CameraSocket = {
    tripod: null,
    scene: null,
    aside: { heading: 0, pitch: 0, isHeld: false },
    use(pose) {
      holder = pose ?? plainPose;
    },
    place(ctx, dt, alpha) {
      const { tripod, scene, aside } = socket;
      if (tripod) {
        eye.position.set(...tripod.pos);
        eye.up.set(0, 1, 0);
        eye.lookAt(...tripod.look);
        eye.fov = tripod.fov ?? fieldIn(ctx.settings.get('fieldOfView'), eye.aspect);
      } else {
        (scene ?? holder)(eye, ctx, dt, alpha);
        if (!aside.isHeld) {
          const rest = Math.exp(-GOES_BACK * dt);
          aside.heading = Math.abs(aside.heading) < NOTHING ? 0 : aside.heading * rest;
          aside.pitch = Math.abs(aside.pitch) < NOTHING ? 0 : aside.pitch * rest;
        }
        if (aside.heading !== 0 || aside.pitch !== 0) eye.rotation.set(Math.min(1.5, Math.max(-1.5, eye.rotation.x + aside.pitch)), eye.rotation.y + aside.heading, eye.rotation.z, 'YXZ');
      }
      if (eye.fov !== fov || eye.aspect !== aspect) {
        ({ fov, aspect } = eye);
        eye.updateProjectionMatrix();
      }
      eye.updateMatrixWorld();
    },
  };
  return socket;
}
