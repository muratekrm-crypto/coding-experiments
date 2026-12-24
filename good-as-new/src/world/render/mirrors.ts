/** Reflections: a small cube picture per place, taken in the engine and blurred for rough surfaces. */
import {
  CubeCamera, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, WebGLCubeRenderTarget,
} from 'three';
import type { PerspectiveCamera, Scene, ShaderMaterial, Texture, WebGLRenderer } from 'three';
import { FILTER } from './glsl/lens.ts';
import type { Place } from './place.ts';
import { screenMaterial } from './screen.ts';
import type { Screen } from './screen.ts';
import type { SharedUniforms } from './shared.ts';

/** Objects on this layer are seen in reflections: still things, not the car that does the reflecting. */
export const MIRRORED = 2;
/** Levels of roughness, each half the size of the one before. */
export const MIRROR_LEVELS = 6;

export class Mirrors {
  readonly #renderer: WebGLRenderer;
  readonly #screen: Screen;
  readonly #shared: SharedUniforms;
  readonly #filter: ShaderMaterial;
  #side: number;
  #raw: WebGLCubeRenderTarget;
  #rig: CubeCamera;
  #work: { place: Place; face: number } | null = null;
  #waiting: Place[] = [];

  constructor(renderer: WebGLRenderer, screen: Screen, shared: SharedUniforms, side: number) {
    this.#renderer = renderer;
    this.#screen = screen;
    this.#shared = shared;
    this.#side = side;
    this.#filter = screenMaterial(FILTER, {
      uRaw: { value: null as Texture | null }, uFace: { value: 0 }, uRough: { value: 0 }, uSide: { value: side },
    });
    this.#raw = this.#makeRaw();
    this.#rig = new CubeCamera(0.05, 200, this.#raw);
  }

  #makeRaw(): WebGLCubeRenderTarget {
    return new WebGLCubeRenderTarget(this.#side, {
      type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, mipmapsAutoUpdate: false,
    });
  }

  #cubeFor(place: Place): WebGLCubeRenderTarget {
    if (place.mirror !== null && place.mirror.width === this.#side) return place.mirror;
    place.mirror?.dispose();
    const cube = new WebGLCubeRenderTarget(this.#side, {
      type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, depthBuffer: false,
    });
    // Only the number of levels counts here; every one of them is drawn by hand.
    cube.texture.mipmaps = Array.from({ length: MIRROR_LEVELS }, () => ({})) as never;
    place.mirror = cube;
    place.mirrorKnown = 0;
    return cube;
  }

  /** New size for all cubes. Places have to be asked for again. */
  resize(side: number): void {
    if (side === this.#side) return;
    this.#side = side;
    this.#raw.dispose();
    this.#raw = this.#makeRaw();
    this.#rig = new CubeCamera(0.05, 200, this.#raw);
    this.#work = null;
  }

  /** The place looks different now. Its reflection follows within the next frames. */
  ask(place: Place): void {
    if (!this.#waiting.includes(place)) this.#waiting.push(place);
  }

  get busy(): boolean {
    return this.#work !== null || this.#waiting.length > 0;
  }

  /** Does `faces` sixths of the work. Returns true when a place got its new picture. */
  work(scene: Scene, faces: number): boolean {
    let finished = false;
    for (let i = 0; i < faces; i++) {
      if (this.#work === null) {
        const place = this.#waiting.shift();
        if (place === undefined) return finished;
        this.#work = { place, face: 0 };
      }
      const { place, face } = this.#work;
      this.#capture(scene, place, face);
      this.#work.face++;
      if (this.#work.face === 6) {
        this.#blur(place);
        this.#work = null;
        finished = true;
      }
    }
    return finished;
  }

  #capture(scene: Scene, place: Place, face: number): void {
    const { uExposure, uSqueeze } = this.#shared;
    const [exposure, squeeze] = [uExposure.value, uSqueeze.value];
    uExposure.value = 1;
    uSqueeze.value = 0;
    const rig = this.#rig;
    rig.position.copy(place.mirrorAt);
    rig.coordinateSystem = this.#renderer.coordinateSystem;
    rig.updateCoordinateSystem();
    rig.updateMatrixWorld(true);
    const camera = rig.children[face] as PerspectiveCamera;
    camera.layers.set(MIRRORED);
    this.#raw.texture.mipmapsAutoUpdate = face === 5;
    this.#renderer.setRenderTarget(this.#raw, face);
    this.#renderer.render(scene, camera);
    uExposure.value = exposure;
    uSqueeze.value = squeeze;
  }

  #blur(place: Place): void {
    const cube = this.#cubeFor(place);
    const { uRaw, uFace, uRough, uSide } = this.#filter.uniforms as Record<'uRaw' | 'uFace' | 'uRough' | 'uSide', { value: unknown }>;
    uRaw.value = this.#raw.texture;
    uSide.value = this.#side;
    for (let level = 0; level < MIRROR_LEVELS; level++) {
      const side = Math.max(1, this.#side >> level);
      cube.viewport.set(0, 0, side, side);
      cube.scissor.set(0, 0, side, side);
      uRough.value = level / (MIRROR_LEVELS - 1);
      for (let face = 0; face < 6; face++) {
        uFace.value = face;
        this.#screen.draw(this.#filter, cube, face, level);
      }
    }
    uRaw.value = null;
    place.mirrorKnown = 1;
  }

  /** Has the program that blurs them translated. */
  prepare(): void {
    this.#screen.prepare(this.#filter, this.#raw);
  }

  dispose(): void {
    this.#raw.dispose();
    this.#filter.dispose();
  }
}
