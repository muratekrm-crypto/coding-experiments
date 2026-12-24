/** From the lit scene to the finished picture: glow, depth of field, film and grade. */
import {
  AdditiveBlending, DepthTexture, HalfFloatType, LinearFilter, NearestFilter, RGBAFormat, RGBFormat,
  UnsignedInt101111Type, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderTarget,
} from 'three';
import type { ShaderMaterial, Texture } from 'three';
import { BLOOM_DOWN, BLOOM_UP, BLUR, BLUR_READY, DEFAULT_FINISH, finishFragment } from './glsl/lens.ts';
import { GradeTable, LUT_DETAIL, LUT_REACH, LUT_SIZE } from './grade.ts';
import type { Grade } from './grade.ts';
import type { Look } from './look.ts';
import type { Quality } from './quality.ts';
import { screenMaterial } from './screen.ts';
import type { Screen } from './screen.ts';
import type { SharedUniforms } from './shared.ts';

const floatTarget = (width: number, height: number, small: boolean): WebGLRenderTarget =>
  new WebGLRenderTarget(width, height, {
    // Eleven bits a channel are plenty for a glow and half the memory.
    type: small ? UnsignedInt101111Type : HalfFloatType, format: small ? RGBFormat : RGBAFormat, depthBuffer: false,
    minFilter: LinearFilter, magFilter: LinearFilter,
  });

export class Lens {
  readonly #screen: Screen;
  readonly #film = new GradeTable();
  readonly #down: ShaderMaterial;
  readonly #up: ShaderMaterial;
  readonly #ready: ShaderMaterial;
  readonly #blur: ShaderMaterial;
  /** The last step without and with depth of field. Both are kept: whoever leans in must not wait for a program. */
  readonly #finishes = new Map<boolean, ShaderMaterial>();
  readonly #uniforms;
  #look: Look;
  #quality: Quality;
  #grade: Grade | null = null;
  #main: WebGLRenderTarget | null = null;
  #steps: WebGLRenderTarget[] = [];
  #soft: [WebGLRenderTarget, WebGLRenderTarget] | null = null;
  #width = 1;
  #height = 1;
  /** Depth of field, 0 none to 1 full, and the distance in focus in metres. Only for leaning in. */
  lean = 0;
  focus = 1;
  /** Factors for the three channels: what the eye takes for white by now. */
  readonly white = new Vector3(1, 1, 1);

  constructor(screen: Screen, shared: SharedUniforms, look: Look, quality: Quality) {
    this.#screen = screen;
    this.#look = look;
    this.#quality = quality;
    const { uSqueeze, uClock } = shared;
    this.#uniforms = {
      uFrom: { value: null as Texture | null }, uDepth: { value: null as Texture | null }, uShape: { value: null as Texture | null },
      uBloomFrom: { value: null as Texture | null }, uBlurred: { value: null as Texture | null }, uFilm: { value: this.#film.texture },
      uFilm3: { value: new Vector3(LUT_DETAIL, 1 / Math.log2(LUT_REACH * LUT_DETAIL + 1), LUT_SIZE) },
      uLens: { value: new Vector4(0.05, 100, 1, 0) }, uLens4: { value: new Vector4(0, 0, 0, 0) }, uSize: { value: new Vector2(1, 1) },
      uTexel: { value: new Vector2() }, uThreshold: { value: 0 }, uShare: { value: 1 }, uAspect: { value: 1 }, uLargest: { value: 0 }, uWhite: { value: this.white },
      uSqueeze, uClock,
    };
    this.#down = screenMaterial(BLOOM_DOWN, this.#uniforms);
    this.#up = screenMaterial(BLOOM_UP, this.#uniforms, { blending: AdditiveBlending });
    this.#up.premultipliedAlpha = true;
    this.#ready = screenMaterial(BLUR_READY, this.#uniforms);
    this.#blur = screenMaterial(BLUR, this.#uniforms);
  }

