// The shadows of what stands on the glaze (job M7-22). Until then each thing near the player stood on a round smudge, or
// on nothing, and seemed to float.
//
// To this file a thing is a few upright boxes with rounded corners: where each stands, which way it is turned, how big it
// is across, and from what height to what height it goes (the shapes at the end of the file). Once a frame, if anything
// has moved, the boxes round the player are drawn, all in one draw call, into a small picture of the glaze seen from
// straight above. It keeps, for every point of the glaze, how much of the lamp's light something holds off (red) and how
// much of the light from all round (green). The frosting (donut.ts) and the pieces on it (field.ts) look the picture up
// once each, so candy in a shadow is as dark as the glaze it lies on, and a dozen things standing about cost a pixel no
// more than one. It is no shadow map: nothing of the scene is drawn again for it, and it is the same on every preset.
//
// A box's shadow is the box laid along the glaze away from the lamp, each part of it by as much as it is high times the
// lamp's slope there. The lamp is a bowl over a metre across, so the higher the part, the softer its edge; at the foot it
// is dark and sharp, and what is thin and high (a pole) fades out before it ends. The picture is finest under the
// player's feet and coarser the farther off (castPlace): 2 cm a texel there, 5 at arm's length, a metre at twenty metres,
// where the screen squeezes a metre of glaze into a pixel or two anyway.

import {
  BufferAttribute,
  Color,
  CustomBlending,
  DynamicDrawUsage,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  MaxEquation,
  Mesh,
  OneFactor,
  OrthographicCamera,
  RGFormat,
  RawShaderMaterial,
  Scene,
  Sphere,
  UnsignedByteType,
  WebGLRenderTarget,
  type IUniform,
  type WebGLRenderer,
} from 'three';
import type { PassProp } from '../content/pass.ts';
import { TOOL_TUNING } from '../content/tools.ts';
import { wrapPi } from '../sim/dmath.ts';
import { R_TUBE, ringAt } from '../sim/geom.ts';
import { KEY_DIR, LAMP } from './diner.ts';
import { HEADER } from './glsl.ts';

/** Texels a side. */
export const CAST_SIZE = 384;
/** The picture shows glaze d metres from its middle at d / (d + CAST_HALF) of the way to its rim: the whole donut fits in. */
export const CAST_HALF = 3;
/** The most boxes in the picture: the fullest donut the game allows has 183 (castmap.test.ts). What would be more is left out, the ones added last first (add what is near before what is far). */
export const CAST_CAP = 192;
/** Things farther from the player than this cast nothing: their shadows are a pixel by then. */
export const CAST_REACH = 90;
/** The lamp's bowl is this wide seen from the donut (radius over distance): how fast a shadow's edge softens with height. */
const LAMP_WIDE = LAMP.bowl / LAMP.y;
/** Shadows are laid no longer than this times the height, where the lamp stands low over the donut's side. */
const SLOPE_MAX = 1.5;
/** Numbers a box is given by, in a shape: x, y (its middle, metres forward and to the left), half length, half width, corner radius, from and to what height, how dark (0..1). */
const BOX = 8;

const key = Math.sqrt(KEY_DIR[0] ** 2 + KEY_DIR[1] ** 2 + KEY_DIR[2] ** 2);
const KX = KEY_DIR[0] / key;
const KY = KEY_DIR[1] / key;
const KZ = KEY_DIR[2] / key;

const f = (x: number): string => x.toFixed(5);

/** GLSL, for whoever looks the picture up: d metres from its middle (glsl.ts fieldDelta), `far` the length of that. */
export const CAST = /* glsl */ `
uniform sampler2D uCast;   // what the things standing about hold off (castmap.ts): of the lamp's light, of the light from all round
vec2 castAt(vec2 d, float far) { return textureLod(uCast, 0.5 + 0.5 * d / (far + ${f(CAST_HALF)}), 0.0).rg; }
`;

