/** Where the picture is taken from: the eyes of the player, unless somebody else holds the camera. */
import type { PerspectiveCamera } from 'three';
import type { Ctx } from '../app';
import { EYE_CROUCHED, EYE_STANDING } from '../sim/systems/player';

/** Sets position, rotation and `fov` of the eye. The projection is worked out afterwards. */
export type Pose = (eye: PerspectiveCamera, ctx: Ctx, dt: number, alpha: number) => void;

/** A camera on a tripod, for pictures. */
export interface Tripod {
  pos: readonly [x: number, y: number, z: number];
  look: readonly [x: number, y: number, z: number];
  /** Degrees from top to bottom. */
  fov?: number;
}

export interface CameraSocket {
  /** Hands the camera to somebody: first person, title, a visit in the ledger. null gives it back to the plain view of the player. */
  use(pose: Pose | null): void;
  /** A fixed camera before everybody else, for tests and pictures; null takes it away. */
  tripod: Tripod | null;
  /** The camera of a scene, before whoever holds it: the title, the night. null gives it back to them. */
  scene: Pose | null;
  /** Runs once per picture, before anything that depends on it. */
  place(ctx: Ctx, dt: number, alpha: number): void;
}

/** What the player sees at the last tick, without steps or sway. */
export const plainPose: Pose = (eye, { sim, settings }) => {
  const { x, z, heading, pitch, crouched } = sim.state.player;
  eye.position.set(x, crouched ? EYE_CROUCHED : EYE_STANDING, z);
  // The camera of three.js looks along −z.
  eye.rotation.set(pitch, heading + Math.PI, 0, 'YXZ');
  eye.fov = settings.get('fieldOfView');
};

export function createCameraSocket(eye: PerspectiveCamera): CameraSocket {
  let holder: Pose = plainPose;
  let fov = eye.fov;

  const socket: CameraSocket = {
    tripod: null,
    scene: null,
    use(pose) {
      holder = pose ?? plainPose;
    },
    place(ctx, dt, alpha) {
      const { tripod, scene } = socket;
      if (tripod) {
        eye.position.set(...tripod.pos);
        eye.up.set(0, 1, 0);
        eye.lookAt(...tripod.look);
        eye.fov = tripod.fov ?? ctx.settings.get('fieldOfView');
      } else (scene ?? holder)(eye, ctx, dt, alpha);
      if (eye.fov !== fov) {
        fov = eye.fov;
        eye.updateProjectionMatrix();
      }
      eye.updateMatrixWorld();
    },
  };
  return socket;
}
