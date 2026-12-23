/**
 * Draws pictures. The scene goes, in linear light, into a target of its own with several samples per pixel; the finishing
 * pass of the look turns that into colours on the canvas. Nothing here is made anew per picture.
 */
import {
  Color, DataArrayTexture, HalfFloatType, LinearMipmapLinearFilter, NoToneMapping, PerspectiveCamera, Scene, WebGLRenderer, WebGLRenderTarget,
  setConsoleFunction, type Camera, type Texture,
} from 'three';
import type { Log } from '../log';
import { freeOnlyWhatIsThere } from './context';
import { createEnvironment, type Environment } from './environment';
import { createFinish, type Finish } from './finish';
import type { Look } from './look/look';
import { createGrain, type Grain } from './material/grain';
import { createMaterials, type Materials } from './material/materials';
import { textureBytes } from './memory';
import type { Pass, PassHook } from './passes';
import type { Quality } from './quality';
import { createSky, type Sky } from './sky/sky';
import { DrawList } from './solids/drawlist';
import { createSun, type Sun } from './sun';

export interface Engine {
  readonly renderer: WebGLRenderer;
  /** Everything one sees. */
  readonly world: Scene;
  /** Everything that stops the sun, with depth materials. */
  readonly casters: Scene;
  readonly eye: PerspectiveCamera;
  readonly materials: Materials;
  readonly sun: Sun;
  readonly sky: Sky;
  readonly environment: Environment;
  readonly finish: Finish;
  readonly grain: Grain;
  /** Called right before every pass, in the order in which they were added. */
  readonly passes: Set<PassHook>;
  /** Who has something to outline right now. As long as nobody has, the outline costs nothing. */
  readonly marks: Set<unknown>;
  /** Pixels of the canvas. */
  readonly size: { readonly width: number; readonly height: number };
  /** Share of the canvas' pixels the scene is drawn with, along each side. The canvas itself stays sharp. */
  scale: number;
  readonly quality: Quality;
  setQuality(quality: Quality): void;
  setLook(look: Look): void;
  /** One picture. False if there was nothing to draw on. */
  draw(brightnessAt: (x: number, y: number, z: number) => number): boolean;
  /** Called after every picture. */
  onDraw: () => void;
  /** Resolves when the textures of the present look and level are there. */
  settled(): Promise<unknown>;
  textureBytes(): number;
  dispose(): void;
}

export interface EngineOptions {
  root: HTMLElement;
  look: Look;
  quality: Quality;
  log: Log;
  /** Looks for mistakes in shaders, which makes the first picture slow. */
  isTest: boolean;
}

/** The outline is as wide as this part of the picture's height. */
const OUTLINE = 400;