const VERT = /* glsl */ `
${HEADER}
in vec2 position;
in vec4 aAt;
in vec4 aBox;
in vec4 aUp;
out vec2 vSt;
out vec4 vAt;    // the box's middle, metres from the picture's along u and v; its heading
out vec4 vBox;   // half length, half width, corner radius, how dark
out vec4 vUp;    // from and to what height; the lamp's slope along u and v
void main() {
  vec2 s = aUp.zw;
  vec2 mid = aAt.xy - s * (0.5 * (aUp.x + aUp.y));
  vec2 half2 = abs(s) * (0.5 * (aUp.y - aUp.x)) + abs(aAt.zw) * aBox.x + abs(aAt.wz) * aBox.y + aBox.z + 0.35 + ${f(LAMP_WIDE)} * aUp.y;
  // (the picture bends straight lines a little: a quad with that much to spare)
  vec2 d = mid + position * half2 * 1.2;
  vSt = d / (length(d) + ${f(CAST_HALF)});
  vAt = aAt;
  vBox = aBox;
  vUp = aUp;
  gl_Position = vec4(vSt, 0.0, 1.0);
}
`;

const FRAG = /* glsl */ `
${HEADER}
in vec2 vSt;
in vec4 vAt;
in vec4 vBox;
in vec4 vUp;
out vec4 fragColor;

// Metres from a point to a box with rounded corners about the middle, less than nothing inside.
float boxDist(vec2 p, vec3 b) {
  vec2 q = abs(p) - b.xy;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - b.z;
}

void main() {
  float r = length(vSt);
  float open = max(1.0 - r, 1e-3);
  vec2 d = vSt * (${f(CAST_HALF)} / open);
  float texel = ${f(CAST_HALF * 2 / CAST_SIZE)} / open;   // how wide a texel is here, across the way to the middle
  // in the box's own axes: the point, and the lamp's slope
  vec2 f = vAt.zw;
  vec2 p = d - vAt.xy;
  vec2 q = vec2(dot(p, f), f.x * p.y - f.y * p.x);
  vec2 s = vec2(dot(vUp.zw, f), f.x * vUp.w - f.y * vUp.z);
  float ss = max(dot(s, s), 1e-4);
  // Which height of the box comes nearest to the way from the point to the lamp: from the box to the way and back, each
  // step nearer to both.
  float z = vUp.x;
  for (int i = 0; i < 4; i++) {
    vec2 at = q + s * z;
    z = clamp(dot(clamp(at, -vBox.xy, vBox.xy) - q, s) / ss, vUp.x, vUp.y);
  }
  float soft = 0.012 + ${f(LAMP_WIDE)} * z + 0.75 * texel;
  // what is thinner than the lamp is wide from there holds off no more than its share of it
  vec2 way = s / sqrt(ss);
  float across = abs(way.y) * vBox.x + abs(way.x) * vBox.y + vBox.z;
  float along = abs(way.x) * vBox.x + abs(way.y) * vBox.y + vBox.z + 0.5 * sqrt(ss) * (vUp.y - vUp.x);
  float lamp = (1.0 - smoothstep(-0.35 * soft, soft, boxDist(q + s * z, vBox.xyz))) * min(1.0, min(across, along) / soft);
  // and close round its foot the light from everywhere else is less
  float foot = min(0.3, 0.08 + 0.3 * (vUp.y - vUp.x)) + texel;
  float round2 = 1.0 - smoothstep(-0.05, foot, boxDist(q, vBox.xyz));
  round2 *= round2 * (1.0 - smoothstep(0.02, 0.3, vUp.x));
  fragColor = vec4(lamp * vBox.w, round2 * vBox.w, 0.0, 1.0);
}
`;

const _clear = new Color();

/** The things standing round the player and the picture of their shadows: begin(), then a shape or a box at a time, then draw(). */
export class CastMap {
  /** What the frosting and the pieces look up (CAST). */
  readonly uniforms: { uCast: IUniform };
  /** For tests: boxes in the picture, and how many times it has been drawn. */
  n = 0;
  drawn = 0;
  /** What draws it, for compiling ahead (renderer.ts). */
  readonly mesh: Mesh;
  readonly scene = new Scene();
  readonly camera = new OrthographicCamera();

  private readonly target: WebGLRenderTarget;
  private readonly geo = new InstancedBufferGeometry();
  private readonly at: InstancedBufferAttribute;
  private readonly box4: InstancedBufferAttribute;
  private readonly up: InstancedBufferAttribute;
  private eyeU = 0;
  private eyeV = 0;
  private wasN = -1;
  private changed = true;