  /** Where the scene is drawn into. */
  get target(): WebGLRenderTarget {
    if (this.#main === null) {
      const q = this.#quality;
      const main = new WebGLRenderTarget(this.#width, this.#height, {
        type: HalfFloatType, samples: q.samples, count: this.#look.outlines === true ? 2 : 1,
        minFilter: LinearFilter, magFilter: LinearFilter, storeMultisampledColorBuffer: false, storeMultisampledDepthBuffer: false,
        resolveDepthBuffer: this.#wantsDepth,
      });
      if (this.#wantsDepth) {
        main.depthTexture = new DepthTexture(this.#width, this.#height, UnsignedIntType);
        main.depthTexture.minFilter = main.depthTexture.magFilter = NearestFilter;
      }
      this.#main = main;
      this.#steps = Array.from({ length: q.bloomSteps }, (_, i) =>
        floatTarget(Math.max(2, this.#width >> (i + 1)), Math.max(2, this.#height >> (i + 1)), true));
    }
    return this.#main;
  }

  get #wantsDepth(): boolean {
    return this.#quality.blur || this.#look.outlines === true;
  }

  resize(width: number, height: number): void {
    if (width === this.#width && height === this.#height) return;
    this.#width = width;
    this.#height = height;
    this.#drop();
  }

  set quality(quality: Quality) {
    this.#quality = quality;
    this.#drop();
  }

  set look(look: Look) {
    this.#look = look;
    if (this.#grade !== null) this.#film.set(look.tone, this.#grade);
    this.#drop();
    this.#dropFinishes();
  }

  set grade(grade: Grade) {
    this.#grade = grade;
    this.#film.set(this.#look.tone, grade);
  }

  #drop(): void {
    this.#main?.depthTexture?.dispose();
    this.#main?.dispose();
    this.#main = null;
    for (const step of this.#steps) step.dispose();
    this.#steps = [];
    this.#dropSoft();
  }

  #dropSoft(): void {
    this.#soft?.forEach((target) => target.dispose());
    this.#soft = null;
  }

  #dropFinishes(): void {
    for (const finish of this.#finishes.values()) finish.dispose();
    this.#finishes.clear();
  }

  #finishing(blurred: boolean): ShaderMaterial {
    let finish = this.#finishes.get(blurred);
    if (finish === undefined) {
      finish = screenMaterial(finishFragment(this.#look.finish ?? DEFAULT_FINISH), this.#uniforms, {
        defines: { ...(blurred ? { BLURRED: '' } : {}), ...(this.#look.outlines === true ? { OUTLINES: '' } : {}) },
      });
      this.#finishes.set(blurred, finish);
    }
    return finish;
  }

  /** Has all programs of the lens translated, those for leaning in as well. */
  prepare(): void {
    const { target } = this;
    const steps = [this.#down, this.#up, ...(this.#quality.blur ? [this.#ready, this.#blur] : [])];
    for (const step of steps) this.#screen.prepare(step, target);
    for (const blurred of this.#quality.blur ? [false, true] : [false]) this.#screen.prepare(this.#finishing(blurred), null);
  }

  /** Reads what was drawn into `target` and puts the picture on the canvas, or into `out`. */
  develop(near: number, far: number, out: WebGLRenderTarget | null = null): void {
    const main = this.target;
    const u = this.#uniforms;
    const { lens } = this.#look;
    const blurred = this.#quality.blur && this.lean > 0.001;
    u.uSize.value.set(this.#width, this.#height);
    u.uDepth.value = main.depthTexture;
    u.uShape.value = main.textures[1] ?? null;
    u.uLens.value.set(near, far, this.focus, blurred ? lens.blur * this.lean : 0);

    // Glow: ever smaller pictures of what is brighter than white, added up again on the way back.
    let from = main.texture;
    let [width, height] = [this.#width, this.#height];
    this.#steps.forEach((step, i) => {
      u.uFrom.value = from;
      u.uTexel.value.set(1 / width, 1 / height);
      u.uThreshold.value = i === 0 ? lens.bloomFrom : -1;
      this.#screen.draw(this.#down, step);
      from = step.texture;
      [width, height] = [step.width, step.height];
    });
    for (let i = this.#steps.length - 1; i > 0; i--) {
      const [step, larger] = [this.#steps[i], this.#steps[i - 1]] as [WebGLRenderTarget, WebGLRenderTarget];
      u.uFrom.value = step.texture;
      u.uTexel.value.set(1 / step.width, 1 / step.height);
      u.uShare.value = 0.45 + 0.55 * lens.bloomWidth;
      this.#screen.draw(this.#up, larger);
    }
    u.uBloomFrom.value = this.#steps[0]?.texture ?? null;

    if (blurred) {
      const [w, h] = [Math.max(1, this.#width >> 1), Math.max(1, this.#height >> 1)];
      this.#soft ??= [floatTarget(w, h, false), floatTarget(w, h, false)];
      u.uFrom.value = main.texture;
      u.uTexel.value.set(1 / this.#width, 1 / this.#height);
      this.#screen.draw(this.#ready, this.#soft[0]);
      u.uFrom.value = this.#soft[0].texture;
      u.uAspect.value = this.#width / this.#height;
      u.uLargest.value = lens.blur * this.lean;
      this.#screen.draw(this.#blur, this.#soft[1]);
      u.uBlurred.value = this.#soft[1].texture;
    } else if (this.#soft !== null) this.#dropSoft();

    u.uFrom.value = main.texture;
    // The steps add up to more light the more of them there are.
    u.uLens4.value.set(lens.bloom / Math.max(1, this.#steps.length * 0.5), lens.vignette, lens.grain, lens.fringe);
    this.#screen.draw(this.#finishing(blurred), out);
    for (const name of ['uFrom', 'uDepth', 'uShape', 'uBloomFrom', 'uBlurred'] as const) u[name].value = null;
  }

  dispose(): void {
    this.#drop();
    this.#dropFinishes();
    this.#film.dispose();
    for (const material of [this.#down, this.#up, this.#ready, this.#blur]) material.dispose();
  }
}
