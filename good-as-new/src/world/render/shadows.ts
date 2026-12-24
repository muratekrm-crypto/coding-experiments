/**
 * The two shadow maps: the sun's and the hand lamp's. Depth is kept in 16 bits, which over the few
 * metres of a shop is a fraction of a millimetre, and takes a quarter of the memory three.js would.
 */
import {
  Color, DepthTexture, DoubleSide, GLSL3, LessEqualCompare, LinearFilter, LinearMipmapNearestFilter, Matrix4, Mesh, NoBlending,
  OrthographicCamera, PerspectiveCamera, RedFormat, ShaderMaterial, UnsignedShortType, Vector3, WebGLRenderTarget,
} from 'three';
import type { Camera, Scene, WebGLRenderer } from 'three';
import { DEPTH_FRAGMENT, DEPTH_VERTEX } from './glsl/set.ts';
import type { SharedUniforms } from './shared.ts';

/** Things on this layer throw shadows and may move. */
export const CASTS = 1;
/** Things on this layer throw shadows from where they are: the sun's map draws them once. */
export const CASTS_STILL = 3;

function depthTarget(side: number, mips: boolean): WebGLRenderTarget {
  const depthTexture = new DepthTexture(side, side, UnsignedShortType);
  depthTexture.compareFunction = LessEqualCompare;
  depthTexture.minFilter = depthTexture.magFilter = LinearFilter;
  // WebGL can't draw depth alone through three.js. The colour that comes along holds the same
  // depth in one byte, which is enough to guess how far away the thing is that casts a shadow.
  return new WebGLRenderTarget(side, side, {
    format: RedFormat, depthTexture, magFilter: LinearFilter,
    minFilter: mips ? LinearMipmapNearestFilter : LinearFilter, generateMipmaps: mips,
  });
}

const TO_MAP = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

