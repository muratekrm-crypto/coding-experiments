/** Just enough of a stage to hang something on, without a picture. */
import { PerspectiveCamera, ShaderMaterial } from 'three';
import type { Mesh, WebGLRenderTarget } from 'three';
import type { Stage } from '../../src/world/render/stage.ts';

export interface Stand {
  readonly stage: Stage;
  readonly wool: WebGLRenderTarget;
  /** Whatever has been hung on it. */
  readonly hung: Mesh[];
}

export function stand(): Stand {
  const hung: Mesh[] = [];
  const camera = new PerspectiveCamera(60, 16 / 9, 0.05, 100);
  camera.position.set(0, 1.6, 3);
  camera.updateMatrixWorld();
  const stage = { camera, quality: 'high', join: (one: Mesh) => { hung.push(one); }, materials: { set: () => new ShaderMaterial() } } as unknown as Stage;
  return { stage, wool: { texture: null } as unknown as WebGLRenderTarget, hung };
}
