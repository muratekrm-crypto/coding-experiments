/** One triangle that covers a target, for every step that isn't a scene. */
import { BufferAttribute, BufferGeometry, Camera, GLSL3, Mesh, NoBlending, Scene, ShaderMaterial } from 'three';
import type { Blending, IUniform, WebGLRenderer, WebGLRenderTarget } from 'three';
import { SCREEN_VERTEX } from './glsl/lens.ts';

export type Uniforms = Record<string, IUniform>;

export interface ScreenOptions {
  blending?: Blending;
  defines?: Record<string, number | string>;
}

export function screenMaterial(fragmentShader: string, uniforms: Uniforms, options: ScreenOptions = {}): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3, vertexShader: SCREEN_VERTEX, fragmentShader, uniforms, defines: options.defines ?? {},
    depthTest: false, depthWrite: false, blending: options.blending ?? NoBlending, toneMapped: false,
  });
}

export class Screen {
  readonly #renderer: WebGLRenderer;
  readonly #scene = new Scene();
  readonly #camera = new Camera();
  readonly #mesh: Mesh<BufferGeometry, ShaderMaterial>;

  constructor(renderer: WebGLRenderer) {
    this.#renderer = renderer;
    const triangle = new BufferGeometry();
    triangle.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.#mesh = new Mesh(triangle, new ShaderMaterial());
    this.#mesh.material.dispose();
    this.#mesh.frustumCulled = false;
    this.#scene.add(this.#mesh);
    this.#scene.matrixWorldAutoUpdate = false;
  }

  /** `layer` is a cube's face or a slice, `level` a mip level. Nothing is cleared before. */
  draw(material: ShaderMaterial, target: WebGLRenderTarget | null, layer = 0, level = 0): void {
    const renderer = this.#renderer;
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    this.#mesh.material = material;
    renderer.setRenderTarget(target, layer, level);
    renderer.render(this.#scene, this.#camera);
    renderer.autoClear = clear;
  }

  /** Has the program of a step translated without drawing anything. `target` as for `draw`. */
  prepare(material: ShaderMaterial, target: WebGLRenderTarget | null): void {
    this.#mesh.material = material;
    this.#renderer.setRenderTarget(target);
    this.#renderer.compile(this.#scene, this.#camera);
  }

  dispose(): void {
    this.#mesh.geometry.dispose();
  }
}
