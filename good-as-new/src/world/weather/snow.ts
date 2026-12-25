/**
 * Snow: tufts pulled off a cotton roll, let go one by one from a ladder. They tumble in twelve poses a
 * second, and what has come down lies as a sheet of cotton that grows out of the hollows of the ground.
 */
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, Mesh, Vector2, Vector4 } from 'three';
import type { InstancedBufferGeometry, PerspectiveCamera, ShaderMaterial, WebGLRenderTarget } from 'three';
import { luck } from '../looks/motion/twos.ts';
import type { Stage } from '../render/stage.ts';
import { stuff } from '../fx/stuff.ts';
import { knowsPixels, strip } from '../fx/threads.ts';
import { GROUND } from './ground.ts';

const FLAKES = 900;
const [HIGH, WIDE, DEEP] = [7.5, 15, 13];

const FLAKE_VERTEX = /* glsl */ `
attribute vec4 seed;
uniform float uMuch;
uniform float uFall;
uniform vec2 uGust;
uniform vec4 uMiddle;
uniform vec4 uRoof;
varying vec2 vUv;
varying vec3 vFacing;
void main() {
  float t = floor(uFall * 12.0) / 12.0;
  vec4 nowhere = vec4(2.0, 2.0, 2.0, 1.0);
  if (seed.w > uMuch) { gl_Position = nowhere; return; }
  float pace = 0.65 + 0.6 * seed.z, fallen = t * pace + seed.y * ${HIGH.toFixed(1)} * 5.0;
  float time = floor(fallen / ${HIGH.toFixed(1)}), n = time + seed.x * 511.0;
  vec2 wide = vec2(${WIDE.toFixed(1)}, ${DEEP.toFixed(1)}), at = vec2(luck(n), luck(n + 0.37)) * wide;
  vec3 p = vec3(0.0, ${HIGH.toFixed(1)} - mod(fallen, ${HIGH.toFixed(1)}), 0.0);
  // It swings from side to side on its way, each to its own beat.
  at += uGust * 5.0 * (${HIGH.toFixed(1)} - p.y) + vec2(sin(t * (1.1 + seed.x) + seed.y * 40.0), cos(t * (0.9 + seed.z) + seed.x * 40.0)) * 0.22;
  at = uMiddle.xy + mod(at - uMiddle.xy, wide) - wide * 0.5;
  p.xz = at;
  if (p.z < 5.35 || (p.y < 3.1 && all(greaterThan(at, uRoof.xy)) && all(lessThan(at, uRoof.zw)))) { gl_Position = nowhere; return; }
  vec3 toEye = normalize(cameraPosition - p), side, up;
  facing(toEye, side, up);
  float turn = t * (seed.x - 0.5) * 5.0 + seed.y * 6.28, big = 0.011 + 0.014 * seed.z * seed.z;
  // Now it shows its broad side, now its edge.
  float edge = 0.45 + 0.55 * abs(sin(t * (2.0 + 2.0 * seed.z) + seed.x * 6.28));
  vec3 u = side * cos(turn) + up * sin(turn), v = up * cos(turn) - side * sin(turn);
  big = max(big, distance(cameraPosition, p) * uPixel * 1.2);
  p += (u * position.x * edge + v * position.y) * big;
  float tile = floor(seed.x * 12.0);
  vUv = (vec2(mod(tile, 4.0), floor(tile / 4.0)) + position.xy * 0.42 + 0.5) * 0.25;
  vFacing = toEye;
  lightUp(p, 0.03);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FLAKE_FRAGMENT = /* glsl */ `
