/**
 * What polished things mirror: a small picture of the room in all directions, taken from its middle. There are two of
 * them, one that is shown and one that is drawn, so that a new one can be made one side per frame without anybody noticing.
 */
import {
  CubeCamera, HalfFloatType, LinearMipmapLinearFilter, Vector3, WebGLCoordinateSystem, WebGLCubeRenderTarget,
  type PerspectiveCamera, type Scene, type WebGLRenderer,
} from 'three';
import { seenFrom } from './look/look';
import type { WorldUniforms } from './material/materials';

export interface Box {
  min: readonly [number, number, number];
  max: readonly [number, number, number];
}

export interface Environment {
  /** The room around the eye. Another room is captured at once, the same one is left as it is. */
  enter(room: Box, at: readonly [number, number, number]): void;
  /** The light or the furniture has changed: over the next frames the picture is taken anew. */
  touch(): void;
  /** What it held is gone, or nothing is as it was: the next frame takes all six sides. */
  forget(): void;
  /** Captures what is due. `brightness` is what a white surface at that place sends back on average. */
  draw(renderer: WebGLRenderer, world: Scene, brightnessAt: (x: number, y: number, z: number) => number): void;
  dispose(): void;
}

const SIDES = 6;
const SIZE = 64;

export function createEnvironment(uniforms: WorldUniforms): Environment {
  const { uEnvironment, uEnvironmentAt, uEnvironmentMin, uEnvironmentMax, uEye } = uniforms;
  let [shown, drawn] = [createTarget(), createTarget()];
  const camera = new CubeCamera(0.05, 60, drawn);
  camera.coordinateSystem = WebGLCoordinateSystem;
  camera.updateCoordinateSystem();
  const views = camera.children as PerspectiveCamera[];
  const eye = new Vector3();
  let room: Box | null = null;
  let at: readonly [number, number, number] = [0, 0, 0];
  /** Side that comes next; SIDES when nothing is due. */
  let side = SIDES;
  let isUrgent = false;
  let isTouched = false;

  function capture(renderer: WebGLRenderer, world: Scene): void {
    const view = views[side] as PerspectiveCamera;
    // Mipmaps are made once, from all six sides together.
    drawn.texture.generateMipmaps = side === SIDES - 1;
    renderer.setRenderTarget(drawn, side);
    renderer.clear();
    renderer.render(world, view);
    side++;
  }

  return {
    enter(next, place) {
      if (room === next) return;
      room = next;
      at = place;
      isUrgent = true;
    },
    touch() {
      isTouched = true;
    },
    forget() {
      isUrgent = true;
    },
    draw(renderer, world, brightnessAt) {
      if (!room) return;
      if (isUrgent || (isTouched && side === SIDES)) {
        side = 0;
        isTouched = false;
        camera.position.set(...at);
        camera.updateMatrixWorld(true);
      }
      if (side === SIDES) return;
      eye.copy(uEye.value);
      seenFrom(uEye.value.set(...at), true);
      if (isUrgent) while (side < SIDES) capture(renderer, world);
      else capture(renderer, world);
      uEye.value.copy(eye);
      if (side < SIDES) return;

      isUrgent = false;
      [shown, drawn] = [drawn, shown];
      uEnvironment.value = shown.texture;
      uEnvironmentAt.value.set(...at, 1 / Math.max(0.02, brightnessAt(...at)));
      uEnvironmentMin.value.set(...room.min);
      uEnvironmentMax.value.set(...room.max);
    },
    dispose() {
      shown.dispose();
      drawn.dispose();
    },
  };
}

function createTarget(): WebGLCubeRenderTarget {
  const target = new WebGLCubeRenderTarget(SIZE, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, generateMipmaps: true });
  target.texture.name = 'environment';
  return target;
}
