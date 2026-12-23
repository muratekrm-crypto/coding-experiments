/**
 * The two shadow maps: the sun's and the hand lamp's. Depth is kept in 16 bits, which over the few
 * metres of a shop is a fraction of a millimetre, and takes a quarter of the memory three.js would.
 */
import {
  Color, DepthTexture, DoubleSide, GLSL3, LessEqualCompare, LinearFilter, LinearMipmapNearestFilter, Matrix4, NoBlending,
  OrthographicCamera, PerspectiveCamera, RedFormat, ShaderMaterial, UnsignedShortType, Vector3, WebGLRenderTarget,
} from 'three';
import type { Camera, Scene, WebGLRenderer } from 'three';
import { DEPTH_FRAGMENT, DEPTH_VERTEX } from './glsl/set.ts';
import type { SharedUniforms } from './shared.ts';

/** Objects on this layer throw shadows. */
export const CASTS = 1;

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
    this.#lampTarget = depthTarget(lampSide, false);
    this.#sun.layers.set(CASTS);
    this.#lamp.layers.set(CASTS);
    this.#publish();
  }

  resize(sunSide: number, lampSide: number): void {
    if (sunSide !== this.#sunTarget.width) {
      this.#drop(this.#sunTarget);
      this.#sunTarget = depthTarget(sunSide, true);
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
    this.#renderer.initRenderTarget(this.#sunTarget);
    this.#renderer.initRenderTarget(this.#lampTarget);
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

  #draw(scene: Scene, camera: Camera, target: WebGLRenderTarget): void {
    const renderer = this.#renderer;
    const colour = renderer.getClearColor(new Color());
    const alpha = renderer.getClearAlpha();
    const material = scene.overrideMaterial;
    scene.overrideMaterial = this.#material;
    renderer.setClearColor(0xffffff, 1);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setClearColor(colour, alpha);
    scene.overrideMaterial = material;
  }

  drawSun(scene: Scene, to: Vector3): void {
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

    this.#draw(scene, camera, this.#sunTarget);
    uSunMatrix.value.multiplyMatrices(TO_MAP, camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    uSunMap4.value.set(texel, 1 / side, this.#depth, this.softness);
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

  dispose(): void {
    this.#drop(this.#sunTarget);
    this.#drop(this.#lampTarget);
    this.#material.dispose();
  }
}