  constructor() {
    this.target = new WebGLRenderTarget(CAST_SIZE, CAST_SIZE, { type: UnsignedByteType, format: RGFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
    this.uniforms = { uCast: { value: this.target.texture } };
    const made = (): InstancedBufferAttribute => {
      const a = new InstancedBufferAttribute(new Float32Array(CAST_CAP * 4), 4);
      a.setUsage(DynamicDrawUsage);
      return a;
    };
    this.at = made();
    this.box4 = made();
    this.up = made();
    this.geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    this.geo.setAttribute('aAt', this.at);
    this.geo.setAttribute('aBox', this.box4);
    this.geo.setAttribute('aUp', this.up);
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.boundingSphere = new Sphere();   // (it has none: three.js would work one out of its flat corners)
    this.geo.instanceCount = 0;
    const mat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      // of two things over one point, the one that holds off more
      blending: CustomBlending,
      blendEquation: MaxEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
    });
    this.mesh = new Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.scene.matrixAutoUpdate = false;
    this.scene.matrixWorldAutoUpdate = false;
    this.camera.matrixAutoUpdate = false;
    this.scene.add(this.mesh);
  }

  /** A new frame: nothing stands about yet; the picture's middle at (u, v), where the near field has its own. */
  begin(u: number, v: number): void {
    if (u !== this.eyeU || v !== this.eyeV) this.changed = true;
    this.eyeU = u;
    this.eyeV = v;
    this.n = 0;
  }

  /** A thing made of boxes (one of the shapes below) standing at (u, v), turned by yaw; `size` times as big, `k` times as dark. */
  shape(u: number, v: number, yaw: number, boxes: readonly number[], size = 1, k = 1): void {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (let i = 0; i < boxes.length; i += BOX) {
      this.box(u, v, c, s, boxes[i] * size, boxes[i + 1] * size, boxes[i + 2] * size, boxes[i + 3] * size, boxes[i + 4] * size, boxes[i + 5] * size, boxes[i + 6] * size, boxes[i + 7] * k);
    }
  }

  /** One box of a thing at (u, v) heading (c, s): its middle x forward and y to the left, and the rest as in a shape. */
  box(u: number, v: number, c: number, s: number, x: number, y: number, hl: number, hw: number, r: number, z0: number, z1: number, k: number): void {
    if (this.n >= CAST_CAP || k <= 0) return;
    // metres from the middle, as the shaders measure them (glsl.ts fieldDelta)
    const dx = wrapPi(u - this.eyeU) * ringAt(0.5 * (v + this.eyeV)) + c * x - s * y;
    const dy = (v - this.eyeV) * R_TUBE + s * x + c * y;
    if (dx * dx + dy * dy > CAST_REACH * CAST_REACH) return;
    // the lamp over this place: how far a shadow goes along u and v for each metre of height
    const su = Math.sin(u);
    const cu = Math.cos(u);
    const sv = Math.sin(v);
    const cv = Math.cos(v);
    const up = KX * sv * cu + KY * cv + KZ * sv * su;
    if (up <= 0.06) return;
    let lu = (-KX * su + KZ * cu) / up;
    let lv = (KX * cv * cu - KY * sv + KZ * cv * su) / up;
    const long = Math.sqrt(lu * lu + lv * lv);
    if (long > SLOPE_MAX) {
      lu *= SLOPE_MAX / long;
      lv *= SLOPE_MAX / long;
    }
    const i = this.n * 4;
    this.put(this.at.array as Float32Array, i, dx, dy, c, s);
    this.put(this.box4.array as Float32Array, i, Math.max(0, hl - r), Math.max(0, hw - r), r, k * Math.min(1, (up - 0.06) * 5));
    this.put(this.up.array as Float32Array, i, z0, z1, lu, lv);
    this.n++;
  }

  private put(to: Float32Array, i: number, a: number, b: number, c: number, d: number): void {
    // (compared as the array keeps them, in single precision)
    const fa = Math.fround(a);
    const fb = Math.fround(b);
    const fc = Math.fround(c);
    const fd = Math.fround(d);
    if (to[i] === fa && to[i + 1] === fb && to[i + 2] === fc && to[i + 3] === fd) return;
    to[i] = fa;
    to[i + 1] = fb;
    to[i + 2] = fc;
    to[i + 3] = fd;
    this.changed = true;
  }

