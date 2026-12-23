/** Ready-made parts of the test handle for anything drawn with three.js. */
import { Box3, Vector3 } from 'three';
import type { Object3D, PerspectiveCamera, WebGLRenderer } from 'three';
import type { Loop } from '../app/loop.ts';
import { testing, textureLedger } from './api.ts';
import type { FreeCam, Look, ScreenPoint } from './api.ts';

const MB = 1024 * 1024;

/** `look` for a renderer: counts whole frames, with shadow maps and every later pass. */
export function counters(renderer: WebGLRenderer, loop: Loop): () => Look {
  if (testing) {
    // By itself three.js starts again with every pass, and only the last one would be seen.
    renderer.info.autoReset = false;
    loop.on('input', () => renderer.info.reset());
  }
  return () => {
    const { render, memory } = renderer.info;
    const { textures, targets, buffers } = textureLedger.total();
    return {
      calls: render.calls,
      tris: Math.round(render.triangles),
      textures: memory.textures,
      texMB: textures / MB,
      targetMB: targets / MB,
      bufferMB: buffers / MB,
    };
  };
}

/** `cam` for a camera nothing else moves. */
export function cameraMarks(camera: PerspectiveCamera, marks: Readonly<Record<string, FreeCam>>): (where: string | FreeCam) => void {
  return (where) => {
    const mark = typeof where === 'string' ? marks[where] : where;
    if (mark === undefined) throw new Error(`There is no camera "${where}", only ${Object.keys(marks).join(', ')}`);
    camera.position.set(...mark.p);
    camera.lookAt(...mark.t);
    camera.fov = mark.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
}

/** Where a point of the world is on the page, or null when it is outside the picture. */
export function onScreen(point: Vector3, camera: PerspectiveCamera, canvas: HTMLCanvasElement): ScreenPoint | null {
  camera.updateWorldMatrix(true, false);
  const { x, y, z } = point.clone().project(camera);
  if (Math.abs(x) > 1 || Math.abs(y) > 1 || Math.abs(z) > 1) return null;
  const box = canvas.getBoundingClientRect();
  return { x: box.left + ((x + 1) / 2) * box.width, y: box.top + ((1 - y) / 2) * box.height };
}

/** `hit` for objects: the middle of what the object draws. */
export function screenHit(
  camera: PerspectiveCamera,
  canvas: HTMLCanvasElement,
  find: (name: string) => Object3D | undefined,
): (name: string) => ScreenPoint | null {
  return (name) => {
    const object = find(name);
    if (object === undefined) return null;
    object.updateWorldMatrix(true, true); // It may have moved since the last frame was drawn.
    const box = new Box3().setFromObject(object);
    const middle = box.isEmpty() ? object.getWorldPosition(new Vector3()) : box.getCenter(new Vector3());
    return onScreen(middle, camera, canvas);
  };
}