export function createEngine({ root, look: firstLook, quality: firstQuality, log, isTest }: EngineOptions): Engine {
  // Messages of three.js go where all mistakes go. That a context was lost is none: it comes back.
  setConsoleFunction((type, message, ...details: unknown[]) => {
    if (type !== 'log' && !message.includes('Context')) log.error('three', [message, ...details].join(' '));
  });
  const canvas = document.createElement('canvas');
  canvas.className = 'picture';
  root.prepend(canvas);
  const renderer = new WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = isTest;
  renderer.toneMapping = NoToneMapping;
  renderer.info.autoReset = false;
  renderer.autoClear = false;
  renderer.setPixelRatio(1);
  renderer.setClearColor(new Color(0, 0, 0), 0);

  const hasMultiDraw = renderer.extensions.has('WEBGL_multi_draw');
  let quality = firstQuality;
  let look = firstLook;
  const materials = createMaterials({ hasMultiDraw, first: look, detail: quality });
  const { uniforms } = materials;
  const [world, casters] = [new Scene(), new Scene()];
  // Whoever adds something sets its matrix; walking through everything per picture is for nothing.
  world.matrixWorldAutoUpdate = false;
  casters.matrixWorldAutoUpdate = false;
  const eye = new PerspectiveCamera(58, 16 / 9, 0.05, 460);
  const sun = createSun(uniforms, quality.sunMap);
  const sky = createSky(uniforms, look);
  world.add(sky.mesh);
  const environment = createEnvironment(uniforms);
  const finish = createFinish(look);
  const grain = createGrain(renderer, uniforms.uGrain, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  let loading: Promise<unknown> = Promise.resolve();
  /** What goes wrong while loading is written down; surfaces then stay as they are. */
  const inTime = (more: Promise<void>) => {
    loading = Promise.all([loading, more.catch((error: unknown) => log.error('view.grain', error))]);
  };
  inTime(grain.setSize(quality.grain));
  look.start?.();

  /** Whoever draws many things lists what each view sees, right before three.js looks at the scene. */
  const passes = new Set<PassHook>();
  const marks = new Set<unknown>();
  let pass: Pass = 'eye';
  const begin = (next: Pass) => void (pass = next);
  const tell = (_renderer: unknown, _scene: unknown, camera: Camera) => {
    for (const hook of passes) hook(camera, pass, quality.detail);
  };
  world.onBeforeRender = tell;
  casters.onBeforeRender = tell;

  const size = { width: 0, height: 0 };
  const wanted = { width: root.clientWidth, height: root.clientHeight, ratio: devicePixelRatio };
  const observer = new ResizeObserver(([entry]) => {
    if (!entry) return;
    wanted.width = entry.contentRect.width;
    wanted.height = entry.contentRect.height;
  });
  observer.observe(root);
  let scale = 1;
  let target: WebGLRenderTarget | null = null;
  let isLost = false;
  /** The graphics card is empty and gets everything with the next picture. */
  let isEmpty = false;
  const stop = new AbortController();
  canvas.addEventListener('webglcontextlost', () => (isLost = true), { signal: stop.signal });
  canvas.addEventListener('webglcontextlost', () => freeOnlyWhatIsThere(renderer.getContext() as WebGL2RenderingContext), { signal: stop.signal, once: true });
  canvas.addEventListener('webglcontextrestored', () => {
    isLost = false;
    isEmpty = true;
    // What was drawn has to be drawn again.
    sun.forget();
    environment.forget();
    // The next picture does not wait for the grain, so what polished things mirror is taken once more when it is there.
    inTime(grain.restore().then(() => environment.forget()));
  }, { signal: stop.signal });

  /** Canvas and target follow the page, the quality level and the look, right before a picture, so that nothing flickers. */
  function fit(): boolean {
    wanted.ratio = devicePixelRatio;
    const ratio = Math.min(wanted.ratio, Math.max(1, quality.ratio));
    const [width, height] = [Math.round(wanted.width * ratio), Math.round(wanted.height * ratio)];
    if (width < 1 || height < 1) return false;
    if (width !== size.width || height !== size.height) {
      Object.assign(size, { width, height });
      renderer.setSize(width, height, false);
      eye.aspect = width / height;
      eye.updateProjectionMatrix();
      finish.uniforms.uSize.value.set(width, height);
    }
    const [w, h] = [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
    const count = look.silhouettes ? 2 : 1;
    const isSoft = look.softened ?? false;
    if (target && target.samples === quality.samples && target.textures.length === count && target.texture.generateMipmaps === isSoft) {
      if (target.width !== w || target.height !== h) target.setSize(w, h);
    } else {
      target?.dispose();
      target = new WebGLRenderTarget(w, h, { type: HalfFloatType, samples: quality.samples, count, resolveDepthBuffer: false });
      target.textures.forEach((texture, i) => (texture.name = i === 0 ? 'scene' : 'shapes'));
      target.texture.generateMipmaps = isSoft;
      if (isSoft) target.texture.minFilter = LinearMipmapLinearFilter;
    }
    finish.uniforms.uScene.value = target.textures[0] ?? null;
    finish.uniforms.uShapes.value = target.textures[1] ?? null;
    return true;
  }

  /** Those of the materials, the rows of batches, and what the scene is drawn into. */
  function texturesInUse(): Set<Texture> {
    const textures = new Set<Texture>(target?.textures);
    for (const { uniforms: own } of materials.all) {
      for (const { value } of Object.values(own)) if ((value as Texture | null)?.isTexture) textures.add(value as Texture);
    }
    for (const scene of [world, casters]) {
      for (const child of scene.children) if (child instanceof DrawList) textures.add(child.rows());
    }
    return textures;
  }

  /** Three.js uploads what it has in memory by itself, but only the changed parts of textures that name them. */
  function sendAll(): void {
    for (const texture of texturesInUse()) {
      texture.clearUpdateRanges();
      if (texture instanceof DataArrayTexture) texture.clearLayerUpdates();
    }
    isEmpty = false;
  }

  const engine: Engine = {
    onDraw: () => {},
    renderer, world, casters, eye, materials, sun, sky, environment, finish, grain, passes, marks, size,
    get scale() {
      return scale;
    },
    set scale(share) {
      scale = share;
    },
    get quality() {
      return quality;
    },
    setQuality(next) {
      quality = next;
      materials.setDetail(quality);
      sun.setSize(quality.sunMap);
      inTime(grain.setSize(quality.grain));
      environment.forget();
    },
    setLook(next) {
      look.stop?.();
      look = next;
      look.start?.();
      materials.setLook(look);
      sky.setLook(look);
      finish.setLook(look);
      inTime(grain.load(look.grain));
      environment.forget();
    },
    draw(brightnessAt) {
      if (isLost || !fit()) return false;
      // Only now: things may have moved since the card came back, and named their part.
      if (isEmpty) sendAll();
      renderer.info.reset();
      eye.updateMatrixWorld();
      uniforms.uEye.value.setFromMatrixPosition(eye.matrixWorld);
      sun.draw(renderer, casters, begin);
      begin('mirror');
      if (quality.gloss) environment.draw(renderer, world, brightnessAt);
      begin('eye');
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(world, eye);
      // As wide on every screen.
      finish.uniforms.uOutlineWidth.value = marks.size > 0 ? Math.max(1.5, size.height / OUTLINE) : 0;
      finish.draw(renderer);
      engine.onDraw();
      return true;
    },
    settled: () => loading,
    textureBytes() {
      let sum = 0;
      for (const texture of texturesInUse()) sum += textureBytes(texture);
      // The scene is also kept with all its samples and with depth; the environment twice.
      const { width = 0, height = 0, samples = 0 } = target ?? {};
      return sum + width * height * samples * (8 * (target?.textures.length ?? 1) + 4) + textureBytes(uniforms.uEnvironment.value);
    },
    dispose() {
      look.stop?.();
      stop.abort();
      observer.disconnect();
      target?.dispose();
      finish.dispose();
      grain.dispose();
      environment.dispose();
      sky.dispose();
      sun.dispose();
      materials.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
  return engine;
}