uniform sampler2D uWool;
varying vec2 vUv;
varying vec3 vFacing;
void main() {
  vec4 t = texture(uWool, vUv, -1.0);
  float cover = smoothstep(0.10, 0.35, t.a);
  if (cover < 0.02) discard;
  vec3 n = normalize(vFacing + vec3(0.0, 0.6, 0.0));
  float into = max(dot(uSunTo, -vFacing), 0.0);
  vec3 light = fromVolume(n) * (0.75 + 0.35 * t.b) + uSunColour * vLit.x * (max(dot(n, uSunTo), 0.0) * 0.7 + into * into * 0.5);
  if (vLit.y > 0.0 && most(uLampColour) > 0.0) {
    vec3 way;
    float far;
    light += lampLight(vPos, way, far) * vLit.y * 0.7;
  }
  oColour = vec4(shown(light * vec3(0.86, 0.87, 0.88)) * cover, cover);
}
`;

const SHEET_VERTEX = /* glsl */ `
uniform float uLies;
uniform vec4 uRoof;
varying vec3 vPlain;
varying float vDeep;
${GROUND}
float hills(vec2 p) {
  return textureLod(uCraft, vec3(p * 0.085 + 0.41, uGrimeLayer), 3.5).r * 0.7 + textureLod(uCraft, vec3(p.yx * 0.31 + 0.2, uGrimeLayer), 2.5).r * 0.3;
}
/** How high it lies: first in the hollows, less where wheels and feet go, not under a roof. */
float deepAt(vec2 p) {
  float worn = 0.75 * exp(-pow((p.y - 11.3) / 0.22, 2.0)) + 0.75 * exp(-pow((p.y - 12.75) / 0.22, 2.0)) + 0.45 * exp(-pow((p.x + 0.4 + 0.3 * sin(p.y * 1.3)) / 0.35, 2.0)) * step(p.y, 9.4);
  vec2 out_ = max(uRoof.xy - p, p - uRoof.zw);
  float open = smoothstep(-0.25, 0.45, max(out_.x, out_.y)) * smoothstep(5.2, 5.6, p.y);
  return (uLies * 1.55 - hills(p) * 0.95 - worn * 0.75) * 0.085 * open - 0.02 * (1.0 - open);
}
void main() {
  vec3 p = position;
  p.y = groundAt(p.z);
  float d = deepAt(p.xz), e = 0.12;
  vPlain = normalize(vec3(d - deepAt(p.xz + vec2(e, 0.0)), e, d - deepAt(p.xz + vec2(0.0, e))));
  vDeep = d;
  p.y += min(d, 0.09);
  lightUp(p, 0.1);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const SHEET_FRAGMENT = /* glsl */ `
varying vec3 vPlain;
varying float vDeep;
void main() {
  if (vDeep < -0.004) discard;
  vec3 eye = normalize(cameraPosition - vPos);
  // Cotton off a roll: fine fibres in all directions and a few soft lumps.
  vec4 a = texture(uCraft, vec3(vPos.xz * 2.3, uGrimeLayer)), b = texture(uCraft, vec3(vPos.zx * 6.1 + 0.3, uGrimeLayer));
  vec2 lean = vec2(a.r - a.a, b.r - a.g) * 0.55 + vec2(b.g - b.a, b.b - b.r) * 0.35;
  vec3 n = normalize(vPlain + vec3(lean.x, 0.0, lean.y));
  float thin = smoothstep(0.02, 0.0, vDeep);
  float clearly;
  vec3 to = mainLight(clearly);
  vec3 light = fromVolume(n) * (1.0 + dot(n - vPlain, to) * 0.8);
  float sun = sunlit(vPos, vPlain, vLit.z);
  light += uSunColour * sun * clamp((dot(n, uSunTo) + 0.25) / 1.56, 0.0, 1.0);
  if (most(uLampColour) > 0.0) {
    vec3 way;
    float far;
    light += lampLight(vPos, way, far) * vLit.y * max(dot(n, way), 0.0);
  }
  float rim = pow(1.0 - max(dot(vPlain, eye), 0.0), 3.0);
  light *= vec3(0.80, 0.82, 0.85) * (0.93 + 0.12 * a.r) * mix(1.0, 0.72, thin) + rim * 0.10;
  // A pinch of foil dust, as on a Christmas card.
  float glitter = step(0.9965, dice(floor(vPos.xz * 260.0))) * step(0.80, fract(dot(eye, vec3(9.0, 17.0, 13.0)) + dice(floor(vPos.xz * 260.0) + 3.0)));
  light += (uSunColour * sun * 1.6 + fromVolume(vec3(0.0, 1.0, 0.0)) * 0.7) * glitter * smoothstep(7.0, 2.0, distance(vPos, cameraPosition));
  float cover = smoothstep(-0.004, 0.004, vDeep + (b.r - 0.5) * 0.012);
  oColour = vec4(shown(light) * cover, cover);
}
`;

/** Finer near the door, where one stands and looks. */
function sheet(): BufferGeometry {
  const [across, along] = [56, 34];
  const [position, index]: [number[], number[]] = [[], []];
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) {
    const x = (i / across) * 2 - 1;
    position.push(-0.6 + 15 * x * (0.45 + 0.55 * Math.abs(x)), 0, 5.2 + 14.4 * (j / along) ** 1.25);
  }
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) {
    const a = j * (across + 1) + i, b = a + across + 1;
    index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3)).setIndex(index);
}