  /** Draw the picture, if anything in it is not as it was. */
  draw(gl: WebGLRenderer): void {
    if (!this.changed && this.n === this.wasN) return;
    // (nothing before and nothing now: the picture is empty, wherever its middle is)
    const empty = this.n === 0 && this.wasN === 0;
    this.changed = false;
    this.wasN = this.n;
    if (empty) return;
    this.at.needsUpdate = true;
    this.box4.needsUpdate = true;
    this.up.needsUpdate = true;
    this.geo.instanceCount = this.n;
    const was = gl.getRenderTarget();
    gl.getClearColor(_clear);
    const alpha = gl.getClearAlpha();
    gl.setRenderTarget(this.target);
    gl.setClearColor(0x000000, 0);
    gl.clear(true, false, false);
    if (this.n > 0) gl.render(this.scene, this.camera);
    gl.setRenderTarget(was);
    gl.setClearColor(_clear, alpha);
    this.drawn++;
  }

  /** The picture is not to be trusted: it is drawn again at the next frame. */
  stale(): void {
    this.wasN = -1;
    this.changed = true;
  }

  /** The context is gone, and the picture with it. */
  letGo(): void {
    this.target.dispose();
    this.geo.dispose();
    (this.mesh.material as RawShaderMaterial).dispose();
    this.stale();
  }
}

/** What a part of the picture hands its things to (a test may hand in a list of its own). */
export type Casts = Pick<CastMap, 'shape' | 'box'>;

// ---- what stands on the glaze, as boxes: x, y, half length, half width, corner radius, from and to what height, how dark ----
// (x is out of a thing's front, y to its left. Measured on the models; what is a hand's breadth across or less is left out.)