export class Shadows {
  readonly #renderer: WebGLRenderer;
  readonly #shared: SharedUniforms;
  readonly #material = new ShaderMaterial({
    glslVersion: GLSL3, vertexShader: DEPTH_VERTEX, fragmentShader: DEPTH_FRAGMENT, side: DoubleSide, blending: NoBlending,
  });
  readonly #sun = new OrthographicCamera();
  readonly #lamp = new PerspectiveCamera();
  #sunTarget: WebGLRenderTarget;
  /** The sun's map with only still things in it. */
  #sunStill: WebGLRenderTarget;
  readonly #sunWas = new Matrix4();
  #lampTarget: WebGLRenderTarget;
  readonly #centre = new Vector3();
  #radius = 6;
  #depth = 20;
  /** Width of a shadow's edge per metre between the thing and its shadow. The real sun has 0.009. */
  softness = 0.035;

  constructor(renderer: WebGLRenderer, shared: SharedUniforms, sunSide: number, lampSide: number) {
    this.#renderer = renderer;
    this.#shared = shared;
    this.#sunTarget = depthTarget(sunSide, true);
    this.#sunStill = depthTarget(sunSide, false);
    this.#lampTarget = depthTarget(lampSide, false);
    this.#lamp.layers.set(CASTS);
    this.#lamp.layers.enable(CASTS_STILL);
    this.#publish();
  }

  resize(sunSide: number, lampSide: number): void {
    if (sunSide !== this.#sunTarget.width) {
      this.#drop(this.#sunTarget);
      this.#drop(this.#sunStill);
      this.#sunTarget = depthTarget(sunSide, true);
      this.#sunStill = depthTarget(sunSide, false);
      this.#sunWas.identity();
    }
    if (lampSide !== this.#lampTarget.width) {
      this.#drop(this.#lampTarget);
      this.#lampTarget = depthTarget(lampSide, false);
    }
    this.#publish();
  }

  #drop(target: WebGLRenderTarget): void {
    target.depthTexture?.dispose();
    target.dispose();
  }

  #publish(): void {
    // Shaders read both maps from the first frame on, whether or not something was drawn into them.
    for (const target of [this.#sunTarget, this.#sunStill, this.#lampTarget]) this.#renderer.initRenderTarget(target);
    this.#shared.uSunMap.value = this.#sunTarget.depthTexture;
    this.#shared.uSunNear.value = this.#sunTarget.texture;
    this.#shared.uLampMap.value = this.#lampTarget.depthTexture;
  }

  /** The ball of world the sun's map covers. Smaller is sharper: 6 m for a shop, 18 m for a street. */
  focus(centre: Vector3, radius: number, depth = radius * 3.2): void {
    this.#centre.copy(centre);
    this.#radius = radius;
    this.#depth = depth;
  }

  #draw(scene: Scene, camera: Camera, target: WebGLRenderTarget, onTop = false): void {
    const renderer = this.#renderer;
    const colour = renderer.getClearColor(new Color());
    const alpha = renderer.getClearAlpha();
    const material = scene.overrideMaterial;
    scene.overrideMaterial = this.#material;
    renderer.setClearColor(0xffffff, 1);
    renderer.setRenderTarget(target);
    renderer.autoClear = !onTop;
    renderer.render(scene, camera);
    renderer.autoClear = true;
    renderer.setClearColor(colour, alpha);
    scene.overrideMaterial = material;
  }

  /** `stale` when still things have changed. Otherwise only what may move is drawn, on top of them. */
  drawSun(scene: Scene, to: Vector3, stale: boolean): void {
    const camera = this.#sun;
    const { uSunTo, uSunRight, uSunUp, uSunMatrix, uSunMap4 } = this.#shared;
    const side = this.#sunTarget.width;
    const texel = (2 * this.#radius) / side;

    uSunTo.value.copy(to).normalize();
    // Any steady "up" will do, as long as it doesn't follow the view.
    uSunRight.value.set(0, 1, 0).cross(uSunTo.value);
    if (uSunRight.value.lengthSq() < 1e-4) uSunRight.value.set(1, 0, 0);
    uSunRight.value.normalize();
    uSunUp.value.crossVectors(uSunTo.value, uSunRight.value);

    // The map only moves in whole texels, so edges don't crawl while the view follows a car.
    const snap = (axis: Vector3) => Math.round(this.#centre.dot(axis) / texel) * texel;
    camera.position.copy(uSunRight.value).multiplyScalar(snap(uSunRight.value))
      .addScaledVector(uSunUp.value, snap(uSunUp.value))
      .addScaledVector(uSunTo.value, this.#centre.dot(uSunTo.value) + this.#depth / 2);
    camera.matrixWorld.makeBasis(uSunRight.value, uSunUp.value, uSunTo.value).setPosition(camera.position);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.matrixAutoUpdate = camera.matrixWorldAutoUpdate = false;
    camera.left = camera.bottom = -this.#radius;
    camera.right = camera.top = this.#radius;
    camera.near = 0;
    camera.far = this.#depth;
    camera.updateProjectionMatrix();

    uSunMatrix.value.multiplyMatrices(TO_MAP, camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    // Not exactly equal: working out the same direction twice can differ in the last digit.
    const was = this.#sunWas.elements;
    if (stale || uSunMatrix.value.elements.some((value, i) => Math.abs(value - (was[i] as number)) > 1e-7)) {
      this.#sunWas.copy(uSunMatrix.value);
      camera.layers.set(CASTS_STILL);
      this.#draw(scene, camera, this.#sunStill);
    }
    this.#copy(this.#sunStill, this.#sunTarget);
    camera.layers.set(CASTS);
    this.#draw(scene, camera, this.#sunTarget, true);
    uSunMap4.value.set(texel, 1 / side, this.#depth, this.softness);
  }

  #copy(from: WebGLRenderTarget, to: WebGLRenderTarget): void {
    if (from.depthTexture === null || to.depthTexture === null) return;
    this.#renderer.copyTextureToTexture(from.depthTexture, to.depthTexture);
    // The smaller sizes are made once, when the moving things are in as well.
    to.texture.generateMipmaps = false;
    this.#renderer.copyTextureToTexture(from.texture, to.texture);
    to.texture.generateMipmaps = true;
  }

  drawLamp(scene: Scene, at: Vector3, to: Vector3, angle: number, reach: number): void {
    const camera = this.#lamp;
    camera.position.copy(at);
    camera.up.set(0, 1, 0);
    if (Math.abs(to.y) > 0.98) camera.up.set(0, 0, 1);
    camera.lookAt(at.x + to.x, at.y + to.y, at.z + to.z);
    camera.updateMatrixWorld(true);
    camera.fov = Math.min(150, ((angle * 180) / Math.PI) * 2 + 4);
    camera.near = 0.06;
    camera.far = reach;
    camera.updateProjectionMatrix();
    this.#draw(scene, camera, this.#lampTarget);
    const { uLampMatrix, uLampMap2 } = this.#shared;
    uLampMatrix.value.multiplyMatrices(TO_MAP, camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    const side = this.#lampTarget.width;
    uLampMap2.value.set((2 * Math.tan((camera.fov * Math.PI) / 360)) / side, 1 / side);
  }

  /** Has the depth program translated for each kind of thing in the scene: single, many at once, with bones. */
  prepare(scene: Scene): void {
    const own = new Map<Mesh, Mesh['material']>();
    scene.traverse((child) => {
      if (child instanceof Mesh && child.layers.test(this.#lamp.layers)) own.set(child, child.material);
    });
    // three.js doesn't look at `overrideMaterial` here, so everybody wears it for a moment.
    for (const mesh of own.keys()) mesh.material = this.#material;
    this.#renderer.setRenderTarget(this.#lampTarget);
    this.#renderer.compile(scene, this.#lamp);
    for (const [mesh, material] of own) mesh.material = material;
  }

  dispose(): void {
    for (const target of [this.#sunTarget, this.#sunStill, this.#lampTarget]) this.#drop(target);
    this.#material.dispose();
  }
}