export class Snow {
  /** How much of it falls and how much lies there, 0 to 1. */
  much = 0;
  lies = 0;
  few = false;
  readonly gust = new Vector2();
  readonly #flakes: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #sheet: Mesh<BufferGeometry, ShaderMaterial>;
  readonly #shared: Record<string, { value: unknown }>;
  readonly #middle = new Vector4();
  #time = 0;

  /** `roof`: low x and z, high x and z of what keeps the ground before the door free. */
  constructor(stage: Stage, wool: WebGLRenderTarget, roof: readonly [number, number, number, number]) {
    const shape = strip();
    shape.setAttribute('seed', new InstancedBufferAttribute(new Float32Array(Array.from({ length: FLAKES }, (_, i) => [luck(i, 1), luck(i, 2), luck(i, 3), i / FLAKES]).flat()), 4));
    this.#shared = {
      uMuch: { value: 0 }, uLies: { value: 0 }, uFall: { value: 0 }, uGust: { value: this.gust }, uMiddle: { value: this.#middle }, uRoof: { value: new Vector4(...roof) }, uWool: { value: wool.texture },
    };
    const flakes = stuff(stage, FLAKE_VERTEX, FLAKE_FRAGMENT, this.#shared);
    this.#flakes = new Mesh(shape, flakes);
    this.#flakes.renderOrder = 4;
    this.#flakes.onBeforeRender = (renderer, _scene, camera) => knowsPixels(renderer, camera as PerspectiveCamera, flakes);
    this.#sheet = new Mesh(sheet(), stuff(stage, `uniform mediump sampler2DArray uCraft;\nuniform float uGrimeLayer;\n${SHEET_VERTEX}`, SHEET_FRAGMENT, this.#shared));
    // Solid as far as it goes: whatever stands in it stands in it.
    this.#sheet.material.depthWrite = true;
    this.#sheet.renderOrder = 1;
    for (const mesh of [this.#flakes, this.#sheet]) {
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      stage.join(mesh, { casts: false });
    }
    this.#show();
  }

  #show(): void {
    this.#flakes.visible = this.much > 0.005;
    this.#sheet.visible = this.lies > 0.02;
  }

  view(camera: PerspectiveCamera, dt: number): void {
    this.#show();
    this.#time = (this.#time + dt) % 3600;
    this.#shared.uFall!.value = this.#time;
    this.#shared.uMuch!.value = this.much;
    this.#shared.uLies!.value = this.lies;
    this.#flakes.geometry.instanceCount = this.few ? FLAKES >> 1 : FLAKES;
    const e = camera.matrixWorld.elements;
    this.#middle.set(camera.position.x - e[8]! * 5, Math.max(5.35 + DEEP / 2, camera.position.z - e[10]! * 5), 0, 0);
  }

  dispose(): void {
    for (const mesh of [this.#flakes, this.#sheet]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