/** The furniture of the Pass (passprops.ts). */
export const CAST_PROPS: Readonly<Record<PassProp['id'], readonly number[]>> = {
  // the pail on its stand, its funnel; the sign behind it on a pole
  chute: [0, 0, 0.2, 0.2, 0.19, 0, 0.82, 1, 0, 0, 0.46, 0.46, 0.44, 1, 1.12, 1, -0.46, 0.3, 0.03, 0.03, 0.03, 0, 1.45, 1, -0.43, 0.3, 0.03, 0.33, 0.02, 1.45, 1.73, 1],
  locker: [0, 0, 0.26, 0.48, 0.04, 0, 2.02, 1],
  // two posts on their feet, the bar between them and the thin one under it (the checks that hang there come and go: renderer.ts castStill)
  rail: [0, 0.82, 0.1, 0.1, 0.1, 0, 0.05, 1, 0, -0.82, 0.1, 0.1, 0.1, 0, 0.05, 1, 0, 0.82, 0.03, 0.03, 0.03, 0.05, 1.67, 1, 0, -0.82, 0.03, 0.03, 0.03, 0.05, 1.67, 1, 0, 0, 0.02, 0.82, 0.02, 1.55, 1.63, 1, 0, 0, 0.012, 0.82, 0.012, 0.338, 0.362, 1],
  bell: [0, 0, 0.19, 0.19, 0.19, 0, 0.09, 1, 0, 0, 0.05, 0.05, 0.05, 0, 0.8, 1, 0, 0, 0.19, 0.19, 0.19, 0.8, 1.08, 1],
  clock: [0, 0, 0.19, 0.19, 0.19, 0, 0.09, 1, 0, 0, 0.05, 0.05, 0.05, 0, 0.9, 1, 0.02, 0, 0.14, 0.22, 0.06, 0.9, 1.8, 1],
  // the case and the sign on it
  shelf: [0, 0, 0.16, 0.49, 0.03, 0, 1.28, 1, 0.04, 0, 0.02, 0.47, 0.02, 1.28, 1.43, 1],
  jukebox: [-0.02, 0, 0.27, 0.4, 0.08, 0, 1.46, 1],
  // a board on two posts
  plaques: [-0.01, 0.51, 0.2, 0.05, 0.03, 0, 0.08, 1, -0.01, -0.51, 0.2, 0.05, 0.03, 0, 0.08, 1, -0.01, 0.52, 0.03, 0.03, 0.03, 0.08, 0.84, 1, -0.01, -0.52, 0.03, 0.03, 0.03, 0.08, 0.84, 1, 0, 0, 0.045, 0.65, 0.03, 0.84, 1.8, 1],
  board: [0.02, 0, 0.19, 0.35, 0.03, 0, 0.45, 1, 0.01, 0, 0.09, 0.35, 0.03, 0.45, 0.98, 1],
};
/** An inlet of the pneumatic pipe: its foot, its tube, its funnel (crewmodel.ts, as all that follow but the Glazier). */
export const CAST_INLET: readonly number[] = [0, 0, 0.18, 0.18, 0.18, 0, 0.1, 1, 0, 0, 0.1, 0.1, 0.1, 0.1, 0.66, 1, 0, 0, 0.22, 0.22, 0.22, 0.66, 0.78, 1, 0, 0, 0.36, 0.36, 0.36, 0.78, 0.89, 1];
/** A suction post: its broad foot, its dome of candy, its neck, its bowl. */
export const CAST_POST: readonly number[] = [0, 0, 0.45, 0.45, 0.45, 0, 0.1, 1, 0, 0, 0.2, 0.2, 0.2, 0.1, 0.42, 0.8, 0, 0, 0.12, 0.12, 0.12, 0.42, 0.78, 1, 0, 0, 0.32, 0.32, 0.32, 0.78, 0.96, 1];
/** A box of ants. */
export const CAST_COLONY: readonly number[] = [0, 0, 0.24, 0.24, 0.03, 0, 0.4, 1];
/** The travel flag: its foot, its pole, its pennant in two steps. */
export const CAST_FLAG: readonly number[] = [0, 0, 0.14, 0.14, 0.05, 0, 0.25, 1, 0, 0, 0.022, 0.022, 0.02, 0.25, 1.95, 1, 0.13, 0, 0.13, 0.02, 0.02, 1.42, 1.75, 0.8, 0.36, 0, 0.15, 0.02, 0.02, 1.51, 1.62, 0.8];
/** A busbot: its body, its head, its tray; without its brush, which is as wide as it clears (crewview.ts adds it). */
export const CAST_BOT: readonly number[] = [-0.08, 0, 0.25, 0.21, 0.09, 0.02, 0.3, 1, 0.03, 0, 0.13, 0.18, 0.1, 0.37, 0.56, 1, -0.11, -0.24, 0.15, 0.15, 0.13, 0.55, 0.62, 0.9];
/** A tower of the zip line. */
export const CAST_TOWER: readonly number[] = [0, 0, 0.47, 0.47, 0.47, 0, 0.08, 1, 0, 0, 0.1, 0.11, 0.07, 0.08, 0.8, 0.7, 0, 0, 0.09, 0.09, 0.09, 0.8, 3, 1, 0, 0, 0.23, 0.23, 0.19, 3, 3.35, 1];
/** The Glazier (chassis and wings, hopper, seat and the lap on it, bonnet, two pipes) without its deck, and the figure at the wheel (glaziermodel.ts, staffmodel.ts). */
export const CAST_GLAZIER: readonly number[] = [-0.14, 0, 1.05, 0.57, 0.21, 0.04, 0.5, 1, -0.81, 0, 0.28, 0.42, 0.18, 0.5, 1, 1, -0.07, 0, 0.28, 0.39, 0.25, 0.5, 1.02, 1, 0.61, 0, 0.41, 0.42, 0.39, 0.16, 0.86, 1, -1.12, 0.5, 0.04, 0.04, 0.04, 0.3, 1.25, 1, -1.12, -0.5, 0.04, 0.04, 0.04, 0.3, 1.25, 1];
/** Its deck, but for the width: x out of the front, half length, corner radius, from and to what height. */
export const CAST_DECK = { x: TOOL_TUNING.deckAhead, hl: 0.25, r: 0.05, z0: 0.02, z1: 0.2 } as const;
export const CAST_DRIVER: readonly number[] = [-0.16, 0, 0.19, 0.19, 0.18, 0.75, 1.42, 1, -0.21, 0, 0.16, 0.09, 0.06, 1.36, 1.72, 1];
/**
 * The player, who is seen by nobody but casts a shadow like anybody: the figure at the Glazier's wheel got up, with its big head and
 * its paper hat; two legs, the shirt, the arm that hangs, the one that holds the tool. Its feet are left out: with no body over them, what is
 * dark round a foot looks like a mark on the glaze.
 */
export const CAST_PLAYER: readonly number[] = [
  0, 0.095, 0.07, 0.07, 0.07, 0.3, 0.74, 1, 0, -0.095, 0.07, 0.07, 0.07, 0.3, 0.74, 1, 0, 0, 0.13, 0.19, 0.12, 0.7, 1.32, 1,
  0, 0.27, 0.05, 0.05, 0.05, 0.72, 1.26, 1, 0.2, -0.24, 0.22, 0.05, 0.05, 1.05, 1.2, 1, 0, 0, 0.17, 0.17, 0.17, 1.46, 1.84, 1, 0, 0, 0.17, 0.08, 0.05, 1.82, 1.98, 1,
];
